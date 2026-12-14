import {
  extractCompensation,
  extractSkills,
  inferCategory,
  inferJobType,
  inferWorkplace,
  isSafePublicUrl,
  stripHtmlToReadableText,
} from "@/lib/link-extractor";
import { prisma } from "@/lib/prisma";
import { serializeSkills, slugify } from "@/lib/utils";

export const MAX_SYNC_COMPANIES = 10;

interface CandidateExternalJob {
  externalId: string;
  sourcePlatform: string;
  title: string;
  applyUrl: string;
  sourceUrl: string;
  location: string;
  workplaceType?: string;
  jobType?: string;
  description: string;
  compensation?: string;
}

export interface CompanySyncReport {
  companyId: string;
  companyName: string;
  fetchedCandidates: number;
  importedAsDraft: number;
  skippedDuplicates: number;
  skippedLinkedInRedirects: number;
  sourcesUsed: string[];
  error?: string;
}

function isLinkedInHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "linkedin.com" ||
    host.endsWith(".linkedin.com") ||
    host === "lnkd.in" ||
    host.endsWith(".lnkd.in")
  );
}

/**
 * Ensures an apply link is a valid public HTTP(S) URL and does NOT belong to
 * or redirect to linkedin.com / lnkd.in.
 */
export async function verifyDirectCompanyApplyUrl(
  rawUrl: string
): Promise<{ valid: boolean; finalUrl: string; reason?: string }> {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isSafePublicUrl(trimmed)) {
    return { valid: false, finalUrl: trimmed, reason: "invalid_url" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, finalUrl: trimmed, reason: "invalid_url" };
  }

  if (isLinkedInHostname(parsed.hostname)) {
    return { valid: false, finalUrl: trimmed, reason: "linkedin_domain" };
  }

  // Known direct ATS domains do not redirect to LinkedIn; skip extra network roundtrip
  const host = parsed.hostname.toLowerCase();
  if (
    host.endsWith("greenhouse.io") ||
    host.endsWith("ashbyhq.com") ||
    host.endsWith("lever.co") ||
    host.endsWith("myworkdayjobs.com") ||
    host.endsWith("smartrecruiters.com")
  ) {
    return { valid: true, finalUrl: trimmed };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(trimmed, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    });
    clearTimeout(timer);

    const finalUrl = res.url || trimmed;
    const finalHost = new URL(finalUrl).hostname;
    if (isLinkedInHostname(finalHost)) {
      return { valid: false, finalUrl, reason: "linkedin_redirect" };
    }
    return { valid: true, finalUrl: trimmed };
  } catch {
    // If HEAD is blocked/times out, we already confirmed the URL hostname is non-LinkedIn
    return { valid: true, finalUrl: trimmed };
  }
}

function matchesFilter(
  title: string,
  location: string,
  description: string,
  keyword: string | null,
  remoteOnly: boolean
): boolean {
  const combined = `${title} ${location} ${description}`.toLowerCase();
  if (remoteOnly && !/remote|worldwide|anywhere|distributed/.test(combined)) {
    return false;
  }
  if (keyword && keyword.trim().length > 0) {
    const terms = keyword
      .toLowerCase()
      .split(/[,|\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (terms.length > 0 && !terms.some((term) => combined.includes(term))) {
      return false;
    }
  }
  return true;
}

async function fetchGreenhouseJobs(
  atsSlug: string,
  keyword: string | null,
  limit: number,
  remoteOnly: boolean
): Promise<CandidateExternalJob[]> {
  const res = await fetch(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
      atsSlug
    )}/jobs?content=true`,
    { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) {
    throw new Error(`Greenhouse API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    jobs?: Array<{
      id: number | string;
      title?: string;
      absolute_url?: string;
      location?: { name?: string };
      content?: string;
    }>;
  };

  const results: CandidateExternalJob[] = [];
  for (const item of data.jobs ?? []) {
    if (!item.title || !item.absolute_url) continue;
    const loc = item.location?.name?.trim() || "Remote / Flexible";
    const desc = item.content
      ? stripHtmlToReadableText(decodeHtmlEntities(item.content))
      : `### Role Overview\nApply directly for ${item.title}.`;

    if (!matchesFilter(item.title, loc, desc, keyword, remoteOnly)) continue;

    results.push({
      externalId: `gh:${atsSlug}:${item.id}`,
      sourcePlatform: "Greenhouse ATS",
      title: item.title.trim(),
      applyUrl: item.absolute_url,
      sourceUrl: item.absolute_url,
      location: loc,
      description: desc,
    });
    if (results.length >= limit) break;
  }
  return results;
}

