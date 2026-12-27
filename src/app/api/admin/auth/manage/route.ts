import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  getCurrentAdmin,
  hashPin,
  requirePrimaryAdminApi,
  setSessionCookie,
  signSessionToken,
  verifyPin,
} from "@/lib/auth";
import { getAiConfigStatus, testAiConnection } from "@/lib/ai";
import {
  buildSecurityUpdateEmail,
  buildTestDeliveryEmail,
} from "@/lib/email-templates";
import { getEmailConfigStatus, sendSecurityEmail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import { sanitizeTextInput, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  const current = await getCurrentAdmin();
  if (!current) {
    return NextResponse.json(
      { error: "Admin authentication required." },
      { status: 401 }
    );
  }

  const [syncConfig, emailStatus, aiStatus, admins] = await Promise.all([
    prisma.syncConfig.findUnique({
      where: { id: "default" },
      select: { allowAdminRegistration: true },
    }),
    getEmailConfigStatus(),
    getAiConfigStatus(),
    current.isPrimary
      ? prisma.adminCredential.findMany({
          select: {
            id: true,
            username: true,
            email: true,
            isPrimary: true,
            isApproved: true,
            createdAt: true,
          },
          orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        })
      : Promise.resolve([
          {
            id: current.id,
            username: current.username,
            email: current.email,
            isPrimary: current.isPrimary,
            isApproved: current.isApproved,
            createdAt: new Date(),
          },
        ]),
  ]);

  return NextResponse.json({
    currentAdmin: current,
    allowAdminRegistration: Boolean(syncConfig?.allowAdminRegistration),
    emailStatus,
    aiStatus,
    admins: admins.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const current = await getCurrentAdmin();
  if (!current) {
    return NextResponse.json(
      { error: "Admin authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      action?:
        | "toggle-registration"
        | "set-approval"
        | "change-password"
        | "save-email"
        | "save-ai";
      allowAdminRegistration?: boolean;
      targetAdminId?: string;
      isApproved?: boolean;
      currentPassword?: string;
      newPassword?: string;
      emailProvider?: string;
      emailFrom?: string;
      resendApiKey?: string;
      brevoApiKey?: string;
      smtpHost?: string;
      smtpPort?: number;
      smtpSecure?: boolean;
      smtpUser?: string;
      smtpPass?: string;
      aiProvider?: string;
      geminiApiKey?: string;
      groqApiKey?: string;
      openrouterApiKey?: string;
      anthropicApiKey?: string;
    };

    if (body.action === "change-password") {
      const curPass = sanitizeTextInput(body.currentPassword, 128) ?? "";
      const nextPass = sanitizeTextInput(body.newPassword, 128) ?? "";
      if (nextPass.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }
      const record = await prisma.adminCredential.findUnique({
        where: { id: current.id },
      });
      if (
        !record?.passwordHash ||
        !verifyPin(curPass, record.passwordHash)
      ) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      const updated = await prisma.adminCredential.update({
        where: { id: current.id },
        data: {
          passwordHash: hashPin(nextPass),
          tokenVersion: { increment: 1 },
        },
      });
      const token = signSessionToken({
        sub: updated.id,
        role: "admin",
        ver: updated.tokenVersion,
      });
      const res = NextResponse.json({
        ok: true,
        message: "Admin password updated securely in database.",
      });
      setSessionCookie(res, ADMIN_COOKIE_NAME, token, request);
      if (updated.email) {
        const pwTpl = buildSecurityUpdateEmail({
          recipientName: updated.username,
          subjectTitle: "Admin Password Updated",
          heading: "Admin Password Changed",
          summary: `Your administrator password for "${updated.username}" was changed from the Admin Portal.`,
          detailLines: [
            "Previous admin session tokens were automatically rotated.",
          ],
          ctaLabel: "Open Admin Portal",
          ctaUrl: "https://insiders247.com/admin",
        });
        void sendSecurityEmail({
          to: updated.email,
          ...pwTpl,
        }).catch(() => {});
      }
      return res;
    }

    // All remaining controls require Primary Admin permission
    const { errorResponse } = await requirePrimaryAdminApi();
    if (errorResponse) return errorResponse;

    if (body.action === "toggle-registration") {
      const nextAllowed = Boolean(body.allowAdminRegistration);
      await prisma.syncConfig.upsert({
        where: { id: "default" },
        create: { id: "default", allowAdminRegistration: nextAllowed },
        update: { allowAdminRegistration: nextAllowed },
      });
      return NextResponse.json({
        ok: true,
        allowAdminRegistration: nextAllowed,
      });
    }

    if (body.action === "set-approval") {
      const targetId = body.targetAdminId?.trim() ?? "";
      if (!targetId) {
        return NextResponse.json(
          { error: "Target admin ID is required." },
          { status: 400 }
        );
      }
      const target = await prisma.adminCredential.findUnique({
        where: { id: targetId },
      });
      if (!target || target.isPrimary) {
        return NextResponse.json(
          { error: "Cannot change approval on the Primary Admin." },
          { status: 400 }
        );
      }
      const updated = await prisma.adminCredential.update({
        where: { id: targetId },
        data: {
          isApproved: Boolean(body.isApproved),
          ...(!body.isApproved ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: {
          id: true,
          username: true,
          email: true,
          isPrimary: true,
          isApproved: true,
          createdAt: true,
        },
      });
      return NextResponse.json({
        ok: true,
        admin: { ...updated, createdAt: updated.createdAt.toISOString() },
      });
    }

    if (body.action === "save-email") {
      const existing = await prisma.syncConfig.findUnique({
        where: { id: "default" },
      });

      const emailProvider =
        sanitizeTextInput(body.emailProvider, 30)?.toLowerCase() ?? null;
      const emailFrom = sanitizeTextInput(body.emailFrom, 160) ?? null;
      const resendApiKey =
        body.resendApiKey !== undefined
          ? sanitizeTextInput(body.resendApiKey, 200)
          : existing?.resendApiKey ?? null;
      const brevoApiKey =
        body.brevoApiKey !== undefined
          ? sanitizeTextInput(body.brevoApiKey, 200)
          : existing?.brevoApiKey ?? null;
      const smtpHost =
        body.smtpHost !== undefined
          ? sanitizeTextInput(body.smtpHost, 160)
          : existing?.smtpHost ?? null;
      const smtpPort =
        body.smtpPort !== undefined
          ? Number(body.smtpPort) || 587
          : existing?.smtpPort ?? null;
      const smtpSecure =
        body.smtpSecure !== undefined
          ? Boolean(body.smtpSecure)
          : existing?.smtpSecure ?? null;
      const smtpUser =
        body.smtpUser !== undefined
          ? sanitizeTextInput(body.smtpUser, 160)
          : existing?.smtpUser ?? null;
      const smtpPass =
        body.smtpPass !== undefined && body.smtpPass.trim() !== ""
          ? body.smtpPass.trim().slice(0, 200)
          : existing?.smtpPass ?? null;

      await prisma.syncConfig.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          emailProvider,
          emailFrom,
          resendApiKey,
          brevoApiKey,
          smtpHost,
          smtpPort,
          smtpSecure,
          smtpUser,
          smtpPass,
        },
        update: {
          emailProvider,
          emailFrom,
          resendApiKey,
          brevoApiKey,
          smtpHost,
          smtpPort,
          smtpSecure,
          smtpUser,
          smtpPass,
        },
      });

      const emailStatus = await getEmailConfigStatus();
      return NextResponse.json({
        ok: true,
        emailStatus,
        message: "Outbound email settings saved.",
      });
    }

    if (body.action === "save-ai") {
      if (!current.isPrimary) {
        return NextResponse.json(
          { error: "Only the Primary Admin can change AI settings." },
          { status: 403 }
        );
      }

      const existing = await prisma.syncConfig.findUnique({
        where: { id: "default" },
      });

      const aiProvider =
        sanitizeTextInput(body.aiProvider, 30)?.toLowerCase() ?? null;
      const geminiApiKey =
        body.geminiApiKey !== undefined && body.geminiApiKey.trim() !== ""
          ? body.geminiApiKey.trim().slice(0, 240)
          : existing?.geminiApiKey ?? null;
      const groqApiKey =
        body.groqApiKey !== undefined && body.groqApiKey.trim() !== ""
          ? body.groqApiKey.trim().slice(0, 240)
          : existing?.groqApiKey ?? null;
      const openrouterApiKey =
        body.openrouterApiKey !== undefined &&
        body.openrouterApiKey.trim() !== ""
          ? body.openrouterApiKey.trim().slice(0, 240)
          : existing?.openrouterApiKey ?? null;
      const anthropicApiKey =
        body.anthropicApiKey !== undefined &&
        body.anthropicApiKey.trim() !== ""
          ? body.anthropicApiKey.trim().slice(0, 240)
          : existing?.anthropicApiKey ?? null;

      await prisma.syncConfig.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          aiProvider,
          geminiApiKey,
          groqApiKey,
          openrouterApiKey,
          anthropicApiKey,
        },
        update: {
          aiProvider,
          geminiApiKey,
          groqApiKey,
          openrouterApiKey,
          anthropicApiKey,
        },
      });

      const aiStatus = await getAiConfigStatus();
      return NextResponse.json({
        ok: true,
        aiStatus,
        message: "AI engine configuration saved.",
      });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Failed to update admin settings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const { admin, errorResponse } = await requirePrimaryAdminApi();
  if (errorResponse || !admin) return errorResponse!;

  try {
    const body = (await request.json()) as {
      action?: "create-admin" | "test-email" | "test-ai";
      username?: string;
      email?: string;
      password?: string;
      toEmail?: string;
    };

    if (body.action === "test-ai") {
      const testRes = await testAiConnection();
      if (!testRes.ok) {
        return NextResponse.json(
          {
            ok: false,
            error:
              testRes.errorDetail ||
              "AI provider test failed. Check your API key.",
          },
          { status: 502 }
        );
      }
      return NextResponse.json({
        ok: true,
        provider: testRes.provider,
        model: testRes.model,
        message: `Connected to ${testRes.provider.toUpperCase()} (${testRes.model}) in ${testRes.latencyMs}ms: "${testRes.reply}"`,
      });
    }

    if (body.action === "test-email") {
      const to =
        sanitizeTextInput(body.toEmail, 160)?.toLowerCase() ||
        admin.email ||
        "";
      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return NextResponse.json(
          { error: "Enter a valid recipient email address." },
          { status: 400 }
        );
      }

      const testTpl = buildTestDeliveryEmail({ recipientEmail: to });
      const result = await sendSecurityEmail({
        to,
        ...testTpl,
      });

      if (!result.delivered) {
        return NextResponse.json(
          {
            ok: false,
            error:
              result.errorDetail ||
              "Could not send email. Check your Resend, Brevo, or SMTP credentials.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        provider: result.provider,
        isSandbox: result.isSandbox,
        message: result.isSandbox
          ? `Captured in ${result.provider} sandbox only (will not reach Gmail/Outlook). Configure Resend, Brevo, or Gmail SMTP for real inbox delivery.`
          : `Test email sent cleanly via ${result.provider} to ${to}! Check your inbox (or spam folder).`,
      });
    }

    if (body.action === "create-admin") {
      const username = (
        sanitizeTextInput(body.username, 60) ?? ""
      ).toLowerCase();
      const email = (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();
      const password = sanitizeTextInput(body.password, 128) ?? "";

      if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
        return NextResponse.json(
          { error: "Invalid username (3–40 letters/numbers/._-)." },
          { status: 400 }
        );
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { error: "Valid email is required." },
          { status: 400 }
        );
      }
      if (password.length < 8) {
        return NextResponse.json(
          { error: "Password must be at least 8 characters." },
          { status: 400 }
        );
      }

      const dup = await prisma.adminCredential.findFirst({
        where: { OR: [{ username }, { email }] },
      });
      if (dup) {
        return NextResponse.json(
          { error: "Username or email already exists." },
          { status: 409 }
        );
      }

      const created = await prisma.adminCredential.create({
        data: {
          username,
          email,
          passwordHash: hashPin(password),
          isPrimary: false,
          isApproved: true,
        },
        select: {
          id: true,
          username: true,
          email: true,
          isPrimary: true,
          isApproved: true,
          createdAt: true,
        },
      });

      return NextResponse.json(
        {
          ok: true,
          admin: { ...created, createdAt: created.createdAt.toISOString() },
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Request failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const { errorResponse } = await requirePrimaryAdminApi();
  if (errorResponse) return errorResponse;

  const targetId = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!targetId) {
    return NextResponse.json({ error: "Missing admin ID." }, { status: 400 });
  }

  const target = await prisma.adminCredential.findUnique({
    where: { id: targetId },
  });
  if (!target || target.isPrimary) {
    return NextResponse.json(
      { error: "Cannot delete the Primary Admin." },
      { status: 400 }
    );
  }

  await prisma.adminCredential.delete({ where: { id: targetId } });
  return NextResponse.json({ ok: true });
}
