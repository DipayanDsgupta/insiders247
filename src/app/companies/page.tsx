import type { Metadata } from "next";
import { CompaniesDirectoryClient } from "@/components/CompaniesDirectoryClient";
import { getCompaniesWithActiveCounts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Companies Directory",
  description:
    "Browse companies offering freelance roles, remote contracts, and referral opportunities on Insiders247.",
};

export default async function CompaniesPage() {
  const companies = await getCompaniesWithActiveCounts();
  return <CompaniesDirectoryClient companies={companies} />;
}
