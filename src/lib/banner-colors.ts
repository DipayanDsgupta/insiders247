export interface BannerColorResolution {
  gradientCss: string;
  accentHex: string;
  label: string;
  isCustomOverride: boolean;
  isKnownBrand: boolean;
  imageUrl?: string;
}

export interface BannerPreset {
  id: string;
  label: string;
  from: string;
  via: string;
  to: string;
}

export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: "indigo-violet",
    label: "Indigo Violet",
    from: "#3730A3",
    via: "#4F46E5",
    to: "#7C3AED",
  },
  {
    id: "cobalt-cyan",
    label: "Cobalt Sky",
    from: "#1E3A8A",
    via: "#2563EB",
    to: "#0284C7",
  },
  {
    id: "emerald-teal",
    label: "Emerald Slate",
    from: "#064E3B",
    via: "#059669",
    to: "#0D9488",
  },
  {
    id: "terracotta-amber",
    label: "Terracotta",
    from: "#7C2D12",
    via: "#C2410C",
    to: "#EA580C",
  },
  {
    id: "rose-crimson",
    label: "Coral Rose",
    from: "#881337",
    via: "#E11D48",
    to: "#F43F5E",
  },
  {
    id: "obsidian-indigo",
    label: "Obsidian Glow",
    from: "#0F172A",
    via: "#1E1B4B",
    to: "#4338CA",
  },
  {
    id: "royal-plum",
    label: "Royal Plum",
    from: "#4C1D95",
    via: "#6D28D9",
    to: "#9333EA",
  },
];

const BRAND_BANNERS: Array<{
  pattern: RegExp;
  label: string;
  from: string;
  via: string;
  to: string;
}> = [
  {
    pattern: /\bmercor\b/i,
    label: "Mercor Violet-Indigo",
    from: "#4338CA",
    via: "#5B21B6",
    to: "#7C3AED",
  },
  {
    pattern: /\bmicro1\b/i,
    label: "micro1 Electric Cyan",
    from: "#0F172A",
    via: "#1D4ED8",
    to: "#06B6D4",
  },
  {
    pattern: /\banthropic\b/i,
    label: "Anthropic Warm Clay",
    from: "#431407",
    via: "#9A3412",
    to: "#D97706",
  },
  {
    pattern: /\bopenai\b/i,
    label: "OpenAI Obsidian Teal",
    from: "#09090B",
    via: "#115E59",
    to: "#10B981",
  },
  {
    pattern: /\bfigma\b/i,
    label: "Figma Creative Prism",
    from: "#312E81",
    via: "#7C3AED",
    to: "#F43F5E",
  },
  {
    pattern: /\blinear\b/i,
    label: "Linear Deep Midnight",
    from: "#0F172A",
    via: "#312E81",
    to: "#4F46E5",
  },
  {
    pattern: /\bstripe\b/i,
    label: "Stripe Indigo",
    from: "#312E81",
    via: "#4F46E5",
    to: "#0EA5E9",
  },
  {
    pattern: /\bairbnb\b/i,
    label: "Airbnb Coral",
    from: "#881337",
    via: "#E11D48",
    to: "#FB7185",
  },
  {
    pattern: /\bdeel\b/i,
    label: "Deel Cobalt",
    from: "#1E293B",
    via: "#1D4ED8",
    to: "#3B82F6",
  },
  {
    pattern: /\bcontra\b/i,
    label: "Contra Electric Plum",
    from: "#1E1B4B",
    via: "#4F46E5",
    to: "#6D28D9",
  },
  {
    pattern: /\balignerr\b/i,
    label: "Alignerr Sapphire",
    from: "#0C4A6E",
    via: "#0284C7",
    to: "#4F46E5",
  },
  {
    pattern: /\bnotion\b/i,
    label: "Notion Graphite",
    from: "#18181B",
    via: "#334155",
    to: "#475569",
  },
  {
    pattern: /\bscale\b/i,
    label: "Scale Slate Violet",
    from: "#09090B",
    via: "#3730A3",
    to: "#6366F1",
  },
];

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function normalizeHexColor(input: string): string | null {
  const clean = input.trim().replace(/^color:/i, "");
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      "#" +
      clean
        .slice(1)
        .split("")
        .map((ch) => ch + ch)
        .join("")
        .toUpperCase()
    );
  }
  return null;
}

