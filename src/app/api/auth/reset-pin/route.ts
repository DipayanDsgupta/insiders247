import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  hashPin,
  hashResetCode,
  setSessionCookie,
  signSessionToken,
  USER_COOKIE_NAME,
} from "@/lib/auth";
import { buildSecurityUpdateEmail } from "@/lib/email-templates";
import { sendSecurityEmail } from "@/lib/mailer";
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
  const ipRate = checkRateLimit("reset-pin-ip", ip, 12, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many PIN reset attempts from your network."
    );
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      code?: string;
      newPin?: string;
    };

    const email = (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();
    const code = sanitizeTextInput(body.code, 16) ?? "";
    const newPin = sanitizeTextInput(body.newPin, 12) ?? "";

    if (!email || !code) {
      return NextResponse.json(
        { error: "Email and 6-digit reset code are required." },
        { status: 400 }
      );
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      return NextResponse.json(
        { error: "New PIN must be 4 to 6 digits." },
        { status: 400 }
      );
    }

    const lockout = checkAccountLockout("reset-pin", email);
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: `Reset temporarily locked due to repeated invalid codes. Try again in ${lockout.retryAfterSeconds}s.`,
          retryAfterSeconds: lockout.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(lockout.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (
      !user ||
      !user.resetCodeHash ||
      !user.resetCodeExpiresAt ||
      user.resetCodeExpiresAt.getTime() < Date.now()
    ) {
      recordFailedAttempt("reset-pin", email, 5, 15 * 60 * 1000);
      return NextResponse.json(
        { error: "Invalid or expired reset code." },
        { status: 400 }
      );
    }

    const providedHash = Buffer.from(hashResetCode(code), "hex");
    const storedHash = Buffer.from(user.resetCodeHash, "hex");
    if (
      providedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(providedHash, storedHash)
    ) {
      const fail = recordFailedAttempt("reset-pin", email, 5, 15 * 60 * 1000);
      if (fail.lockedNow) {
        // Invalidate the current reset code immediately after 5 wrong guesses
        await prisma.user.update({
          where: { id: user.id },
          data: { resetCodeHash: null, resetCodeExpiresAt: null },
        });
        return NextResponse.json(
          { error: "Too many invalid codes. Please request a new reset code." },
          {
            status: 429,
            headers: { "Retry-After": String(fail.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid or expired reset code." },
        { status: 400 }
      );
    }

    clearFailedAttempts("reset-pin", email);

    // Increment tokenVersion so any older stolen user session cookies become invalid
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        pinHash: hashPin(newPin),
        tokenVersion: { increment: 1 },
        resetCodeHash: null,
        resetCodeExpiresAt: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        tokenVersion: true,
        locationLabel: true,
      },
    });

    const token = signSessionToken({
      sub: updatedUser.id,
      role: "user",
      ver: updatedUser.tokenVersion,
    });
    const response = NextResponse.json({
      ok: true,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        locationLabel: updatedUser.locationLabel,
      },
    });
    setSessionCookie(response, USER_COOKIE_NAME, token, request);

    const updateTpl = buildSecurityUpdateEmail({
      recipientName: updatedUser.name,
      subjectTitle: "Your PIN Was Reset",
      heading: "Your Sign-In PIN Was Updated",
      summary:
        "Your Insiders247 account PIN was successfully reset using your 6-digit verification code.",
      detailLines: [
        "All older active sessions have been signed out for security.",
        "If you did not perform this reset, contact support immediately.",
      ],
      ctaLabel: "Open Your Dashboard",
      ctaUrl: "https://insiders247.com/dashboard",
    });
    void sendSecurityEmail({
      to: updatedUser.email,
      ...updateTpl,
    }).catch(() => {});

    return response;
  } catch {
    return NextResponse.json({ error: "PIN reset failed." }, { status: 500 });
  }
}
