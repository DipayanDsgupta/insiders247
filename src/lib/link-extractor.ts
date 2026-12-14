import * as cheerio from "cheerio";

export interface ExtractedJobDraft {
  referralUrl: string;
  sourceUrl: string;
  title: string;
  companyName: string;
  companyWebsite: string;
  companyLogoUrl: string;
  companyDescription: string;
  summary: string;
  description: string;
  category: string;
  jobType: string;
  workplaceType: string;
  location: string;
  languages: string;
  compensation: string;
  referralReward: string;
  skills: string[];
  fetchStatus: "success" | "partial" | "blocked";
  fetchMessage: string;
}

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Python",
  "React",
  "Next.js",
  "Node.js",
  "Go",
  "Java",
  "C++",
  "SQL",
  "PostgreSQL",
  "Figma",
  "UI/UX",
  "SEO",
  "Copywriting",
  "Technical Writing",
  "Translation",
  "Data Analysis",
  "Financial Modeling",
  "AI Evaluation",
  "Prompt Engineering",
  "Marketing",
  "Sales",
  "Customer Support",
  "Project Management",
];

export function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.startsWith("169.254.")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function titleCaseCompanyFromHost(hostname: string): string {
  const cleaned = hostname
    .replace(/^www\./i, "")
    .replace(/^app\./i, "")
    .replace(/^work\./i, "")
    .replace(/^jobs\./i, "")
    .replace(/^careers\./i, "");
  const root = cleaned.split(".")[0] ?? "Partner";
  return root
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function stripHtmlToReadableText(html: string): string {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const blocks: string[] = [];
  $("h1, h2, h3, h4, p, li").each((_, el) => {
    const tag = el.tagName?.toLowerCase();
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (!text) return;
    if (tag === "h2" || tag === "h3" || tag === "h4") {
      blocks.push(`### ${text}`);
    } else if (tag === "li") {
      blocks.push(`- ${text}`);
    } else {
      blocks.push(text);
    }
  });
  if (blocks.length > 0) {
    return blocks.join("\n").slice(0, 4500);
  }
  return $.text().replace(/\s+/g, " ").trim().slice(0, 4500);
}

export function inferCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(ai |llm|annotation|rubric|evaluat|trainer|labeling|rlhf)/.test(lower)) {
    return "AI & Data Training";
  }
  if (/(engineer|developer|software|python|typescript|react|backend|fullstack|devops)/.test(lower)) {
    return "Software & Engineering";
  }
  if (/(design|figma|ui\/ux|graphic|creative|video|illustrator)/.test(lower)) {
    return "Design & Creative";
  }
  if (/(writer|writing|editor|content|copywrit|translat|bilingual)/.test(lower)) {
    return "Writing & Content";
  }
  if (/(marketing|seo|growth|social media|ads|campaign)/.test(lower)) {
    return "Marketing & Growth";
  }
  if (/(finance|fp&a|accountant|legal|consulting|advisor|analyst)/.test(lower)) {
    return "Finance & Consulting";
  }
  if (/(support|operations|customer|assistant|coordinator)/.test(lower)) {
    return "Operations & Support";
  }
  if (/(refer|affiliate|partner program|commission|ambassador)/.test(lower)) {
    return "Referral Program";
  }
  return "Freelance & Contract";
}

export function inferJobType(text: string): string {
  const lower = text.toLowerCase();
  if (/(referral bonus|partner program|affiliate|commission)/.test(lower)) {
    return "Referral Bonus";
  }
  if (/(part-time|part time|flexible hours)/.test(lower)) {
    return "Part-Time";
  }
  if (/(full-time|full time)/.test(lower)) {
    return "Full-Time";
  }
  if (/(contract|contractor)/.test(lower)) {
    return "Contract";
  }
  return "Freelance";
}

export function inferWorkplace(text: string): string {
  const lower = text.toLowerCase();
  if (/\bhybrid\b/.test(lower)) return "Hybrid";
  if (/\bon-site\b|\bonsite\b|\bin-office\b/.test(lower)) return "On-site";
  return "Remote";
}

