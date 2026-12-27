import type { Metadata } from "next";
import { Cookie } from "lucide-react";
import { APP_NAME, SITE_DOMAIN, SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Cookie & Session Policy | ${APP_NAME}`,
  description: `Details on strictly necessary authentication cookies and browser storage used by ${APP_NAME}.`,
};

export default function CookiesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-10 shadow-2xs space-y-6">
        <div className="border-b border-[#e2e8f0] pb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
            <Cookie className="h-3.5 w-3.5" />
            <span>Cookie &amp; Storage Notice</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-[#0f172a]">
            Cookie &amp; Local Storage Policy
          </h1>
          <p className="mt-1 text-xs text-[#64748b]">
            Last Updated: December 27, 2026 • {SITE_DOMAIN} • Questions:{" "}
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
            1. Zero Third-Party Advertising Cookies
          </h2>
          <p>
            {APP_NAME} uses{" "}
            <strong>zero third-party advertising cookies, ad-retargeting pixels, or data-broker trackers</strong>
            . Cookies and browser storage are strictly limited to authentication
            security, theme preference, and location session gating.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            2. Cookies &amp; Browser Storage We Use
          </h2>
          <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#0f172a] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Purpose</th>
                  <th className="px-4 py-2.5">Retention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                <tr>
                  <td className="px-4 py-2.5 font-mono">insiders_user_session</td>
                  <td className="px-4 py-2.5">Strictly Necessary (httpOnly Cookie)</td>
                  <td className="px-4 py-2.5">Keeps your authenticated user session secure</td>
                  <td className="px-4 py-2.5">14 days or Logout / PIN reset</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">insiders_admin_session</td>
                  <td className="px-4 py-2.5">Strictly Necessary (httpOnly Cookie)</td>
                  <td className="px-4 py-2.5">Secures Admin Portal access</td>
                  <td className="px-4 py-2.5">14 days or Logout / Password reset</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">insiders247_session_loc</td>
                  <td className="px-4 py-2.5">sessionStorage</td>
                  <td className="px-4 py-2.5">Remembers OS location verification for the open tab</td>
                  <td className="px-4 py-2.5">Until tab closes</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">insiders247_theme</td>
                  <td className="px-4 py-2.5">localStorage</td>
                  <td className="px-4 py-2.5">Stores Light / Dark theme preference</td>
                  <td className="px-4 py-2.5">Persistent until cleared</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#334155]">
          <h2 className="text-base font-bold text-[#0f172a]">
            3. Managing Cookies &amp; Permissions
          </h2>
          <p>
            You can clear site cookies or revoke OS geolocation access anytime in
            your browser settings. Please note that strictly necessary session
            cookies and location verification are required to sign in and maintain
            an active account session.
          </p>
        </section>
      </div>
    </div>
  );
}
