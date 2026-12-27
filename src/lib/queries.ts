import {
  computeDisplayedAppliesCount,
  DEFAULT_APPLIES_DISPLAY_CONFIG,
  normalizeAppliesDisplayConfig,
  type AppliesDisplayConfig,
} from "@/lib/display-counts";
import { prisma } from "@/lib/prisma";
import type {
  CompanySummary,
  CompanyWithCount,
  JobWithCompany,
  SyncConfigSummary,
} from "@/lib/types";

function serializeCompany(c: {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  website: string | null;
  industry: string;
  headquarters: string;
  companySize: string | null;
  description: string;
  referralInfo: string | null;
  isVerified: boolean;
  atsProvider: string | null;
  atsSlug: string | null;
  linkedinSyncEnabled: boolean;
  syncKeyword: string | null;
  lastSyncedAt: Date | null;
}): CompanySummary {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    logoUrl: c.logoUrl,
    bannerUrl: c.bannerUrl,
    website: c.website,
    industry: c.industry,
    headquarters: c.headquarters,
    companySize: c.companySize,
    description: c.description,
    referralInfo: c.referralInfo,
    isVerified: c.isVerified,
    atsProvider: c.atsProvider,
    atsSlug: c.atsSlug,
    linkedinSyncEnabled: c.linkedinSyncEnabled,
    syncKeyword: c.syncKeyword,
    lastSyncedAt: c.lastSyncedAt ? c.lastSyncedAt.toISOString() : null,
  };
}

export async function getAppliesDisplayConfig(): Promise<AppliesDisplayConfig> {
  try {
    const config = await prisma.syncConfig.findUnique({
      where: { id: "default" },
      select: {
        appliesDisplayMode: true,
        appliesSyntheticMax: true,
      },
    });
    return normalizeAppliesDisplayConfig(
      config?.appliesDisplayMode,
      config?.appliesSyntheticMax
    );
  } catch {
    return DEFAULT_APPLIES_DISPLAY_CONFIG;
  }
}

export async function getActiveJobsWithCompanies(): Promise<JobWithCompany[]> {
  const [jobs, displayConfig] = await Promise.all([
    prisma.job.findMany({
      where: { isActive: true },
      include: { company: true },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    }),
    getAppliesDisplayConfig(),
  ]);

  return jobs.map((job) => ({
    ...job,
    clickCount: computeDisplayedAppliesCount(
      job.id,
      job.clickCount,
      displayConfig
    ),
    company: serializeCompany(job.company),
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  }));
}

export async function getAllJobsWithCompanies(): Promise<JobWithCompany[]> {
  const jobs = await prisma.job.findMany({
    include: { company: true },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  return jobs.map((job) => ({
    ...job,
    company: serializeCompany(job.company),
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  }));
}

export async function getCompaniesWithActiveCounts(): Promise<CompanyWithCount[]> {
  const companies = await prisma.company.findMany({
    include: {
      _count: {
        select: {
          jobs: { where: { isActive: true } },
        },
      },
    },
    orderBy: [{ isVerified: "desc" }, { name: "asc" }],
  });

  return companies.map((c) => ({
    ...serializeCompany(c),
    createdAt: c.createdAt.toISOString(),
    _count: c._count,
  }));
}

function maskKey(value: string | null | undefined): string | null {
  if (!value || value.trim().length < 4) return null;
  const trimmed = value.trim();
  return `••••${trimmed.slice(-4)}`;
}

export async function getSyncConfigSummary(): Promise<SyncConfigSummary> {
  const config = await prisma.syncConfig.findUnique({
    where: { id: "default" },
  });
  const jsearch = config?.jsearchApiKey || process.env.RAPIDAPI_JSEARCH_KEY || null;
  const serp = config?.serpApiKey || process.env.SERPAPI_KEY || null;

  return {
    hasJsearchKey: Boolean(jsearch),
    jsearchKeyPreview: maskKey(jsearch),
    hasSerpApiKey: Boolean(serp),
    serpApiKeyPreview: maskKey(serp),
    maxJobsPerCompany: config?.maxJobsPerCompany ?? 5,
    remoteOnly: config?.remoteOnly ?? false,
  };
}
