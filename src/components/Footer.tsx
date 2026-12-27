import Link from "next/link";
import { APP_NAME, APP_VERSION, SUPPORT_EMAIL } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-[#e2e8f0] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-[#666666] md:flex-row md:items-center md:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#0f172a]">{APP_NAME}</span>
          <span>•</span>
          <span>Professional Freelance &amp; Remote Job Network</span>
          <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#4f46e5]">
            v{APP_VERSION}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-medium">
          <Link href="/jobs" className="hover:text-[#4f46e5] transition-colors">
            Jobs
          </Link>
          <Link
            href="/companies"
            className="hover:text-[#4f46e5] transition-colors"
          >
            Companies
          </Link>
          <Link href="/vision" className="hover:text-[#4f46e5] transition-colors">
            AI Vision
          </Link>
          <Link href="/support" className="hover:text-[#4f46e5] transition-colors">
            Support
          </Link>
          <Link href="/privacy" className="hover:text-[#4f46e5] transition-colors">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-[#4f46e5] transition-colors">
            Terms
          </Link>
          <Link href="/cookies" className="hover:text-[#4f46e5] transition-colors">
            Cookies
          </Link>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-[#4f46e5] hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  );
}
