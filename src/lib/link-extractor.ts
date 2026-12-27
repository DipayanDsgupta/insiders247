import * as cheerio from "cheerio";
import { formatSummaryPreview } from "@/lib/utils";

export interface ExtractedJobDraft {
  referralUrl: string;
  sourceUrl: string;
  externalId?: string;
  sourcePlatform: string;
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
  availableChoices?: Array<{
    jobId: string;
    title: string;
    compensation: string;
    referralUrl: string;
  }>;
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
  "Sketch",
  "UI/UX",
  "Photoshop",
  "Illustrator",
  "After Effects",
  "Blender",
  "Cinema 4D",
  "3D Modeling",
  "Motion Graphics",
  "Visual Design",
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
    .replace(/^refer\./i, "")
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

function matchCategoryPattern(lower: string): string | null {
  if (/(medical|healthcare|health care|physician|nurse|pharmacist|clinical|bioinformatics|doctor|hospital)/.test(lower)) {
    return "Healthcare & Medical";
  }
  if (/(design|figma|sketch|ui\/ux|3d artist|3d model|graphic|creative|video|illustrator|blender|cinema 4d|after effects)/.test(lower)) {
    return "Design & Creative";
  }
  if (/(engineer|developer|software|python|typescript|react|backend|fullstack|devops)/.test(lower)) {
    return "Software & Engineering";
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
  if (/(ai\b|llm|annotation|rubric|evaluat|trainer|labeling|rlhf|robotics)/.test(lower)) {
    return "AI & Data Training";
  }
  if (/(refer|affiliate|partner program|commission|ambassador)/.test(lower)) {
    return "Referral Program";
  }
  return null;
}

export function inferCategory(text: string, titleHint = ""): string {
  if (titleHint.trim()) {
    const fromTitle = matchCategoryPattern(titleHint.toLowerCase());
    if (fromTitle) return fromTitle;
  }
  return matchCategoryPattern(text.toLowerCase()) ?? "Freelance & Contract";
}

export function inferJobType(text: string): string {
  const lower = text.toLowerCase();
  if (/(referral bonus|partner program|affiliate|commission)/.test(lower)) {
    return "Referral Bonus";
  }
  if (/(hourly contract|\bcontractor\b|\bcontract\b)/.test(lower) && !/(part-time|part time) role/i.test(lower)) {
    return "Contract";
  }
  if (/(part-time|part time|flexible hours)/.test(lower)) {
    return "Part-Time";
  }
  if (/(full-time|full time)/.test(lower)) {
    return "Full-Time";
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
  const normalized = text.replace(/\r?\n+\s*(per hour|\/\s*hr|\/\s*hour)/gi, " $1");
  const patterns = [
    /(\$\s?\d[\d,]*(?:\.\d+)?\s?(?:-|–|to)\s?\$?\s?\d[\d,]*(?:\.\d+)?\s?(?:\/hr|\/hour|per hour|hr|\/yr|\/year|k|bonus)?)/i,
    /(\$\s?\d[\d,]*(?:\.\d+)?\s?(?:\/hr|\/hour|per hour|per referral|bonus))/i,
    /(₹\s?\d[\d,]*(?:\s?(?:-|–|to)\s?₹?\s?\d[\d,]*)?(?:\s?(?:\/hr|\/mo|per month|LPA))?)/i,
    /(€\s?\d[\d,]*(?:\s?(?:-|–|to)\s?€?\s?\d[\d,]*)?(?:\s?(?:\/hr|\/hour|per hour))?)/i,
  ];
  for (const regex of patterns) {
    const match = normalized.match(regex);
    if (match?.[1]) {
      return match[1]
        .replace(/\s+/g, " ")
        .replace(/\s*per hour/i, "/hr")
        .replace(/\s*-\s*/, "–")
        .trim();
    }
  }
  return "";
}

export function extractSkills(text: string): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const skill of KNOWN_SKILLS) {
    const sLower = skill.toLowerCase();
    const matched = /^[a-z0-9 ]+$/i.test(sLower)
      ? new RegExp(`\\b${sLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower)
      : lower.includes(sLower);
    if (matched) {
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
        : parsed &&
            typeof parsed === "object" &&
            Array.isArray((parsed as Record<string, unknown>)["@graph"])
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

interface Micro1ApiJob {
  job_id: string;
  job_name?: string;
  engagement_type?: string | null;
  location_type?: string | null;
  date_posted?: string | null;
  no_of_openings?: number | null;
  company_name?: string | null;
  role_type?: string | null;
  job_type?: string | null;
  domain_slug?: string | null;
  skills?: string[];
  referral_reward_amount?: number | null;
  apply_url?: string | null;
  ideal_monthly_salary_min?: number | null;
  ideal_monthly_salary_max?: number | null;
  ideal_hourly_rate?: { min?: number | null; max?: number | null } | null;
  ideal_yearly_compensation?: { min?: number | null; max?: number | null } | null;
}

function formatMicro1Compensation(item: Micro1ApiJob): string {
  const hr = item.ideal_hourly_rate;
  if (hr && (hr.min || hr.max)) {
    if (hr.min && hr.max && hr.min !== hr.max) return `$${hr.min} – $${hr.max}/hr`;
    return `$${hr.max ?? hr.min}/hr`;
  }
  if (item.ideal_monthly_salary_min || item.ideal_monthly_salary_max) {
    const min = item.ideal_monthly_salary_min;
    const max = item.ideal_monthly_salary_max;
    if (min && max && min !== max) return `$${min.toLocaleString()} – $${max.toLocaleString()}/mo`;
    return `$${(max ?? min)?.toLocaleString()}/mo`;
  }
  const yr = item.ideal_yearly_compensation;
  if (yr && (yr.min || yr.max)) {
    if (yr.min && yr.max && yr.min !== yr.max) {
      return `$${yr.min.toLocaleString()} – $${yr.max.toLocaleString()}/yr`;
    }
    return `$${(yr.max ?? yr.min)?.toLocaleString()}/yr`;
  }
  return "";
}

export async function fetchMicro1ReferralJob(
  cleanReferralUrl: string
): Promise<ExtractedJobDraft | null> {
  const parsed = new URL(cleanReferralUrl);
  const host = parsed.hostname.toLowerCase();
  if (!host.endsWith("micro1.ai")) return null;

  const referralCode =
    parsed.searchParams.get("referralCode") ||
    parsed.searchParams.get("ref") ||
    "";

  // Match /post/<uuid> or /jobs/<uuid>
  const jobIdMatch = parsed.pathname.match(/\/(?:post|jobs)\/([0-9a-f-]{12,})/i);
  const jobId = jobIdMatch?.[1] ?? "";

  let matchedApiJob: Micro1ApiJob | undefined;
  const allPortalJobs: Micro1ApiJob[] = [];

  if (referralCode) {
    try {
      for (let page = 1; page <= 4; page += 1) {
        const apiUrl = `https://prod-api.micro1.ai/api/v1/job/portal/referral/${encodeURIComponent(
          referralCode
        )}/jobs?page=${page}&limit=100`;
        const res = await fetch(apiUrl, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(9000),
        });
        if (!res.ok) break;
        const json = (await res.json()) as { data?: Micro1ApiJob[] };
        const pageRows = json.data ?? [];
        allPortalJobs.push(...pageRows);
        if (jobId) {
          const hit = pageRows.find((j) => j.job_id === jobId);
          if (hit) {
            matchedApiJob = hit;
            break;
          }
        }
        if (pageRows.length < 100) break;
      }
      if (!jobId && !matchedApiJob && allPortalJobs.length > 0) {
        matchedApiJob = allPortalJobs[0];
      }
    } catch {
      // Fall through to HTML scraping if API unavailable
    }
  }

  // Also fetch jobs.micro1.ai/post/<jobId> HTML for JSON-LD / OG description
  const targetJobId = jobId || matchedApiJob?.job_id || "";
  let htmlTitle = "";
  let htmlDescription = "";
  let ldDescription = "";
  let ldLocation = "";
  let ldSalary = "";
  let ogImage = "https://refer.micro1.ai/icon.png";

  if (targetJobId) {
    try {
      const pageRes = await fetch(
        `https://jobs.micro1.ai/post/${encodeURIComponent(targetJobId)}`,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          },
          signal: AbortSignal.timeout(9000),
        }
      );
      if (pageRes.ok) {
        const html = await pageRes.text();
        const $ = cheerio.load(html);
        const jobLd = findJobPostingJsonLd($);
        const ogTitleRaw = $('meta[property="og:title"]').attr("content")?.trim() || "";
        htmlTitle = ogTitleRaw.split("|")[0]?.trim() || $("title").text().split("|")[0]?.trim() || "";
        htmlDescription =
          $('meta[property="og:description"]').attr("content")?.trim() ||
          $('meta[name="description"]').attr("content")?.trim() ||
          "";
        const img = $('meta[property="og:image"]').attr("content")?.trim();
        if (img) ogImage = img;

        if (jobLd) {
          if (typeof jobLd.title === "string" && jobLd.title.trim()) {
            htmlTitle = jobLd.title.trim();
          }
          if (typeof jobLd.description === "string" && jobLd.description.trim()) {
            ldDescription = stripHtmlToReadableText(jobLd.description);
          }
          ldSalary = formatJsonLdSalary(jobLd.baseSalary);
          if (jobLd.jobLocationType === "TELECOMMUTE") {
            ldLocation = "Global Remote";
          }
        }
      }
    } catch {
      // ignore HTML fetch errors when API already gave metadata
    }
  }

  if (!matchedApiJob && !htmlTitle) {
    return null;
  }

  const title = matchedApiJob?.job_name?.trim() || htmlTitle || "micro1 Remote Opportunity";
  const skills = matchedApiJob?.skills?.filter(Boolean) ?? extractSkills(`${title} ${htmlDescription} ${ldDescription}`);
  const compensation =
    (matchedApiJob ? formatMicro1Compensation(matchedApiJob) : "") ||
    ldSalary ||
    extractCompensation(`${ldDescription} ${htmlDescription}`);
  const rewardAmount = matchedApiJob?.referral_reward_amount;
  const referralReward = rewardAmount
    ? `micro1 referral link active ($${rewardAmount} referral reward eligible)`
    : "micro1 direct referral link active";

  const openingsNote = matchedApiJob?.no_of_openings
    ? `- **Open Positions:** ${matchedApiJob.no_of_openings.toLocaleString()} openings`
    : "";
  const domainNote = matchedApiJob?.domain_slug
    ? `- **Domain:** ${matchedApiJob.domain_slug}`
    : "";
  const roleTypeNote = matchedApiJob?.role_type
    ? `- **Role Track:** ${matchedApiJob.role_type}`
    : "";
  const skillsBullet =
    skills.length > 0 ? `- **Required Skills:** ${skills.join(", ")}` : "";

  const structuredNotes = [openingsNote, domainNote, roleTypeNote, skillsBullet]
    .filter(Boolean)
    .join("\n");

  const fullDescription = [
    ldDescription ||
      (htmlDescription
        ? `### Role Overview\n${htmlDescription}`
        : `### Role Overview\nApply for **${title}** at micro1 using the verified referral link.`),
    structuredNotes ? `### Role Highlights\n${structuredNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const summary =
    (htmlDescription && !htmlDescription.startsWith("Required Skills:")
      ? htmlDescription
      : `Remote ${title} role at micro1${
          compensation ? ` (${compensation})` : ""
        }${skills.length ? ` — Skills: ${skills.slice(0, 4).join(", ")}` : ""}.`
    ).slice(0, 240);

  const boundApplyUrl =
    !jobId && matchedApiJob?.apply_url
      ? matchedApiJob.apply_url
      : cleanReferralUrl;

  const availableChoices =
    !jobId && allPortalJobs.length > 1
      ? allPortalJobs.slice(0, 15).map((j) => ({
          jobId: j.job_id,
          title: j.job_name || "Untitled micro1 role",
          compensation: formatMicro1Compensation(j),
          referralUrl:
            j.apply_url ||
            `https://jobs.micro1.ai/post/${j.job_id}${
              referralCode ? `?referralCode=${encodeURIComponent(referralCode)}` : ""
            }`,
        }))
      : undefined;

  return {
    referralUrl: boundApplyUrl,
    sourceUrl: targetJobId
      ? `https://jobs.micro1.ai/post/${targetJobId}`
      : cleanReferralUrl,
    externalId: targetJobId ? `micro1:${targetJobId}` : undefined,
    sourcePlatform: "micro1 Referral",
    title,
    companyName: matchedApiJob?.company_name?.trim() || "micro1",
    companyWebsite: "https://www.micro1.ai",
    companyLogoUrl: ogImage,
    companyDescription:
      "micro1 connects vetted software engineers, researchers, and domain experts with remote AI training and engineering roles worldwide.",
    summary,
    description: fullDescription,
    category: inferCategory(`${title} ${matchedApiJob?.domain_slug ?? ""} ${fullDescription}`),
    jobType:
      matchedApiJob?.engagement_type ||
      inferJobType(`${title} ${fullDescription}`),
    workplaceType:
      matchedApiJob?.location_type ||
      inferWorkplace(`${title} ${fullDescription}`),
    location: ldLocation || matchedApiJob?.location_type || "Worldwide (Remote)",
    languages: "English",
    compensation,
    referralReward,
    skills,
    fetchStatus: "success",
    fetchMessage: !jobId && availableChoices
      ? `Fetched ${allPortalJobs.length} micro1 roles tied to your referral code! Pick a specific job below or publish this one.`
      : "Extracted full micro1 job metadata & bound your referral link!",
    availableChoices,
  };
}

