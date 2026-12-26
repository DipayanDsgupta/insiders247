import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { MAX_SYNC_COMPANIES } from "@/lib/job-sync";
import { prisma } from "@/lib/prisma";
import { getCompaniesWithActiveCounts, getSyncConfigSummary } from "@/lib/queries";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;
  const [companies, syncConfig] = await Promise.all([
    getCompaniesWithActiveCounts(),
    getSyncConfigSummary(),
  ]);
  return NextResponse.json({
    companies,
    syncConfig,
    maxSelected: MAX_SYNC_COMPANIES,
  });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;
  try {
    const body = (await request.json()) as {
      selectedCompanyIds?: string[];
      companyConfigs?: Array<{
        id: string;
        atsProvider?: string | null;
        atsSlug?: string | null;
        syncKeyword?: string | null;
      }>;
      jsearchApiKey?: string;
      serpApiKey?: string;
      clearJsearchKey?: boolean;
      clearSerpApiKey?: boolean;
      maxJobsPerCompany?: number;
      remoteOnly?: boolean;
    };

    const selectedIds = Array.from(new Set(body.selectedCompanyIds ?? []));
    if (selectedIds.length > MAX_SYNC_COMPANIES) {
      return NextResponse.json(
        {
          error: `You can select at most ${MAX_SYNC_COMPANIES} companies for auto-fetching (selected ${selectedIds.length}).`,
        },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Reset all, then enable only selected <= 10
      await tx.company.updateMany({
        data: { linkedinSyncEnabled: false },
      });

      if (selectedIds.length > 0) {
        await tx.company.updateMany({
          where: { id: { in: selectedIds } },
          data: { linkedinSyncEnabled: true },
        });
      }

      if (Array.isArray(body.companyConfigs)) {
        for (const cfg of body.companyConfigs) {
          await tx.company.update({
            where: { id: cfg.id },
            data: {
              atsProvider: cfg.atsProvider?.trim() || null,
              atsSlug: cfg.atsSlug?.trim() || null,
              syncKeyword: cfg.syncKeyword?.trim() || null,
            },
          });
        }
      }

      const existingConfig = await tx.syncConfig.findUnique({
        where: { id: "default" },
      });

      const nextJsearchKey = body.clearJsearchKey
        ? null
        : body.jsearchApiKey?.trim()
          ? body.jsearchApiKey.trim()
          : existingConfig?.jsearchApiKey ?? null;

      const nextSerpKey = body.clearSerpApiKey
        ? null
        : body.serpApiKey?.trim()
          ? body.serpApiKey.trim()
          : existingConfig?.serpApiKey ?? null;

      const maxJobs = Math.min(
        Math.max(Number(body.maxJobsPerCompany ?? existingConfig?.maxJobsPerCompany ?? 5), 1),
        25
      );

      await tx.syncConfig.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          jsearchApiKey: nextJsearchKey,
          serpApiKey: nextSerpKey,
          maxJobsPerCompany: maxJobs,
          remoteOnly: Boolean(body.remoteOnly),
        },
        update: {
          jsearchApiKey: nextJsearchKey,
          serpApiKey: nextSerpKey,
          maxJobsPerCompany: maxJobs,
          remoteOnly:
            body.remoteOnly !== undefined
              ? Boolean(body.remoteOnly)
              : existingConfig?.remoteOnly ?? false,
        },
      });
    });

    const [companies, syncConfig] = await Promise.all([
      getCompaniesWithActiveCounts(),
      getSyncConfigSummary(),
    ]);

    return NextResponse.json({
      ok: true,
      selectedCount: selectedIds.length,
      companies,
      syncConfig,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save sync preferences.",
      },
      { status: 500 }
    );
  }
}
