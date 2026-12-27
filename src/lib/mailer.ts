import nodemailer from "nodemailer";
import { SUPPORT_EMAIL } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export interface SendSecurityEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface SendSecurityEmailResult {
  delivered: boolean;
  provider: "resend" | "brevo" | "smtp" | "mailpit" | "none";
  isSandbox: boolean;
  errorDetail?: string;
}

export interface EmailConfigStatus {
  mode: "real" | "sandbox" | "none";
  activeProvider: "resend" | "brevo" | "smtp" | "mailpit" | "none";
  source: "database" | "environment" | "none";
  emailFrom: string;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean;
  smtpUser: string | null;
  hasResendKey: boolean;
  hasBrevoKey: boolean;
  hasSmtpPass: boolean;
}

interface ResolvedMailerConfig {
  source: "database" | "environment" | "none";
  preferredProvider: string;
  emailFrom: string;
  resendKey: string;
  brevoKey: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  mailpitUrl: string;
}

function isSandboxHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower.includes("mailpit") ||
    lower.includes("mailtrap") ||
    lower.includes("mailcatcher") ||
    lower.includes("localhost")
  );
}

async function resolveMailerConfig(): Promise<ResolvedMailerConfig> {
  let dbCfg: {
    emailProvider: string | null;
    emailFrom: string | null;
    resendApiKey: string | null;
    brevoApiKey: string | null;
    smtpHost: string | null;
    smtpPort: number | null;
    smtpSecure: boolean | null;
    smtpUser: string | null;
    smtpPass: string | null;
  } | null = null;

  try {
    dbCfg = await prisma.syncConfig.findUnique({
      where: { id: "default" },
      select: {
        emailProvider: true,
        emailFrom: true,
        resendApiKey: true,
        brevoApiKey: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUser: true,
        smtpPass: true,
      },
    });
  } catch {
    dbCfg = null;
  }

  const hasDbProvider = Boolean(
    dbCfg?.resendApiKey?.trim() ||
      dbCfg?.brevoApiKey?.trim() ||
      dbCfg?.smtpHost?.trim()
  );

  const resendKey =
    dbCfg?.resendApiKey?.trim() || process.env.RESEND_API_KEY?.trim() || "";
  const brevoKey =
    dbCfg?.brevoApiKey?.trim() || process.env.BREVO_API_KEY?.trim() || "";
  const smtpHost =
    dbCfg?.smtpHost?.trim() || process.env.SMTP_HOST?.trim() || "";
  const smtpPort =
    dbCfg?.smtpPort ?? (Number(process.env.SMTP_PORT || "587") || 587);
  const smtpSecure =
    dbCfg?.smtpSecure ?? (process.env.SMTP_SECURE === "true" || smtpPort === 465);
  const smtpUser =
    dbCfg?.smtpUser?.trim() || process.env.SMTP_USER?.trim() || "";
  const smtpPass =
    dbCfg?.smtpPass?.trim() || process.env.SMTP_PASS?.trim() || "";
  const mailpitUrl =
    process.env.MAILPIT_API_URL?.trim().replace(/\/+$/, "") || "";

  const emailFrom =
    dbCfg?.emailFrom?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    (smtpUser && smtpUser.includes("@")
      ? `Insiders247 <${smtpUser}>`
      : `Insiders247 <${SUPPORT_EMAIL}>`);

  const hasEnvProvider = Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      process.env.BREVO_API_KEY?.trim() ||
      process.env.SMTP_HOST?.trim() ||
      mailpitUrl
  );

  return {
    source: hasDbProvider ? "database" : hasEnvProvider ? "environment" : "none",
    preferredProvider: (dbCfg?.emailProvider || "").toLowerCase(),
    emailFrom,
    resendKey,
    brevoKey,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    mailpitUrl,
  };
}

export async function getEmailConfigStatus(): Promise<EmailConfigStatus> {
  const cfg = await resolveMailerConfig();
  let activeProvider: EmailConfigStatus["activeProvider"] = "none";
  let mode: EmailConfigStatus["mode"] = "none";

  const order =
    cfg.preferredProvider === "smtp"
      ? ["smtp", "resend", "brevo", "mailpit"]
      : cfg.preferredProvider === "brevo"
        ? ["brevo", "resend", "smtp", "mailpit"]
        : ["resend", "brevo", "smtp", "mailpit"];

  for (const p of order) {
    if (p === "resend" && cfg.resendKey) {
      activeProvider = "resend";
      mode = "real";
      break;
    }
    if (p === "brevo" && cfg.brevoKey) {
      activeProvider = "brevo";
      mode = "real";
      break;
    }
    if (p === "smtp" && cfg.smtpHost) {
      const sandbox = isSandboxHost(cfg.smtpHost);
      activeProvider = sandbox ? "mailpit" : "smtp";
      mode = sandbox ? "sandbox" : "real";
      break;
    }
    if (p === "mailpit" && cfg.mailpitUrl) {
      activeProvider = "mailpit";
      mode = "sandbox";
      break;
    }
  }

  return {
    mode,
    activeProvider,
    source: cfg.source,
    emailFrom: cfg.emailFrom,
    smtpHost: cfg.smtpHost || null,
    smtpPort: cfg.smtpHost ? cfg.smtpPort : null,
    smtpSecure: cfg.smtpSecure,
    smtpUser: cfg.smtpUser || null,
    hasResendKey: Boolean(cfg.resendKey),
    hasBrevoKey: Boolean(cfg.brevoKey),
    hasSmtpPass: Boolean(cfg.smtpPass),
  };
}

