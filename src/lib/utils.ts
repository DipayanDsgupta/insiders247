export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

export function parseSkills(skillsJson: string | null | undefined): string[] {
  if (!skillsJson) return [];
  try {
    const parsed = JSON.parse(skillsJson);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function serializeSkills(skills: string[]): string {
  const cleaned = Array.from(
    new Set(skills.map((s) => s.trim()).filter((s) => s.length > 0))
  ).slice(0, 12);
  return JSON.stringify(cleaned);
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatRelativeTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function getCompanyInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CO";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_TONES = [
  "bg-[#4f46e5] text-white",
  "bg-[#1e3a8a] text-white",
  "bg-[#0f766e] text-white",
  "bg-[#4338ca] text-white",
  "bg-[#0369a1] text-white",
  "bg-[#334155] text-white",
];

export function getCompanyTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function formatSummaryPreview(
  rawSummary: string | null | undefined,
  maxLen = 210
): string {
  if (!rawSummary) return "";
  const cleaned = rawSummary
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  if (cleaned.length <= maxLen) {
    if (/[.!?…]$/.test(cleaned) || cleaned.length < 90) {
      return cleaned;
    }
    const lastSpace = cleaned.lastIndexOf(" ");
    const trimmed = lastSpace > 60 ? cleaned.slice(0, lastSpace) : cleaned;
    return `${trimmed.replace(/[,;:\-]+$/, "")}…`;
  }

  // Try to fit up to first full sentence within maxLen
  const slice = cleaned.slice(0, maxLen);
  const sentenceEnd = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("! "),
    slice.lastIndexOf("? ")
  );
  if (sentenceEnd >= 80) {
    return slice.slice(0, sentenceEnd + 1);
  }
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > 80 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,;:\-]+$/, "")}…`;
}

export function isSummaryRedundant(
  summary: string | null | undefined,
  description: string | null | undefined
): boolean {
  if (!summary || !description) return !summary;
  const s = summary.replace(/…$/, "").trim().toLowerCase().slice(0, 60);
  if (s.length < 20) return false;
  return description.toLowerCase().includes(s) && description.trim().length > 80;
}
