import type { Metadata } from "next";
import { AdminPortalClient } from "@/components/AdminPortalClient";
import {
  getAllJobsWithCompanies,
  getCompaniesWithActiveCounts,
  getSyncConfigSummary,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Portal",
  description:
    "Paste referral links to auto-fetch job details, sync up to 10 companies, manage jobs, and track referrals on Insiders247.",
};

export default async function AdminPage() {
  const [jobs, companies, syncConfig] = await Promise.all([
    getAllJobsWithCompanies(),
    getCompaniesWithActiveCounts(),
    getSyncConfigSummary(),
  ]);

  return (
    <AdminPortalClient
      initialJobs={jobs}
      initialCompanies={companies}
      initialSyncConfig={syncConfig}
    />
  );
}
