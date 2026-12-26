"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2, MapPin, Navigation } from "lucide-react";
import { requestBrowserCoordinates } from "@/components/LocationPermissionField";

interface LocationSessionGateProps {
  isSignedIn: boolean;
}

export function LocationSessionGate({ isSignedIn }: LocationSessionGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [needsLocation, setNeedsLocation] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignedIn || !pathname || pathname.startsWith("/admin")) {
      return;
    }

    try {
      const ok = sessionStorage.getItem("insiders247_session_loc");
      if (!ok) {
        const timer = setTimeout(() => setNeedsLocation(true), 0);
        return () => clearTimeout(timer);
      }
    } catch {
      const timer = setTimeout(() => setNeedsLocation(true), 0);
      return () => clearTimeout(timer);
    }
  }, [isSignedIn, pathname]);

  async function handleConfirmLocation() {
    setLocating(true);
    setError(null);
    try {
      const loc = await requestBrowserCoordinates();

      await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: loc.latitude,
          longitude: loc.longitude,
          city: loc.city || null,
          region: loc.region || null,
          country: loc.country || null,
          locationLabel: loc.locationLabel || null,
        }),
      });

      let visitorToken = "user-session";
      try {
        visitorToken =
          localStorage.getItem("insiders247_visitor") || visitorToken;
      } catch {
        // ignore storage error
      }

      await fetch("/api/analytics/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: pathname || "/",
          visitorToken,
          latitude: loc.latitude,
          longitude: loc.longitude,
          city: loc.city || null,
          country: loc.country || null,
        }),
      });

      setNeedsLocation(false);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Location permission is mandatory for every session."
      );
    } finally {
      setLocating(false);
    }
  }

  if (!needsLocation || !isSignedIn || pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-2xl text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eef2ff] text-[#4f46e5]">
          <MapPin className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[#0f172a]">
          Location Permission Required
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#5e5e5e]">
          To keep your session active and tailor opportunities for your region,
          please grant browser/OS location access for this session.
        </p>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left text-xs font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={locating}
          onClick={handleConfirmLocation}
          className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4f46e5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
        >
          {locating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Detecting Location...</span>
            </>
          ) : (
            <>
              <Navigation className="h-4 w-4" />
              <span>Allow Location &amp; Continue</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
