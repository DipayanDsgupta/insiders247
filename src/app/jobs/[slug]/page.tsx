import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  Clock,
  ExternalLink,
  Globe,
  Languages,
  MapPin,
  MousePointerClick,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { RichDescription } from "@/components/RichDescription";
import { prisma } from "@/lib/prisma";
import { formatRelativeTime, parseSkills } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const job = await prisma.job.findUnique({
    where: { slug },
    include: { company: true },
  });

  if (!job) {
    return { title: "Job Not Found" };
  }

  return {
    title: `${job.title} at ${job.company.name}`,
    description: job.summary,
  };
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const job = await prisma.job.findUnique({
    where: { slug },
    include: {
      company: {
        include: {
          jobs: {
            where: { isActive: true, NOT: { slug } },
            orderBy: { createdAt: "desc" },
            take: 4,
          },
        },
      },
    },
  });

  if (!job || !job.isActive) {
    notFound();
  }

  const skills = parseSkills(job.skillsJson);

  let hostLabel = "Partner Platform";
  try {
    hostLabel = new URL(job.referralUrl).hostname.replace(/^www\./, "");
  } catch {
    // ignore malformed URL
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center gap-2 text-xs text-[#5e5e5e]">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1 font-semibold text-[#0a66c2] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Jobs
        </Link>
        <span>/</span>
        <Link
          href={`/companies/${job.company.slug}`}
          className="hover:text-[#0a66c2] hover:underline"
        >
          {job.company.name}
        </Link>
        <span>/</span>
        <span className="truncate text-[#191919] font-medium">{job.title}</span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Main Job Card */}
        <article className="lg:col-span-8 rounded-xl border border-[#e0dfdc] bg-white p-6 shadow-2xs">
          <div className="flex items-start gap-4">
            <Link href={`/companies/${job.company.slug}`}>
              <CompanyLogo
                name={job.company.name}
                logoUrl={job.company.logoUrl}
                size="xl"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                href={`/companies/${job.company.slug}`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#191919] hover:text-[#0a66c2] hover:underline"
              >
                {job.company.name}
                {job.company.isVerified && (
                  <BadgeCheck className="h-4 w-4 text-[#0a66c2]" />
                )}
              </Link>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#191919]">
                {job.title}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#5e5e5e]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {job.location}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  Posted {formatRelativeTime(job.createdAt)}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <MousePointerClick className="h-4 w-4" />
                  {job.clickCount} referral redirects
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edf3f8] px-3 py-1 text-xs font-semibold text-[#0a66c2]">
              <Briefcase className="h-3.5 w-3.5" />
              {job.jobType}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f2ee] px-3 py-1 text-xs font-semibold text-[#333333]">
              <Globe className="h-3.5 w-3.5" />
              {job.workplaceType}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f2ee] px-3 py-1 text-xs font-semibold text-[#333333]">
              <Languages className="h-3.5 w-3.5" />
              {job.languages}
            </span>
            {job.compensation && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f5ee] px-3 py-1 text-xs font-bold text-[#057642]">
                <Wallet className="h-3.5 w-3.5" />
                {job.compensation}
              </span>
            )}
          </div>

          <div className="mt-5 rounded-xl border border-[#b7e4c7] bg-[#f1faf5] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#057642] mt-0.5" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-[#057642]">
                    Verified Referral Link Attached
                  </div>
                  <p className="mt-0.5 text-xs sm:text-sm text-[#1b4332]">
                    {job.referralReward ||
                      "Applying from Insiders247 automatically redirects you with active referral attribution."}
                  </p>
                </div>
              </div>
              <a
                href={`/go/${job.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0a66c2] px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#004182] transition-colors"
              >
                <span>Apply Now ({hostLabel})</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-[#eceae6] bg-[#faf9f7] p-4 text-sm font-medium text-[#191919]">
            {job.summary}
          </div>

          <div className="mt-6">
            <RichDescription content={job.description} />
          </div>

          {skills.length > 0 && (
            <div className="mt-6 border-t border-[#eceae6] pt-5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[#5e5e5e]">
                Required &amp; Preferred Skills
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-[#e0dfdc] bg-[#faf9f7] px-3 py-1 text-xs font-medium text-[#333333]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </article>

        {/* Right Sidebar: LinkedIn-style Company Card & More Roles */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-3">
              <CompanyLogo
                name={job.company.name}
                logoUrl={job.company.logoUrl}
                size="lg"
              />
              <div>
                <h2 className="text-base font-bold text-[#191919]">
                  {job.company.name}
                </h2>
                <p className="text-xs text-[#5e5e5e]">{job.company.industry}</p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#4b5563]">
              {job.company.description}
            </p>

            {job.company.referralInfo && (
              <div className="mt-3 rounded-lg bg-[#f1faf5] border border-[#d8f3dc] p-3 text-xs text-[#1b4332]">
                <strong className="block font-semibold text-[#057642]">
                  Referral Program Info
                </strong>
                {job.company.referralInfo}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <Link
                href={`/companies/${job.company.slug}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#0a66c2] px-4 py-2 text-xs font-semibold text-[#0a66c2] hover:bg-[#edf3f8] transition-colors"
              >
                <Building2 className="h-3.5 w-3.5" />
                Visit Company Profile
              </Link>
            </div>
          </div>

          {job.company.jobs.length > 0 && (
            <div className="rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-[#191919]">
                More jobs at {job.company.name}
              </h3>
              <div className="mt-3 space-y-3">
                {job.company.jobs.map((other) => (
                  <Link
                    key={other.id}
                    href={`/jobs/${other.slug}`}
                    className="block rounded-lg border border-[#eceae6] p-3 hover:border-[#0a66c2] hover:bg-[#f8fbff] transition-colors"
                  >
                    <div className="text-sm font-semibold text-[#0a66c2]">
                      {other.title}
                    </div>
                    <div className="mt-1 text-xs text-[#5e5e5e]">
                      {other.workplaceType} • {other.location}
                      {other.compensation ? ` • ${other.compensation}` : ""}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