export function extractCompensation(text: string): string {
  const patterns = [
    /(\$\s?\d[\d,]*(?:\.\d+)?\s?(?:-|–|to)\s?\$?\s?\d[\d,]*(?:\.\d+)?\s?(?:\/hr|\/hour|per hour|hr|\/yr|\/year|k|bonus)?)/i,
    /(\$\s?\d[\d,]*(?:\.\d+)?\s?(?:\/hr|\/hour|per hour|per referral|bonus))/i,
    /(₹\s?\d[\d,]*(?:\s?(?:-|–|to)\s?₹?\s?\d[\d,]*)?(?:\s?(?:\/hr|\/mo|per month|LPA))?)/i,
    /(€\s?\d[\d,]*(?:\s?(?:-|–|to)\s?€?\s?\d[\d,]*)?(?:\s?(?:\/hr|\/hour|per hour))?)/i,
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      return match[1].replace(/\s+/g, " ").trim();
    }
  }
  return "";
}

export function extractSkills(text: string): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const skill of KNOWN_SKILLS) {
    if (lower.includes(skill.toLowerCase())) {
      found.push(skill);
    }
    if (found.length >= 8) break;
  }
  return found;
}

function formatJsonLdSalary(baseSalary: unknown): string {
  if (!baseSalary || typeof baseSalary !== "object") return "";
  const salaryObj = baseSalary as Record<string, unknown>;
  const currency = typeof salaryObj.currency === "string" ? salaryObj.currency : "USD";
  const symbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : `${currency} `;
  const value = salaryObj.value as Record<string, unknown> | number | string | undefined;

  if (typeof value === "number" || typeof value === "string") {
    return `${symbol}${value}`;
  }
  if (value && typeof value === "object") {
    const min = value.minValue;
    const max = value.maxValue;
    const unit = typeof value.unitText === "string" ? value.unitText.toLowerCase() : "";
    const suffix = unit.includes("hour")
      ? "/hr"
      : unit.includes("month")
        ? "/mo"
        : unit.includes("year")
          ? "/yr"
          : "";
    if (min !== undefined && max !== undefined) {
      return `${symbol}${min} – ${symbol}${max}${suffix}`;
    }
    if (value.value !== undefined) {
      return `${symbol}${value.value}${suffix}`;
    }
  }
  return "";
}

function findJobPostingJsonLd($: cheerio.CheerioAPI): Record<string, unknown> | null {
  const scripts = $('script[type="application/ld+json"]');
  for (let i = 0; i < scripts.length; i += 1) {
    const raw = $(scripts[i]).html();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const candidates = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as Record<string, unknown>)["@graph"])
          ? ((parsed as Record<string, unknown>)["@graph"] as unknown[])
          : [parsed];

      for (const item of candidates) {
        if (!item || typeof item !== "object") continue;
        const obj = item as Record<string, unknown>;
        const itemType = obj["@type"];
        if (
          itemType === "JobPosting" ||
          (Array.isArray(itemType) && itemType.includes("JobPosting"))
        ) {
          return obj;
        }
      }
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }
  return null;
}

function resolveAbsoluteUrl(maybeRelative: string | undefined, baseUrl: string): string {
  if (!maybeRelative) return "";
  try {
    return new URL(maybeRelative, baseUrl).toString();
  } catch {
    return "";
  }
}