export function deriveBannerGradientFromHex(hexInput: string): {
  gradientCss: string;
  accentHex: string;
} {
  const hex = normalizeHexColor(hexInput) ?? "#4F46E5";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  // Darken slightly for deep executive left stop & shift hue slightly brighter on right stop
  const deepStop = rgbToHex(r * 0.58, g * 0.58, b * 0.68);
  const midStop = rgbToHex(r * 0.85, g * 0.85, b * 0.92);
  const brightStop = rgbToHex(
    r + (255 - r) * 0.16,
    g + (255 - g) * 0.14,
    b + (255 - b) * 0.24
  );

  return {
    gradientCss: `linear-gradient(125deg, ${deepStop} 0%, ${midStop} 52%, ${brightStop} 100%)`,
    accentHex: hex,
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveCompanyBannerStyle(input: {
  name: string;
  website?: string | null;
  industry?: string | null;
  bannerUrl?: string | null;
}): BannerColorResolution {
  const rawOverride = input.bannerUrl?.trim() ?? "";

  // 1. Explicit color override stored in Company.bannerUrl (`color:#4F46E5` or `#4F46E5`)
  const explicitHex = normalizeHexColor(rawOverride);
  if (explicitHex) {
    const derived = deriveBannerGradientFromHex(explicitHex);
    return {
      gradientCss: derived.gradientCss,
      accentHex: derived.accentHex,
      label: `Custom (${derived.accentHex})`,
      isCustomOverride: true,
      isKnownBrand: false,
    };
  }

  // 2. Explicit preset override (`preset:emerald-teal`)
  if (rawOverride.toLowerCase().startsWith("preset:")) {
    const presetId = rawOverride.slice(7).trim().toLowerCase();
    const preset = BANNER_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      return {
        gradientCss: `linear-gradient(125deg, ${preset.from} 0%, ${preset.via} 52%, ${preset.to} 100%)`,
        accentHex: preset.via,
        label: preset.label,
        isCustomOverride: true,
        isKnownBrand: false,
      };
    }
  }

  // 3. Explicit custom banner image URL
  if (/^https?:\/\//i.test(rawOverride)) {
    return {
      gradientCss:
        "linear-gradient(125deg, #1E1B4B 0%, #312E81 55%, #4F46E5 100%)",
      accentHex: "#4F46E5",
      label: "Custom Cover Image",
      isCustomOverride: true,
      isKnownBrand: false,
      imageUrl: rawOverride,
    };
  }

  // 4. Known Brand Dictionary match (name or website)
  const brandTarget = `${input.name} ${input.website ?? ""}`;
  for (const brand of BRAND_BANNERS) {
    if (brand.pattern.test(brandTarget)) {
      return {
        gradientCss: `linear-gradient(125deg, ${brand.from} 0%, ${brand.via} 52%, ${brand.to} 100%)`,
        accentHex: brand.via,
        label: brand.label,
        isCustomOverride: false,
        isKnownBrand: true,
      };
    }
  }

  // 5. Industry-aware & name-hashed executive palette fallback
  const industryLower = (input.industry ?? "").toLowerCase();
  let preferred = BANNER_PRESETS;
  if (/health|med|bio/.test(industryLower)) {
    preferred = [BANNER_PRESETS[2], BANNER_PRESETS[1]];
  } else if (/design|creative|art/.test(industryLower)) {
    preferred = [BANNER_PRESETS[4], BANNER_PRESETS[6], BANNER_PRESETS[0]];
  } else if (/finance|legal/.test(industryLower)) {
    preferred = [BANNER_PRESETS[5], BANNER_PRESETS[2], BANNER_PRESETS[1]];
  }

  const idx = hashSeed(`${input.name}:${input.website ?? ""}`) % preferred.length;
  const chosen = preferred[idx];

  return {
    gradientCss: `linear-gradient(125deg, ${chosen.from} 0%, ${chosen.via} 52%, ${chosen.to} 100%)`,
    accentHex: chosen.via,
    label: `Auto (${chosen.label})`,
    isCustomOverride: false,
    isKnownBrand: false,
  };
}
