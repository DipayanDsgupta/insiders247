import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { APP_NAME, SITE_DOMAIN, SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Terms of Service | ${APP_NAME}`,
  description: `Terms of Service, acceptable use, and partner routing disclosures for ${APP_NAME}.`,
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-10 shadow-2xs space-y-6">
        <div className="border-b border-[#e2e8f0] pb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
            <FileText className="h-3.5 w-3.5" />
            <span>Terms &amp; Conditions</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-[#0f172a]">
            Terms of Service
          </h1>
          <p className="mt-1 text-xs text-[#64748b]">
            Effective Date: December 27, 2026 • {APP_NAME} ({SITE_DOMAIN}) •
            Contact:{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-[#4f46e5] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing or creating an account on <strong>{SITE_DOMAIN}</strong>,
            you agree to these Terms of Service and our{" "}
            <Link href="/privacy" className="text-[#4f46e5] hover:underline">
              Privacy Policy
            </Link>
            . If you do not agree, please discontinue use of the Platform.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            2. Platform Role &amp; External Hiring Links
          </h2>
          <p>
            {APP_NAME} is an independent opportunity discovery and job-routing
            platform. We curate remote, freelance, AI evaluation, and specialist
            contract listings and direct you to the respective hiring
            company&rsquo;s or partner&rsquo;s official application portal.{" "}
            {APP_NAME} is not an employer, staffing agency of record, or payroll
            provider for listed roles, and cannot guarantee interview selection,
            compensation rates, or contract duration. Some outbound application
            links include partner attribution tracking at zero cost to applicants.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            3. User Responsibilities &amp; Acceptable Use
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Provide accurate account information and keep your personal PIN
              confidential.
            </li>
            <li>
              Do not attempt automated scraping, credential stuffing, rate-limit
              bypass, location spoofing, or unauthorized access to admin routes.
            </li>
            <li>
              Respect all intellectual property and eligibility terms stated on
              each destination employer&rsquo;s application page.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            4. Listing Accuracy &amp; Availability
          </h2>
          <p>
            Third-party roles may open, close, or adjust compensation without
            notice. We periodically reconcile listings and mark closed roles
            inactive, though real-time availability is governed by the destination
            portal. If you represent a listed company and wish to update or remove
            a listing, contact{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-[#4f46e5] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            5. Limitation of Liability
          </h2>
          <p>
            {APP_NAME} is provided on an &ldquo;as is&rdquo; and &ldquo;as
            available&rdquo; basis. To the fullest extent permitted by law,{" "}
            {APP_NAME} disclaims liability for indirect or consequential damages
            arising from third-party hiring decisions, external websites, or
            service interruptions.
          </p>
        </section>
      </div>
    </div>
  );
}