export function extractFromRawText(
  rawText: string,
  referralUrl: string
): ExtractedJobDraft {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let host = "";
  let origin = "";
  try {
    const u = new URL(referralUrl);
    host = u.hostname;
    origin = u.origin;
  } catch {
    host = "partner.com";
    origin = "";
  }

  const guessedCompany = titleCaseCompanyFromHost(host);
  const title = lines[0]?.slice(0, 120) || `Freelance Opportunity at ${guessedCompany}`;
  const body = lines.slice(1).join("\n") || rawText.trim();
  const summary =
    lines.find((l, idx) => idx > 0 && l.length > 35)?.slice(0, 220) ||
    body.slice(0, 220);

  return {
    referralUrl,
    sourceUrl: referralUrl,
    title,
    companyName: guessedCompany,
    companyWebsite: origin,
    companyLogoUrl: host
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
      : "",
    companyDescription: `${guessedCompany} offers remote, freelance, and referral opportunities.`,
    summary,
    description: body || title,
    category: inferCategory(rawText),
    jobType: inferJobType(rawText),
    workplaceType: inferWorkplace(rawText),
    location: /worldwide|global|remote/i.test(rawText) ? "Worldwide" : "Remote",
    languages: "English",
    compensation: extractCompensation(rawText),
    referralReward: "Direct referral link access included",
    skills: extractSkills(rawText),
    fetchStatus: "partial",
    fetchMessage: "Parsed details from pasted job description text.",
  };
}