export function parseRenderedMicro1JobHtml(
  rawHtml: string,
  referralUrl: string
): ExtractedJobDraft {
  const $ = cheerio.load(rawHtml);
  const jobLd = findJobPostingJsonLd($);

  const uuidMatch = (referralUrl || rawHtml).match(
    /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  const jobUuid = uuidMatch?.[1]?.toLowerCase() ?? "";

  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() || "";
  const ogDesc =
    $('meta[property="og:description"]').attr("content")?.trim() ||
    $('meta[name="description"]').attr("content")?.trim() ||
    "";
  const ogImage = $('meta[property="og:image"]').attr("content")?.trim() || "";

  // Clone and strip Apply sidebar, forms, buttons, and refer widgets
  const root = $("main, article, body").first().clone();
  root
    .find("script, style, noscript, iframe, svg, form, input, textarea, select")
    .remove();
  root.find("aside, div, section").each((_i, el) => {
    const txt = $(el).text().replace(/\s+/g, " ").trim();
    if (
      txt.length < 700 &&
      (/^(?:Apply now|Enter your email address|Continue with Google|Refer and Earn)/i.test(
        txt
      ) ||
        (/Continue with Google/i.test(txt) && /Continue with LinkedIn/i.test(txt)))
    ) {
      $(el).remove();
    }
  });

  const h1Title = root.find("h1").first().text().replace(/\s+/g, " ").trim();
  const h2Title = root.find("h2").first().text().replace(/\s+/g, " ").trim();
  const title =
    (typeof jobLd?.title === "string" && jobLd.title.trim()) ||
    (h1Title && !/^micro1\.?$/i.test(h1Title) ? h1Title : "") ||
    (h2Title &&
    !/^(?:About micro1|About the opportunity|What you'll do|Required qualifications|Application process|Required Skills)/i.test(
      h2Title
    )
      ? h2Title
      : "") ||
    ogTitle.split("|")[0]?.trim() ||
    "micro1 Remote Opportunity";

  // Extract explicit skill pills before flattening
  const domSkills: string[] = [];
  root.find("span, div, button, a").each((_i, el) => {
    const node = $(el);
    if (node.children().length > 0) return;
    const cls = node.attr("class") || "";
    const txt = node.text().replace(/\s+/g, " ").trim();
    if (
      txt &&
      txt.length >= 2 &&
      txt.length <= 60 &&
      (/rounded|badge|pill|chip|skill/i.test(cls) ||
        node.closest('[class*="skill" i]').length > 0) &&
      !/^(\+\d+|pay|apply|continue|new|high demand|refer and earn|terms|privacy policy|faqs?|micro1\.?)$/i.test(
        txt
      ) &&
      !/^\$|\bhour\b|\byear\b/i.test(txt)
    ) {
      if (!domSkills.includes(txt)) domSkills.push(txt);
    }
  });

  // Walk headings, paragraphs, list items, and leaf divs so React <div> rows are preserved
  const rawDomBlocks: string[] = [];
  root.find("h1, h2, h3, h4, p, li, div").each((_i, el) => {
    const tag = el.tagName?.toLowerCase();
    const node = $(el);
    if (
      tag === "div" &&
      node.children("h1, h2, h3, h4, p, ul, ol, li, div, section, article, aside")
        .length > 0
    ) {
      return;
    }
    const text = node.text().replace(/\s+/g, " ").trim();
    if (!text) return;
    if (tag === "h2" || tag === "h3" || tag === "h4") {
      rawDomBlocks.push(`### ${text}`);
    } else if (tag === "li") {
      rawDomBlocks.push(`- ${text}`);
    } else {
      rawDomBlocks.push(text);
    }
  });
  let extractedMd = rawDomBlocks.join("\n").slice(0, 6000);

  // Clean micro1 page chrome / Apply sidebar lines & promote section headings
  const MICRO1_HEADINGS = new Set([
    "about micro1",
    "about the opportunity",
    "what you'll do",
    "what you’ll do",
    "required qualifications",
    "qualifications",
    "preferred qualifications",
    "responsibilities",
    "key responsibilities",
    "application process",
    "required skills",
    "role details",
  ]);
  const MICRO1_NOISE_RE =
    /^(?:micro1\.?|Apply now|Email|Enter your email address|By clicking any of the "Continue"|Continue|or|Continue with Google|Continue with LinkedIn|Have any questions\?\s*See FAQs?|FAQs?|Refer and Earn\s*\$?[\d,]*|Share your referral link|Terms|Privacy Policy)$/i;

  const domSkillsLower = new Set(domSkills.map((s) => s.toLowerCase()));
  const cleanedLines: string[] = [];
  let seenTitleOnce = false;
  let insideRequiredSkillsHeader = false;
  for (const rawLine of extractedMd.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      if (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] !== "") {
        cleanedLines.push("");
      }
      continue;
    }
    if (MICRO1_NOISE_RE.test(line)) continue;
    if (/^By clicking any of the/i.test(line)) continue;
    if (!seenTitleOnce && line.toLowerCase() === title.toLowerCase()) {
      seenTitleOnce = true;
      continue;
    }
    const bare = line.replace(/^#{1,4}\s+/, "").replace(/:$/, "").trim();
    if (MICRO1_HEADINGS.has(bare.toLowerCase())) {
      if (bare.toLowerCase() === "required skills") {
        insideRequiredSkillsHeader = true;
        continue;
      }
      insideRequiredSkillsHeader = false;
      cleanedLines.push(`### ${bare}`);
      continue;
    }
    if (insideRequiredSkillsHeader && domSkillsLower.has(line.toLowerCase())) {
      continue;
    }
    insideRequiredSkillsHeader = false;

    // Bold key-value rows like Role type:, Location:, Commitment:, Duration:, Compensation:
    const kv = line.match(
      /^(Role type|Location|Commitment|Duration|Compensation|Openings)\s*:\s*(.+)$/i
    );
    if (kv) {
      cleanedLines.push(`- **${kv[1]}:** ${kv[2].trim()}`);
      continue;
    }
    cleanedLines.push(line);
  }
  extractedMd = cleanedLines.join("\n").trim();

  const fullText = root.text().replace(/\s+/g, " ").trim() + "\n" + extractedMd;
  const locMatch = extractedMd.match(/\*\*Location:\*\*\s*([^\n]+)/i);
  const roleTypeMatch = extractedMd.match(/\*\*Role type:\*\*\s*([^\n]+)/i);
  const commitmentMatch = extractedMd.match(/\*\*Commitment:\*\*\s*([^\n]+)/i);
  const compMatch =
    extractedMd.match(/\*\*Compensation:\*\*\s*([^\n]+)/i)?.[1]?.trim() ||
    extractCompensation(`${title}\n${extractedMd}`) ||
    formatJsonLdSalary(jobLd?.baseSalary);

  const opportunityMatch = extractedMd.match(
    /###\s*About the opportunity\s+([\s\S]+?)(?:\n###|\n-\s+\*\*|$)/i
  );
  const opportunityIntro = opportunityMatch?.[1]
    ?.replace(/\s+/g, " ")
    .trim();

  const summarySource =
    opportunityIntro ||
    (ogDesc && !/^Required Skills:/i.test(ogDesc) ? ogDesc : "") ||
    extractedMd.replace(/###\s+/g, "").split("\n").find((l) => l.length > 40) ||
    `Remote ${title} role at micro1.`;

  const combinedForInference = `${title}\n${extractedMd}`;
  const locationText =
    locMatch?.[1]?.trim() ||
    (jobLd?.jobLocationType === "TELECOMMUTE"
      ? "Global Remote"
      : /united states only|us only/i.test(fullText)
        ? "Remote, United States only"
        : "Worldwide (Remote)");

  const jobTypeSignal = `${roleTypeMatch?.[1] || ""} ${commitmentMatch?.[1] || ""} ${combinedForInference}`;
  const jobType = /part-time/i.test(jobTypeSignal)
    ? "Part-Time"
    : /contractor|1099|freelance/i.test(jobTypeSignal)
      ? "Contract"
      : /full-time/i.test(jobTypeSignal)
        ? "Full-Time"
        : inferJobType(jobTypeSignal);

  const mergedSkills =
    domSkills.length > 0
      ? Array.from(new Set([...domSkills, ...extractSkills(combinedForInference)])).slice(
          0,
          12
        )
      : extractSkills(combinedForInference);

  const logoUrl =
    ogImage && !ogImage.includes("google.com/s2/favicons")
      ? ogImage
      : "https://refer.micro1.ai/icon.png";

  return {
    referralUrl,
    sourceUrl: jobUuid ? `https://jobs.micro1.ai/post/${jobUuid}` : referralUrl,
    externalId: jobUuid ? `micro1:${jobUuid}` : undefined,
    sourcePlatform: "micro1 Referral",
    title,
    companyName: "micro1",
    companyWebsite: "https://www.micro1.ai",
    companyLogoUrl: logoUrl,
    companyDescription:
      "micro1 connects vetted software engineers, researchers, and domain specialists with frontier AI training and engineering contracts globally.",
    summary: summarySource.slice(0, 240),
    description:
      extractedMd ||
      `### Role Overview\nApply for **${title}** at **micro1** using the verified application link.`,
    category: inferCategory(combinedForInference, title),
    jobType,
    workplaceType: /remote/i.test(locationText)
      ? "Remote"
      : inferWorkplace(combinedForInference),
    location: locationText,
    languages: "English",
    compensation: compMatch || "",
    referralReward: "micro1 referral link active",
    skills: mergedSkills,
    fetchStatus: "success",
    fetchMessage: "Extracted full micro1 job details from rendered job page.",
  };
}

function extractMercorRscHints(html: string): {
  title?: string;
  description?: string;
  compensation?: string;
} {
  const hints: { title?: string; description?: string; compensation?: string } = {};
  const compMatch = html.match(/\$\s?\d+(?:\.\d+)?\s?(?:-|–|to)\s?\$?\d+(?:\.\d+)?\s?(?:\/hr|per hour)/i);
  if (compMatch) hints.compensation = compMatch[0];

  const titleMatch = html.match(/"title"\s*:\s*"([^"]{6,100})"/);
  if (titleMatch?.[1] && !/mercor/i.test(titleMatch[1])) {
    hints.title = titleMatch[1];
  }
  return hints;
}

