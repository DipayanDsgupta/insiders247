import Link from "next/link";
import { APP_NAME, APP_VERSION } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-[#e0dfdc] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-[#666666] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#191919]">{APP_NAME}</span>
          <span>•</span>
          <span>Professional Freelance &amp; Referral Job Network</span>
          <span className="rounded-full bg-[#edf3f8] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0a66c2]">
            v{APP_VERSION}
          </span>
        </div>
        <div className="flex items-center gap-4 font-medium">
          <Link href="/jobs" className="hover:text-[#0a66c2] transition-colors">
            Browse Jobs
          </Link>
          <Link
            href="/companies"
            className="hover:text-[#0a66c2] transition-colors"
          >
            Companies
          </Link>
          <Link href="/admin" className="hover:text-[#0a66c2] transition-colors">
            Admin Portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
