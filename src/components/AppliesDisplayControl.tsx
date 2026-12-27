"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Globe2,
  Loader2,
  Minus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import {
  computeGlobalActivityTotal,
  type AppliesDisplayConfig,
  type AppliesDisplayMode,
} from "@/lib/display-counts";

interface AppliesDisplayControlProps {
  initialConfig: AppliesDisplayConfig;
  activeJobs: Array<{ id: string; clickCount: number }>;
  realApplicationsCount: number;
  onUpdated?: (next: AppliesDisplayConfig) => void;
}

export function AppliesDisplayControl({
  initialConfig,
  activeJobs,
  realApplicationsCount,
  onUpdated,
}: AppliesDisplayControlProps) {
  const [mode, setMode] = useState<AppliesDisplayMode>(initialConfig.mode);
  const [syntheticMax, setSyntheticMax] = useState<number>(
    initialConfig.syntheticMax
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const projectedGlobalActivity = useMemo(
    () =>
      computeGlobalActivityTotal({
        realApplicationsCount,
        activeJobs,
        config: { mode, syntheticMax },
      }),
    [realApplicationsCount, activeJobs, mode, syntheticMax]
  );

  function clampMax(val: number): number {
    if (!Number.isFinite(val)) return 0;
    return Math.min(250, Math.max(0, Math.round(val)));
  }

  async function saveConfig(nextMode = mode, nextMax = syntheticMax) {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/display-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: nextMode,
          syntheticMax: nextMax,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        displayConfig?: AppliesDisplayConfig;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.displayConfig) {
        setNotice({
          type: "error",
          text: data.error || "Could not save display settings.",
        });
        return;
      }
      setMode(data.displayConfig.mode);
      setSyntheticMax(data.displayConfig.syntheticMax);
      onUpdated?.(data.displayConfig);
      setNotice({
        type: "success",
        text: data.message || "Display settings updated.",
      });
    } catch {
      setNotice({
        type: "error",
        text: "Network error saving display settings.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#0f172a]">
            <SlidersHorizontal className="h-4 w-4 text-[#4f46e5]" />
            Public Applies &amp; Global Candidate Activity Control
          </h3>
          <p className="mt-0.5 text-xs text-[#5e5e5e]">
            Switch public job apply counts and <strong>/vision Global Candidate Activity</strong> between <strong>Synthetic + Real</strong> and <strong>Real Data</strong>. Real database analytics always remain untouched.
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="inline-flex rounded-full border border-[#e2e8f0] bg-[#f8fafc] p-1 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setMode("synthetic")}
            className={`rounded-full px-3.5 py-1.5 transition-colors ${
              mode === "synthetic"
                ? "bg-[#4f46e5] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            1. Synthetic Boost
          </button>
          <button
            type="button"
            onClick={() => setMode("real")}
            className={`rounded-full px-3.5 py-1.5 transition-colors ${
              mode === "real"
                ? "bg-[#057642] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            2. Real Data Only
          </button>
        </div>
      </div>

      {/* Slider & Stepper Bar + Global Candidate Activity Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
        <div className="lg:col-span-7 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0f172a]">
              Max Synthetic Applies Per Job (0 to {syntheticMax})
            </span>
            <span className="text-[11px] text-[#5e5e5e]">
              {mode === "synthetic"
                ? `Each active job shows (0–${syntheticMax}) + real clicks`
                : "Currently disabled — showing real DB clicks only"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSyntheticMax((v) => clampMax(v - 5))}
              disabled={mode !== "synthetic"}
              aria-label="Decrease max applies"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#eef2ff] disabled:opacity-45"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            <input
              type="range"
              min={0}
              max={250}
              step={1}
              value={syntheticMax}
              disabled={mode !== "synthetic"}
              onChange={(e) => setSyntheticMax(clampMax(Number(e.target.value)))}
              className="w-full accent-[#4f46e5] disabled:opacity-45 cursor-pointer"
            />

            <button
              type="button"
              onClick={() => setSyntheticMax((v) => clampMax(v + 5))}
              disabled={mode !== "synthetic"}
              aria-label="Increase max applies"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#eef2ff] disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            <input
              type="number"
              min={0}
              max={250}
              value={syntheticMax}
              disabled={mode !== "synthetic"}
              onChange={(e) => setSyntheticMax(clampMax(Number(e.target.value)))}
              className="h-8 w-16 rounded-lg border border-[#cbd5e1] bg-white px-2 text-center text-xs font-bold text-[#0f172a] disabled:opacity-45"
            />
          </div>
        </div>

        {/* Live Global Candidate Activity Preview */}
        <div className="lg:col-span-3 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5e5e5e]">
            <Globe2 className="h-3.5 w-3.5 text-[#057642]" />
            <span>Global Candidate Activity (/vision)</span>
          </div>
          <div className="mt-0.5 text-lg font-extrabold text-[#0f172a]">
            {projectedGlobalActivity.toLocaleString()}+ Tracked Flows
          </div>
          <div className="text-[10px] text-[#64748b]">
            Real DB apps: {realApplicationsCount}
          </div>
        </div>

        {/* Apply / Save */}
        <div className="lg:col-span-2 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveConfig()}
            className="inline-flex w-full lg:w-auto items-center justify-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60 transition-colors"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span>Save Display</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            notice.type === "success"
              ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </div>
      )}
    </section>
  );
}
