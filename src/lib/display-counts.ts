export type AppliesDisplayMode = "real" | "synthetic";

export interface AppliesDisplayConfig {
  mode: AppliesDisplayMode;
  syntheticMax: number;
}

export const DEFAULT_APPLIES_DISPLAY_CONFIG: AppliesDisplayConfig = {
  mode: "real",
  syntheticMax: 45,
};

/**
 * Deterministic 32-bit FNV-1a hash so every job keeps a consistent,
 * realistic synthetic baseline across page reloads without mutating DB clicks.
 */
function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function normalizeAppliesDisplayConfig(
  mode?: string | null,
  syntheticMax?: number | null
): AppliesDisplayConfig {
  const cleanMode: AppliesDisplayMode =
    mode === "synthetic" ? "synthetic" : "real";
  const rawMax = Number(syntheticMax);
  const cleanMax = Number.isFinite(rawMax)
    ? Math.min(250, Math.max(0, Math.round(rawMax)))
    : DEFAULT_APPLIES_DISPLAY_CONFIG.syntheticMax;
  return {
    mode: cleanMode,
    syntheticMax: cleanMax,
  };
}

export function computeSyntheticOffset(
  jobKey: string,
  syntheticMax: number
): number {
  if (syntheticMax <= 0) return 0;
  return deterministicHash(`insiders247:${jobKey}`) % (syntheticMax + 1);
}

export function computeDisplayedAppliesCount(
  jobKey: string,
  realClickCount: number,
  config: AppliesDisplayConfig
): number {
  const base = Math.max(0, realClickCount);
  if (config.mode !== "synthetic" || config.syntheticMax <= 0) {
    return base;
  }
  return base + computeSyntheticOffset(jobKey, config.syntheticMax);
}

export function computeGlobalActivityTotal(input: {
  realApplicationsCount: number;
  activeJobs: Array<{ id: string; clickCount: number }>;
  config: AppliesDisplayConfig;
}): number {
  const realApps = Math.max(0, input.realApplicationsCount);
  if (input.config.mode !== "synthetic" || input.config.syntheticMax <= 0) {
    return realApps;
  }
  const totalSyntheticDisplayed = input.activeJobs.reduce(
    (sum, job) =>
      sum + computeDisplayedAppliesCount(job.id, job.clickCount, input.config),
    0
  );
  return Math.max(realApps, totalSyntheticDisplayed + realApps);
}
