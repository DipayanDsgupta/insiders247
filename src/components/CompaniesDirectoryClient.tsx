"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  MapPin,
  Search,
} from "lucide-react";
import { CompanyBanner } from "@/components/CompanyBanner";
import { CompanyLogo } from "@/components/CompanyLogo";
import type { CompanyWithCount } from "@/lib/types";

interface CompaniesDirectoryClientProps {
  companies: CompanyWithCount[];
}

export function CompaniesDirectoryClient({
  companies,
}: CompaniesDirectoryClientProps) {
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("All");

  const industries = useMemo(() => {
    const set = new Set<string>();
    for (const c of companies) {
      if (c.industry) set.add(c.industry);
    }
    return Array.from(set).sort();
  }, [companies]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
      if (industry !== "All" && c.industry !== industry) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.headquarters.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [companies, query, industry]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <section className="mb-5 rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
              <Building2 className="h-3.5 w-3.5" />
              Company Directory
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a]">
              Explore Companies &amp; Open Roles
            </h1>
            <p className="mt-1 text-sm text-[#5e5e5e]">
              Browse verified platforms, startups, and talent networks—view
              company overviews and all open freelance and remote roles.
            </p>
          </div>
          <div className="rounded-lg border border-[#e2e8f0] bg-[#faf9f7] px-4 py-3 text-center shrink-0">
            <div className="text-xl font-bold text-[#4f46e5]">
              {companies.length}
            </div>
            <div className="text-xs font-medium text-[#5e5e5e]">
              Partner Companies
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search companies by name, industry, or location..."
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white pl-9 pr-3 text-sm text-[#0f172a] placeholder:text-[#666666] focus:border-[#4f46e5] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              aria-label="Filter by industry"
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
            >
              <option value="All">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {companies.length === 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-12 text-center">
          <Building2 className="mx-auto h-10 w-10 text-[#4f46e5]" />
          <h2 className="mt-3 text-lg font-semibold text-[#0f172a]">
            No companies added yet
          </h2>
          <p className="mt-1 text-sm text-[#5e5e5e]">
            Partner companies and open roles will appear here soon.
          </p>
          <Link
            href="/jobs"
            className="mt-4 inline-flex items-center rounded-full bg-[#4f46e5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338ca]"
          >
            Explore Jobs
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-12 text-center">
          <Building2 className="mx-auto h-10 w-10 text-[#9ca3af]" />
          <h2 className="mt-3 text-lg font-semibold text-[#0f172a]">
            No companies match your search
          </h2>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setIndustry("All");
            }}
            className="mt-4 rounded-full bg-[#4f46e5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338ca]"
          >
            Show All Companies
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((company) => (
            <Link
              key={company.id}
              href={`/companies/${company.slug}`}
              className="group card-interactive flex flex-col overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-2xs hover:border-[#4f46e5] hover:shadow-md"
            >
              {/* Adaptive Company Brand Banner */}
              <CompanyBanner
                name={company.name}
                logoUrl={company.logoUrl}
                website={company.website}
                industry={company.industry}
                bannerUrl={company.bannerUrl}
                className="h-16"
              />

              <div className="relative z-10 flex flex-1 flex-col p-5 pt-0">
                <div className="-mt-8 flex items-end justify-between gap-2">
                  <CompanyLogo
                    name={company.name}
                    logoUrl={company.logoUrl}
                    size="lg"
                    className="z-10 ring-4 ring-white shadow-sm"
                  />
                  <span className="mt-9 inline-flex items-center gap-1 rounded-full bg-[#eef2ff] px-2.5 py-1 text-xs font-semibold text-[#4f46e5]">
                    <Briefcase className="h-3.5 w-3.5" />
                    {company._count.jobs}{" "}
                    {company._count.jobs === 1 ? "Open Role" : "Open Roles"}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <h2 className="text-lg font-bold text-[#0f172a] group-hover:text-[#4f46e5] transition-colors">
                    {company.name}
                  </h2>
                  {company.isVerified && (
                    <BadgeCheck className="h-4 w-4 shrink-0 text-[#4f46e5]" />
                  )}
                </div>

                <div className="mt-0.5 text-xs font-medium text-[#5e5e5e]">
                  {company.industry}
                </div>

                <div className="mt-1.5 flex items-center gap-1 text-xs text-[#666666]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{company.headquarters}</span>
                </div>

                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#4b5563]">
                  {company.description}
                </p>

                <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#e2e8f0] text-xs font-semibold text-[#4f46e5]">
                  <span>View Company &amp; Jobs</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
