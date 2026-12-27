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

interface JobAssistPayload {
  fitScore: number;
  fitVerdict: string;
  matchedStrengths: string[];
  gapsToAddress: string[];
  applicationPitch: string;
  interviewPrep: Array<{
    question: string;
    tip: string;
  }>;
}

function buildFallbackAssist(
  job: {
    title: string;
    category: string;
    workplaceType: string;
    location: string;
    compensation: string | null;
    description: string;
    skillsJson: string;
    company: { name: string };
  },
  userBackground: string
): JobAssistPayload {
  const jobSkills = parseSkills(job.skillsJson);
  const bgLower = userBackground.toLowerCase();
  const titleTokens = job.title
    .toLowerCase()
    .split(/[^a-z0-9+.#]+/)
    .filter((w) => w.length >= 3);

  const matchedSkills = jobSkills.filter((skill) =>
    bgLower.includes(skill.toLowerCase())
  );
  const unmatchedSkills = jobSkills.filter(
    (skill) => !bgLower.includes(skill.toLowerCase())
  );
  const titleHits = userBackground
    ? titleTokens.filter((t) => bgLower.includes(t))
    : [];

  let fitScore = 72;
  if (userBackground) {
    const ratio =
      jobSkills.length > 0
        ? matchedSkills.length / Math.max(1, Math.min(jobSkills.length, 5))
        : titleHits.length / Math.max(1, Math.min(titleTokens.length, 4));
    fitScore = Math.min(
      95,
      Math.max(54, Math.round(58 + ratio * 34 + Math.min(titleHits.length * 4, 8)))
    );
  }

  const fitVerdict = !userBackground
    ? "Role Breakdown Ready — paste your skills or bio above for personalized scoring."
    : fitScore >= 82
      ? "Strong Alignment — highlight your direct domain execution and measurable output."
      : fitScore >= 68
        ? "Good Foundation — emphasize transferable projects and communication clarity."
        : "Growth Match — lead with relevant technical fundamentals and quick ramp-up speed.";

  const matchedStrengths =
    matchedSkills.length > 0
      ? matchedSkills.slice(0, 4).map((s) => `Direct experience with ${s}`)
      : [
          `Alignment with ${job.category} workflows at ${job.company.name}`,
          `Ready for ${job.workplaceType} asynchronous delivery (${job.location})`,
          ...(job.compensation
            ? [`Target contract tier aligned (${job.compensation})`]
            : []),
        ];

  const gapsToAddress =
    unmatchedSkills.length > 0
      ? unmatchedSkills
          .slice(0, 3)
          .map((s) => `Demonstrate concrete examples or familiarity with ${s}`)
      : [
          "Quantify recent project outcomes, quality benchmarks, or review metrics",
          "Confirm hardware/environment readiness and weekly availability upfront",
        ];

  const coreSkillsText =
    matchedSkills.length > 0
      ? matchedSkills.slice(0, 3).join(", ")
      : jobSkills.slice(0, 3).join(", ") || job.category;

  const applicationPitch = userBackground
    ? `I am applying for the ${job.title} role at ${job.company.name}, bringing hands-on background in ${coreSkillsText}. My experience aligns directly with the analytical rigor and independent delivery required for ${job.category} work. I am available immediately for ${job.workplaceType.toLowerCase()} collaboration and look forward to completing the screening evaluation.`
    : `As a specialist in ${coreSkillsText}, I am excited to apply for the ${job.title} role at ${job.company.name}. I bring structured problem-solving, clear written reasoning, and reliable independent execution for ${job.workplaceType.toLowerCase()} contract milestones. I am ready to complete the onboarding assessment promptly.`;

  const interviewPrep = [
    {
      question: `Walk through a complex ${job.category} problem you solved recently and how you verified quality.`,
      tip: "Explain your step-by-step reasoning, edge cases caught, and measurable outcome in under 90 seconds.",
    },
    {
      question: `How do you evaluate ambiguous outputs or edge-case specifications in ${coreSkillsText}?`,
      tip: "Describe a clear rubric: accuracy, reproducibility, clarity, and failure-mode testing.",
    },
    {
      question: `Why is your background a fit for ${job.company.name}'s ${job.workplaceType.toLowerCase()} evaluation workflow?`,
      tip: "Highlight autonomous time management, clear documentation habits, and domain depth.",
    },
  ];

  return {
    fitScore,
    fitVerdict,
    matchedStrengths,
    gapsToAddress,
    applicationPitch,
    interviewPrep,
  };
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = checkRateLimit("ai-job-assist", ip, 25, 10 * 60 * 1000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl,
      "Too many AI Coach requests. Please wait briefly before retrying."
    );
  }

  try {
    const body = (await request.json()) as {
      jobSlug?: string;
      userBackground?: string;
    };

    const jobSlug = sanitizeTextInput(body.jobSlug, 160);
    if (!jobSlug) {
      return NextResponse.json(
        { error: "Missing job identifier." },
        { status: 400 }
      );
    }

    const userBackground = sanitizeTextInput(body.userBackground, 2000) ?? "";

    const job = await prisma.job.findFirst({
      where: { slug: jobSlug, isActive: true },
      select: {
        slug: true,
        title: true,
        category: true,
        jobType: true,
        workplaceType: true,
        location: true,
        languages: true,
        compensation: true,
        summary: true,
        description: true,
        skillsJson: true,
        company: {
          select: {
            name: true,
            industry: true,
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json(
        { error: "Active job not found." },
        { status: 404 }
      );
    }

    const skills = parseSkills(job.skillsJson);
    const systemPrompt = [
      "You are the Insiders247 AI Career Copilot helping specialists evaluate role fit and prepare for technical/AI-lab assessments.",
      "Never mention referrals or affiliate links.",
      "Return ONLY valid JSON matching this exact schema:",
      "{",
      '  "fitScore": number (integer 45-99),',
      '  "fitVerdict": string (max 140 chars),',
      '  "matchedStrengths": string[] (2-4 concise bullets),',
      '  "gapsToAddress": string[] (2-3 concise bullets),',
      '  "applicationPitch": string (3 crisp first-person sentences tailored to the job),',
      '  "interviewPrep": [{ "question": string, "tip": string }] (exactly 3 items)',
      "}",
    ].join("\n");

    const userPrompt = [
      `Role: ${job.title} at ${job.company.name} (${job.company.industry})`,
      `Category: ${job.category} | Type: ${job.jobType} | Workplace: ${job.workplaceType} | Location: ${job.location}`,
      `Compensation: ${job.compensation || "Competitive"} | Languages: ${job.languages}`,
      `Skills: ${skills.join(", ") || "See description"}`,
      `Summary: ${job.summary.slice(0, 500)}`,
      `Description Excerpt: ${job.description.slice(0, 1800)}`,
      userBackground
        ? `Candidate Profile / Skills: ${userBackground}`
        : "Candidate Profile / Skills: Not provided yet — score based on general senior domain readiness (around 75) and tailor tips to the job requirements.",
    ].join("\n\n");

    const result = await runStructuredAi<JobAssistPayload>({
      systemPrompt,
      userPrompt,
      maxTokens: 900,
      fallback: () => buildFallbackAssist(job, userBackground),
    });

    const raw = result.data;
    const sanitized: JobAssistPayload = {
      fitScore: Math.min(99, Math.max(40, Math.round(Number(raw.fitScore) || 74))),
      fitVerdict:
        typeof raw.fitVerdict === "string" && raw.fitVerdict.trim()
          ? raw.fitVerdict.trim().slice(0, 220)
          : "Role Readiness Report Ready",
      matchedStrengths: Array.isArray(raw.matchedStrengths)
        ? raw.matchedStrengths
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .slice(0, 4)
        : [],
      gapsToAddress: Array.isArray(raw.gapsToAddress)
        ? raw.gapsToAddress
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .slice(0, 3)
        : [],
      applicationPitch:
        typeof raw.applicationPitch === "string" && raw.applicationPitch.trim()
          ? raw.applicationPitch.trim().slice(0, 900)
          : buildFallbackAssist(job, userBackground).applicationPitch,
      interviewPrep: Array.isArray(raw.interviewPrep)
        ? raw.interviewPrep
            .filter(
              (item): item is { question: string; tip: string } =>
                Boolean(item) &&
                typeof item.question === "string" &&
                typeof item.tip === "string"
            )
            .slice(0, 3)
        : buildFallbackAssist(job, userBackground).interviewPrep,
    };

    return NextResponse.json({
      ok: true,
      provider: result.provider,
      model: result.model,
      usedLiveLlm: result.usedLiveLlm,
      analysis: sanitized,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate AI role brief." },
      { status: 500 }
    );
  }
}
