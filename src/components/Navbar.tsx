"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Briefcase,
  Building2,
  PlusCircle,
  Search,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/jobs?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/jobs");
    }
  }

  const isJobsActive = pathname === "/" || pathname.startsWith("/jobs");
  const isCompaniesActive = pathname.startsWith("/companies");
  const isAdminActive = pathname.startsWith("/admin");

  return (
    <header className="sticky top-0 z-40 border-b border-[#e0dfdc] bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 group"
            aria-label="Insiders247 Home"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0a66c2] text-white font-extrabold text-sm tracking-tight shadow-xs group-hover:bg-[#004182] transition-colors">
              247
            </div>
            <div className="hidden sm:flex flex-col leading-none">
              <span className="text-[15px] font-bold tracking-tight text-[#191919]">
                Insiders<span className="text-[#0a66c2]">247</span>
              </span>
              <span className="text-[10px] font-medium text-[#666666]">
                Refer &amp; Earn Jobs
              </span>
            </div>
          </Link>

          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden md:block w-full max-w-sm"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search jobs, companies, skills..."
              className="h-9 w-full rounded-md border border-transparent bg-[#edf3f8] pl-9 pr-3 text-sm text-[#191919] placeholder:text-[#666666] focus:border-[#0a66c2] focus:bg-white focus:outline-none transition-colors"
            />
          </form>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/jobs"
            className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors ${
              isJobsActive
                ? "text-[#0a66c2] bg-[#edf3f8]"
                : "text-[#5e5e5e] hover:text-[#191919] hover:bg-[#f4f2ee]"
            }`}
          >
            <Briefcase className="h-4 w-4" />
            <span>Jobs</span>
          </Link>

          <Link
            href="/companies"
            className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors ${
              isCompaniesActive
                ? "text-[#0a66c2] bg-[#edf3f8]"
                : "text-[#5e5e5e] hover:text-[#191919] hover:bg-[#f4f2ee]"
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Companies</span>
          </Link>

          <Link
            href="/admin"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
              isAdminActive
                ? "bg-[#0a66c2] text-white border-[#0a66c2]"
                : "bg-white text-[#0a66c2] border-[#0a66c2] hover:bg-[#edf3f8]"
            }`}
          >
            <PlusCircle className="h-4 w-4" />
            <span className="hidden xs:inline sm:inline">Admin Portal</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
