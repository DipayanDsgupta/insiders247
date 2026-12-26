"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, MapPin, Navigation } from "lucide-react";

export interface CapturedLocation {
  latitude: number | null;
  longitude: number | null;
  city: string;
  region: string;
  country: string;
  locationLabel: string;
}

export const EMPTY_CAPTURED_LOCATION: CapturedLocation = {
  latitude: null,
  longitude: null,
  city: "",
  region: "",
  country: "",
  locationLabel: "",
};

export async function requestBrowserCoordinates(): Promise<CapturedLocation> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) {
    throw new Error(
      "Location permission is required, but browser geolocation is unavailable."
    );
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 60000,
    });
  }).catch((err: GeolocationPositionError) => {
    if (err?.code === 1) {
      throw new Error(
        "Location permission was denied. Please allow location access in your browser/OS settings to continue."
      );
    }
    throw new Error(
      "Could not read your device location. Please enable location services and try again."
    );
  });

  const latitude = pos.coords.latitude;
  const longitude = pos.coords.longitude;

  let city = "";
  let region = "";
  let country = "";
  let locationLabel = `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;

  try {
    const res = await fetch("/api/geo/reverse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude, longitude }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string | null;
        region?: string | null;
        country?: string | null;
        locationLabel?: string | null;
      };
      city = data.city ?? "";
      region = data.region ?? "";
      country = data.country ?? "";
      if (data.locationLabel) locationLabel = data.locationLabel;
    }
  } catch {
    // Keep coordinate label fallback if reverse geocode network call fails
  }

  const captured: CapturedLocation = {
    latitude,
    longitude,
    city,
    region,
    country,
    locationLabel,
  };

  try {
    localStorage.setItem("insiders247_geo", JSON.stringify(captured));
    sessionStorage.setItem("insiders247_session_loc", "1");
  } catch {
    // ignore storage errors
  }

  return captured;
}

interface LocationPermissionFieldProps {
  value: CapturedLocation;
  onChange: (next: CapturedLocation) => void;
  requiredHint?: boolean;
  strictOsOnly?: boolean;
}

export function LocationPermissionField({
  value,
  onChange,
  requiredHint = false,
  strictOsOnly = false,
}: LocationPermissionFieldProps) {
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);

  async function handleAllowLocation() {
    setLocating(true);
    setStatusMsg("Waiting for OS/browser location permission...");
    try {
      const captured = await requestBrowserCoordinates();
      onChange(captured);
      setStatusMsg(`Location detected: ${captured.locationLabel}`);
    } catch (err) {
      if (!strictOsOnly) setShowManual(true);
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Location permission is required."
      );
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className="rounded-xl border border-[#cbd5e1] bg-[#faf9f7] p-3.5 space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0f172a]">
            <MapPin className="h-3.5 w-3.5 text-[#4f46e5]" />
            <span>
              Your Location{" "}
              {strictOsOnly
                ? "(Mandatory OS Permission)"
                : requiredHint
                  ? "(OS Permission)"
                  : "(Optional)"}
            </span>
          </div>
          <p className="text-[11px] text-[#5e5e5e]">
            {strictOsOnly
              ? "Required for every session to unlock access."
              : "Allow location permission like on mobile/OS to save your region."}
          </p>
        </div>

        <button
          type="button"
          disabled={locating}
          onClick={handleAllowLocation}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#4f46e5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
        >
          {locating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Locating...</span>
            </>
          ) : (
            <>
              <Navigation className="h-3.5 w-3.5" />
              <span>
                {value.latitude !== null ? "Refresh Location" : "Allow Location"}
              </span>
            </>
          )}
        </button>
      </div>

      {value.locationLabel && value.latitude !== null && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#b7e4c7] bg-[#f1faf5] px-2.5 py-1.5 text-xs font-medium text-[#057642]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{value.locationLabel}</span>
        </div>
      )}

      {statusMsg && !(value.locationLabel && value.latitude !== null) && (
        <p className="text-[11px] text-red-600 font-medium">{statusMsg}</p>
      )}

      {!strictOsOnly && !showManual && (
        <button
          type="button"
          onClick={() => setShowManual(true)}
          className="text-[11px] font-medium text-[#4f46e5] hover:underline"
        >
          Enter city / country manually instead
        </button>
      )}

      {!strictOsOnly && showManual && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
          <input
            type="text"
            value={value.city}
            onChange={(e) => {
              const city = e.target.value;
              const label = [city, value.country].filter(Boolean).join(", ");
              onChange({ ...value, city, locationLabel: label });
            }}
            placeholder="City (e.g., Bengaluru)"
            className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-xs"
          />
          <input
            type="text"
            value={value.country}
            onChange={(e) => {
              const country = e.target.value;
              const label = [value.city, country].filter(Boolean).join(", ");
              onChange({ ...value, country, locationLabel: label });
            }}
            placeholder="Country (e.g., India)"
            className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-xs"
          />
        </div>
      )}
    </div>
  );
}
