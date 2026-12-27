"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Sparkles,
  Target,
} from "lucide-react";

interface AiJobCoachProps {
  jobSlug: string;
  jobTitle: string;
  companyName: string;
  compact?: boolean;
}

interface JobAssistResult {
  provider: string;
  model: string;
  usedLiveLlm: boolean;
  analysis: {
    fitScore: number;
    fitVerdict: string;
    matchedStrengths: string[];
    gapsToAddress: string[];
    applicationPitch: string;
    interviewPrep: Array<{
      question: string;
      tip: string;
    }>;
  };
}

const BIO_STORAGE_KEY = "insiders247_ai_bio";

export function AiJobCoach({
  jobSlug,
  jobTitle,
  companyName,
  compact = false,
}: AiJobCoachProps) {
  const [userBio, setUserBio] = useState("");
  const [expanded, setExpanded] = useState(!compact);
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState<{
    slug: string;
    message: string;
  } | null>(null);
  const [resultState, setResultState] = useState<{
    slug: string;
    data: JobAssistResult;
  } | null>(null);
  const [copiedPitch, setCopiedPitch] = useState(false);

  const error = errorState?.slug === jobSlug ? errorState.message : null;
  const result = resultState?.slug === jobSlug ? resultState.data : null;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(BIO_STORAGE_KEY);
        if (saved) setUserBio(saved);
      } catch {
        // ignore storage unavailable
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function handleBioChange(val: string) {
    setUserBio(val);
    try {
      localStorage.setItem(BIO_STORAGE_KEY, val);
    } catch {
      // ignore
    }
  }

  async function runCoach() {
    const targetSlug = jobSlug;
    setLoading(true);
    setErrorState(null);
    try {
      const res = await fetch("/api/ai/job-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobSlug: targetSlug,
          userBackground: userBio,
        }),
      });
      const json = (await res.json()) as JobAssistResult & { error?: string };
      if (!res.ok || !json.analysis) {
        setErrorState({
          slug: targetSlug,
          message: json.error || "Unable to analyze this role right now.",
        });
      } else {
        setResultState({ slug: targetSlug, data: json });
      }
    } catch {
      setErrorState({
        slug: targetSlug,
        message: "Network error while contacting AI Role Copilot.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function copyPitch() {
    if (!result?.analysis.applicationPitch) return;
    try {
      await navigator.clipboard.writeText(result.analysis.applicationPitch);
      setCopiedPitch(true);
      setTimeout(() => setCopiedPitch(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <section className="rounded-xl border border-[#c7d2fe] bg-[#eef2ff]/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4f46e5] text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0f172a]">
              AI Role Copilot &amp; Interview Coach
            </h3>
            <p className="text-[11px] text-[#475569]">
              Score your fit, draft a tailored pitch &amp; practice screening
              questions for {companyName}
            </p>
          </div>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="rounded-full border border-[#c7d2fe] bg-white px-3 py-1 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
          >
            {expanded ? "Hide AI Copilot" : "Open AI Copilot"}
          </button>
        )}
      </div>

      {expanded && (
        <div className="mt-3.5 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#334155]">
              Your Skills, Degree, or Experience (optional — saved locally for
              all roles)
            </label>
            <textarea
              rows={2}
              value={userBio}
              onChange={(e) => handleBioChange(e.target.value)}
              placeholder={`e.g. 4 yrs Python & PyTorch, M.S. CS, own M3 MacBook Pro, available 15 hrs/wk for ${jobTitle}...`}
              className="w-full rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#4f46e5] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={runCoach}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {loading
                  ? "Analyzing Role..."
                  : result
                    ? "Refresh AI Analysis"
                    : "Analyze Fit & Generate Pitch"}
              </span>
            </button>
            {result && (
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#475569] border border-[#e2e8f0]">
                Engine:{" "}
                <strong className="text-[#4f46e5] uppercase">
                  {result.provider}
                </strong>{" "}
                ({result.model})
              </span>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-3 pt-1 animate-page-enter">
              {/* Score & Verdict */}
              <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] text-base font-extrabold text-[#4f46e5]">
                  {result.analysis.fitScore}%
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#4f46e5]">
                    Role Readiness Score
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-[#0f172a]">
                    {result.analysis.fitVerdict}
                  </div>
                </div>
              </div>

              {/* Strengths & Gaps */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#057642]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Key Strengths to Highlight
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {result.analysis.matchedStrengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#057642]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#4f46e5]">
                    <Target className="h-3.5 w-3.5" />
                    Verify Before Applying
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {result.analysis.gapsToAddress.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4f46e5]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Tailored Pitch */}
              <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a]">
                    <MessageSquareText className="h-3.5 w-3.5 text-[#4f46e5]" />
                    Tailored Application Summary
                  </div>
                  <button
                    type="button"
                    onClick={copyPitch}
                    className="inline-flex items-center gap-1 rounded-full border border-[#e2e8f0] px-2.5 py-1 text-[11px] font-semibold text-[#475569] hover:bg-[#f8fafc]"
                  >
                    {copiedPitch ? (
                      <>
                        <Check className="h-3 w-3 text-[#057642]" />
                        <span className="text-[#057642]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-[#334155]">
                  {result.analysis.applicationPitch}
                </p>
              </div>

              {/* Interview Prep */}
              <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0f172a]">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  Likely AI Screening &amp; Interview Prompts
                </div>
                <div className="space-y-2.5">
                  {result.analysis.interviewPrep.map((q, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5 text-xs"
                    >
                      <div className="font-semibold text-[#0f172a]">
                        {idx + 1}. {q.question}
                      </div>
                      <div className="mt-1 text-[11px] text-[#475569]">
                        Tip: {q.tip}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