async function fetchAshbyJobs(
  atsSlug: string,
  keyword: string | null,
  limit: number,
  remoteOnly: boolean
): Promise<CandidateExternalJob[]> {
  const res = await fetch(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
      atsSlug
    )}`,
    { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) {
    throw new Error(`Ashby API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    jobs?: Array<{
      id: string;
      title?: string;
      jobUrl?: string;
      applyUrl?: string;
      location?: string;
      isRemote?: boolean;
      employmentType?: string;
      descriptionHtml?: string;
      descriptionPlain?: string;
    }>;
  };

  const results: CandidateExternalJob[] = [];
  for (const item of data.jobs ?? []) {
    const applyUrl = item.applyUrl || item.jobUrl;
    if (!item.title || !applyUrl) continue;

    const loc = item.location?.trim() || (item.isRemote ? "Remote" : "Global");
    const desc = item.descriptionHtml
      ? stripHtmlToReadableText(item.descriptionHtml)
      : item.descriptionPlain?.trim() ||
        `### Role Overview\nApply directly for ${item.title}.`;

    if (
      remoteOnly &&
      !item.isRemote &&
      !/remote|worldwide|anywhere/i.test(`${item.title} ${loc}`)
    ) {
      continue;
    }
    if (!matchesFilter(item.title, loc, desc, keyword, false)) continue;

    results.push({
      externalId: `ashby:${atsSlug}:${item.id}`,
      sourcePlatform: "Ashby ATS",
      title: item.title.trim(),
      applyUrl,
      sourceUrl: item.jobUrl || applyUrl,
      location: loc,
      workplaceType: item.isRemote ? "Remote" : undefined,
      jobType:
        item.employmentType === "Contract"
          ? "Contract"
          : item.employmentType === "PartTime"
            ? "Part-Time"
            : item.employmentType === "FullTime"
              ? "Full-Time"
              : undefined,
      description: desc,
    });
    if (results.length >= limit) break;
  }
  return results;
}

