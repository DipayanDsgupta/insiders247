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
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { prisma } from "@/lib/prisma";
import { formatRelativeTime, parseSkills } from "@/lib/utils";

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
    title: `${company.name} — Jobs & Referral Overview`,
    description: company.description,
  };
}

export default async function CompanyProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const company = await prisma.company.findUnique({
    where: { slug },
    include: {
      jobs: {
        where: { isActive: true },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!company) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-4">
        <Link
          href="/companies"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a66c2] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Companies Directory
        </Link>
      </div>

      {/* LinkedIn-Style Company Profile Header */}
      <section className="overflow-hidden rounded-xl border border-[#e0dfdc] bg-white shadow-2xs">
        <div className="relative z-0 h-28 sm:h-36 w-full bg-gradient-to-r from-[#0a66c2] via-[#1b5fbd] to-[#0284c7]" />

        <div className="relative z-10 px-5 pb-6 sm:px-8">
          <div className="-mt-10 sm:-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <CompanyLogo
                name={company.name}
                logoUrl={company.logoUrl}
                size="xl"
                className="z-10 ring-4 ring-white shadow-sm"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#191919]">
                    {company.name}
                  </h1>
                  {company.isVerified && (
                    <BadgeCheck className="h-5 w-5 text-[#0a66c2]" />
                  )}
                </div>
                <p className="mt-0.5 text-sm font-medium text-[#5e5e5e]">
                  {company.industry}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#0a66c2] px-4 py-2 text-xs font-semibold text-[#0a66c2] hover:bg-[#edf3f8] transition-colors"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Company Website</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <Link
                href={`/jobs?company=${encodeURIComponent(company.slug)}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0a66c2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004182] transition-colors"
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span>View in Job Board ({company.jobs.length})</span>
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#eceae6] pt-4 text-xs sm:text-sm text-[#5e5e5e]">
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
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0a66c2]">
              <Building2 className="h-4 w-4" />
              {company.jobs.length} active{" "}
              {company.jobs.length === 1 ? "opportunity" : "opportunities"}
            </span>
          </div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left: About & Referral Notes */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-[#191919]">About</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4b5563]">
              {company.description}
            </p>
          </div>

          {company.referralInfo && (
            <div className="rounded-xl border border-[#b7e4c7] bg-[#f1faf5] p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#057642]">
                <ShieldCheck className="h-4 w-4" />
                Referral Access Details
              </div>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#1b4332]">
                {company.referralInfo}
              </p>
            </div>
          )}
        </div>

        {/* Right: Open Jobs at Company */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#e0dfdc] bg-white px-5 py-3.5 shadow-2xs">
            <h2 className="text-base font-bold text-[#191919]">
              Open Roles at {company.name}
            </h2>
            <span className="rounded-full bg-[#edf3f8] px-3 py-1 text-xs font-semibold text-[#0a66c2]">
              {company.jobs.length} Active
            </span>
          </div>

          {company.jobs.length === 0 ? (
            <div className="rounded-xl border border-[#e0dfdc] bg-white p-10 text-center">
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
                  className="rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs hover:border-[#0a66c2] transition-colors"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/jobs/${job.slug}`}
                          className="text-lg font-bold text-[#0a66c2] hover:underline"
                        >
                          {job.title}
                        </Link>
                        {job.isFeatured && (
                          <span className="rounded-full bg-[#edf3f8] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#0a66c2]">
                            Featured
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5e5e5e]">
                        <span>{job.category}</span>
                        <span>•</span>
                        <span>{job.workplaceType}</span>
                        <span>•</span>
                        <span>{job.location}</span>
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

                  <p className="mt-3 text-sm leading-relaxed text-[#4b5563]">
                    {job.summary}
                  </p>

                  {skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-[#f4f2ee] px-2.5 py-0.5 text-[11px] font-medium text-[#333333]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#eceae6] pt-3.5">
                    <a
                      href={`/go/${job.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0a66c2] px-5 py-2 text-xs font-semibold text-white hover:bg-[#004182] transition-colors"
                    >
                      <span>Apply with Referral</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <Link
                      href={`/jobs/${job.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#d0cec8] px-4 py-2 text-xs font-semibold text-[#191919] hover:bg-[#f4f2ee] transition-colors"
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