export async function extractJobFromReferralUrl(
  referralUrl: string
): Promise<ExtractedJobDraft> {
  const cleanReferralUrl = referralUrl.trim();
  const parsedInitial = new URL(cleanReferralUrl);
  const fallbackCompany = titleCaseCompanyFromHost(parsedInitial.hostname);
  const fallbackFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
    parsedInitial.hostname
  )}&sz=128`;

  const baseDraft: ExtractedJobDraft = {
    referralUrl: cleanReferralUrl,
    sourceUrl: cleanReferralUrl,
    title: "",
    companyName: fallbackCompany,
    companyWebsite: parsedInitial.origin,
    companyLogoUrl: fallbackFavicon,
    companyDescription: "",
    summary: "",
    description: "",
    category: "Freelance & Contract",
    jobType: "Freelance",
    workplaceType: "Remote",
    location: "Worldwide",
    languages: "English",
    compensation: "",
    referralReward: "Direct referral link access included",
    skills: [],
    fetchStatus: "blocked",
    fetchMessage: "",
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    const response = await fetch(cleanReferralUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    clearTimeout(timeout);

    const finalUrl = response.url || cleanReferralUrl;
    const finalParsed = new URL(finalUrl);
    baseDraft.sourceUrl = finalUrl;
    baseDraft.companyWebsite = finalParsed.origin;

    if (!response.ok) {
      return {
        ...baseDraft,
        title: `Opportunity at ${fallbackCompany}`,
        fetchStatus: "blocked",
        fetchMessage: `Target returned HTTP ${response.status}. Your referral URL is preserved—please fill or paste the job text below.`,
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return {
        ...baseDraft,
        title: `Opportunity at ${fallbackCompany}`,
        fetchStatus: "partial",
        fetchMessage:
          "Target is not an HTML page. Your referral URL is preserved—complete the details below.",
      };
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const jobLd = findJobPostingJsonLd($);

    const ogTitle =
      $('meta[property="og:title"]').attr("content")?.trim() ||
      $('meta[name="twitter:title"]').attr("content")?.trim() ||
      "";
    const htmlTitle = $("title").first().text().trim();
    const h1Title = $("h1").first().text().trim();

    const ogDesc =
      $('meta[property="og:description"]').attr("content")?.trim() ||
      $('meta[name="description"]').attr("content")?.trim() ||
      "";
    const ogSiteName =
      $('meta[property="og:site_name"]').attr("content")?.trim() || "";

    const iconHref =
      $('link[rel="apple-touch-icon"]').attr("href") ||
      $('link[rel="icon"]').attr("href") ||
      $('link[rel="shortcut icon"]').attr("href");
    const resolvedIcon = resolveAbsoluteUrl(iconHref, finalUrl);

    // Build company name
    let companyName = fallbackCompany;
    let companyLogoUrl = resolvedIcon || fallbackFavicon;
    let companyWebsite = finalParsed.origin;

    if (jobLd?.hiringOrganization && typeof jobLd.hiringOrganization === "object") {
      const org = jobLd.hiringOrganization as Record<string, unknown>;
      if (typeof org.name === "string" && org.name.trim()) {
        companyName = org.name.trim();
      }
      if (typeof org.logo === "string" && org.logo.trim()) {
        companyLogoUrl = resolveAbsoluteUrl(org.logo, finalUrl) || companyLogoUrl;
      }
      if (typeof org.sameAs === "string" && org.sameAs.trim()) {
        companyWebsite = org.sameAs.trim();
      }
    } else if (ogSiteName && ogSiteName.length <= 48) {
      companyName = ogSiteName;
    } else {
      companyName = titleCaseCompanyFromHost(finalParsed.hostname);
    }

    // Build title
    let title = "";
    if (typeof jobLd?.title === "string" && jobLd.title.trim()) {
      title = jobLd.title.trim();
    } else if (h1Title && h1Title.length >= 4 && h1Title.length <= 120) {
      title = h1Title;
    } else {
      title = (ogTitle || htmlTitle).split(/\s+[|\-–—]\s+/)[0]?.trim() || "";
    }

    // Build description
    let description = "";
    if (typeof jobLd?.description === "string" && jobLd.description.trim()) {
      description = stripHtmlToReadableText(jobLd.description);
    } else {
      const mainContainer = $("main, article, [role='main']").first();
      if (mainContainer.length > 0) {
        description = stripHtmlToReadableText(mainContainer.html() ?? "");
      }
      if (!description || description.length < 80) {
        description = ogDesc;
      }
    }

    const summary = (ogDesc || description.replace(/###\s+/g, "").split("\n")[0] || "")
      .trim()
      .slice(0, 240);

    const combinedText = `${title}\n${summary}\n${description}`;
    const compensation =
      formatJsonLdSalary(jobLd?.baseSalary) || extractCompensation(combinedText);

    let location = "Worldwide";
    if (jobLd?.jobLocationType === "TELECOMMUTE") {
      location = "Global Remote";
    } else if (jobLd?.jobLocation && typeof jobLd.jobLocation === "object") {
      const loc = jobLd.jobLocation as Record<string, unknown>;
      const addr = loc.address as Record<string, unknown> | undefined;
      const parts = [addr?.addressLocality, addr?.addressCountry].filter(
        (v): v is string => typeof v === "string" && v.trim().length > 0
      );
      if (parts.length > 0) location = parts.join(", ");
    }

    const isThin = !title || description.length < 40;

    return {
      ...baseDraft,
      title: title || `Opportunity at ${companyName}`,
      companyName,
      companyWebsite,
      companyLogoUrl,
      companyDescription: `${companyName} offers professional and freelance opportunities. Explore open roles and apply with direct referral access.`,
      summary: summary || `Apply to ${title || companyName} with verified Insiders247 referral access.`,
      description:
        description ||
        `### Role Overview\nApply directly via the verified referral link for ${title || companyName}.`,
      category: inferCategory(combinedText),
      jobType:
        typeof jobLd?.employmentType === "string"
          ? jobLd.employmentType.includes("CONTRACT")
            ? "Contract"
            : jobLd.employmentType.includes("PART")
              ? "Part-Time"
              : jobLd.employmentType.includes("FULL")
                ? "Full-Time"
                : inferJobType(combinedText)
          : inferJobType(combinedText),
      workplaceType:
        jobLd?.jobLocationType === "TELECOMMUTE"
          ? "Remote"
          : inferWorkplace(combinedText),
      location,
      compensation,
      skills: extractSkills(combinedText),
      fetchStatus: isThin ? "partial" : "success",
      fetchMessage: jobLd
        ? "Structured JobPosting schema extracted! Review fields before publishing."
        : isThin
          ? "Fetched basic page metadata (site may render content via JavaScript). Review or paste full job text if needed."
          : "Fetched page metadata and job details! Review fields before publishing.",
    };
  } catch (error) {
    return {
      ...baseDraft,
      title: `Opportunity at ${fallbackCompany}`,
      fetchStatus: "blocked",
      fetchMessage:
        error instanceof Error && error.name === "AbortError"
          ? "Target site timed out. Your referral URL is preserved—enter or paste the job text below."
          : "Could not scrape target HTML automatically (site may block bots). Your referral URL is preserved—paste the job description below or fill fields manually.",
    };
  }
}
