"use client";

import { useState } from "react";
import { getCompanyInitials, getCompanyTone } from "@/lib/utils";

interface CompanyLogoProps {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CompanyLogoProps["size"]>, string> = {
  sm: "h-9 w-9 text-xs rounded-lg",
  md: "h-12 w-12 text-sm rounded-lg",
  lg: "h-16 w-16 text-lg rounded-xl",
  xl: "h-20 w-20 text-xl rounded-xl",
};

export function CompanyLogo({
  name,
  logoUrl,
  size = "md",
  className = "",
}: CompanyLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = SIZE_CLASSES[size];

  if (logoUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} relative shrink-0 overflow-hidden border border-[#e2e8f0] bg-white flex items-center justify-center ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt={`${name} logo`}
          className="h-full w-full object-contain p-1.5"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} relative shrink-0 flex items-center justify-center font-bold tracking-tight shadow-xs ${getCompanyTone(
        name
      )} ${className}`}
      aria-label={name}
    >
      {getCompanyInitials(name)}
    </div>
  );
}
