import type { Metadata } from "next";
import Link from "next/link";
import { HelpCircle, KeyRound, Mail, ShieldAlert, Trash2 } from "lucide-react";
import { APP_NAME, SITE_DOMAIN, SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Support & Security Contact | ${APP_NAME}`,
  description: `Official support, privacy requests, listing takedowns, and security contact for ${APP_NAME} (${SUPPORT_EMAIL}).`,
};

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-10 shadow-2xs space-y-6">
        <div className="border-b border-[#e2e8f0] pb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Support &amp; Trust Center</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-[#0f172a]">
            Support &amp; Contact
          </h1>
          <p className="mt-1 text-sm text-[#5e5e5e]">
            Need help with your account, data privacy, or a job listing on{" "}
            <strong>{SITE_DOMAIN}</strong>? Reach our team directly.
          </p>
        </div>

        <div className="rounded-xl border border-[#c7d2fe] bg-gradient-to-br from-[#eef2ff] to-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#4f46e5]">
              Official Support &amp; Business Email
            </div>
            <div className="mt-1 text-lg font-bold text-[#0f172a]">
              {SUPPORT_EMAIL}
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              Typical response time: within 24–48 business hours.
            </p>
          </div>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Insiders247%20Support%20Request`}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#4f46e5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] transition-colors shrink-0"
          >
            <Mail className="h-4 w-4" />
            <span>Email Support</span>
          </a>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-xl border border-[#e2e8f0] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#0f172a]">
              <KeyRound className="h-4 w-4 text-[#4f46e5]" />
              <span>Forgot Your PIN?</span>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Use the{" "}
              <Link href="/login" className="font-semibold text-[#4f46e5] hover:underline">
                Forgot PIN
              </Link>{" "}
              tab on Sign In to receive a 6-digit recovery code at your
              registered email address.
            </p>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#0f172a]">
              <Trash2 className="h-4 w-4 text-[#4f46e5]" />
              <span>Data Deletion &amp; Privacy</span>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Delete your account immediately from{" "}
              <Link href="/settings" className="font-semibold text-[#4f46e5] hover:underline">
                Settings
              </Link>{" "}
              or review our{" "}
              <Link href="/privacy" className="font-semibold text-[#4f46e5] hover:underline">
                Privacy &amp; Data Protection Policy
              </Link>
              .
            </p>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] p-4 space-y-1.5 sm:col-span-2">
            <div className="flex items-center gap-2 font-bold text-[#0f172a]">
              <ShieldAlert className="h-4 w-4 text-[#4f46e5]" />
              <span>Employer Corrections &amp; Security Reporting</span>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Company representatives requesting listing updates or removals, or
              researchers reporting a security concern, please contact{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold text-[#4f46e5] hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>{" "}
              with the job URL and details.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
