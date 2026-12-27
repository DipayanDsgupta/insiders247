import { APP_NAME, SITE_DOMAIN, SUPPORT_EMAIL } from "@/lib/constants";
import { escapeHtml } from "@/lib/security";

interface EmailLayoutOptions {
  preheader: string;
  badgeText: string;
  heading: string;
  greeting: string;
  bodyHtml: string;
  highlightCode?: string;
  highlightCaption?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  securityNote?: string;
}

const SITE_BASE = `https://${SITE_DOMAIN}`;

function renderStandardEmailHtml(options: EmailLayoutOptions): string {
  const safeHeading = escapeHtml(options.heading);
  const safeBadge = escapeHtml(options.badgeText);
  const safeGreeting = escapeHtml(options.greeting);
  const safePreheader = escapeHtml(options.preheader);

  const codeBlock = options.highlightCode
    ? `
      <div style="margin:24px 0;padding:20px;border-radius:12px;background-color:#eef2ff;border:1px solid #c7d2fe;text-align:center;">
        <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#4f46e5;line-height:1.2;">
          ${escapeHtml(options.highlightCode)}
        </div>
        ${
          options.highlightCaption
            ? `<div style="margin-top:8px;font-size:12px;font-weight:600;color:#475569;">${escapeHtml(options.highlightCaption)}</div>`
            : ""
        }
      </div>
    `
    : "";

  const ctaBlock =
    options.ctaLabel && options.ctaUrl
      ? `
      <div style="margin:24px 0 8px 0;">
        <a href="${escapeHtml(options.ctaUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background-color:#4f46e5;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
          ${escapeHtml(options.ctaLabel)}
        </a>
      </div>
    `
      : "";

  const securityBlock = options.securityNote
    ? `
      <div style="margin-top:20px;padding:12px 14px;border-radius:8px;background-color:#f8fafc;border:1px solid #e2e8f0;font-size:12px;line-height:1.5;color:#475569;">
        ${escapeHtml(options.securityNote)}
      </div>
    `
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${safeHeading}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${safePreheader}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:20px 28px;border-bottom:1px solid #e2e8f0;background-color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:8px;background-color:#4f46e5;color:#ffffff;font-weight:800;font-size:13px;vertical-align:middle;">247</span>
                    <span style="margin-left:8px;font-size:16px;font-weight:800;color:#0f172a;vertical-align:middle;">Insiders<span style="color:#4f46e5;">247</span></span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#eef2ff;color:#4f46e5;font-size:11px;font-weight:700;">
                      ${safeBadge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:21px;font-weight:800;line-height:1.3;color:#0f172a;">
                ${safeHeading}
              </h1>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
                ${safeGreeting}
              </p>
              <div style="font-size:14px;line-height:1.6;color:#334155;">
                ${options.bodyHtml}
              </div>
              ${codeBlock}
              ${ctaBlock}
              ${securityBlock}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.5;color:#64748b;">
              <div style="font-weight:700;color:#0f172a;">${escapeHtml(APP_NAME)} • Remote &amp; Freelance Career Network</div>
              <div style="margin-top:4px;">
                Need help? Contact <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#4f46e5;text-decoration:none;font-weight:600;">${escapeHtml(SUPPORT_EMAIL)}</a>
              </div>
              <div style="margin-top:6px;">
                <a href="${SITE_BASE}/jobs" style="color:#64748b;text-decoration:underline;">Browse Jobs</a> &nbsp;•&nbsp;
                <a href="${SITE_BASE}/support" style="color:#64748b;text-decoration:underline;">Support</a> &nbsp;•&nbsp;
                <a href="${SITE_BASE}/privacy" style="color:#64748b;text-decoration:underline;">Privacy Policy</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmail(input: {
  name: string;
  email: string;
  locationLabel?: string | null;
}) {
  const safeName = escapeHtml(input.name);
  const safeEmail = escapeHtml(input.email);
  const locText = input.locationLabel
    ? ` (${escapeHtml(input.locationLabel)})`
    : "";

  const subject = `Welcome to ${APP_NAME} — Your Account is Ready`;
  const html = renderStandardEmailHtml({
    preheader: `Welcome to ${APP_NAME}! Explore curated remote & specialist opportunities.`,
    badgeText: "Welcome",
    heading: "Welcome to Insiders247",
    greeting: `Hi ${input.name},`,
    bodyHtml: `
      <p style="margin:0 0 12px 0;">
        Your <strong>${APP_NAME}</strong> account (<span style="color:#4f46e5;">${safeEmail}</span>${locText}) has been created cleanly. You now have full access to curated remote roles, AI Role Copilot readiness coaching, and your personal application dashboard.
      </p>
      <p style="margin:0;">
        Use our <strong>AI Career Matcher</strong> on the home page to find roles tailored to your skills, or save your profile preferences anytime from Settings.
      </p>
    `,
    ctaLabel: "Explore Active Opportunities",
    ctaUrl: `${SITE_BASE}/jobs`,
    securityNote: `Keep your 4–6 digit PIN private. If you did not register ${safeName} with this email, reach out immediately to ${SUPPORT_EMAIL}.`,
  });

  const text = [
    `Hi ${input.name},`,
    "",
    `Welcome to ${APP_NAME}! Your account (${input.email}) is active.`,
    `Browse opportunities anytime at ${SITE_BASE}/jobs`,
    "",
    `Support: ${SUPPORT_EMAIL}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildPinResetOtpEmail(input: {
  name: string;
  code: string;
  expiresMinutes?: number;
}) {
  const mins = input.expiresMinutes ?? 15;
  const subject = `${APP_NAME} — Your 6-Digit PIN Reset Code`;
  const html = renderStandardEmailHtml({
    preheader: `Your ${APP_NAME} PIN reset verification code is ${input.code}.`,
    badgeText: "Security OTP",
    heading: "Reset Your Account PIN",
    greeting: `Hi ${input.name},`,
    bodyHtml: `<p style="margin:0;">We received a request to reset your ${APP_NAME} sign-in PIN. Enter the 6-digit verification code below to set a new PIN:</p>`,
    highlightCode: input.code,
    highlightCaption: `Expires in ${mins} minutes • Single use only`,
    ctaLabel: "Complete PIN Reset",
    ctaUrl: `${SITE_BASE}/login`,
    securityNote: `Never share this code with anyone. ${APP_NAME} staff will never ask for your PIN or OTP. If you did not request this reset, you can safely ignore this message.`,
  });

  const text = [
    `Hi ${input.name},`,
    "",
    `Your ${APP_NAME} 6-digit PIN reset code is: ${input.code}`,
    `This code expires in ${mins} minutes.`,
    "",
    `If you did not request this reset, you can ignore this email or contact ${SUPPORT_EMAIL}.`,
  ].join("\n");

  return { subject, html, text };
}

export function buildAdminResetOtpEmail(input: {
  username: string;
  code: string;
  expiresMinutes?: number;
}) {
  const mins = input.expiresMinutes ?? 15;
  const subject = `${APP_NAME} Admin — Password Recovery Code`;
  const html = renderStandardEmailHtml({
    preheader: `Admin password recovery OTP for ${input.username}.`,
    badgeText: "Admin Security",
    heading: "Admin Password Recovery Code",
    greeting: `Admin recovery requested for "${input.username}",`,
    bodyHtml: `<p style="margin:0;">Use this one-time 6-digit verification code on the Admin Login recovery form to set a new administrator password:</p>`,
    highlightCode: input.code,
    highlightCaption: `Valid for ${mins} minutes • Invalidates old admin sessions`,
    ctaLabel: "Open Admin Recovery",
    ctaUrl: `${SITE_BASE}/admin/login`,
    securityNote:
      "If you did not initiate this administrator password recovery, review your Admin Access settings immediately and rotate credentials.",
  });

  const text = [
    `Admin recovery requested for "${input.username}".`,
    "",
    `Your 6-digit recovery code is: ${input.code}`,
    `Valid for ${mins} minutes.`,
    "",
    `Admin Login: ${SITE_BASE}/admin/login`,
  ].join("\n");

  return { subject, html, text };
}

export function buildSecurityUpdateEmail(input: {
  recipientName: string;
  subjectTitle: string;
  heading: string;
  summary: string;
  detailLines?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  const detailsHtml =
    input.detailLines && input.detailLines.length > 0
      ? `<ul style="margin:14px 0 0 0;padding-left:18px;color:#334155;">${input.detailLines
          .map((line) => `<li style="margin-bottom:6px;">${escapeHtml(line)}</li>`)
          .join("")}</ul>`
      : "";

  const subject = `${APP_NAME} — ${input.subjectTitle}`;
  const html = renderStandardEmailHtml({
    preheader: input.summary,
    badgeText: "Account Update",
    heading: input.heading,
    greeting: `Hi ${input.recipientName},`,
    bodyHtml: `<p style="margin:0;">${escapeHtml(input.summary)}</p>${detailsHtml}`,
    ctaLabel: input.ctaLabel ?? "Review Your Account",
    ctaUrl: input.ctaUrl ?? `${SITE_BASE}/settings`,
    securityNote: `If you did not authorize this change, contact ${SUPPORT_EMAIL} right away.`,
  });

  const text = [
    `Hi ${input.recipientName},`,
    "",
    input.summary,
    ...(input.detailLines ?? []).map((l) => `- ${l}`),
    "",
    `Manage account: ${input.ctaUrl ?? `${SITE_BASE}/settings`}`,
    `Support: ${SUPPORT_EMAIL}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildTestDeliveryEmail(input: { recipientEmail: string }) {
  const subject = `${APP_NAME} — Outbound Email & Templates Verified`;
  const html = renderStandardEmailHtml({
    preheader: `Test email confirming ${SUPPORT_EMAIL} delivery on ${SITE_DOMAIN}.`,
    badgeText: "Delivery Verified",
    heading: "Transactional Email Active",
    greeting: `Hello (${input.recipientEmail}),`,
    bodyHtml: `
      <p style="margin:0 0 10px 0;">
        Your outbound email integration on <strong>${SITE_DOMAIN}</strong> is active and delivering cleanly from <strong>${escapeHtml(SUPPORT_EMAIL)}</strong>.
      </p>
      <p style="margin:0;">
        All user Welcome emails, 6-digit PIN Reset OTPs, Admin Recovery codes, and Security Update alerts now use this verified template layout.
      </p>
    `,
    ctaLabel: "Return to Admin Portal",
    ctaUrl: `${SITE_BASE}/admin`,
    securityNote:
      "Verified via Insiders247 Admin Email Diagnostics.",
  });

  const text = [
    `Success! Your Insiders247 outbound email service on ${SITE_DOMAIN} is verified and delivering from ${SUPPORT_EMAIL}.`,
    "",
    `Admin Portal: ${SITE_BASE}/admin`,
  ].join("\n");

  return { subject, html, text };
}
