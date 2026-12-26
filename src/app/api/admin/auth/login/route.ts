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
  safeEqualStrings,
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
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      email?: string;
      pin?: string;
    };

    const username = (
      sanitizeTextInput(body.username ?? body.email, 120) ?? ""
    ).toLowerCase();
    const password = sanitizeTextInput(body.password ?? body.pin, 128) ?? "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Admin username and password are required." },
        { status: 400 }
      );
    }

    const lockoutKey = `${ip}:${username}`;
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

    const cred = await prisma.adminCredential.findUnique({
      where: { id: "primary" },
    });
    const expectedUsername = (
      cred?.username ||
      process.env.ADMIN_USERNAME ||
      process.env.ADMIN_EMAIL ||
      "admin"
    )
      .trim()
      .toLowerCase();
    const configuredSecret = (
      process.env.ADMIN_PASSWORD ||
      process.env.ADMIN_PIN ||
      ""
    ).trim();

    if (
      process.env.NODE_ENV === "production" &&
      !configuredSecret &&
      !cred?.passwordHash
    ) {
      return NextResponse.json(
        { error: "Admin credentials are not configured on this server." },
        { status: 503 }
      );
    }

    const expectedPassword = configuredSecret || "admin@2470";
    const passwordMatches = cred?.passwordHash
      ? verifyPin(password, cred.passwordHash)
      : safeEqualStrings(password, expectedPassword);

    if (
      !safeEqualStrings(username, expectedUsername) ||
      !passwordMatches
    ) {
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
        { error: "Invalid admin username or password." },
        { status: 401 }
      );
    }

    clearFailedAttempts("admin-login", lockoutKey);
    const token = signSessionToken({
      sub: expectedUsername,
      role: "admin",
      ver: cred?.tokenVersion ?? 0,
    });
    const response = NextResponse.json({
      ok: true,
      username: expectedUsername,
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
