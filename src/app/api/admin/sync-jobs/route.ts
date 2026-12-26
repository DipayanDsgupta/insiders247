import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { syncJobsForWatchlist } from "@/lib/job-sync";
import {
  getAllJobsWithCompanies,
  getCompaniesWithActiveCounts,
} from "@/lib/queries";

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;
  try {
    let companyId: string | undefined;
    try {
      const body = (await request.json()) as { companyId?: string };
      companyId = body.companyId?.trim() || undefined;
    } catch {
      companyId = undefined;
    }

    const reports = await syncJobsForWatchlist(companyId);

    if (reports.length === 0) {
      return NextResponse.json(
        {
          error:
            "No companies are currently selected for sync. Select up to 10 companies and click Save Preferences first.",
        },
        { status: 400 }
      );
    }

    const [jobs, companies] = await Promise.all([
      getAllJobsWithCompanies(),
      getCompaniesWithActiveCounts(),
    ]);

    return NextResponse.json({
      ok: true,
      reports,
      jobs,
      companies,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to sync company jobs.",
      },
      { status: 500 }
    );
  }
}
