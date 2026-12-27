import { NextRequest, NextResponse } from "next/server";
import { runStructuredAi } from "@/lib/ai";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  sanitizeTextInput,
} from "@/lib/security";
import { parseSkills } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface CandidateMatchOutput {
  matches: Array<{
    slug: string;
    matchScore: number;
    whyItFits: string;
  }>;
  summaryNote: string;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "looking",
  "role",
  "roles",
  "job",
  "jobs",
  "work",
  "remote",
  "experience",
  "years",
  "have",
  "need",
  "want",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+.#]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = checkRateLimit("ai-match", ip, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl,
      "Too many AI match queries. Please wait a moment and try again."
    );
  }

  try {
    const body = (await request.json()) as { query?: string };
    const query = sanitizeTextInput(body.query, 1000);
    if (!query || query.length < 4) {
      return NextResponse.json(
        {
          error:
            "Describe your skills, domain, or desired role (at least 4 characters).",
        },
        { status: 400 }
      );
    }

    const jobs = await prisma.job.findMany({
      where: { isActive: true },
      select: {
        slug: true,
        title: true,
        category: true,
        jobType: true,
        workplaceType: true,
        location: true,
        languages: true,
        compensation: true,
        skillsJson: true,
        summary: true,
        company: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
      orderBy: [{ isFeatured: "desc" }, { clickCount: "desc" }, { createdAt: "desc" }],
      take: 300,
    });

    if (jobs.length === 0) {
      return NextResponse.json({
        ok: true,
        provider: "builtin",
        model: "insiders-heuristic-v1",
        usedLiveLlm: false,
        summaryNote: "No active roles are available right now.",
        matches: [],
      });
    }

    const tokens = tokenize(query);
    const wantsMac = /\bmac(book|os)?\b/i.test(query);

    const scored = jobs
      .map((job) => {
        const skills = parseSkills(job.skillsJson);
        const haystack = [
          job.title,
          job.category,
          job.company.name,
          job.location,
          job.workplaceType,
          job.compensation || "",
          skills.join(" "),
          job.summary,
        ]
          .join(" ")
          .toLowerCase();

        let score = 0;
        const matchedTokens: string[] = [];
        for (const tok of tokens) {
          if (job.title.toLowerCase().includes(tok)) {
            score += 6;
            matchedTokens.push(tok);
          } else if (skills.some((s) => s.toLowerCase().includes(tok))) {
            score += 5;
            matchedTokens.push(tok);
          } else if (haystack.includes(tok)) {
            score += 2;
            matchedTokens.push(tok);
          }
        }
        if (wantsMac && haystack.includes("mac")) score += 5;
        if (
          /\b(hourly|part-time|contract|freelance)\b/i.test(query) &&
          /contract|freelance|part/i.test(job.jobType)
        ) {
          score += 2;
        }
        return { job, skills, score, matchedTokens };
      })
      .sort((a, b) => b.score - a.score);

    const shortlist = scored.slice(0, 24);
    const jobBySlug = new Map(shortlist.map((entry) => [entry.job.slug, entry]));

    const catalogText = shortlist
      .map(({ job, skills }) => {
        const topSkills = skills.slice(0, 5).join(", ");
        return `- slug: ${job.slug} | title: ${job.title} | company: ${job.company.name} | category: ${job.category} | pay: ${job.compensation || "N/A"} | workplace: ${job.workplaceType} (${job.location}) | skills: ${topSkills}`;
      })
      .join("\n");

    const systemPrompt = [
      "You are the Insiders247 AI Career Matcher. Match the candidate prompt against the provided active job catalog ONLY.",
      "Pick up to 5 best-matching slugs verbatim from the list. Never invent slugs or mention referrals.",
      "Return ONLY valid JSON matching:",
      "{",
      '  "summaryNote": string (one concise sentence summarizing the match strategy),',
      '  "matches": [{ "slug": string, "matchScore": number (60-98), "whyItFits": string (1 crisp sentence) }]',
      "}",
    ].join("\n");

    const userPrompt = `Candidate Request: "${query}"\n\nAvailable Jobs:\n${catalogText}`;

    const aiRes = await runStructuredAi<CandidateMatchOutput>({
      systemPrompt,
      userPrompt,
      maxTokens: 750,
      fallback: () => ({
        summaryNote:
          shortlist[0]?.score > 0
            ? `Matched top roles using skill and keyword overlap from ${jobs.length} active roles.`
            : `Showing top high-demand opportunities across ${jobs.length} active roles.`,
        matches: shortlist.slice(0, 5).map(({ job, score, matchedTokens }, idx) => ({
          slug: job.slug,
          matchScore:
            score > 0 ? Math.min(96, 68 + Math.min(score * 2, 26)) : 74 - idx * 3,
          whyItFits:
            matchedTokens.length > 0
              ? `Strong match on ${Array.from(new Set(matchedTokens)).slice(0, 4).join(", ")} in ${job.category}.`
              : `High-priority ${job.workplaceType} opportunity in ${job.category}.`,
        })),
      }),
    });

    const validMatches = (Array.isArray(aiRes.data.matches) ? aiRes.data.matches : [])
      .map((m) => {
        const entry = jobBySlug.get(m.slug);
        if (!entry) return null;
        return {
          slug: entry.job.slug,
          title: entry.job.title,
          companyName: entry.job.company.name,
          companySlug: entry.job.company.slug,
          category: entry.job.category,
          compensation: entry.job.compensation,
          workplaceType: entry.job.workplaceType,
          location: entry.job.location,
          matchScore: Math.min(99, Math.max(55, Math.round(Number(m.matchScore) || 78))),
          whyItFits:
            typeof m.whyItFits === "string" && m.whyItFits.trim()
              ? m.whyItFits.trim().slice(0, 260)
              : `Matches your search for ${entry.job.category}.`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 5);

    const finalMatches =
      validMatches.length > 0
        ? validMatches
        : shortlist.slice(0, 5).map(({ job, score, matchedTokens }, idx) => ({
            slug: job.slug,
            title: job.title,
            companyName: job.company.name,
            companySlug: job.company.slug,
            category: job.category,
            compensation: job.compensation,
            workplaceType: job.workplaceType,
            location: job.location,
            matchScore:
              score > 0 ? Math.min(96, 68 + Math.min(score * 2, 26)) : 74 - idx * 3,
            whyItFits:
              matchedTokens.length > 0
                ? `Matches keywords: ${Array.from(new Set(matchedTokens)).slice(0, 4).join(", ")}.`
                : `Featured ${job.workplaceType} role in ${job.category}.`,
          }));

    return NextResponse.json({
      ok: true,
      provider: aiRes.provider,
      model: aiRes.model,
      usedLiveLlm: aiRes.usedLiveLlm,
      summaryNote:
        typeof aiRes.data.summaryNote === "string" && aiRes.data.summaryNote.trim()
          ? aiRes.data.summaryNote.trim().slice(0, 240)
          : `Matched top ${finalMatches.length} opportunities from ${jobs.length} active roles.`,
      matches: finalMatches,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to run AI job matcher." },
      { status: 500 }
    );
  }
}
