"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  EMPTY_CAPTURED_LOCATION,
  LocationPermissionField,
  requestBrowserCoordinates,
  type CapturedLocation,
} from "@/components/LocationPermissionField";

interface ApplyJobButtonProps {
  jobSlug: string;
  jobTitle: string;
  companyName: string;
  isSignedIn?: boolean;
  label?: string;
  className?: string;
}

export function ApplyJobButton({
  jobSlug,
  jobTitle,
  companyName,
  isSignedIn = false,
  label = "Apply",
  className = "inline-flex items-center gap-2 rounded-full bg-[#4f46e5] px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#4338ca] active:scale-[0.98] transition-all duration-150",
}: ApplyJobButtonProps) {
  const [open, setOpen] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState<CapturedLocation>(
    EMPTY_CAPTURED_LOCATION
  );
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (isSignedIn) {
      window.open(`/go/${jobSlug}`, "_blank", "noopener,noreferrer");
      return;
    }

    setCheckingSession(true);
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = (await res.json()) as { user: { id: string } | null };
        if (data.user) {
          window.open(`/go/${jobSlug}`, "_blank", "noopener,noreferrer");
          return;
        }
      }
    } catch {
      // fall back to guest quick-apply modal
    } finally {
      setCheckingSession(false);
    }

    setError(null);
    setOpen(true);
  }

  async function handleGuestSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      let loc = location;
      if (loc.latitude === null || loc.longitude === null) {
        loc = await requestBrowserCoordinates();
        setLocation(loc);
      }

      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: jobSlug,
          name,
          email,
          latitude: loc.latitude,
          longitude: loc.longitude,
          city: loc.city || null,
          region: loc.region || null,
          country: loc.country || null,
          locationLabel: loc.locationLabel || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.redirectUrl) {
        setError(data.error || "Could not open application link.");
        return;
      }

      setOpen(false);
      window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Location permission is required to apply."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={checkingSession}
        onClick={handleClick}
        className={className}
      >
        {checkingSession ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : null}
        <span>{label}</span>
        <ExternalLink className="h-4 w-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f5ee] px-2.5 py-0.5 text-[11px] font-bold text-[#057642]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Quick Application Access
                </div>
                <h3 className="mt-2 text-lg font-bold text-[#0f172a]">
                  Apply to {jobTitle}
                </h3>
                <p className="text-xs text-[#5e5e5e]">
                  {companyName} • Enter your details for job updates &amp;
                  continue straight to the official application.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-[#666666] hover:bg-[#f8fafc]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleGuestSubmit} className="mt-4 space-y-3">
              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Email (for future job updates) *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
                />
              </div>

              <LocationPermissionField
                value={location}
                onChange={setLocation}
                strictOsOnly={true}
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4f46e5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Redirecting...</span>
                  </>
                ) : (
                  <>
                    <span>Continue to Application</span>
                    <ExternalLink className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-4 border-t border-[#e2e8f0] pt-3 text-center text-xs text-[#5e5e5e]">
              Want to save your applied job history?{" "}
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="font-semibold text-[#4f46e5] hover:underline"
              >
                Sign in with PIN
              </Link>{" "}
              or{" "}
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="font-semibold text-[#4f46e5] hover:underline"
              >
                Create PIN
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