function extractUrlFromHtmlOrText(input: string): string {
  const shortLink = input.match(/https:\/\/t\.mercor\.com\/[A-Za-z0-9_-]+/i)?.[0];
  if (shortLink) return shortLink;
  const canonicalRef = input.match(
    /https:\/\/work\.mercor\.com\/jobs\/list_[A-Za-z0-9_-]+[^\s"'<>]*referralCode=[A-Za-z0-9_-]+/i
  )?.[0];
  return canonicalRef ?? "";
}

function formatMercorRate(
  rateMin: unknown,
  rateMax: unknown,
  frequency: unknown,
  fallbackText = ""
): string {
  const min = typeof rateMin === "number" ? rateMin : Number(rateMin);
  const max = typeof rateMax === "number" ? rateMax : Number(rateMax);
  const freq = typeof frequency === "string" ? frequency.toLowerCase() : "";
  const suffix = freq.includes("hour")
    ? "/hr"
    : freq.includes("month")
      ? "/mo"
      : freq.includes("year")
        ? "/yr"
        : "";
  if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max > 0) {
    return `$${min}–$${max}${suffix}`;
  }
  if (Number.isFinite(min) && min > 0) {
    return `$${min}${suffix}`;
  }
  return extractCompensation(fallbackText);
}

function buildMercorBase(
  referralUrl: string,
  listingId = "",
  sourceUrl = ""
): ExtractedJobDraft {
  let fallbackSource = sourceUrl;
  if (!fallbackSource && referralUrl) {
    try {
      const p = new URL(referralUrl);
      fallbackSource = `${p.origin}${p.pathname}`;
    } catch {
      fallbackSource = referralUrl;
    }
  }
  return {
    referralUrl,
    sourceUrl: fallbackSource || "https://work.mercor.com",
    externalId: listingId ? `mercor:${listingId}` : undefined,
    sourcePlatform: "Mercor Referral",
    title: "",
    companyName: "Mercor",
    companyWebsite: "https://mercor.com",
    companyLogoUrl:
      "https://www.google.com/s2/favicons?domain=mercor.com&sz=128",
    companyDescription:
      "Mercor matches vetted engineers, designers, researchers, and domain specialists with high-paying remote AI and consulting contracts.",
    summary: "",
    description: "",
    category: "Freelance & Contract",
    jobType: "Contract",
    workplaceType: "Remote",
    location: "Remote",
    languages: "English",
    compensation: "",
    referralReward:
      "Mercor referral link active (priority referral attribution attached)",
    skills: [],
    fetchStatus: "partial",
    fetchMessage: "",
  };
}

