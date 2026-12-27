"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Filter,
  Globe,
  Languages,
  MapPin,
  MousePointerClick,
  Search,
  Sparkles,
  Wallet,
  Wand2,
  X,
} from "lucide-react";
import { AiCareerMatcher } from "@/components/AiCareerMatcher";
import { AiJobCoach } from "@/components/AiJobCoach";
import { ApplyJobButton } from "@/components/ApplyJobButton";
import { CompanyLogo } from "@/components/CompanyLogo";
import { RichDescription } from "@/components/RichDescription";
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  WORKPLACE_TYPES,
} from "@/lib/constants";
import type { CompanyWithCount, JobWithCompany } from "@/lib/types";
import {
  formatRelativeTime,
  formatSummaryPreview,
  isSummaryRedundant,
  parseSkills,
} from "@/lib/utils";

interface JobBoardClientProps {
  initialJobs: JobWithCompany[];
  companies: CompanyWithCount[];
  initialQuery?: string;
  initialCategory?: string;
  initialCompanySlug?: string;
  initialJobSlug?: string;
  showHero?: boolean;
}

const MOBILE_PAGE_SIZE = 15;

export function JobBoardClient({
  initialJobs,
  companies,
  initialQuery = "",
  initialCategory = "All",
  initialCompanySlug = "All",
  initialJobSlug,
  showHero = true,
}: JobBoardClientProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [workplace, setWorkplace] = useState("All");
  const [jobType, setJobType] = useState("All");
  const [companySlug, setCompanySlug] = useState(initialCompanySlug);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [aiMatcherOpen, setAiMatcherOpen] = useState(false);
  const [mobilePage, setMobilePage] = useState(1);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const syncViewport = () => setIsMobileViewport(mq.matches);
    syncViewport();
    mq.addEventListener("change", syncViewport);
    return () => mq.removeEventListener("change", syncViewport);
  }, []);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialJobs.filter((job) => {
      if (category !== "All" && job.category !== category) return false;
      if (workplace !== "All" && job.workplaceType !== workplace) return false;
      if (jobType !== "All" && job.jobType !== jobType) return false;
      if (companySlug !== "All" && job.company.slug !== companySlug) return false;
      if (!q) return true;

      const skills = parseSkills(job.skillsJson).join(" ").toLowerCase();
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.name.toLowerCase().includes(q) ||
        job.summary.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.languages.toLowerCase().includes(q) ||
        skills.includes(q)
      );
    });
  }, [initialJobs, query, category, workplace, jobType, companySlug]);

  const [selectedJobId, setSelectedJobId] = useState<string | null>(() => {
    if (initialJobSlug) {
      const match = initialJobs.find((j) => j.slug === initialJobSlug);
      if (match) return match.id;
    }
    return initialJobs[0]?.id ?? null;
  });

  const totalMobilePages = Math.max(
    1,
    Math.ceil(filteredJobs.length / MOBILE_PAGE_SIZE)
  );
  const safeMobilePage = Math.min(mobilePage, totalMobilePages);

  const visibleFeedJobs = useMemo(() => {
    if (!isMobileViewport) return filteredJobs;
    const start = (safeMobilePage - 1) * MOBILE_PAGE_SIZE;
    return filteredJobs.slice(start, start + MOBILE_PAGE_SIZE);
  }, [filteredJobs, isMobileViewport, safeMobilePage]);

  const activeJob = useMemo(() => {
    if (filteredJobs.length === 0) return null;
    return (
      filteredJobs.find((j) => j.id === selectedJobId) ?? filteredJobs[0]
    );
  }, [filteredJobs, selectedJobId]);

  const hasActiveFilters =
    query.trim() !== "" ||
    category !== "All" ||
    workplace !== "All" ||
    jobType !== "All" ||
    companySlug !== "All";

  function clearFilters() {
    setQuery("");
    setCategory("All");
    setWorkplace("All");
    setJobType("All");
    setCompanySlug("All");
    setMobilePage(1);
  }

  function changeMobilePage(nextPage: number) {
    const clamped = Math.min(totalMobilePages, Math.max(1, nextPage));
    setMobilePage(clamped);
    setMobileDetailOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openJobSelection(jobId: string) {
    setSelectedJobId(jobId);
    setMobileDetailOpen(true);
    if (isMobileViewport) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleCopyJobLink(slug: string) {
    const url = `${window.location.origin}/jobs/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      // Clipboard API unavailable in non-HTTPS contexts
    }
  }

  const activeCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of initialJobs) {
      counts.set(job.category, (counts.get(job.category) ?? 0) + 1);
    }
    return JOB_CATEGORIES.filter((c) => (counts.get(c) ?? 0) > 0);
  }, [initialJobs]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
      {showHero && (
        <section className="mb-5 rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
                <Sparkles className="h-3.5 w-3.5" />
                Verified Career &amp; Freelance Opportunities
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a]">
                Curated freelance &amp; remote roles across top companies
              </h1>
              <p className="mt-1.5 text-sm text-[#5e5e5e]">
                Explore flexible contracts, AI training projects, and global
                remote roles with direct official application links.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAiMatcherOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca] transition-colors shadow-2xs"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>
                    {aiMatcherOpen ? "Hide AI Role Matcher" : "Ask AI Role Matcher"}
                  </span>
                </button>
                <Link
                  href="/vision"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#cbd5e1] bg-white px-4 py-1.5 text-xs font-semibold text-[#0f172a] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#4f46e5]" />
                  <span>AI Vision &amp; Startup Roadmap</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
              <div className="rounded-lg border border-[#e2e8f0] bg-[#faf9f7] px-3.5 py-2.5 text-center">
                <div className="text-lg sm:text-xl font-bold text-[#4f46e5]">
                  {initialJobs.length}
                </div>
                <div className="text-[11px] font-medium text-[#5e5e5e]">
                  Active Roles
                </div>
              </div>
              <div className="rounded-lg border border-[#e2e8f0] bg-[#faf9f7] px-3.5 py-2.5 text-center">
                <div className="text-lg sm:text-xl font-bold text-[#0f172a]">
                  {companies.length}
                </div>
                <div className="text-[11px] font-medium text-[#5e5e5e]">
                  Companies
                </div>
              </div>
              <div className="rounded-lg border border-[#e2e8f0] bg-[#e8f5ee] px-3.5 py-2.5 text-center">
                <div className="text-lg sm:text-xl font-bold text-[#057642]">
                  100%
                </div>
                <div className="text-[11px] font-medium text-[#057642]">
                  Direct Apply
                </div>
              </div>
            </div>
          </div>

          {/* Quick Category Pills */}
          <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 thin-scrollbar">
            <button
              type="button"
              onClick={() => setCategory("All")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                category === "All"
                  ? "bg-[#4f46e5] text-white"
                  : "border border-[#e2e8f0] bg-white text-[#5e5e5e] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              }`}
            >
              All Roles ({initialJobs.length})
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  category === cat
                    ? "bg-[#4f46e5] text-white"
                    : "border border-[#e2e8f0] bg-white text-[#5e5e5e] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* AI Career Matcher */}
      <AiCareerMatcher
        isOpen={aiMatcherOpen}
        onClose={() => setAiMatcherOpen(false)}
        onSelectJobSlug={(slug) => {
          const match = initialJobs.find((j) => j.slug === slug);
          if (match) {
            setSelectedJobId(match.id);
            setMobileDetailOpen(true);
            setAiMatcherOpen(false);
          }
        }}
      />

      {/* Search & Filter Toolbar */}
      <section className="mb-4 rounded-xl border border-[#e2e8f0] bg-white p-3.5 sm:p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Title, skill, language, or company..."
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white pl-9 pr-3 text-sm text-[#0f172a] placeholder:text-[#666666] focus:border-[#4f46e5] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
            >
              <option value="All">All Categories</option>
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={companySlug}
              onChange={(e) => setCompanySlug(e.target.value)}
              aria-label="Filter by company"
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
            >
              <option value="All">All Companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} ({c._count.jobs})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value)}
              aria-label="Filter by job type"
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
            >
              <option value="All">All Job Types</option>
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <select
              value={workplace}
              onChange={(e) => setWorkplace(e.target.value)}
              aria-label="Filter by workplace"
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
            >
              <option value="All">Any Workplace</option>
              {WORKPLACE_TYPES.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                title="Clear filters"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#cbd5e1] px-2.5 text-xs font-semibold text-[#5e5e5e] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-[#666666]">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5" />
            Showing <strong className="text-[#0f172a]">{filteredJobs.length}</strong>{" "}
            {filteredJobs.length === 1 ? "opportunity" : "opportunities"}
          </span>
        </div>
      </section>

      {/* LinkedIn-Style Split Pane */}
      {initialJobs.length === 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-12 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-[#4f46e5]" />
          <h2 className="mt-3 text-lg font-semibold text-[#0f172a]">
            No opportunities posted yet
          </h2>
          <p className="mt-1 text-sm text-[#5e5e5e]">
            Fresh freelance and remote roles are being curated—check back soon or create a free account for updates.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/signup"
              className="inline-flex items-center rounded-full bg-[#4f46e5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338ca]"
            >
              Join Free with PIN
            </Link>
            <Link
              href="/companies"
              className="inline-flex items-center rounded-full border border-[#cbd5e1] px-5 py-2 text-sm font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              Browse Companies
            </Link>
          </div>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-12 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-[#9ca3af]" />
          <h2 className="mt-3 text-lg font-semibold text-[#0f172a]">
            No matching opportunities found
          </h2>
          <p className="mt-1 text-sm text-[#5e5e5e]">
            Try clearing your filters or search for a broader skill or company.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-full bg-[#4f46e5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338ca]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          {/* Left Column: Scrollable Feed on Desktop, 15/Page on Mobile */}
          <div
            className={`${
              mobileDetailOpen ? "hidden lg:block" : "block"
            } lg:col-span-5 space-y-2.5 lg:max-h-[calc(100vh-180px)] lg:overflow-y-auto lg:pr-1 thin-scrollbar`}
          >
            {visibleFeedJobs.map((job) => {
              const isSelected = activeJob?.id === job.id;
              return (
                <div
                  key={job.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openJobSelection(job.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openJobSelection(job.id);
                    }
                  }}
                  className={`card-interactive w-full cursor-pointer rounded-xl border bg-white p-4 text-left ${
                    isSelected
                      ? "border-[#4f46e5] border-l-4 shadow-sm bg-[#eef2ff]/60"
                      : "border-[#e2e8f0] hover:border-[#c7d2fe] hover:shadow-xs"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <CompanyLogo
                      name={job.company.name}
                      logoUrl={job.company.logoUrl}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[15px] font-semibold leading-snug text-[#4f46e5] line-clamp-2">
                          {job.title}
                        </h3>
                        {job.isFeatured && (
                          <span className="shrink-0 rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4f46e5]">
                            Featured
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center gap-1 text-sm font-medium text-[#0f172a]">
                        <span className="truncate">{job.company.name}</span>
                        {job.company.isVerified && (
                          <BadgeCheck className="h-4 w-4 shrink-0 text-[#4f46e5]" />
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5e5e5e]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#666666]" />
                          {job.location}
                        </span>
                        {job.workplaceType &&
                          job.workplaceType.trim().toLowerCase() !==
                            job.location.trim().toLowerCase() && (
                            <>
                              <span>•</span>
                              <span>{job.workplaceType}</span>
                            </>
                          )}
                        <span>•</span>
                        <span>{job.jobType}</span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {job.compensation && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#e8f5ee] px-2 py-0.5 text-xs font-semibold text-[#057642]">
                            <Wallet className="h-3 w-3" />
                            {job.compensation}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#f8fafc] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                          {job.category}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#666666]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatRelativeTime(job.createdAt)}
                        </span>
                        <div className="flex items-center gap-3">
                          <span>{job.clickCount} applies</span>
                          <Link
                            href={`/jobs/${job.slug}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-[#4f46e5] hover:underline lg:hidden"
                          >
                            Details →
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Mobile Pagination (max 15 jobs per page) */}
            {isMobileViewport && totalMobilePages > 1 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-xs lg:hidden">
                <button
                  type="button"
                  disabled={safeMobilePage <= 1}
                  onClick={() => changeMobilePage(safeMobilePage - 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#cbd5e1] px-3 py-1.5 font-semibold text-[#0f172a] hover:bg-[#f8fafc] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <div className="text-center font-medium text-[#475569]">
                  Page <strong className="text-[#0f172a]">{safeMobilePage}</strong>{" "}
                  of <strong className="text-[#0f172a]">{totalMobilePages}</strong>
                  <span className="block text-[10px] text-[#64748b]">
                    {(safeMobilePage - 1) * MOBILE_PAGE_SIZE + 1}–
                    {Math.min(
                      safeMobilePage * MOBILE_PAGE_SIZE,
                      filteredJobs.length
                    )}{" "}
                    of {filteredJobs.length} roles
                  </span>
                </div>
                <button
                  type="button"
                  disabled={safeMobilePage >= totalMobilePages}
                  onClick={() => changeMobilePage(safeMobilePage + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#4f46e5] bg-[#4f46e5] px-3 py-1.5 font-semibold text-white hover:bg-[#4338ca] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Sticky LinkedIn-style Job Detail Pane (Inline Flow on Mobile, No Dead Space) */}
          {activeJob && (
            <div
              className={`${
                mobileDetailOpen ? "block" : "hidden"
              } lg:block lg:col-span-7 lg:sticky lg:top-[72px]`}
            >
              {mobileDetailOpen && (
                <div className="sticky top-14 z-30 mb-3 flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white/95 px-3 py-2 backdrop-blur-xs shadow-2xs lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#cbd5e1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0f172a]"
                  >
                    ← Back to Jobs (Page {safeMobilePage})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    aria-label="Close job detail"
                    className="rounded-full bg-[#f8fafc] p-1.5 border border-[#cbd5e1] text-[#5e5e5e]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              <div
                key={activeJob.id}
                className="animate-page-enter rounded-xl border border-[#e2e8f0] bg-white p-4 sm:p-6 shadow-2xs lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto thin-scrollbar break-words"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <Link href={`/companies/${activeJob.company.slug}`}>
                      <CompanyLogo
                        name={activeJob.company.name}
                        logoUrl={activeJob.company.logoUrl}
                        size="lg"
                      />
                    </Link>
                    <div className="min-w-0">
                      <Link
                        href={`/companies/${activeJob.company.slug}`}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#0f172a] hover:text-[#4f46e5] hover:underline"
                      >
                        {activeJob.company.name}
                        {activeJob.company.isVerified && (
                          <BadgeCheck className="h-4 w-4 text-[#4f46e5]" />
                        )}
                      </Link>
                      <h2 className="mt-0.5 text-xl sm:text-2xl font-bold leading-tight text-[#0f172a]">
                        {activeJob.title}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#5e5e5e]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {activeJob.location}
                        </span>
                        <span>•</span>
                        <span>{formatRelativeTime(activeJob.createdAt)}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="h-4 w-4" />
                          {activeJob.clickCount} applicants
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Metadata Badges */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
                    <Briefcase className="h-3.5 w-3.5" />
                    {activeJob.jobType}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f8fafc] px-3 py-1 text-xs font-semibold text-[#333333]">
                    <Globe className="h-3.5 w-3.5" />
                    {activeJob.workplaceType}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f8fafc] px-3 py-1 text-xs font-semibold text-[#333333]">
                    <Languages className="h-3.5 w-3.5" />
                    {activeJob.languages}
                  </span>
                  {activeJob.compensation && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f5ee] px-3 py-1 text-xs font-bold text-[#057642]">
                      <Wallet className="h-3.5 w-3.5" />
                      {activeJob.compensation}
                    </span>
                  )}
                </div>

                {/* Primary CTAs */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-[#e2e8f0] pb-4">
                  <ApplyJobButton
                    jobSlug={activeJob.slug}
                    jobTitle={activeJob.title}
                    companyName={activeJob.company.name}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#4f46e5] px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#4338ca] transition-colors"
                  />

                  <Link
                    href={`/jobs/${activeJob.slug}`}
                    className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-2 text-xs sm:text-sm font-semibold text-[#4f46e5] hover:bg-[#eef2ff] transition-colors"
                  >
                    Open Full Page
                  </Link>

                  <Link
                    href={`/companies/${activeJob.company.slug}`}
                    className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-[#cbd5e1] px-4 py-2 text-xs sm:text-sm font-semibold text-[#333333] hover:bg-[#f8fafc] transition-colors"
                  >
                    <Building2 className="h-4 w-4" />
                    Company Page
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleCopyJobLink(activeJob.slug)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#cbd5e1] px-3.5 py-2 text-xs font-semibold text-[#5e5e5e] hover:bg-[#f8fafc] transition-colors sm:ml-auto"
                  >
                    {copiedSlug === activeJob.slug ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#057642]" />
                        <span className="text-[#057642]">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Share</span>
                      </>
                    )}
                  </button>
                </div>

                {/* AI Role Copilot */}
                <div className="mt-4">
                  <AiJobCoach
                    jobSlug={activeJob.slug}
                    jobTitle={activeJob.title}
                    companyName={activeJob.company.name}
                    compact={true}
                  />
                </div>

                {/* Summary & Full Description */}
                <div className="mt-5">
                  {!isSummaryRedundant(
                    activeJob.summary,
                    activeJob.description
                  ) && (
                    <div className="mb-4 rounded-lg bg-[#faf9f7] p-3.5 text-sm font-medium text-[#0f172a] border border-[#e2e8f0]">
                      {formatSummaryPreview(activeJob.summary)}
                    </div>
                  )}

                  <RichDescription content={activeJob.description} />

                  {parseSkills(activeJob.skillsJson).length > 0 && (
                    <div className="mt-6 border-t border-[#e2e8f0] pt-4">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#5e5e5e]">
                        Skills &amp; Qualifications
                      </h4>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {parseSkills(activeJob.skillsJson).map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-[#e2e8f0] bg-[#faf9f7] px-3 py-1 text-xs font-medium text-[#333333]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* LinkedIn-style Mini Company Card */}
                  <div className="mt-6 rounded-xl border border-[#e2e8f0] bg-[#faf9f7] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <CompanyLogo
                          name={activeJob.company.name}
                          logoUrl={activeJob.company.logoUrl}
                          size="md"
                        />
                        <div>
                          <div className="text-sm font-bold text-[#0f172a]">
                            About {activeJob.company.name}
                          </div>
                          <div className="text-xs text-[#5e5e5e]">
                            {activeJob.company.industry} •{" "}
                            {activeJob.company.headquarters}
                          </div>
                        </div>
                      </div>
                      <Link
                        href={`/companies/${activeJob.company.slug}`}
                        className="shrink-0 rounded-full border border-[#4f46e5] px-3 py-1 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
                      >
                        View Company
                      </Link>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#4b5563]">
                      {activeJob.company.description}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
