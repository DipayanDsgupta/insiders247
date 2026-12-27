import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  Clock,
  Globe,
  Languages,
  MapPin,
  MousePointerClick,
  Wallet,
} from "lucide-react";
import { AiJobCoach } from "@/components/AiJobCoach";
import { ApplyJobButton } from "@/components/ApplyJobButton";
import { CompanyLogo } from "@/components/CompanyLogo";
import { RichDescription } from "@/components/RichDescription";
import { getCurrentUser } from "@/lib/auth";
import { computeDisplayedAppliesCount } from "@/lib/display-counts";
import { prisma } from "@/lib/prisma";
import { getAppliesDisplayConfig } from "@/lib/queries";
import {
  formatRelativeTime,
  formatSummaryPreview,
  isSummaryRedundant,
  parseSkills,
} from "@/lib/utils";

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
  const [currentUser, job, displayConfig] = await Promise.all([
    getCurrentUser(),
    prisma.job.findUnique({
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
    }),
    getAppliesDisplayConfig(),
  ]);

  if (!job || !job.isActive) {
    notFound();
  }

  const skills = parseSkills(job.skillsJson);
  const displayedApplicants = computeDisplayedAppliesCount(
    job.id,
    job.clickCount,
    displayConfig
  );

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center gap-2 text-xs text-[#5e5e5e]">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1 font-semibold text-[#4f46e5] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Jobs
        </Link>
        <span>/</span>
        <Link
          href={`/companies/${job.company.slug}`}
          className="hover:text-[#4f46e5] hover:underline"
        >
          {job.company.name}
        </Link>
        <span>/</span>
        <span className="truncate text-[#0f172a] font-medium">{job.title}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 items-start">
        {/* Main Job Card */}
        <article className="lg:col-span-8 rounded-xl border border-[#e2e8f0] bg-white p-4 sm:p-6 shadow-2xs break-words">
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
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0f172a] hover:text-[#4f46e5] hover:underline"
              >
                {job.company.name}
                {job.company.isVerified && (
                  <BadgeCheck className="h-4 w-4 text-[#4f46e5]" />
                )}
              </Link>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a]">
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
                  {displayedApplicants} applicants
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
              <Briefcase className="h-3.5 w-3.5" />
              {job.jobType}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f8fafc] px-3 py-1 text-xs font-semibold text-[#333333]">
              <Globe className="h-3.5 w-3.5" />
              {job.workplaceType}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f8fafc] px-3 py-1 text-xs font-semibold text-[#333333]">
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

          <div className="mt-5">
            <ApplyJobButton
              jobSlug={job.slug}
              jobTitle={job.title}
              companyName={job.company.name}
              isSignedIn={Boolean(currentUser)}
              label="Apply"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#4f46e5] px-7 py-3 sm:py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#4338ca] transition-colors"
            />
          </div>

          <div className="mt-5">
            <AiJobCoach
              jobSlug={job.slug}
              jobTitle={job.title}
              companyName={job.company.name}
            />
          </div>

          {!isSummaryRedundant(job.summary, job.description) && (
            <div className="mt-6 rounded-lg border border-[#e2e8f0] bg-[#faf9f7] p-4 text-sm font-medium text-[#0f172a]">
              {formatSummaryPreview(job.summary)}
            </div>
          )}

          <div className="mt-6">
            <RichDescription content={job.description} />
          </div>

          {skills.length > 0 && (
            <div className="mt-6 border-t border-[#e2e8f0] pt-5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[#5e5e5e]">
                Required &amp; Preferred Skills
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {skills.map((skill) => (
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
        </article>

        {/* Right Sidebar: LinkedIn-style Company Card & More Roles */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-3">
              <CompanyLogo
                name={job.company.name}
                logoUrl={job.company.logoUrl}
                size="lg"
              />
              <div>
                <h2 className="text-base font-bold text-[#0f172a]">
                  {job.company.name}
                </h2>
                <p className="text-xs text-[#5e5e5e]">{job.company.industry}</p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#4b5563]">
              {job.company.description}
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <Link
                href={`/companies/${job.company.slug}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] transition-colors"
              >
                <Building2 className="h-3.5 w-3.5" />
                Visit Company Profile
              </Link>
            </div>
          </div>

          {job.company.jobs.length > 0 && (
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-[#0f172a]">
                More jobs at {job.company.name}
              </h3>
              <div className="mt-3 space-y-3">
                {job.company.jobs.map((other) => (
                  <Link
                    key={other.id}
                    href={`/jobs/${other.slug}`}
                    className="block rounded-lg border border-[#e2e8f0] p-3 hover:border-[#4f46e5] hover:bg-[#f8fbff] transition-colors"
                  >
                    <div className="text-sm font-semibold text-[#4f46e5]">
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
