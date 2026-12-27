import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { APP_NAME, SITE_DOMAIN, SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Privacy Policy & Data Protection | ${APP_NAME}`,
  description: `How ${APP_NAME} collects, hashes, protects, and lets you delete your personal account and location data.`,
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-10 shadow-2xs space-y-6">
        <div className="border-b border-[#e2e8f0] pb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Privacy &amp; Data Protection</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-[#0f172a]">
            Privacy Policy &amp; User Data Protection
          </h1>
          <p className="mt-1 text-xs text-[#64748b]">
            Effective Date: December 27, 2026 • Domain: {SITE_DOMAIN} • Data
            Protection Contact:{" "}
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
            1. Overview &amp; Commitment
          </h2>
          <p>
            {APP_NAME} (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;the
            Platform&rdquo;) operates a curated remote and freelance opportunity
            directory at <strong>https://{SITE_DOMAIN}</strong>. We follow data
            minimization and privacy-by-design principles aligned with GDPR, the
            India Digital Personal Data Protection (DPDP) Act, and CCPA standards.
            We never sell, rent, or broker your personal data to third-party
            advertisers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            2. Information We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account Details:</strong> Full name, email address, and your
              4–6 digit authentication PIN. Your PIN is{" "}
              <strong>never stored in plain text</strong>; it is hashed using{" "}
              <code>scrypt</code> with a unique per-user cryptographic salt.
            </li>
            <li>
              <strong>Session Location Data (Permission-Based):</strong> With your
              explicit browser/OS geolocation permission during Sign Up, Sign In,
              and session verification, we record approximate coordinates
              (latitude/longitude) and reverse-geocoded city, region, and country.
              This ensures regional job relevance and powers aggregated
              geographic analytics.
            </li>
            <li>
              <strong>Application &amp; Redirect Activity:</strong> When you click
              Apply on a job listing, we record the job reference, timestamp, and
              authenticated user ID (if signed in) to display your Applied Jobs
              history in your <Link href="/dashboard" className="text-[#4f46e5] hover:underline">Dashboard</Link>.
            </li>
            <li>
              <strong>Technical &amp; Abuse-Prevention Metadata:</strong>{" "}
              Standard HTTP request metadata (IP rate-limiting buckets in memory,
              user-agent strings, and strictly necessary session cookies) used to
              defend against brute-force logins and automated scraping.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            3. How We Protect Your Data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              All traffic over <strong>{SITE_DOMAIN}</strong> is encrypted in
              transit via TLS/HTTPS with HSTS enforcement.
            </li>
            <li>
              Authentication sessions use signed <code>httpOnly</code>,{" "}
              <code>SameSite=Lax</code>, <code>Secure</code> cookies with{" "}
              <code>tokenVersion</code> revocation — resetting your PIN or signing
              out immediately invalidates older tokens.
            </li>
            <li>
              Strict Content-Security-Policy (CSP),{" "}
              <code>X-Frame-Options: DENY</code>, same-origin CSRF verification,
              rate limiting, and 5-attempt account lockouts protect every account
              endpoint.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            4. Third-Party Partner Destinations
          </h2>
          <p>
            Clicking <strong>Apply</strong> redirects you to the hiring
            company&rsquo;s or partner platform&rsquo;s official application page.
            Once you leave {APP_NAME}, that external organization&rsquo;s privacy
            policy governs the resume, interview, and onboarding information you
            submit to them.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            5. Your Rights: Access, Update &amp; Instant Deletion
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Access &amp; Update:</strong> Review your profile, location,
              and job application history anytime in{" "}
              <Link href="/profile" className="text-[#4f46e5] hover:underline">
                Profile
              </Link>{" "}
              and{" "}
              <Link href="/dashboard" className="text-[#4f46e5] hover:underline">
                Dashboard
              </Link>
              .
            </li>
            <li>
              <strong>Self-Service Deletion:</strong> Permanently delete your
              account and personal profile directly in{" "}
              <Link href="/settings" className="text-[#4f46e5] hover:underline">
                Settings
              </Link>
              .
            </li>
            <li>
              <strong>Data Requests &amp; Support:</strong> For any GDPR/DPDP
              access, correction, or erasure request, email{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold text-[#4f46e5] hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
