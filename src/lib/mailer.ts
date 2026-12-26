import nodemailer from "nodemailer";

export interface SendSecurityEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface SendSecurityEmailResult {
  delivered: boolean;
  provider: "resend" | "brevo" | "smtp" | "mailpit" | "none";
}

/**
 * Unified transactional email helper for User PIN Resets & Admin Password Resets.
 * Priority:
 *  1. Resend HTTPS API (RESEND_API_KEY)
 *  2. Brevo HTTPS API (BREVO_API_KEY)
 *  3. Standard SMTP via nodemailer (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS)
 *  4. Railway Mailpit REST API / internal SMTP (MAILPIT_API_URL)
 */
export async function sendSecurityEmail(
  input: SendSecurityEmailInput
): Promise<SendSecurityEmailResult> {
  const fromRaw =
    process.env.EMAIL_FROM?.trim() || "Insiders247 <no-reply@insiders247.com>";

  // 1) Resend HTTP API
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromRaw,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      return { delivered: true, provider: "resend" };
    }
  }

  // 2) Brevo HTTP API
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  if (brevoKey) {
    const emailMatch = fromRaw.match(/<([^>]+)>/);
    const senderEmail = emailMatch ? emailMatch[1] : fromRaw;
    const senderName = emailMatch
      ? fromRaw.replace(/<[^>]+>/, "").trim() || "Insiders247"
      : "Insiders247";
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: input.to }],
        subject: input.subject,
        textContent: input.text,
        htmlContent: input.html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      return { delivered: true, provider: "brevo" };
    }
  }

  // 3) Standard SMTP (supports Gmail App Passwords, SendGrid/Postmark SMTP, or Railway internal SMTP)
  const smtpHost = process.env.SMTP_HOST?.trim();
  if (smtpHost) {
    const port = Number(process.env.SMTP_PORT || "587") || 587;
    const secure =
      process.env.SMTP_SECURE === "true" || port === 465;
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure,
      ...(user && pass ? { auth: { user, pass } } : {}),
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    await transporter.sendMail({
      from: fromRaw,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { delivered: true, provider: "smtp" };
  }

  // 4) Railway Mailpit HTTP Send API (e.g. http://mailpit.railway.internal:8025)
  const mailpitUrl = process.env.MAILPIT_API_URL?.trim().replace(/\/+$/, "");
  if (mailpitUrl) {
    const emailMatch = fromRaw.match(/<([^>]+)>/);
    const senderEmail = emailMatch ? emailMatch[1] : fromRaw;
    const senderName = emailMatch
      ? fromRaw.replace(/<[^>]+>/, "").trim() || "Insiders247"
      : "Insiders247";
    const res = await fetch(`${mailpitUrl}/api/v1/send`, {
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
      return { delivered: true, provider: "mailpit" };
    }
  }

  return { delivered: false, provider: "none" };
}