export function cleanMercorDescriptionMarkdown(raw: string): string {
  const unescapedLines = raw
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((rawLine) => {
      // Unescape TipTap/Notion markdown punctuation escapes (e.g. 1\., \-, \[IMP\], \---)
      let line = rawLine
        .trimEnd()
        .replace(/\\([\\`*_{}[\]()#+\-.!>~|&])/g, "$1");

      const trimmed = line.trim();
      if (!trimmed) return "";

      // Drop standalone horizontal rules (---, \---, ***)
      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        return "";
      }

      // Normalize #, ##, ###, #### headings -> crisp ### Heading
      const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
      if (headingMatch?.[1]) {
        let headingText = headingMatch[1].trim();
        headingText = headingText
          .replace(/^\*{1,2}(.+?)\*{1,2}$/, "$1")
          .replace(/^__(.+?)__$/, "$1")
          .replace(/^\d+[.)]\s+/, "")
          .replace(/:$/, "")
          .trim();
        if (headingText) {
          return `\n### ${headingText}`;
        }
        return "";
      }

      // Convert unicode bullet markers (•, ●, ◦) to standard markdown bullets
      if (/^[•●◦]\s+/.test(trimmed)) {
        line = `- ${trimmed.replace(/^[•●◦]\s+/, "")}`;
      }

      return line;
    });

  return unescapedLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseMercorHtmlDocument(
  html: string,
  providedReferralUrl: string
): ExtractedJobDraft {
  const $ = cheerio.load(html);
  const jobLd = findJobPostingJsonLd($);
  const rscHints = extractMercorRscHints(html);

  const canonicalHref = $('link[rel="canonical"]').attr("href")?.trim() || "";
  const ogUrl = $('meta[property="og:url"]').attr("content")?.trim() || "";
  const providedListingMatch = providedReferralUrl.match(/(list_[A-Za-z0-9_-]+)/);

  let nextRole: Record<string, unknown> | null = null;
  const nextDataRaw = $("script#__NEXT_DATA__").html();
  if (nextDataRaw) {
    try {
      const nextJson = JSON.parse(nextDataRaw) as {
        props?: { pageProps?: { role?: Record<string, unknown> } };
      };
      const candidateRole = nextJson?.props?.pageProps?.role;
      const candidateId =
        typeof candidateRole?.listingId === "string" ? candidateRole.listingId : "";
      // On /explore?listingId=..., Next.js __NEXT_DATA__ can hold a stale initial SSR listing
      const isExploreDrawerMismatch =
        /work\.mercor\.com\/explore/i.test(canonicalHref || providedReferralUrl) &&
        providedListingMatch &&
        candidateId &&
        candidateId !== providedListingMatch[1];
      if (candidateRole && !isExploreDrawerMismatch) {
        nextRole = candidateRole;
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const inputRefVal =
    $('input[value*="t.mercor.com"]').attr("value")?.trim() || "";
  const discoveredRef =
    inputRefVal || extractUrlFromHtmlOrText(html) || ogUrl || canonicalHref;

  const finalReferralUrl = providedReferralUrl.trim() || discoveredRef;

  const ldIdentifier =
    jobLd?.identifier &&
    typeof jobLd.identifier === "object" &&
    typeof (jobLd.identifier as Record<string, unknown>).value === "string"
      ? ((jobLd.identifier as Record<string, unknown>).value as string)
      : "";
  const listFromUrls =
    canonicalHref.match(/(list_[A-Za-z0-9_-]+)/)?.[1] ||
    finalReferralUrl.match(/(list_[A-Za-z0-9_-]+)/)?.[1] ||
    providedListingMatch?.[1] ||
    html.match(/saved from url=[^\n>]*?(list_[A-Za-z0-9_-]+)/i)?.[1] ||
    "";
  const listingId =
    (typeof nextRole?.listingId === "string" && nextRole.listingId) ||
    ldIdentifier ||
    listFromUrls;

  const cleanSourceUrl =
    (listingId ? `https://work.mercor.com/jobs/${listingId}` : "") ||
    canonicalHref;

  const ogTitle =
    $('meta[property="og:title"]').attr("content")?.trim() ||
    $('meta[name="twitter:title"]').attr("content")?.trim() ||
    "";
  const ogDesc =
    $('meta[property="og:description"]').attr("content")?.trim() ||
    $('meta[name="description"]').attr("content")?.trim() ||
    "";
  const drawerHeading = $('[data-test="listing-description-page"] h1, [data-test="listing-description-page"] h2')
    .first()
    .text()
    .trim();
  const h1 = drawerHeading || $("h1").first().text().trim();

  const title =
    (typeof nextRole?.title === "string" && nextRole.title.trim()) ||
    (typeof jobLd?.title === "string" && jobLd.title.trim()) ||
    rscHints.title ||
    (h1 && h1.length > 4 && !/^mercor$/i.test(h1) ? h1 : "") ||
    ogTitle.replace(/\s*-\s*Mercor Jobs$/i, "").split(/\s+[|\-–—]\s+/)[0]?.trim() ||
    "Mercor Remote Opportunity";

  let description = "";
  if (typeof nextRole?.description === "string" && nextRole.description.trim()) {
    description = cleanMercorDescriptionMarkdown(nextRole.description);
  } else if (typeof jobLd?.description === "string" && jobLd.description.trim()) {
    description = stripHtmlToReadableText(jobLd.description);
  } else {
    const drawerRoot = $('[data-test="listing-description-page"]').first();
    const sections = $("#listing-details section")
      .map((_, el) => stripHtmlToReadableText($(el).html() ?? ""))
      .get()
      .filter(Boolean);
    if (sections.length > 0) {
      description = sections.join("\n\n");
    } else if (drawerRoot.length > 0) {
      const cleanedDrawer = drawerRoot.clone();
      cleanedDrawer.find("aside, nav, footer").remove();
      description = stripHtmlToReadableText(cleanedDrawer.html() ?? "");
    } else {
      const main = $("main, article").first();
      if (main.length > 0) {
        const cleanedMain = main.clone();
        // Strip trailing "Similar opportunities" / footer marketing blocks before text extraction
        cleanedMain.find("h2, h3").each((_, el) => {
          const txt = $(el).text().trim();
          if (/^(similar opportunities|one interview, real results)/i.test(txt)) {
            $(el).parent().remove();
          }
        });
        description = stripHtmlToReadableText(cleanedMain.html() ?? "");
      }
      if (!description || description.length < 60) {
        description = ogDesc;
      }
    }
    description = description
      .replace(/\n*(?:#{1,4}\s*)?Similar opportunities[\s\S]*$/i, "")
      .trim();
  }

  const companyName =
    (typeof nextRole?.companyName === "string" && nextRole.companyName.trim()) ||
    "Mercor";
  const companyWebsite =
    (typeof nextRole?.companyWebsite === "string" &&
      nextRole.companyWebsite.trim()) ||
    "https://mercor.com";
  const companyDescription =
    (typeof nextRole?.companyDescription === "string" &&
      nextRole.companyDescription.trim()) ||
    "Mercor matches vetted engineers, designers, researchers, and domain specialists with high-paying remote AI and consulting contracts.";

  const domRate = $('[data-test="listing-rate-range"]').first().text().trim();
  const domRateUnit = $('[data-test="listing-rate-range-text"]')
    .first()
    .text()
    .trim();
  const combinedRateDom = domRate ? `${domRate} ${domRateUnit}`.trim() : "";

  const compensation =
    formatMercorRate(
      nextRole?.rateMin,
      nextRole?.rateMax,
      nextRole?.payRateFrequency || nextRole?.commitment
    ) ||
    formatJsonLdSalary(jobLd?.baseSalary) ||
    extractCompensation(combinedRateDom) ||
    rscHints.compensation ||
    extractCompensation(`${title}\n${description}`);

  const commitmentText =
    (typeof nextRole?.commitment === "string" && nextRole.commitment) ||
    $('[data-test="listing-commitment"]').first().text().trim();
  const locationText =
    (typeof nextRole?.location === "string" && nextRole.location.trim()) ||
    $('[data-test="listing-location"]').first().text().trim() ||
    "Remote";
  const arrangementText =
    typeof nextRole?.workArrangement === "string"
      ? nextRole.workArrangement
      : locationText;

  const referralAmount =
    typeof nextRole?.referralAmount === "number" ? nextRole.referralAmount : null;
  const referralReward = referralAmount
    ? `Mercor referral active ($${referralAmount} referral tier)`
    : "Mercor referral link active (priority referral attribution attached)";

  const signalText = `${title}\n${commitmentText}\n${description}`;
  const isThin =
    title === "Mercor Remote Opportunity" || description.length < 50;

  const firstParagraph = description
    .replace(/^#{1,4}\s+.*$/gm, "")
    .split(/\n+/)
    .map((line) => line.replace(/^[-*]\s+/, "").trim())
    .find((line) => line.length > 30);

  return {
    ...buildMercorBase(finalReferralUrl, listingId, cleanSourceUrl),
    companyName,
    companyWebsite,
    companyDescription,
    title,
    summary: formatSummaryPreview(
      firstParagraph || ogDesc || `Apply to ${title} at ${companyName}.`,
      220
    ),
    description:
      description ||
      `### Role Overview\nApply for **${title}** at ${companyName}.`,
    category: inferCategory(signalText, title),
    jobType: /hourly|contract/i.test(commitmentText)
      ? "Contract"
      : inferJobType(signalText),
    workplaceType: inferWorkplace(`${arrangementText} ${locationText}`),
    location: locationText || "Remote",
    compensation,
    referralReward,
    skills: extractSkills(signalText),
    fetchStatus: isThin ? "partial" : "success",
    fetchMessage: isThin
      ? "Fetched Mercor metadata (some details load dynamically). Paste extra job text if needed."
      : `Extracted full Mercor role details${listingId ? ` (${listingId})` : ""} & bound your referral link!`,
  };
}

function isLeadingUiNoiseLine(line: string): boolean {
  const normalized = line.trim().toLowerCase();
  if (!normalized) return true;
  // Ignore copied logo alt text, markdown images for logos, and top nav items
  if (
    /^(company\s+)?logo(\s+image)?$/.test(normalized) ||
    /^\[?!\[[^\]]*logo[^\]]*\]/.test(normalized) ||
    /^[a-z0-9._-]+\s+logo$/.test(normalized)
  ) {
    return true;
  }
  return new Set([
    "browse",
    "view all opportunities",
    "start application",
    "save",
    "open user menu",
    "skip to content",
    "menu",
    "sign in",
    "log in",
  ]).has(normalized);
}

function extractMercorFromCopiedText(
  rawText: string,
  providedReferralUrl: string
): ExtractedJobDraft {
  const discoveredRef = extractUrlFromHtmlOrText(rawText);
  const finalReferralUrl = providedReferralUrl.trim() || discoveredRef;

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract Mercor referral tier if shown before stripping footer
  const referralMatch = rawText.match(/Earn up to \$(\d[\d,]*) by referring/i);
  const referralReward = referralMatch?.[1]
    ? `Mercor referral active ($${referralMatch[1]} referral tier)`
    : "Mercor referral link active (priority referral attribution attached)";

  // Skip leading logo text, empty lines, and navigation crumbs from Ctrl+A copy
  let startIdx = 0;
  while (startIdx < lines.length && isLeadingUiNoiseLine(lines[startIdx])) {
    startIdx += 1;
  }

  const rawTitleLine = lines[startIdx] ?? "Mercor Remote Opportunity";
  const title = rawTitleLine.replace(/\s*-\s*Mercor Jobs$/i, "").slice(0, 140);

  // Collect header metadata lines until the actual job body begins
  const sectionStartRe =
    /^(Role Overview|Qualifications|Requirements|Responsibilities|Job Details|About the Role|Application and Onboarding Process|Contract and Payment Terms|About Mercor):?$/i;
  const footerCutoffRe =
    /^(Earn up to \$?\d[\d,]* by referring|Similar opportunities|One interview,\s*real results|Explore all opportunities|We and our vendors use cookies|Accept AllReject All|Posted\s+(?:a|an|\d+)\s+(?:day|week|month|year)s?\s+ago$)/i;

  const metaLines: string[] = [];
  let bodyStartIdx = startIdx + 1;
  let companyName = "Mercor";
  let companyWebsite = "https://mercor.com";

  while (bodyStartIdx < lines.length) {
    const line = lines[bodyStartIdx];
    if (sectionStartRe.test(line) || footerCutoffRe.test(line)) {
      break;
    }

    // Stop treating as short metadata if line looks like a real paragraph
    if (
      line.length > 75 &&
      !/^\[.+\]\(https?:\/\/.+\)$/.test(line) &&
      !/^Posted by /i.test(line)
    ) {
      break;
    }

    const postedMatch = line.match(/^Posted by\s+(.+)$/i);
    if (postedMatch?.[1]) {
      companyName = postedMatch[1].trim();
    }
    const mdSiteMatch = line.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (mdSiteMatch?.[2] && !/work\.mercor\.com\/jobs/i.test(mdSiteMatch[2])) {
      companyWebsite = mdSiteMatch[2].replace(/\/$/, "");
    }

    metaLines.push(line);
    bodyStartIdx += 1;
  }

  // Filter out the logged-in "Application / 3 of 6 steps completed / ..." progress accordion
  const applicationUiLines = new Set([
    "application",
    "resume",
    "mercor project interest form",
    "brief introduction",
    "core",
    "odin assessment",
    "availability",
    "work authorization",
    "not done",
    "start application",
    "save",
  ]);
  const cleanBodyLines: string[] = [];
  const headingLineSet = new Set([
    "role overview",
    "qualifications",
    "requirements",
    "responsibilities",
    "job details",
    "application and onboarding process",
    "contract and payment terms",
    "about mercor",
  ]);

  let inApplicationWidget = false;
  let currentSection = "";
  const listSections = new Set([
    "qualifications",
    "requirements",
    "responsibilities",
    "job details",
    "application and onboarding process",
    "contract and payment terms",
  ]);
  for (let i = bodyStartIdx; i < lines.length; i += 1) {
    const line = lines[i];
    if (footerCutoffRe.test(line)) {
      break;
    }
    if (
      line === `${title} - Mercor Jobs` ||
      /^\[Cookie Policy\]\(/i.test(line)
    ) {
      break;
    }
    if (/^Application$/i.test(line)) {
      inApplicationWidget = true;
      continue;
    }
    if (inApplicationWidget) {
      if (sectionStartRe.test(line)) {
        inApplicationWidget = false;
      } else {
        continue;
      }
    }
    const lowerLine = line.toLowerCase();
    if (
      applicationUiLines.has(lowerLine) ||
      /^\d+ of \d+ steps completed$/i.test(line) ||
      /^\d+%$/.test(line) ||
      /^(Uploaded|Completed) on \d{1,2}\/\d{1,2}\/\d{2,4}$/i.test(line) ||
      /^All application steps are reused whenever another role/i.test(line)
    ) {
      continue;
    }

    const strippedHeading = line.replace(/:$/, "");
    if (headingLineSet.has(strippedHeading.toLowerCase())) {
      currentSection = strippedHeading.toLowerCase();
      cleanBodyLines.push(`\n### ${strippedHeading}`);
    } else if (
      listSections.has(currentSection) &&
      !/^[-*]\s+/.test(line) &&
      !/^(We consider all qualified applicants|Please note:)/i.test(line)
    ) {
      cleanBodyLines.push(`- ${line}`);
    } else {
      cleanBodyLines.push(line);
    }
  }

  const description = cleanMercorDescriptionMarkdown(
    cleanBodyLines.join("\n")
  );
  const headerBlock = metaLines.join("\n");
  const cleanSignalText = `${title}\n${headerBlock}\n${description}`;

  const compensation =
    extractCompensation(headerBlock) || extractCompensation(cleanSignalText);
  const jobType = /hourly contract/i.test(headerBlock)
    ? "Contract"
    : inferJobType(cleanSignalText);
  const workplaceType = inferWorkplace(headerBlock || cleanSignalText);
  const locationMatch = metaLines.find((l) =>
    /^(Remote|Hybrid|On-site|Worldwide|United States|Global Remote)/i.test(l)
  );

  const firstSummaryLine = cleanBodyLines
    .map((l) => l.replace(/^###\s+.*$/, "").trim())
    .find((l) => l.length > 30);

  return {
    ...buildMercorBase(finalReferralUrl, "", finalReferralUrl),
    companyName,
    companyWebsite,
    title,
    summary: formatSummaryPreview(
      firstSummaryLine || `Apply to ${title} at ${companyName}.`,
      220
    ),
    description: description || rawText.trim(),
    category: inferCategory(cleanSignalText, title),
    jobType,
    workplaceType,
    location: locationMatch || "Remote",
    compensation,
    referralReward,
    skills: extractSkills(cleanSignalText),
    fetchStatus: description.length > 60 ? "success" : "partial",
    fetchMessage:
      description.length > 60
        ? "Parsed full Mercor job details from copied page text & kept your referral link locked!"
        : "Parsed details from pasted text.",
  };
}

async function enrichMercorDraft(
  cleanReferralUrl: string,
  baseDraft: ExtractedJobDraft
): Promise<ExtractedJobDraft> {
  const parsed = new URL(cleanReferralUrl);
  const listMatch = parsed.pathname.match(/(list_[A-Za-z0-9_-]+)/);
  const listingId = listMatch?.[1] ?? "";
  const mercorBase = {
    ...buildMercorBase(cleanReferralUrl, listingId, `${parsed.origin}${parsed.pathname}`),
    sourceUrl: baseDraft.sourceUrl || `${parsed.origin}${parsed.pathname}`,
  };

  try {
    const response = await fetch(cleanReferralUrl, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(9000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!response.ok) {
      return {
        ...mercorBase,
        title: "Mercor Remote Opportunity",
        fetchStatus: "partial",
        fetchMessage: `Mercor returned HTTP ${response.status} (Cloudflare protection). Your Mercor referral link is locked—paste the copied job text or page HTML below to auto-fill all fields.`,
      };
    }

    const html = await response.text();
    if (/Attention Required! \| Cloudflare|cf-error-details/i.test(html)) {
      return {
        ...mercorBase,
        title: "Mercor Remote Opportunity",
        fetchStatus: "partial",
        fetchMessage:
          "Mercor page is protected by Cloudflare. Your Mercor referral link is locked—paste the copied job text or page HTML below to auto-fill all fields.",
      };
    }

    const parsedDraft = parseMercorHtmlDocument(html, cleanReferralUrl);

    // Cross-enrich from Mercor's public Ashby job board if description is thin
    if (!parsedDraft.description || parsedDraft.description.length < 80) {
      try {
        const ashbyRes = await fetch(
          "https://api.ashbyhq.com/posting-api/job-board/mercor",
          { signal: AbortSignal.timeout(5000) }
        );
        if (ashbyRes.ok) {
          const ashbyData = (await ashbyRes.json()) as {
            jobs?: Array<{
              title?: string;
              descriptionHtml?: string;
              descriptionPlain?: string;
            }>;
          };
          const match = ashbyData.jobs?.find(
            (j) =>
              j.title &&
              parsedDraft.title.toLowerCase().includes(j.title.toLowerCase())
          );
          if (match) {
            parsedDraft.description =
              (match.descriptionHtml
                ? stripHtmlToReadableText(match.descriptionHtml)
                : match.descriptionPlain) || parsedDraft.description;
          }
        }
      } catch {
        // optional enrichment
      }
    }

    return parsedDraft;
  } catch {
    return {
      ...mercorBase,
      title: "Mercor Remote Opportunity",
      fetchStatus: "partial",
      fetchMessage:
        "Could not fetch Mercor page directly. Your Mercor referral link is locked—paste the copied job text or page HTML below to auto-fill all fields.",
    };
  }
}

export function extractFromRawText(
  rawText: string,
  referralUrl: string
): ExtractedJobDraft {
  const cleanUrl = referralUrl.trim();
  const isHtmlInput =
    /<html\b|<head\b|<body\b|__NEXT_DATA__|application\/ld\+json|<!DOCTYPE html/i.test(
      rawText
    );
  const looksLikeMercor =
    /mercor\.com/i.test(cleanUrl) ||
    /Posted by Mercor|work\.mercor\.com|t\.mercor\.com|"listingId"\s*:\s*"list_|Earn up to \$?\d[\d,]* by referring|Application and Onboarding Process/i.test(
      rawText
    );
  const looksLikeMicro1 =
    /micro1\.ai/i.test(cleanUrl) ||
    (/jobs\.micro1\.ai|About micro1/i.test(rawText) &&
      /About the opportunity|What you'll do|Required qualifications/i.test(rawText));

  if (isHtmlInput) {
    if (looksLikeMercor) {
      return parseMercorHtmlDocument(rawText, cleanUrl);
    }
    if (looksLikeMicro1) {
      return parseRenderedMicro1JobHtml(rawText, cleanUrl);
    }

    const $ = cheerio.load(rawText);
    const jobLd = findJobPostingJsonLd($);
    const canonicalHref = $('link[rel="canonical"]').attr("href")?.trim() || "";
    const effectiveUrl = cleanUrl || canonicalHref || "https://partner.com";
    let host = "partner.com";
    let origin = "";
    try {
      const parsed = new URL(effectiveUrl);
      host = parsed.hostname;
      origin = parsed.origin;
    } catch {
      host = "partner.com";
    }
    const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() || "";
    const h1 = $("h1").first().text().trim();
    const title =
      (typeof jobLd?.title === "string" && jobLd.title.trim()) ||
      h1 ||
      ogTitle ||
      `Opportunity at ${titleCaseCompanyFromHost(host)}`;
    const description =
      (typeof jobLd?.description === "string" &&
        stripHtmlToReadableText(jobLd.description)) ||
      stripHtmlToReadableText($("main, article").first().html() || rawText);
    const combined = `${title}\n${description}`;
    return {
      referralUrl: effectiveUrl,
      sourceUrl: canonicalHref || effectiveUrl,
      sourcePlatform: "HTML Paste",
      title,
      companyName: titleCaseCompanyFromHost(host),
      companyWebsite: origin,
      companyLogoUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`,
      companyDescription: `${titleCaseCompanyFromHost(host)} offers remote, freelance, and contract opportunities.`,
      summary: description.replace(/###\s+/g, "").split("\n")[0]?.slice(0, 220) || title,
      description,
      category: inferCategory(combined, title),
      jobType: inferJobType(combined),
      workplaceType: inferWorkplace(combined),
      location: "Remote",
      languages: "English",
      compensation:
        formatJsonLdSalary(jobLd?.baseSalary) || extractCompensation(combined),
      referralReward: "Direct partner access included",
      skills: extractSkills(combined),
      fetchStatus: "success",
      fetchMessage: "Extracted job metadata from pasted HTML source.",
    };
  }

  if (looksLikeMercor) {
    return extractMercorFromCopiedText(rawText, cleanUrl);
  }

  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let genericStart = 0;
  while (
    genericStart < rawLines.length &&
    isLeadingUiNoiseLine(rawLines[genericStart])
  ) {
    genericStart += 1;
  }
  const lines = rawLines.slice(genericStart);

  let host = "partner.com";
  let origin = "";
  let pathname = "";
  try {
    const u = new URL(cleanUrl);
    host = u.hostname;
    origin = u.origin;
    pathname = u.pathname;
  } catch {
    host = "partner.com";
    origin = "";
  }

  const isMicro1 = host.toLowerCase().endsWith("micro1.ai");
  const guessedCompany = isMicro1 ? "micro1" : titleCaseCompanyFromHost(host);

  const title =
    lines[0]?.slice(0, 120) || `Freelance Opportunity at ${guessedCompany}`;
  const body = lines.slice(1).join("\n") || rawText.trim();
  const summary =
    lines.find((l, idx) => idx > 0 && l.length > 35)?.slice(0, 220) ||
    body.slice(0, 220);

  return {
    referralUrl: cleanUrl,
    sourceUrl: origin && pathname ? `${origin}${pathname}` : cleanUrl,
    sourcePlatform: isMicro1 ? "micro1 Referral" : "Manual / Paste",
    title,
    companyName: guessedCompany,
    companyWebsite: isMicro1 ? "https://www.micro1.ai" : origin,
    companyLogoUrl: isMicro1
      ? "https://refer.micro1.ai/icon.png"
      : host
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
        : "",
    companyDescription: `${guessedCompany} offers remote, freelance, and contract opportunities.`,
    summary,
    description: body || title,
    category: inferCategory(rawText, title),
    jobType: inferJobType(rawText),
    workplaceType: inferWorkplace(rawText),
    location: /worldwide|global|remote/i.test(rawText) ? "Worldwide" : "Remote",
    languages: "English",
    compensation: extractCompensation(rawText),
    referralReward: "Direct partner access included",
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
  const hostLower = parsedInitial.hostname.toLowerCase();
  const fallbackCompany = titleCaseCompanyFromHost(parsedInitial.hostname);
  const fallbackFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
    parsedInitial.hostname
  )}&sz=128`;

  const baseDraft: ExtractedJobDraft = {
    referralUrl: cleanReferralUrl,
    sourceUrl: `${parsedInitial.origin}${parsedInitial.pathname}`,
    sourcePlatform: "Manual / Referral Link",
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

  // Dedicated micro1 referral adapter
  if (hostLower.endsWith("micro1.ai")) {
    const micro1Draft = await fetchMicro1ReferralJob(cleanReferralUrl);
    if (micro1Draft) return micro1Draft;
  }

  // Dedicated Mercor referral adapter
  if (hostLower.endsWith("mercor.com")) {
    return enrichMercorDraft(cleanReferralUrl, baseDraft);
  }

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
    baseDraft.sourceUrl = `${finalParsed.origin}${finalParsed.pathname}`;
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

    let title = "";
    if (typeof jobLd?.title === "string" && jobLd.title.trim()) {
      title = jobLd.title.trim();
    } else if (h1Title && h1Title.length >= 4 && h1Title.length <= 120) {
      title = h1Title;
    } else {
      title = (ogTitle || htmlTitle).split(/\s+[|\-–—]\s+/)[0]?.trim() || "";
    }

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
