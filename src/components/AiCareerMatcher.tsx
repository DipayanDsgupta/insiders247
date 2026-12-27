"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";

interface MatchItem {
  slug: string;
  title: string;
  companyName: string;
  companySlug: string;
  category: string;
  compensation: string | null;
  workplaceType: string;
  location: string;
  matchScore: number;
  whyItFits: string;
}

interface AiCareerMatcherProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectJobSlug?: (slug: string) => void;
}

const SAMPLE_PROMPTS = [
  "Python & ML engineer, remote contract $80+/hr",
  "UI/UX or 3D designer on MacBook, part-time",
  "Doctor, lawyer, or finance analyst for AI evaluation",
];

export function AiCareerMatcher({
  isOpen,
  onClose,
  onSelectJobSlug,
}: AiCareerMatcherProps) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<MatchItem[] | null>(null);
  const [summaryNote, setSummaryNote] = useState<string | null>(null);
  const [engineLabel, setEngineLabel] = useState<string | null>(null);

  if (!isOpen) return null;

  async function runMatch(customPrompt?: string) {
    const queryText = (customPrompt ?? prompt).trim();
    if (queryText.length < 4) {
      setError("Describe your skills or ideal role (at least 4 characters).");
      return;
    }

    if (customPrompt) setPrompt(customPrompt);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: queryText }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        provider?: string;
        model?: string;
        summaryNote?: string;
        matches?: MatchItem[];
      };
      if (!res.ok || !data.matches) {
        setError(data.error || "Unable to run AI matcher right now.");
      } else {
        setMatches(data.matches);
        setSummaryNote(data.summaryNote ?? null);
        setEngineLabel(
          data.provider ? `${data.provider.toUpperCase()} (${data.model})` : null
        );
      }
    } catch {
      setError("Network error while contacting AI Career Matcher.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mb-4 rounded-xl border border-[#c7d2fe] bg-white p-4 sm:p-5 shadow-xs animate-page-enter">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4f46e5] text-white">
            <Wand2 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                AI Career Matcher
              </h2>
              <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4f46e5]">
                Semantic Search
              </span>
            </div>
            <p className="text-xs text-[#5e5e5e]">
              Describe your expertise, hardware, hourly rate, or domain in plain
              English to rank top matching opportunities.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Career Matcher"
          className="rounded-full p-1.5 text-[#64748b] hover:bg-[#f8fafc] hover:text-[#0f172a]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runMatch();
        }}
        className="mt-3.5 flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. I am a backend Rust/Python engineer with an M2 Mac looking for remote AI contracts..."
          className="h-10 flex-1 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-3.5 text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#4f46e5] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#4f46e5] px-5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60 transition-colors shrink-0"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          <span>{loading ? "Matching..." : "Find Best Roles"}</span>
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-[#64748b]">Try:</span>
        {SAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => void runMatch(sample)}
            className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-medium text-[#334155] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
          >
            {sample}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {matches && (
        <div className="mt-4 border-t border-[#e2e8f0] pt-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#334155]">
              {summaryNote || `Top ${matches.length} matched roles`}
            </span>
            {engineLabel && (
              <span className="rounded-full bg-[#eef2ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#4f46e5]">
                {engineLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {matches.map((m) => (
              <div
                key={m.slug}
                className="flex flex-col justify-between rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 hover:border-[#4f46e5] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#5e5e5e] truncate">
                      {m.companyName}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[11px] font-bold text-[#057642]">
                      {m.matchScore}% Fit
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#0f172a] line-clamp-2">
                    {m.title}
                  </div>
                  <div className="mt-1 text-[11px] text-[#475569]">
                    {m.workplaceType} • {m.location}
                    {m.compensation ? ` • ${m.compensation}` : ""}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                    {m.whyItFits}
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-2 pt-2 border-t border-[#e2e8f0]">
                  {onSelectJobSlug && (
                    <button
                      type="button"
                      onClick={() => onSelectJobSlug(m.slug)}
                      className="text-xs font-semibold text-[#4f46e5] hover:underline"
                    >
                      Preview Here
                    </button>
                  )}
                  <Link
                    href={`/jobs/${m.slug}`}
                    className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#4f46e5] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#4338ca]"
                  >
                    <span>Open Role</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
