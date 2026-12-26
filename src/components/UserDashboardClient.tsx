"use client";

import Link from "next/link";
import {
  Briefcase,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  User as UserIcon,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import type { SessionUserSummary } from "@/lib/auth";
import { formatRelativeTime } from "@/lib/utils";

interface ApplicationItem {
  id: string;
  createdAt: string;
  locationLabel: string | null;
  job: {
    id: string;
    slug: string;
    title: string;
    referralUrl: string;
    company: {
      name: string;
      slug: string;
      logoUrl: string | null;
    };
  };
}

interface UserDashboardClientProps {
  initialUser: SessionUserSummary;
  applications: ApplicationItem[];
}

export function UserDashboardClient({
  initialUser,
  applications,
}: UserDashboardClientProps) {
  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Compact User Overview Header */}
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4f46e5] text-white font-bold text-lg">
              {initialUser.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#0f172a] truncate">
                {initialUser.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5e5e5e]">
                <span className="inline-flex items-center gap-1 truncate">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  {initialUser.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4f46e5]" />
                  {initialUser.locationLabel || "Location not shared yet"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-lg border border-[#e2e8f0] bg-[#faf9f7] px-3.5 py-2 text-center">
              <div className="text-lg font-bold text-[#4f46e5]">
                {applications.length}
              </div>
              <div className="text-[11px] font-medium text-[#5e5e5e]">
                Jobs Applied
              </div>
            </div>
            <Link
              href="/jobs"
              className="rounded-full bg-[#4f46e5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338ca]"
            >
              Browse Jobs
            </Link>
          </div>
        </div>
      </section>

      {/* Applied History */}
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#0f172a]">
          <Briefcase className="h-5 w-5 text-[#4f46e5]" />
          My Applied Job History
        </h2>
        <p className="mt-0.5 text-xs text-[#5e5e5e]">
          Every role you applied to on Insiders247 is saved here.
        </p>

        {applications.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-[#cbd5e1] bg-[#faf9f7] p-8 sm:p-10 text-center">
            <UserIcon className="mx-auto h-9 w-9 text-[#9ca3af]" />
            <h3 className="mt-2 text-base font-semibold text-[#0f172a]">
              No applications recorded yet
            </h3>
            <p className="mt-1 text-xs text-[#5e5e5e]">
              Apply to any active opportunity on the job board and it will
              appear here automatically.
            </p>
            <Link
              href="/jobs"
              className="mt-4 inline-flex rounded-full bg-[#4f46e5] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4338ca]"
            >
              Explore Jobs
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {applications.map((app) => (
              <div
                key={app.id}
                className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <CompanyLogo
                    name={app.job.company.name}
                    logoUrl={app.job.company.logoUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <Link
                      href={`/jobs/${app.job.slug}`}
                      className="font-bold text-[#4f46e5] hover:underline"
                    >
                      {app.job.title}
                    </Link>
                    <div className="text-xs text-[#5e5e5e]">
                      {app.job.company.name} •{" "}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Applied {formatRelativeTime(app.createdAt)}
                      </span>
                      {app.locationLabel ? ` • ${app.locationLabel}` : ""}
                    </div>
                  </div>
                </div>

                <a
                  href={app.job.referralUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-1.5 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
                >
                  <span>Open Application Link</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