/**
 * Unified transactional email helper for User PIN Resets & Admin Password Resets.
 */
export async function sendSecurityEmail(
  input: SendSecurityEmailInput
): Promise<SendSecurityEmailResult> {
  const cfg = await resolveMailerConfig();
  const errors: string[] = [];

  const order =
    cfg.preferredProvider === "smtp"
      ? ["smtp", "resend", "brevo", "mailpit"]
      : cfg.preferredProvider === "brevo"
        ? ["brevo", "resend", "smtp", "mailpit"]
        : ["resend", "brevo", "smtp", "mailpit"];

  for (const provider of order) {
    if (provider === "resend" && cfg.resendKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfg.resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: cfg.emailFrom,
            reply_to: SUPPORT_EMAIL,
            to: [input.to],
            subject: input.subject,
            text: input.text,
            html: input.html,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (res.ok) {
          return { delivered: true, provider: "resend", isSandbox: false };
        }
        const errBody = await res.text().catch(() => "");
        errors.push(`Resend (${res.status}): ${errBody.slice(0, 180)}`);
      } catch (err) {
        errors.push(
          `Resend error: ${err instanceof Error ? err.message : "timeout"}`
        );
      }
    }

    if (provider === "brevo" && cfg.brevoKey) {
      try {
        const emailMatch = cfg.emailFrom.match(/<([^>]+)>/);
        const senderEmail = emailMatch ? emailMatch[1] : cfg.emailFrom;
        const senderName = emailMatch
          ? cfg.emailFrom.replace(/<[^>]+>/, "").trim() || "Insiders247"
          : "Insiders247";
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": cfg.brevoKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sender: { name: senderName, email: senderEmail },
            replyTo: { name: "Insiders247 Support", email: SUPPORT_EMAIL },
            to: [{ email: input.to }],
            subject: input.subject,
            textContent: input.text,
            htmlContent: input.html,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (res.ok) {
          return { delivered: true, provider: "brevo", isSandbox: false };
        }
        const errBody = await res.text().catch(() => "");
        errors.push(`Brevo (${res.status}): ${errBody.slice(0, 180)}`);
      } catch (err) {
        errors.push(
          `Brevo error: ${err instanceof Error ? err.message : "timeout"}`
        );
      }
    }

    if (provider === "smtp" && cfg.smtpHost) {
      const sandbox = isSandboxHost(cfg.smtpHost);
      try {
        const transporter = nodemailer.createTransport({
          host: cfg.smtpHost,
          port: cfg.smtpPort,
          secure: cfg.smtpSecure,
          ...(cfg.smtpUser && cfg.smtpPass
            ? { auth: { user: cfg.smtpUser, pass: cfg.smtpPass } }
            : {}),
          connectionTimeout: 8000,
          greetingTimeout: 8000,
          socketTimeout: 10000,
        });
        await transporter.sendMail({
          from: cfg.emailFrom,
          replyTo: SUPPORT_EMAIL,
          to: input.to,
          subject: input.subject,
          text: input.text,
          html: input.html,
        });
        return {
          delivered: true,
          provider: sandbox ? "mailpit" : "smtp",
          isSandbox: sandbox,
        };
      } catch (err) {
        errors.push(
          `SMTP (${cfg.smtpHost}:${cfg.smtpPort}) error: ${
            err instanceof Error ? err.message : "failed"
          }`
        );
      }
    }

    if (provider === "mailpit" && cfg.mailpitUrl) {
      try {
        const emailMatch = cfg.emailFrom.match(/<([^>]+)>/);
        const senderEmail = emailMatch ? emailMatch[1] : cfg.emailFrom;
        const senderName = emailMatch
          ? cfg.emailFrom.replace(/<[^>]+>/, "").trim() || "Insiders247"
          : "Insiders247";
        const res = await fetch(`${cfg.mailpitUrl}/api/v1/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            From: { Email: senderEmail, Name: senderName },
            To: [{ Email: input.to }],
            Subject: input.subject,
            Text: input.text,
            HTML: input.html,
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          return { delivered: true, provider: "mailpit", isSandbox: true };
        }
      } catch (err) {
        errors.push(
          `Mailpit error: ${err instanceof Error ? err.message : "failed"}`
        );
      }
    }
  }

  return {
    delivered: false,
    provider: "none",
    isSandbox: false,
    errorDetail: errors.join(" | ") || "No outbound email provider configured.",
  };
}
