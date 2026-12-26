import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  setSessionCookie,
  signSessionToken,
  verifyPin,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  checkAccountLockout,
  checkRateLimit,
  clearFailedAttempts,
  getClientIp,
  rateLimitExceededResponse,
  recordFailedAttempt,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const ipRate = checkRateLimit("admin-login-ip", ip, 15, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many admin sign-in attempts from this IP."
    );
  }

  try {
    const adminCount = await prisma.adminCredential.count();
    if (adminCount === 0) {
      return NextResponse.json(
        {
          error:
            "No Primary Admin exists yet. Create the Primary Admin account first.",
          code: "NO_PRIMARY_ADMIN",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      username?: string;
      password?: string;
      email?: string;
      pin?: string;
    };

    const identifier = (
      sanitizeTextInput(body.username ?? body.email, 160) ?? ""
    ).toLowerCase();
    const password = sanitizeTextInput(body.password ?? body.pin, 128) ?? "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Admin username/email and password are required." },
        { status: 400 }
      );
    }

    const lockoutKey = `${ip}:${identifier}`;
    const lockout = checkAccountLockout("admin-login", lockoutKey);
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: `Admin sign-in temporarily locked due to failed attempts. Try again in ${lockout.retryAfterSeconds}s.`,
          retryAfterSeconds: lockout.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(lockout.retryAfterSeconds) },
        }
      );
    }

    // Strictly DB-backed authentication using salted scrypt passwordHash (never env variables)
    const admin = await prisma.adminCredential.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });

    const passwordMatches = Boolean(
      admin?.passwordHash && verifyPin(password, admin.passwordHash)
    );

    if (!admin || !passwordMatches) {
      const fail = recordFailedAttempt(
        "admin-login",
        lockoutKey,
        5,
        15 * 60 * 1000
      );
      if (fail.lockedNow) {
        return NextResponse.json(
          {
            error: `Too many failed admin attempts. Locked for ${fail.retryAfterSeconds}s.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(fail.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid admin credentials." },
        { status: 401 }
      );
    }

    if (!admin.isApproved) {
      return NextResponse.json(
        {
          error:
            "Your admin account is awaiting approval from the Primary Admin.",
        },
        { status: 403 }
      );
    }

    clearFailedAttempts("admin-login", lockoutKey);
    const token = signSessionToken({
      sub: admin.id,
      role: "admin",
      ver: admin.tokenVersion,
    });
    const response = NextResponse.json({
      ok: true,
      username: admin.username,
      isPrimary: admin.isPrimary,
    });
    setSessionCookie(response, ADMIN_COOKIE_NAME, token, request);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Admin sign-in failed." },
      { status: 500 }
    );
  }
}
