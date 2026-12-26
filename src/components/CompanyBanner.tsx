"use client";

import { useEffect, useMemo, useState } from "react";
import {
  deriveBannerGradientFromHex,
  resolveCompanyBannerStyle,
} from "@/lib/banner-colors";

interface CompanyBannerProps {
  name: string;
  logoUrl?: string | null;
  website?: string | null;
  industry?: string | null;
  bannerUrl?: string | null;
  className?: string;
}

function sampleDominantHexFromImage(
  img: HTMLImageElement
): string | null {
  try {
    const canvas = document.createElement("canvas");
    const size = 24;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let bestScore = -1;
    let bestR = 79;
    let bestG = 70;
    let bestB = 229;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 140) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const saturation = max === 0 ? 0 : (max - min) / max;
      const brightness = (r * 299 + g * 587 + b * 114) / 1000;

      // Skip near-white background and near-black outlines so logo accent wins
      if (brightness > 235 || brightness < 25) continue;

      const score = saturation * 2.2 + (1 - Math.abs(brightness - 128) / 128);
      if (score > bestScore) {
        bestScore = score;
        bestR = r;
        bestG = g;
        bestB = b;
      }
    }

    if (bestScore < 0.25) return null;
    return (
      "#" +
      [bestR, bestG, bestB]
        .map((c) => c.toString(16).padStart(2, "0"))
        .join("")
    );
  } catch {
    return null;
  }
}

export function CompanyBanner({
  name,
  logoUrl,
  website,
  industry,
  bannerUrl,
  className = "h-28 sm:h-36",
}: CompanyBannerProps) {
  const baseStyle = useMemo(
    () =>
      resolveCompanyBannerStyle({
        name,
        website,
        industry,
        bannerUrl,
      }),
    [name, website, industry, bannerUrl]
  );

  const [sampled, setSampled] = useState<{
    logoUrl: string;
    gradient: string;
  } | null>(null);

  useEffect(() => {
    if (
      baseStyle.isCustomOverride ||
      baseStyle.isKnownBrand ||
      !logoUrl ||
      !/^https?:\/\//i.test(logoUrl)
    ) {
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const hex = sampleDominantHexFromImage(img);
      if (hex) {
        const derived = deriveBannerGradientFromHex(hex);
        setSampled({ logoUrl, gradient: derived.gradientCss });
      }
    };
    img.src = logoUrl;

    return () => {
      cancelled = true;
    };
  }, [logoUrl, baseStyle.isCustomOverride, baseStyle.isKnownBrand]);

  const activeGradient =
    !baseStyle.isCustomOverride &&
    !baseStyle.isKnownBrand &&
    sampled &&
    sampled.logoUrl === logoUrl
      ? sampled.gradient
      : baseStyle.gradientCss;

  return (
    <div
      className={`relative z-0 w-full overflow-hidden transition-all duration-500 ${className}`}
      style={{ backgroundImage: activeGradient }}
    >
      {baseStyle.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={baseStyle.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-85"
        />
      )}
      {/* Subtle executive depth sheen */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 82% 24%, rgba(255,255,255,0.22) 0%, transparent 48%), radial-gradient(circle at 14% 80%, rgba(255,255,255,0.10) 0%, transparent 45%)",
        }}
      />
    </div>
  );
}
