import { prisma } from "@/lib/prisma";
import type { JobWithCompany } from "@/lib/types";

export function extractMercorListingId(input: string | null | undefined): string {
  if (!input) return "";
  const match = input.match(/(list_[A-Za-z0-9_-]+)/);
  return match?.[1] ?? "";
}

export function extractMicro1JobId(input: string | null | undefined): string {
  if (!input) return "";
  const match = input.match(
    /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  return match?.[1]?.toLowerCase() ?? "";
}

export function normalizeTitleForDedup(title: string): string {
  return title
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s*-\s*Mercor Jobs$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeCanonicalJobUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    // Canonicalize Mercor listing paths (/jobs/list_xxx/slug -> /jobs/list_xxx)
    const mercorList = cleanPath.match(/\/jobs\/(list_[A-Za-z0-9_-]+)/);
    if (parsed.hostname.toLowerCase().endsWith("mercor.com") && mercorList?.[1]) {
      return `https://work.mercor.com/jobs/${mercorList[1]}`;
    }

    // Canonicalize micro1 post paths (/post/<uuid> or /jobs/<uuid>)
    const micro1Uuid = extractMicro1JobId(cleanPath);
    if (parsed.hostname.toLowerCase().endsWith("micro1.ai") && micro1Uuid) {
      return `https://jobs.micro1.ai/post/${micro1Uuid}`;
    }

    // Strip tracking params so same job with different UTM tags still counts as same listing
    const keptParams = new URLSearchParams();
    for (const [key, val] of parsed.searchParams.entries()) {
      if (
        !key.toLowerCase().startsWith("utm_") &&
        key !== "referralCode" &&
        key !== "ref"
      ) {
        keptParams.set(key, val);
      }
    }
    const qs = keptParams.toString();
    return `${parsed.origin.toLowerCase()}${cleanPath}${qs ? `?${qs}` : ""}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export async function findDuplicatePublishedJob(params: {
  referralUrl?: string | null;
  sourceUrl?: string | null;
  externalId?: string | null;
  companyId?: string | null;
  companyName?: string | null;
  title?: string | null;
  excludeJobId?: string;
}): Promise<JobWithCompany | null> {
  const referralUrl = params.referralUrl?.trim() || "";
  const sourceUrl = params.sourceUrl?.trim() || "";
  const externalId = params.externalId?.trim() || "";
  const title = params.title?.trim() || "";
  const companyId = params.companyId?.trim() || "";
  const companyNameLower = params.companyName?.trim().toLowerCase() || "";

  const candidates = await prisma.job.findMany({
    where: params.excludeJobId ? { NOT: { id: params.excludeJobId } } : undefined,
    include: { company: true },
  });

  const normalizedRef = referralUrl ? normalizeCanonicalJobUrl(referralUrl) : "";
  const normalizedSrc = sourceUrl ? normalizeCanonicalJobUrl(sourceUrl) : "";
  const targetListId =
    extractMercorListingId(externalId) ||
    extractMercorListingId(sourceUrl) ||
    extractMercorListingId(referralUrl);
  const targetMicro1Id =
    extractMicro1JobId(externalId) ||
    extractMicro1JobId(sourceUrl) ||
    extractMicro1JobId(referralUrl);
  const normalizedTitle = title ? normalizeTitleForDedup(title) : "";

  const match = candidates.find((job) => {
    if (externalId && job.externalId && job.externalId === externalId) {
      return true;
    }

    if (targetListId) {
      const existingListId =
        extractMercorListingId(job.externalId) ||
        extractMercorListingId(job.sourceUrl) ||
        extractMercorListingId(job.referralUrl);
      if (existingListId && existingListId === targetListId) {
        return true;
      }
    }

    if (targetMicro1Id) {
      const existingMicro1Id =
        extractMicro1JobId(job.externalId) ||
        extractMicro1JobId(job.sourceUrl) ||
        extractMicro1JobId(job.referralUrl);
      if (existingMicro1Id && existingMicro1Id === targetMicro1Id) {
        return true;
      }
    }

    if (referralUrl && job.referralUrl.trim() === referralUrl) {
      return true;
    }
    if (normalizedRef && normalizeCanonicalJobUrl(job.referralUrl) === normalizedRef) {
      return true;
    }
    if (
      normalizedSrc &&
      job.sourceUrl &&
      normalizeCanonicalJobUrl(job.sourceUrl) === normalizedSrc
    ) {
      return true;
    }

    const sameCompany =
      (companyId && job.companyId === companyId) ||
      (companyNameLower &&
        job.company.name.trim().toLowerCase() === companyNameLower);

    if (
      sameCompany &&
      normalizedTitle &&
      normalizeTitleForDedup(job.title) === normalizedTitle
    ) {
      return true;
    }
    return false;
  });

  if (!match) return null;

  return {
    ...match,
    company: {
      ...match.company,
      lastSyncedAt: match.company.lastSyncedAt
        ? match.company.lastSyncedAt.toISOString()
        : null,
    },
    createdAt: match.createdAt.toISOString(),
    updatedAt: match.updatedAt.toISOString(),
  };
}
