"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  Briefcase,
  Globe2,
  MapPin,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  projectWorldCoords,
  WORLD_COUNTRIES,
  WORLD_MAP_CONFIG,
} from "@/lib/world-map-paths";
import type { AnalyticsPayload, LocationHeatBucket } from "@/lib/analytics";
import { formatRelativeTime } from "@/lib/utils";

interface AnalyticsPanelProps {
  initialAnalytics: AnalyticsPayload;
}

const COUNTRY_NAME_ALIASES: Record<string, string> = {
  "united states": "united states of america",
  usa: "united states of america",
  us: "united states of america",
  uk: "united kingdom",
};

function normalizeCountryKey(name: string | null | undefined): string {
  const lower = (name || "").trim().toLowerCase();
  return COUNTRY_NAME_ALIASES[lower] || lower;
}

function getHeatColor(ratio: number): { fill: string; ring: string; label: string } {
  if (ratio >= 0.65) {
    return { fill: "#ef4444", ring: "rgba(239,68,68,0.28)", label: "Hot" };
  }
  if (ratio >= 0.35) {
    return { fill: "#f59e0b", ring: "rgba(245,158,11,0.28)", label: "Warm" };
  }
  return { fill: "#4f46e5", ring: "rgba(10,102,194,0.24)", label: "Active" };
}

