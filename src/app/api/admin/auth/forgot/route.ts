import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hashResetCode } from "@/lib/auth";
import { sendSecurityEmail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  escapeHtml,
  getClientIp,
  rateLimitExceededResponse,
  safeEqualStrings,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const ipRate = checkRateLimit("admin-forgot-ip", ip, 6, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many admin password reset requests."
    );
  }

  try {
    const body = (await request.json()) as { identifier?: string };
    const identifier = (sanitizeTextInput(body.identifier, 160) ?? "").toLowerCase();

    if (!identifier) {
      return NextResponse.json(
        { error: "Enter your Admin username or recovery email." },
        { status: 400 }
      );
    }

    const existing = await prisma.adminCredential.findUnique({
      where: { id: "primary" },
    });
    const expectedUsername = (
      existing?.username ||
      process.env.ADMIN_USERNAME ||
      "admin"
    )
      .trim()
      .toLowerCase();
    const adminRecoveryEmail = (process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    const matchesAdmin =
      safeEqualStrings(identifier, expectedUsername) ||
      (adminRecoveryEmail && safeEqualStrings(identifier, adminRecoveryEmail));

    // Never reveal admin identity on mismatch
    if (!matchesAdmin) {
      return NextResponse.json({
        ok: true,
        message:
          "If those admin details match our configuration, a 6-digit recovery code has been sent.",
      });
    }

    if (!adminRecoveryEmail) {
      return NextResponse.json(
        {
          error:
            "ADMIN_EMAIL is not configured on this server. Set ADMIN_EMAIL in Railway variables to enable Admin password recovery.",
        },
        { status: 503 }
      );
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.adminCredential.upsert({
      where: { id: "primary" },
      create: {
        id: "primary",
        username: expectedUsername,
        resetCodeHash: hashResetCode(resetCode),
        resetCodeExpiresAt: expiresAt,
      },
      update: {
        resetCodeHash: hashResetCode(resetCode),
        resetCodeExpiresAt: expiresAt,
      },
    });

    const delivery = await sendSecurityEmail({
      to: adminRecoveryEmail,
      subject: "Insiders247 Admin — Password Reset Code",
      text: `Admin recovery requested for username "${expectedUsername}".\n\nYour 6-digit reset code is: ${resetCode}\n\nThis code expires in 15 minutes.`,
      html: `<p>Admin password recovery requested for <strong>${escapeHtml(expectedUsername)}</strong>.</p><p>Your 6-digit recovery code is: <strong style="font-size:20px;letter-spacing:3px">${resetCode}</strong></p><p>This code expires in 15 minutes.</p>`,
    });

    if (delivery.delivered) {
      return NextResponse.json({
        ok: true,
        emailSent: true,
        provider: delivery.provider,
        message: "A 6-digit Admin recovery code has been sent to your configured recovery email.",
      });
    }

    const allowDevPreview =
      process.env.NODE_ENV !== "production" &&
      (request.nextUrl.hostname === "localhost" ||
        request.nextUrl.hostname === "127.0.0.1");

    return NextResponse.json({
      ok: true,
      emailSent: false,
      ...(allowDevPreview ? { devPreviewCode: resetCode } : {}),
      message: allowDevPreview
        ? "No email provider configured in local dev—use the preview recovery code below."
        : "Recovery code generated, but no email provider (RESEND_API_KEY, SMTP_HOST, or MAILPIT_API_URL) is configured on Railway.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to initiate admin password reset." },
      { status: 500 }
    );
  }
}
