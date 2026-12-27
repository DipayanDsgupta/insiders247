import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Cpu,
  Globe2,
  Layers,
  LineChart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { APP_NAME, SITE_DOMAIN, SUPPORT_EMAIL } from "@/lib/constants";
import { computeGlobalActivityTotal } from "@/lib/display-counts";
import { prisma } from "@/lib/prisma";
import { getAppliesDisplayConfig } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI Vision & Startup Roadmap",
  description: `How ${APP_NAME} uses AI role matching, automated candidate readiness scoring, and B2B talent intelligence to power the global frontier work economy.`,
};

export default async function VisionPage() {
  const [activeJobsList, companyCount, applicationCount, displayConfig] =
    await Promise.all([
      prisma.job.findMany({
        where: { isActive: true },
        select: { id: true, clickCount: true },
      }),
      prisma.company.count(),
      prisma.jobApplication.count(),
      getAppliesDisplayConfig(),
    ]);

  const activeJobs = activeJobsList.length;
  const globalActivityTotal = computeGlobalActivityTotal({
    realApplicationsCount: applicationCount,
    activeJobs: activeJobsList,
    config: displayConfig,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {/* Hero Pitch */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-8 shadow-2xs">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
          <Sparkles className="h-3.5 w-3.5" />
          Startup Vision &amp; AI Architecture
        </div>

        <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0f172a] max-w-3xl">
          AI-Native Talent Intelligence for Frontier Research &amp; Remote Work
        </h1>

        <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#475569] max-w-3xl">
          {APP_NAME} ({SITE_DOMAIN}) connects vetted domain specialists —
          engineers, researchers, designers, clinicians, attorneys, and analysts
          — with high-value remote contracts and AI training cohorts worldwide.
          By combining structured opportunity indexing with real-time LLM
          readiness coaching and semantic talent matching, we eliminate hiring
          noise for both specialists and enterprise labs.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 rounded-full bg-[#4f46e5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] transition-colors"
          >
            <span>Explore Live AI Job Board</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Partner%20%26%20Startup%20Inquiry%20-%20Insiders247`}
            className="inline-flex items-center gap-2 rounded-full border border-[#cbd5e1] bg-white px-5 py-2.5 text-sm font-semibold text-[#0f172a] hover:bg-[#f8fafc] transition-colors"
          >
            <span>Partner &amp; Grant Contact: {SUPPORT_EMAIL}</span>
          </a>
        </div>

        {/* Live Platform Traction */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5e5e5e]">
              <Briefcase className="h-4 w-4 text-[#4f46e5]" />
              Live Indexed Opportunities
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#0f172a]">
              {activeJobs}+
            </div>
            <div className="text-[11px] text-[#64748b]">
              Verified remote &amp; specialist roles across technical &amp;
              domain verticals
            </div>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5e5e5e]">
              <Building2 className="h-4 w-4 text-[#4f46e5]" />
              Hiring Organizations &amp; Labs
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#0f172a]">
              {companyCount}+
            </div>
            <div className="text-[11px] text-[#64748b]">
              Direct official application pipelines with automated freshness
              sync
            </div>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5e5e5e]">
              <Globe2 className="h-4 w-4 text-[#057642]" />
              Global Candidate Activity
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#0f172a]">
              {globalActivityTotal.toLocaleString()}+ Tracked Flows
            </div>
            <div className="text-[11px] text-[#64748b]">
              Geo-telemetry, role readiness analytics &amp; instant match triage
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0f172a]">
            <Layers className="h-4 w-4 text-[#4f46e5]" />
            The Market Bottleneck
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
            Frontier AI labs and remote-first companies need thousands of vetted
            domain experts for coding benchmarks, reinforcement learning,
            scientific reasoning, and multimodal evaluation (`$40–$200/hr`). Yet
            traditional job boards bury niche project specs inside unstructured
            listings, forcing labs to screen 90% mismatched applicants.
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0f172a]">
            <Bot className="h-4 w-4 text-[#4f46e5]" />
            Our AI-First Solution
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
            {APP_NAME} acts as an intelligent matching and readiness layer: our
            AI parses complex qualification rubrics, matches candidates using
            natural-language intent, scores domain readiness before they click
            Apply, and delivers higher-signal cohorts to hiring partners.
          </p>
        </div>
      </section>

      {/* Live AI Stack + Claude Roadmap */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-8 shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4f46e5]">
          <Cpu className="h-4 w-4" />
          Product Architecture &amp; Claude Roadmap
        </div>
        <h2 className="mt-1.5 text-2xl font-bold text-[#0f172a]">
          How We Build &amp; Scale with Frontier AI
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#c7d2fe] bg-[#eef2ff]/60 p-5">
            <div className="text-xs font-bold uppercase text-[#4f46e5]">
              Phase 1 — Live in Production Today
            </div>
            <ul className="mt-3 space-y-2.5 text-sm text-[#1e293b]">
              <li>
                <strong>Semantic AI Career Matcher:</strong> Translates plain
                English candidate profiles, hardware specs, and rate targets
                into ranked active opportunities.
              </li>
              <li>
                <strong>AI Role Copilot &amp; Interview Coach:</strong> Scores
                candidate-to-role fit, surfaces skill gaps, drafts tailored
                screening summaries, and generates domain interview prep.
              </li>
              <li>
                <strong>Automated Opportunity Normalization:</strong> Extracts
                structured compensation, workplace rules, skills, and expiration
                states across 350+ listings.
              </li>
              <li>
                <strong>Real-Time Geo &amp; Funnel Analytics:</strong> Tracks
                global talent supply hotspots, category velocity, and conversion
                health on PostgreSQL.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
            <div className="text-xs font-bold uppercase text-[#0f172a]">
              Phase 2 — Claude Startup Expansion Roadmap
            </div>
            <ul className="mt-3 space-y-2.5 text-sm text-[#334155]">
              <li>
                <strong>Claude Rubric Pre-Screening:</strong> Interactive
                Claude-powered pre-interviews calibrated to each lab&apos;s
                domain rubric (SWE, STEM, Law, Medicine, 3D/Creative).
              </li>
              <li>
                <strong>Multilingual Credential Normalization:</strong>{" "}
                Evaluate international degrees, portfolios, and regional domain
                expertise fairly across 150+ countries.
              </li>
              <li>
                <strong>Verified Shortlist API for Labs:</strong> Deliver
                pre-scored, assessment-ready talent packets directly to
                partner engineering &amp; recruiting teams.
              </li>
              <li>
                <strong>Automated Role Enrichment Pipelines:</strong>{" "}
                Continuously verify active openings and surface compensation
                benchmarks with zero stale listings.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Revenue Model */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-8 shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#057642]">
          <TrendingUp className="h-4 w-4" />
          Business &amp; Revenue Model
        </div>
        <h2 className="mt-1.5 text-2xl font-bold text-[#0f172a]">
          How {APP_NAME} Generates Sustainable Revenue
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e8f5ee] text-[#057642]">
              <LineChart className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#0f172a]">
              1. Performance Talent Placements
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              Partner hiring organizations pay per-hire and milestone placement
              bounties (`$200–$1,500+` per onboarded domain expert) when
              specialists matched on {APP_NAME} pass onboarding and begin active
              contracts. Zero upfront friction for candidates.
            </p>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5]">
              <Cpu className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#0f172a]">
              2. AI Vetting &amp; Matching SaaS
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              B2B subscription tiers for research labs and remote staffing teams
              to access pre-screened specialist cohorts, Claude-graded rubric
              summaries, and geo-filtered candidate supply telemetry.
            </p>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#0f172a]">
              3. Featured Cohorts &amp; Pro Prep
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              Sponsored priority distribution for urgent specialist hiring
              sprints alongside an optional Pro Career Copilot tier offering
              unlimited AI mock evaluations and portfolio scoring.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
