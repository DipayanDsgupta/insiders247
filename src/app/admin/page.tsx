import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPortalClient } from "@/components/AdminPortalClient";
import { buildAnalyticsPayload } from "@/lib/analytics";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  getAllJobsWithCompanies,
  getAppliesDisplayConfig,
  getCompaniesWithActiveCounts,
  getSyncConfigSummary,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Portal",
  description:
    "Paste referral links to auto-fetch job details, sync up to 10 companies, manage jobs, and view analytics on Insiders247.",
};

export default async function AdminPage() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    redirect("/admin/login");
  }

  const [jobs, companies, syncConfig, analytics, displayConfig] =
    await Promise.all([
      getAllJobsWithCompanies(),
      getCompaniesWithActiveCounts(),
      getSyncConfigSummary(),
      buildAnalyticsPayload(),
      getAppliesDisplayConfig(),
    ]);

  return (
    <AdminPortalClient
      initialJobs={jobs}
      initialCompanies={companies}
      initialSyncConfig={syncConfig}
      initialAnalytics={analytics}
      initialDisplayConfig={displayConfig}
    />
  );
}
