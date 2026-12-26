"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    const today = new Date().toISOString().slice(0, 10);
    const dedupeKey = `insiders247_visit:${today}:${pathname}`;
    try {
      if (sessionStorage.getItem(dedupeKey)) return;
      sessionStorage.setItem(dedupeKey, "1");
    } catch {
      // continue if sessionStorage unavailable
    }

    let visitorToken = "";
    try {
      visitorToken = localStorage.getItem("insiders247_visitor") ?? "";
      if (!visitorToken) {
        visitorToken = `${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 10)}`;
        localStorage.setItem("insiders247_visitor", visitorToken);
      }
    } catch {
      visitorToken = "anon";
    }

    let geo: {
      latitude?: number;
      longitude?: number;
      city?: string;
      country?: string;
    } = {};
    try {
      const cached = localStorage.getItem("insiders247_geo");
      if (cached) geo = JSON.parse(cached) as typeof geo;
    } catch {
      geo = {};
    }

    fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        visitorToken,
        latitude: geo.latitude ?? null,
        longitude: geo.longitude ?? null,
        city: geo.city ?? null,
        country: geo.country ?? null,
      }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
