import Link from "next/link";
import { APP_NAME, APP_VERSION } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-[#e2e8f0] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-[#666666] sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
        </div>
      </div>
    </footer>
  );
}
