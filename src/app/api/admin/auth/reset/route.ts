import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  hashPin,
  hashResetCode,
  setSessionCookie,
  signSessionToken,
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
  const ipRate = checkRateLimit("admin-reset-ip", ip, 10, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many admin password reset attempts."
    );
  }

  try {
    const body = (await request.json()) as {
      identifier?: string;
      code?: string;
      newPassword?: string;
    };
    const identifier = (
      sanitizeTextInput(body.identifier, 160) ?? ""
    ).toLowerCase();
    const code = sanitizeTextInput(body.code, 16) ?? "";
    const newPassword = sanitizeTextInput(body.newPassword, 128) ?? "";

    if (!identifier) {
      return NextResponse.json(
        { error: "Admin username or email is required." },
        { status: 400 }
      );
    }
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

    const lockout = checkAccountLockout("admin-reset", identifier);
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

    const admin = await prisma.adminCredential.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });

    if (
      !admin ||
      !admin.resetCodeHash ||
      !admin.resetCodeExpiresAt ||
      admin.resetCodeExpiresAt.getTime() < Date.now()
    ) {
      recordFailedAttempt("admin-reset", identifier, 5, 15 * 60 * 1000);
      return NextResponse.json(
        { error: "Invalid or expired recovery code." },
        { status: 400 }
      );
    }

    const providedHash = Buffer.from(hashResetCode(code), "hex");
    const storedHash = Buffer.from(admin.resetCodeHash, "hex");
    if (
      providedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(providedHash, storedHash)
    ) {
      const fail = recordFailedAttempt(
        "admin-reset",
        identifier,
        5,
        15 * 60 * 1000
      );
      if (fail.lockedNow) {
        await prisma.adminCredential.update({
          where: { id: admin.id },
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

    clearFailedAttempts("admin-reset", identifier);

    const updated = await prisma.adminCredential.update({
      where: { id: admin.id },
      data: {
        passwordHash: hashPin(newPassword),
        tokenVersion: { increment: 1 },
        resetCodeHash: null,
        resetCodeExpiresAt: null,
      },
    });

    if (!updated.isApproved) {
      return NextResponse.json({
        ok: true,
        pendingApproval: true,
        message:
          "Password updated. Account still awaits Primary Admin approval before signing in.",
      });
    }

    const token = signSessionToken({
      sub: updated.id,
      role: "admin",
      ver: updated.tokenVersion,
    });
    const response = NextResponse.json({
      ok: true,
      username: updated.username,
      isPrimary: updated.isPrimary,
    });
    setSessionCookie(response, ADMIN_COOKIE_NAME, token, request);

    if (updated.email) {
      const adminUpdateTpl = buildSecurityUpdateEmail({
        recipientName: updated.username,
        subjectTitle: "Admin Password Reset Complete",
        heading: "Admin Password Updated",
        summary: `The administrator password for "${updated.username}" was successfully reset via recovery OTP.`,
        detailLines: [
          "Previous admin session cookies have been invalidated.",
        ],
        ctaLabel: "Open Admin Portal",
        ctaUrl: "https://insiders247.com/admin",
      });
      void sendSecurityEmail({
        to: updated.email,
        ...adminUpdateTpl,
      }).catch(() => {});
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to reset admin password." },
      { status: 500 }
    );
  }
}
