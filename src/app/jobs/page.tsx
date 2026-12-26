import type { Metadata } from "next";
import { JobBoardClient } from "@/components/JobBoardClient";
import {
  getActiveJobsWithCompanies,
  getCompaniesWithActiveCounts,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Jobs & Remote Opportunities",
  description:
    "Browse curated freelance, remote, and professional career opportunities.",
};

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; company?: string; job?: string }>;
}) {
  const params = await searchParams;
  const [jobs, companies] = await Promise.all([
    getActiveJobsWithCompanies(),
    getCompaniesWithActiveCounts(),
  ]);

  return (
    <JobBoardClient
      initialJobs={jobs}
      companies={companies}
      initialQuery={params.q ?? ""}
      initialCategory={params.category ?? "All"}
      initialCompanySlug={params.company ?? "All"}
      initialJobSlug={params.job}
      showHero={false}
    />
  );
}