async function fetchLeverJobs(
  atsSlug: string,
  keyword: string | null,
  limit: number,
  remoteOnly: boolean
): Promise<CandidateExternalJob[]> {
  const res = await fetch(
    `https://api.lever.co/v0/postings/${encodeURIComponent(atsSlug)}?mode=json`,
    { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) {
    throw new Error(`Lever API returned HTTP ${res.status}`);
  }
  const items = (await res.json()) as Array<{
    id: string;
    text?: string;
    applyUrl?: string;
    hostedUrl?: string;
    workplaceType?: string;
    categories?: { location?: string; commitment?: string };
    descriptionPlain?: string;
    description?: string;
  }>;

  const results: CandidateExternalJob[] = [];
  for (const item of items ?? []) {
    const applyUrl = item.applyUrl || item.hostedUrl;
    if (!item.text || !applyUrl) continue;
    const loc = item.categories?.location?.trim() || "Remote / Flexible";
    const desc =
      item.descriptionPlain?.trim() ||
      (item.description ? stripHtmlToReadableText(item.description) : item.text);

    if (!matchesFilter(item.text, loc, desc, keyword, remoteOnly)) continue;

    results.push({
      externalId: `lever:${atsSlug}:${item.id}`,
      sourcePlatform: "Lever ATS",
      title: item.text.trim(),
      applyUrl,
      sourceUrl: item.hostedUrl || applyUrl,
      location: loc,
      workplaceType:
        item.workplaceType?.toLowerCase() === "remote" ? "Remote" : undefined,
      description: desc,
    });
    if (results.length >= limit) break;
  }
  return results;
}

async function fetchJSearchJobs(
  companyName: string,
  keyword: string | null,
  apiKey: string,
  limit: number,
  remoteOnly: boolean
): Promise<{ candidates: CandidateExternalJob[]; skippedLinkedIn: number }> {
  const q = [companyName, keyword?.trim()].filter(Boolean).join(" ");
  const url = new URL("https://jsearch.p.rapidapi.com/search");
  url.searchParams.set("query", q);
  url.searchParams.set("page", "1");
  url.searchParams.set("num_pages", "1");
  if (remoteOnly) url.searchParams.set("remote_jobs_only", "true");

  const res = await fetch(url.toString(), {
    headers: {
      "x-rapidapi-key": apiKey,
      "x-rapidapi-host": "jsearch.p.rapidapi.com",
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`JSearch API returned HTTP ${res.status}`);
  }
  const payload = (await res.json()) as {
    data?: Array<{
      job_id?: string;
      job_title?: string;
      employer_name?: string;
      job_apply_link?: string;
      job_google_link?: string;
      job_description?: string;
      job_city?: string;
      job_country?: string;
      job_is_remote?: boolean;
      job_employment_type?: string;
      apply_options?: Array<{ publisher?: string; apply_link?: string }>;
    }>;
  };

  const candidates: CandidateExternalJob[] = [];
  let skippedLinkedIn = 0;

  for (const item of payload.data ?? []) {
    if (!item.job_id || !item.job_title) continue;
    if (
      item.employer_name &&
      !item.employer_name.toLowerCase().includes(companyName.toLowerCase()) &&
      !companyName.toLowerCase().includes(item.employer_name.toLowerCase())
    ) {
      continue;
    }

    // Collect apply options and pick first non-LinkedIn URL
    const optionLinks = [
      ...(item.apply_options?.map((o) => o.apply_link).filter((v): v is string => Boolean(v)) ?? []),
      ...(item.job_apply_link ? [item.job_apply_link] : []),
    ];

    const directLink = optionLinks.find((link) => {
      try {
        return !isLinkedInHostname(new URL(link).hostname);
      } catch {
        return false;
      }
    });

    if (!directLink) {
      skippedLinkedIn += 1;
      continue;
    }

    const loc = [item.job_city, item.job_country].filter(Boolean).join(", ") ||
      (item.job_is_remote ? "Remote" : "Global");

    candidates.push({
      externalId: `jsearch:${item.job_id}`,
      sourcePlatform: "LinkedIn / JSearch",
      title: item.job_title.trim(),
      applyUrl: directLink,
      sourceUrl: item.job_google_link || directLink,
      location: loc,
      workplaceType: item.job_is_remote ? "Remote" : undefined,
      description: item.job_description?.trim() || item.job_title,
    });

    if (candidates.length >= limit) break;
  }

  return { candidates, skippedLinkedIn };
}

async function fetchSerpApiJobs(
  companyName: string,
  keyword: string | null,
  apiKey: string,
  limit: number,
  remoteOnly: boolean
): Promise<{ candidates: CandidateExternalJob[]; skippedLinkedIn: number }> {
  const q = [companyName, keyword?.trim(), remoteOnly ? "remote" : ""]
    .filter(Boolean)
    .join(" ");
  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "google_jobs");
  url.searchParams.set("q", q);
  url.searchParams.set("api_key", apiKey);

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`SerpAPI returned HTTP ${res.status}`);
  }
  const payload = (await res.json()) as {
    jobs_results?: Array<{
      job_id?: string;
      title?: string;
      company_name?: string;
      location?: string;
      description?: string;
      apply_options?: Array<{ title?: string; link?: string }>;
    }>;
  };

  const candidates: CandidateExternalJob[] = [];
  let skippedLinkedIn = 0;

  for (const item of payload.jobs_results ?? []) {
    if (!item.job_id || !item.title) continue;
    const directOption = item.apply_options?.find((opt) => {
      if (!opt.link) return false;
      try {
        return !isLinkedInHostname(new URL(opt.link).hostname);
      } catch {
        return false;
      }
    });

    if (!directOption?.link) {
      skippedLinkedIn += 1;
      continue;
    }

    candidates.push({
      externalId: `serpapi:${item.job_id.slice(0, 64)}`,
      sourcePlatform: "LinkedIn / SerpAPI",
      title: item.title.trim(),
      applyUrl: directOption.link,
      sourceUrl: directOption.link,
      location: item.location?.trim() || "Remote",
      description: item.description?.trim() || item.title,
    });

    if (candidates.length >= limit) break;
  }

  return { candidates, skippedLinkedIn };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function generateUniqueJobSlug(title: string): Promise<string> {
  const base = slugify(title) || "opportunity";
  const existing = await prisma.job.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return `${base}-${Date.now().toString(36).slice(-4)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

export async function syncJobsForWatchlist(
  targetCompanyId?: string
): Promise<CompanySyncReport[]> {
  const config = await prisma.syncConfig.findUnique({
    where: { id: "default" },
  });
  const jsearchKey = config?.jsearchApiKey || process.env.RAPIDAPI_JSEARCH_KEY || "";
  const serpKey = config?.serpApiKey || process.env.SERPAPI_KEY || "";
  const limit = Math.min(Math.max(config?.maxJobsPerCompany ?? 5, 1), 25);
  const remoteOnly = config?.remoteOnly ?? false;

  const companies = await prisma.company.findMany({
    where: targetCompanyId
      ? { id: targetCompanyId }
      : { linkedinSyncEnabled: true },
    orderBy: { name: "asc" },
    take: MAX_SYNC_COMPANIES,
  });

  const reports: CompanySyncReport[] = [];

  for (const company of companies) {
    const report: CompanySyncReport = {
      companyId: company.id,
      companyName: company.name,
      fetchedCandidates: 0,
      importedAsDraft: 0,
      skippedDuplicates: 0,
      skippedLinkedInRedirects: 0,
      sourcesUsed: [],
    };

    const allCandidates: CandidateExternalJob[] = [];
    const errors: string[] = [];

    // 1. Official Company ATS Feed (Free, zero API key)
    if (company.atsProvider && company.atsSlug) {
      try {
        if (company.atsProvider === "greenhouse") {
          const items = await fetchGreenhouseJobs(
            company.atsSlug,
            company.syncKeyword,
            limit,
            remoteOnly
          );
          allCandidates.push(...items);
          report.sourcesUsed.push("Greenhouse");
        } else if (company.atsProvider === "ashby") {
          const items = await fetchAshbyJobs(
            company.atsSlug,
            company.syncKeyword,
            limit,
            remoteOnly
          );
          allCandidates.push(...items);
          report.sourcesUsed.push("Ashby");
        } else if (company.atsProvider === "lever") {
          const items = await fetchLeverJobs(
            company.atsSlug,
            company.syncKeyword,
            limit,
            remoteOnly
          );
          allCandidates.push(...items);
          report.sourcesUsed.push("Lever");
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "ATS fetch failed");
      }
    }

    // 2. Optional JSearch (RapidAPI)
    if (jsearchKey) {
      try {
        const res = await fetchJSearchJobs(
          company.name,
          company.syncKeyword,
          jsearchKey,
          limit,
          remoteOnly
        );
        allCandidates.push(...res.candidates);
        report.skippedLinkedInRedirects += res.skippedLinkedIn;
        report.sourcesUsed.push("JSearch");
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "JSearch fetch failed");
      }
    }

    // 3. Optional SerpAPI (Google Jobs)
    if (serpKey) {
      try {
        const res = await fetchSerpApiJobs(
          company.name,
          company.syncKeyword,
          serpKey,
          limit,
          remoteOnly
        );
        allCandidates.push(...res.candidates);
        report.skippedLinkedInRedirects += res.skippedLinkedIn;
        report.sourcesUsed.push("SerpAPI");
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "SerpAPI fetch failed");
      }
    }

    if (report.sourcesUsed.length === 0 && errors.length === 0) {
      report.error =
        "No ATS provider configured and no JSearch/SerpAPI key added. Set an ATS slug (Greenhouse/Ashby/Lever) or add an API key.";
      reports.push(report);
      continue;
    }

    if (errors.length > 0 && allCandidates.length === 0) {
      report.error = errors.join("; ");
    }

    report.fetchedCandidates = allCandidates.length;

    // Deduplicate, verify non-LinkedIn direct apply URL, and insert as OFF (Draft)
    for (const candidate of allCandidates) {
      const existing = await prisma.job.findFirst({
        where: {
          OR: [
            { externalId: candidate.externalId },
            {
              companyId: company.id,
              title: candidate.title,
            },
          ],
        },
        select: { id: true },
      });

      if (existing) {
        report.skippedDuplicates += 1;
        continue;
      }

      const check = await verifyDirectCompanyApplyUrl(candidate.applyUrl);
      if (!check.valid) {
        report.skippedLinkedInRedirects += 1;
        continue;
      }

      const combinedText = `${candidate.title}\n${candidate.location}\n${candidate.description}`;
      const cleanSummary = candidate.description
        .replace(/###\s+/g, "")
        .replace(/-\s+/g, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 25)
        ?.slice(0, 220) || `Direct career opportunity at ${company.name}.`;

      const slug = await generateUniqueJobSlug(`${candidate.title}-${company.slug}`);

      await prisma.job.create({
        data: {
          slug,
          externalId: candidate.externalId,
          sourcePlatform: candidate.sourcePlatform,
          title: candidate.title,
          companyId: company.id,
          referralUrl: candidate.applyUrl,
          sourceUrl: candidate.sourceUrl,
          summary: cleanSummary,
          description: candidate.description,
          category: inferCategory(combinedText),
          jobType: candidate.jobType ?? inferJobType(combinedText),
          workplaceType: candidate.workplaceType ?? inferWorkplace(combinedText),
          location: candidate.location,
          languages: "English",
          compensation:
            candidate.compensation || extractCompensation(combinedText) || null,
          referralReward: "Direct company link (Edit in Admin to attach referral code)",
          skillsJson: serializeSkills(extractSkills(combinedText)),
          isFeatured: false,
          isActive: false, // Imported as OFF (Crossed/Draft) per admin review workflow
        },
      });

      report.importedAsDraft += 1;
    }

    await prisma.company.update({
      where: { id: company.id },
      data: { lastSyncedAt: new Date() },
    });

    reports.push(report);
  }

  return reports;
}
