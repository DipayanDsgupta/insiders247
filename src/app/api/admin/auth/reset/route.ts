import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  hashPin,
  hashResetCode,
  setSessionCookie,
  signSessionToken,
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
  const ipRate = checkRateLimit("admin-reset-ip", ip, 10, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many admin password reset attempts."
    );
  }

  try {
    const body = (await request.json()) as {
      code?: string;
      newPassword?: string;
    };
    const code = sanitizeTextInput(body.code, 16) ?? "";
    const newPassword = sanitizeTextInput(body.newPassword, 128) ?? "";

    if (!code || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Enter the 6-digit recovery code." },
        { status: 400 }
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New admin password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const lockout = checkAccountLockout("admin-reset", "primary");
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: `Admin password reset locked due to repeated invalid codes. Try again in ${lockout.retryAfterSeconds}s.`,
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

    if (
      !cred ||
      !cred.resetCodeHash ||
      !cred.resetCodeExpiresAt ||
      cred.resetCodeExpiresAt.getTime() < Date.now()
    ) {
      recordFailedAttempt("admin-reset", "primary", 5, 15 * 60 * 1000);
      return NextResponse.json(
        { error: "Invalid or expired recovery code." },
        { status: 400 }
      );
    }

    const providedHash = Buffer.from(hashResetCode(code), "hex");
    const storedHash = Buffer.from(cred.resetCodeHash, "hex");
    if (
      providedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(providedHash, storedHash)
    ) {
      const fail = recordFailedAttempt(
        "admin-reset",
        "primary",
        5,
        15 * 60 * 1000
      );
      if (fail.lockedNow) {
        await prisma.adminCredential.update({
          where: { id: "primary" },
          data: { resetCodeHash: null, resetCodeExpiresAt: null },
        });
        return NextResponse.json(
          { error: "Too many invalid codes. Request a new recovery code." },
          {
            status: 429,
            headers: { "Retry-After": String(fail.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid or expired recovery code." },
        { status: 400 }
      );
    }

    clearFailedAttempts("admin-reset", "primary");

    const updated = await prisma.adminCredential.update({
      where: { id: "primary" },
      data: {
        passwordHash: hashPin(newPassword),
        tokenVersion: { increment: 1 },
        resetCodeHash: null,
        resetCodeExpiresAt: null,
      },
    });

    const token = signSessionToken({
      sub: updated.username,
      role: "admin",
      ver: updated.tokenVersion,
    });
    const response = NextResponse.json({
      ok: true,
      username: updated.username,
    });
    setSessionCookie(response, ADMIN_COOKIE_NAME, token, request);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to reset admin password." },
      { status: 500 }
    );
  }
}
