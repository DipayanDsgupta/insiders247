import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hashResetCode } from "@/lib/auth";
import { buildAdminResetOtpEmail } from "@/lib/email-templates";
import { sendSecurityEmail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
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
    const identifier = (
      sanitizeTextInput(body.identifier, 160) ?? ""
    ).toLowerCase();

    if (!identifier) {
      return NextResponse.json(
        { error: "Enter your Admin username or recovery email." },
        { status: 400 }
      );
    }

    const admin = await prisma.adminCredential.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });

    if (!admin || !admin.email) {
      return NextResponse.json({
        ok: true,
        message:
          "If a matching admin account with a recovery email exists, a 6-digit reset code has been sent.",
      });
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.adminCredential.update({
      where: { id: admin.id },
      data: {
        resetCodeHash: hashResetCode(resetCode),
        resetCodeExpiresAt: expiresAt,
      },
    });

    const adminEmailTpl = buildAdminResetOtpEmail({
      username: admin.username,
      code: resetCode,
      expiresMinutes: 15,
    });
    const delivery = await sendSecurityEmail({
      to: admin.email,
      ...adminEmailTpl,
    });

    if (delivery.delivered && !delivery.isSandbox) {
      return NextResponse.json({
        ok: true,
        emailSent: true,
        provider: delivery.provider,
        message:
          "A 6-digit recovery code has been sent to the admin's email inbox.",
      });
    }

    if (delivery.delivered && delivery.isSandbox) {
      return NextResponse.json({
        ok: true,
        emailSent: false,
        provider: delivery.provider,
        message:
          "Email delivery is currently using a Mailpit testing sandbox (not a real inbox). Ask the Primary Admin to configure Resend, Brevo, or Gmail SMTP in Admin → Admins & Email.",
      });
    }

    const allowDevPreview =
      process.env.NODE_ENV !== "production" &&
      (request.nextUrl.hostname === "localhost" ||
        request.nextUrl.hostname === "127.0.0.1");

    return NextResponse.json(
      allowDevPreview
        ? {
            ok: true,
            emailSent: false,
            devPreviewCode: resetCode,
            message:
              "No outbound email provider configured in local dev—use the preview code shown below.",
          }
        : {
            error:
              delivery.errorDetail ||
              "No real outbound email provider (Resend, Brevo, or SMTP) is configured. Configure one in Admin → Admins & Email or Railway Variables.",
          },
      { status: allowDevPreview ? 200 : 503 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to initiate admin password reset." },
      { status: 500 }
    );
  }
}
