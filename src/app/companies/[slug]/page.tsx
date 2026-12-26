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
  MapPin,
  Users,
  Wallet,
} from "lucide-react";
import { ApplyJobButton } from "@/components/ApplyJobButton";
import { CompanyBanner } from "@/components/CompanyBanner";
import { CompanyLogo } from "@/components/CompanyLogo";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  formatRelativeTime,
  formatSummaryPreview,
  parseSkills,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const company = await prisma.company.findUnique({ where: { slug } });
  if (!company) return { title: "Company Not Found" };
  return {
    title: `${company.name} — Open Roles & Company Overview`,
    description: company.description,
  };
}

export default async function CompanyProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [currentUser, company] = await Promise.all([
    getCurrentUser(),
    prisma.company.findUnique({
      where: { slug },
      include: {
        jobs: {
          where: { isActive: true },
          orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        },
      },
    }),
  ]);

  if (!company) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-4">
        <Link
          href="/companies"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Companies Directory
        </Link>
      </div>

      {/* LinkedIn-Style Company Profile Header */}
      <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-2xs">
        <CompanyBanner
          name={company.name}
          logoUrl={company.logoUrl}
          website={company.website}
          industry={company.industry}
          bannerUrl={company.bannerUrl}
          className="h-28 sm:h-36"
        />

        <div className="relative z-10 px-4 pb-5 sm:px-8 sm:pb-6">
          <div className="-mt-10 sm:-mt-12">
            <CompanyLogo
              name={company.name}
              logoUrl={company.logoUrl}
              size="xl"
              className="z-10 ring-4 ring-white shadow-sm"
            />
          </div>

          <div className="mt-3.5 flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a]">
                  {company.name}
                </h1>
                {company.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef2ff] px-2.5 py-0.5 text-xs font-semibold text-[#4f46e5]">
                    <BadgeCheck className="h-4 w-4 shrink-0 text-[#4f46e5]" />
                    <span>Verified</span>
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-[#5e5e5e]">
                {company.industry}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-2.5 sm:py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] transition-colors"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Company Website</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <Link
                href={`/jobs?company=${encodeURIComponent(company.slug)}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-[#4338ca] transition-colors"
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span>View in Job Board ({company.jobs.length})</span>
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#e2e8f0] pt-4 text-xs sm:text-sm text-[#5e5e5e]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#666666]" />
              {company.headquarters}
            </span>
            {company.companySize && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#666666]" />
                {company.companySize}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#4f46e5]">
              <Building2 className="h-4 w-4" />
              {company.jobs.length} active{" "}
              {company.jobs.length === 1 ? "opportunity" : "opportunities"}
            </span>
          </div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left: About */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-[#0f172a]">About</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4b5563]">
              {company.description}
            </p>
          </div>
        </div>

        {/* Right: Open Jobs at Company */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-5 py-3.5 shadow-2xs">
            <h2 className="text-base font-bold text-[#0f172a]">
              Open Roles at {company.name}
            </h2>
            <span className="rounded-full bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#4f46e5]">
              {company.jobs.length} Active
            </span>
          </div>

          {company.jobs.length === 0 ? (
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-10 text-center">
              <Briefcase className="mx-auto h-9 w-9 text-[#9ca3af]" />
              <p className="mt-2 text-sm text-[#5e5e5e]">
                No active roles posted for {company.name} right now.
              </p>
            </div>
          ) : (
            company.jobs.map((job) => {
              const skills = parseSkills(job.skillsJson);
              return (
                <div
                  key={job.id}
                  className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs hover:border-[#4f46e5] transition-colors"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/jobs/${job.slug}`}
                          className="text-lg font-bold text-[#4f46e5] hover:underline"
                        >
                          {job.title}
                        </Link>
                        {job.isFeatured && (
                          <span className="rounded-full bg-[#eef2ff] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#4f46e5]">
                            Featured
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5e5e5e]">
                        <span>{job.category}</span>
                        <span>•</span>
                        <span>{job.jobType}</span>
                        <span>•</span>
                        <span>{job.workplaceType}</span>
                        {job.location &&
                          job.location.trim().toLowerCase() !==
                            job.workplaceType.trim().toLowerCase() && (
                            <>
                              <span>•</span>
                              <span>{job.location}</span>
                            </>
                          )}
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatRelativeTime(job.createdAt)}
                        </span>
                      </div>
                    </div>

                    {job.compensation && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e8f5ee] px-3 py-1 text-xs font-bold text-[#057642]">
                        <Wallet className="h-3.5 w-3.5" />
                        {job.compensation}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#4b5563]">
                    {formatSummaryPreview(job.summary)}
                  </p>

                  {skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-medium text-[#333333]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 border-t border-[#e2e8f0] pt-3.5">
                    <ApplyJobButton
                      jobSlug={job.slug}
                      jobTitle={job.title}
                      companyName={company.name}
                      isSignedIn={Boolean(currentUser)}
                      label="Apply"
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4f46e5] px-5 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-[#4338ca] transition-colors"
                    />
                    <Link
                      href={`/jobs/${job.slug}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#cbd5e1] px-4 py-2.5 sm:py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc] transition-colors"
                    >
                      View Job Details
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
