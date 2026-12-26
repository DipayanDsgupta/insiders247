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
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const ipRate = checkRateLimit("forgot-pin-ip", ip, 8, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many PIN reset requests from your network."
    );
  }

  try {
    const body = (await request.json()) as { email?: string };
    const email = (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const emailRate = checkRateLimit(
      "forgot-pin-email",
      email,
      4,
      15 * 60 * 1000
    );
    if (!emailRate.allowed) {
      return rateLimitExceededResponse(
        emailRate,
        "Please wait before requesting another reset code for this email."
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({
        ok: true,
        message:
          "If an account exists for that email, a 6-digit PIN reset code has been generated.",
      });
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetCodeHash: hashResetCode(resetCode),
        resetCodeExpiresAt: expiresAt,
      },
    });

    const delivery = await sendSecurityEmail({
      to: user.email,
      subject: "Insiders247 — Your PIN Reset Code",
      text: `Hi ${user.name},\n\nYour 6-digit PIN reset code is: ${resetCode}\n\nThis code expires in 15 minutes.`,
      html: `<p>Hi ${escapeHtml(user.name)},</p><p>Your 6-digit PIN reset code is: <strong style="font-size:20px;letter-spacing:3px">${resetCode}</strong></p><p>This code expires in 15 minutes. If you did not request this, ignore this email.</p>`,
    });

    if (delivery.delivered && !delivery.isSandbox) {
      return NextResponse.json({
        ok: true,
        emailSent: true,
        provider: delivery.provider,
        message: "A 6-digit PIN reset code has been sent to your email inbox.",
      });
    }

    if (delivery.delivered && delivery.isSandbox) {
      return NextResponse.json({
        ok: true,
        emailSent: false,
        provider: delivery.provider,
        message:
          "Email delivery is currently set to a staging sandbox (not a real inbox). Ask the Admin to configure Resend, Brevo, or Gmail SMTP in Admin → Admins & Email.",
      });
    }

    // Never expose dev preview codes in production, even if Host header is spoofed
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
              "No email provider configured in local dev—use the preview reset code shown below.",
          }
        : {
            error:
              delivery.errorDetail ||
              "Password/PIN reset email could not be sent because no outbound email service is configured yet.",
          },
      { status: allowDevPreview ? 200 : 503 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to start PIN reset." },
      { status: 500 }
    );
  }
}