export function AnalyticsPanel({ initialAnalytics }: AnalyticsPanelProps) {
  const [data, setData] = useState<AnalyticsPayload>(initialAnalytics);
  const [refreshing, setRefreshing] = useState(false);
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<LocationHeatBucket | null>(
    () => initialAnalytics.locationHeatmap[0] ?? null
  );

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/analytics");
      if (res.ok) {
        const next = (await res.json()) as AnalyticsPayload;
        setData(next);
        if (next.locationHeatmap.length > 0 && !selectedSpot) {
          setSelectedSpot(next.locationHeatmap[0]);
        }
      }
    } finally {
      setRefreshing(false);
    }
  }

  const maxDailyVisits = Math.max(
    1,
    ...data.dailySeries.map((d) => Math.max(d.visits, d.applications))
  );
  const maxIntensity = Math.max(
    1,
    ...data.locationHeatmap.map((h) => h.totalIntensity)
  );
  const mappableBuckets = data.locationHeatmap.filter(
    (b) => b.latitude !== null && b.longitude !== null
  );
  const countryIntensityMap = new Map<string, number>();
  for (const bucket of data.locationHeatmap) {
    const key = normalizeCountryKey(bucket.country);
    if (!key) continue;
    countryIntensityMap.set(
      key,
      (countryIntensityMap.get(key) ?? 0) + bucket.totalIntensity
    );
  }
  const latLines = [60, 30, 0, -30].map(
    (lat) =>
      ((WORLD_MAP_CONFIG.latMax - lat) /
        (WORLD_MAP_CONFIG.latMax - WORLD_MAP_CONFIG.latMin)) *
      WORLD_MAP_CONFIG.height
  );

  return (
    <div className="space-y-5">
      {/* Header & Refresh */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0f172a]">
            <BarChart3 className="h-5 w-5 text-[#4f46e5]" />
            Traffic, User &amp; Location Analytics
          </h2>
          <p className="text-xs text-[#5e5e5e]">
            Daily visits over time, location-wise user &amp; applicant heat map,
            and full job applied history.
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={handleRefresh}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>{refreshing ? "Refreshing..." : "Refresh Analytics"}</span>
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Total Visits</span>
            <Activity className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0f172a]">
            {data.summary.totalVisits}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5e5e5e]">
            Today: <strong>{data.summary.todayVisits}</strong> (
            {data.summary.uniqueVisitorsToday} unique)
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-1 text-2xl font-bold text-[#4f46e5]">
            {data.summary.registeredUsers}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5e5e5e]">
            PIN accounts with saved location
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Job Applications</span>
            <Briefcase className="h-4 w-4 text-[#057642]" />
          </div>
          <div className="mt-1 text-2xl font-bold text-[#057642]">
            {data.summary.totalApplications}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5e5e5e]">
            Guests: <strong>{data.summary.guestApplications}</strong> • Users:{" "}
            <strong>
              {data.summary.totalApplications - data.summary.guestApplications}
            </strong>
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Active Locations</span>
            <Globe2 className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0f172a]">
            {data.locationHeatmap.length}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5e5e5e]">
            Cities / regions tracked
          </div>
        </div>
      </div>

      {/* Daily Visits & Applications Time-Series Graph */}
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0f172a]">
              Daily User Visits &amp; Applications (Last 14 Days)
            </h3>
            <p className="text-xs text-[#5e5e5e]">
              Hover any day column to inspect visits, unique visitors, and referral
              applications.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#4f46e5]" />
              Visits
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#057642]" />
              Applications
            </span>
          </div>
        </div>

        <div className="overflow-x-auto thin-scrollbar">
          <div className="min-w-[480px] grid grid-cols-14 gap-1.5 sm:gap-2 items-end h-48 pt-4 border-b border-[#e2e8f0] pb-2">
          {data.dailySeries.map((day) => {
            const visitPct = Math.round((day.visits / maxDailyVisits) * 100);
            const appPct = Math.round((day.applications / maxDailyVisits) * 100);
            return (
              <div
                key={day.dateKey}
                title={`${day.dateKey}: ${day.visits} visits (${day.uniqueVisitors} unique), ${day.applications} applications`}
                className="group flex flex-col items-center justify-end h-full gap-1"
              >
                <div className="flex items-end justify-center gap-0.5 sm:gap-1 w-full h-36">
                  <div
                    style={{ height: `${Math.max(day.visits > 0 ? 8 : 2, visitPct)}%` }}
                    className="w-2 sm:w-3.5 rounded-t-sm bg-[#4f46e5] group-hover:bg-[#4338ca] transition-all"
                  />
                  <div
                    style={{
                      height: `${Math.max(day.applications > 0 ? 8 : 2, appPct)}%`,
                    }}
                    className="w-2 sm:w-3.5 rounded-t-sm bg-[#057642] group-hover:bg-[#045d34] transition-all"
                  />
                </div>
                <span className="text-[10px] font-mono text-[#666666] truncate">
                  {day.label}
                </span>
              </div>
            );
          })}
          </div>
        </div>
      </section>

      {/* Location-Wise Heat Map */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-1.5 text-base font-bold text-[#0f172a]">
                <MapPin className="h-4 w-4 text-[#ef4444]" />
                Location-Wise Heat Map
              </h3>
              <p className="text-xs text-[#5e5e5e]">
                Intensity reflects registered users, job applications, and visits per
                OS-detected location.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-semibold">
              <span className="inline-flex items-center gap-1 text-[#4f46e5]">
                <span className="h-2 w-2 rounded-full bg-[#4f46e5]" />
                Low
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Warm
              </span>
              <span className="inline-flex items-center gap-1 text-red-600">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Hot
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-[#cbd5e1] bg-gradient-to-b from-[#eff6ff] to-[#f8fafc]">
            {hoveredCountry && (
              <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-[#cbd5e1] bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0f172a] shadow-2xs">
                {hoveredCountry}
              </div>
            )}
            <svg
              viewBox={`0 0 ${WORLD_MAP_CONFIG.width} ${WORLD_MAP_CONFIG.height}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Global user location heat map"
            >
              <defs>
                <radialGradient id="heatGlowHot" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="heatGlowWarm" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="heatGlowActive" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Latitude / Longitude Graticule */}
              <g stroke="#cbd5e1" strokeOpacity="0.55" strokeWidth="0.7" strokeDasharray="3 3">
                {latLines.map((yPos, idx) => (
                  <line key={`lat-${idx}`} x1="0" y1={yPos} x2="800" y2={yPos} />
                ))}
                {[133.3, 266.7, 400, 533.3, 666.7].map((xPos, idx) => (
                  <line key={`lon-${idx}`} x1={xPos} y1="0" x2={xPos} y2="400" />
                ))}
              </g>

              {/* Natural Earth 110m Country Geometries */}
              <g>
                {WORLD_COUNTRIES.map((country) => {
                  const intensity =
                    countryIntensityMap.get(normalizeCountryKey(country.name)) ?? 0;
                  const ratio = intensity > 0 ? intensity / maxIntensity : 0;
                  const fillColor =
                    intensity === 0
                      ? "#e2e8f0"
                      : ratio >= 0.65
                        ? "#fecaca"
                        : ratio >= 0.35
                          ? "#fde68a"
                          : "#c7d2fe";
                  const strokeColor =
                    intensity > 0 ? "#94a3b8" : "#cbd5e1";

                  return (
                    <path
                      key={country.id}
                      d={country.d}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth="0.6"
                      className="transition-colors duration-150 hover:fill-[#a5b4fc]"
                      onMouseEnter={() => setHoveredCountry(country.name)}
                      onMouseLeave={() => setHoveredCountry(null)}
                    >
                      <title>
                        {intensity > 0
                          ? `${country.name} — Activity intensity: ${intensity}`
                          : country.name}
                      </title>
                    </path>
                  );
                })}
              </g>

              {/* City / Session Heat Markers */}
              {mappableBuckets.map((bucket) => {
                const { x, y } = projectWorldCoords(
                  bucket.latitude!,
                  bucket.longitude!
                );
                const ratio = bucket.totalIntensity / maxIntensity;
                const { fill } = getHeatColor(ratio);
                const gradId =
                  ratio >= 0.65
                    ? "url(#heatGlowHot)"
                    : ratio >= 0.35
                      ? "url(#heatGlowWarm)"
                      : "url(#heatGlowActive)";
                const radius = 4.5 + Math.round(ratio * 7);
                const isSelected = selectedSpot?.key === bucket.key;
                const spotLabel = [bucket.city, bucket.country]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <g
                    key={bucket.key}
                    className="cursor-pointer"
                    onClick={() => setSelectedSpot(bucket)}
                  >
                    <circle cx={x} cy={y} r={radius * 3.2} fill={gradId} />
                    <circle
                      cx={x}
                      cy={y}
                      r={radius * 1.65}
                      fill="none"
                      stroke={fill}
                      strokeOpacity="0.45"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={radius}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth={isSelected ? "2.2" : "1.5"}
                    />
                    <title>
                      {`${spotLabel}: ${bucket.usersCount} user(s), ${bucket.applicationsCount} app(s), ${bucket.visitsCount} visit(s)`}
                    </title>
                  </g>
                );
              })}
            </svg>

            {mappableBuckets.length === 0 && (
              <div className="border-t border-[#e2e8f0] bg-white px-4 py-2.5 text-center text-xs text-[#5e5e5e]">
                Heat bubbles will appear here as users share OS location during
                sign-up or apply.
              </div>
            )}
          </div>

          {selectedSpot && (
            <div className="mt-3 rounded-lg border border-[#e2e8f0] bg-[#faf9f7] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-[#0f172a]">
                {[selectedSpot.city, selectedSpot.country]
                  .filter(Boolean)
                  .join(", ")}
              </div>
              <div className="text-[#5e5e5e]">
                Users: <strong>{selectedSpot.usersCount}</strong> • Apps:{" "}
                <strong>{selectedSpot.applicationsCount}</strong> • Visits:{" "}
                <strong>{selectedSpot.visitsCount}</strong>
              </div>
            </div>
          )}
        </div>

        {/* Heat Intensity Table */}
        <div className="lg:col-span-5 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-[#0f172a]">
            Top Regions by Activity
          </h3>
          <p className="text-xs text-[#5e5e5e] mb-3">
            Includes both GPS-resolved and manually entered locations.
          </p>

          {data.locationHeatmap.length === 0 ? (
            <p className="text-xs text-[#666666] py-8 text-center">
              No location data recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto thin-scrollbar pr-1">
              {data.locationHeatmap.map((loc) => {
                const pct = Math.round((loc.totalIntensity / maxIntensity) * 100);
                const heat = getHeatColor(loc.totalIntensity / maxIntensity);
                return (
                  <button
                    key={loc.key}
                    type="button"
                    onClick={() => setSelectedSpot(loc)}
                    className="w-full rounded-lg border border-[#e2e8f0] p-2.5 text-left hover:border-[#4f46e5] transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0f172a]">
                        {[loc.city, loc.country].filter(Boolean).join(", ")}
                      </span>
                      <span
                        style={{ color: heat.fill }}
                        className="font-bold text-[11px]"
                      >
                        {heat.label} ({loc.totalIntensity})
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#f8fafc] overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, backgroundColor: heat.fill }}
                        className="h-full rounded-full"
                      />
                    </div>
                    <div className="mt-1 text-[11px] text-[#5e5e5e]">
                      {loc.usersCount} users • {loc.applicationsCount} applies •{" "}
                      {loc.visitsCount} visits
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Registered Users & Job Applied History */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-[#0f172a] mb-3">
            Registered Users ({data.users.length})
          </h3>
          {data.users.length === 0 ? (
            <p className="text-xs text-[#666666] py-6 text-center">
              No users signed up yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto thin-scrollbar pr-1">
              {data.users.map((u) => (
                <div
                  key={u.id}
                  className="rounded-lg border border-[#e2e8f0] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0f172a]">{u.name}</span>
                    <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold text-[#4f46e5]">
                      {u.applicationsCount} applied
                    </span>
                  </div>
                  <div className="text-[#5e5e5e]">{u.email}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#666666]">
                    <span>{u.locationLabel || "Location not set"}</span>
                    <span>Joined {formatRelativeTime(u.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-[#0f172a] mb-3">
            Recent Job Applied History ({data.recentApplications.length})
          </h3>
          {data.recentApplications.length === 0 ? (
            <p className="text-xs text-[#666666] py-6 text-center">
              No job applications recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto thin-scrollbar pr-1">
              {data.recentApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col gap-1 rounded-lg border border-[#e2e8f0] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#0f172a]">
                        {app.applicantName}
                      </span>
                      <span className="text-[#5e5e5e]">
                        ({app.applicantEmail})
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          app.isGuest
                            ? "bg-amber-50 text-amber-800"
                            : "bg-[#e8f5ee] text-[#057642]"
                        }`}
                      >
                        {app.isGuest ? "Guest" : "PIN User"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[#333333]">
                      Applied to{" "}
                      <Link
                        href={`/jobs/${app.jobSlug}`}
                        className="font-semibold text-[#4f46e5] hover:underline"
                      >
                        {app.jobTitle}
                      </Link>{" "}
                      at <strong>{app.companyName}</strong>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#666666] shrink-0 sm:text-right">
                    <div>{app.locationLabel || "Unknown location"}</div>
                    <div>{formatRelativeTime(app.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
