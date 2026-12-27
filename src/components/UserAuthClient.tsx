"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/constants";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import {
  EMPTY_CAPTURED_LOCATION,
  LocationPermissionField,
  requestBrowserCoordinates,
  type CapturedLocation,
} from "@/components/LocationPermissionField";

type AuthMode = "login" | "signup" | "forgot";

interface UserAuthClientProps {
  initialMode?: AuthMode;
}

export function UserAuthClient({
  initialMode = "login",
}: UserAuthClientProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [location, setLocation] = useState<CapturedLocation>(
    EMPTY_CAPTURED_LOCATION
  );

  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [newPin, setNewPin] = useState("");
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [inputsUnlocked, setInputsUnlocked] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setSuccess(null);
    setName("");
    setEmail("");
    setPin("");
    setResetCode("");
    setNewPin("");
    setResetRequested(false);
    setDevPreviewCode(null);
    setInputsUnlocked(false);
  }

  async function ensureOsLocation(): Promise<CapturedLocation> {
    if (location.latitude !== null && location.longitude !== null) {
      try {
        sessionStorage.setItem("insiders247_session_loc", "1");
      } catch {
        // ignore storage errors
      }
      return location;
    }
    const captured = await requestBrowserCoordinates();
    setLocation(captured);
    return captured;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const loc = await ensureOsLocation();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          pin,
          latitude: loc.latitude,
          longitude: loc.longitude,
          city: loc.city || null,
          region: loc.region || null,
          country: loc.country || null,
          locationLabel: loc.locationLabel || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Location permission is mandatory for every login session."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const loc = await ensureOsLocation();
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          pin,
          latitude: loc.latitude,
          longitude: loc.longitude,
          city: loc.city || null,
          region: loc.region || null,
          country: loc.country || null,
          locationLabel: loc.locationLabel || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Location permission is mandatory to create an account."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    setDevPreviewCode(null);

    try {
      const res = await fetch("/api/auth/forgot-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        message?: string;
        devPreviewCode?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Failed to request reset code.");
        return;
      }
      setResetRequested(true);
      if (data.devPreviewCode) setDevPreviewCode(data.devPreviewCode);
      setSuccess(data.message || "Reset code sent.");
    } catch {
      setError("Network error while requesting reset code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const loc = await ensureOsLocation();
      const res = await fetch("/api/auth/reset-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: resetCode, newPin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not reset PIN.");
        return;
      }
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
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reset PIN."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#4f46e5] text-white font-extrabold text-sm">
            247
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#0f172a]">
            {mode === "login"
              ? "Sign in with PIN"
              : mode === "signup"
                ? "Create your free account"
                : "Reset your PIN"}
          </h1>
          <p className="mt-1 text-xs text-[#5e5e5e]">
            {mode === "login"
              ? "Access your saved profile and applied job history."
              : mode === "signup"
                ? "Instant access with Name, Email, PIN & mandatory OS Location—no email verification step."
                : "Enter your account email to receive a 6-digit PIN reset code."}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-3 rounded-full border border-[#e2e8f0] bg-[#faf9f7] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-full py-1.5 transition-colors ${
              mode === "login"
                ? "bg-[#4f46e5] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`rounded-full py-1.5 transition-colors ${
              mode === "signup"
                ? "bg-[#4f46e5] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => switchMode("forgot")}
            className={`rounded-full py-1.5 transition-colors ${
              mode === "forgot"
                ? "bg-[#4f46e5] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            Forgot PIN
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#b7e4c7] bg-[#f1faf5] px-3.5 py-2.5 text-xs font-medium text-[#057642]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div>{success}</div>
              {devPreviewCode && (
                <div className="mt-1 font-mono text-sm font-bold">
                  Local Dev Code: {devPreviewCode}
                </div>
              )}
            </div>
          </div>
        )}

        {/* LOGIN (Mandatory OS Location Permission per login session) */}
        {mode === "login" && (
          <form onSubmit={handleLogin} autoComplete="off" className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Email Address *
              </label>
              <input
                type="email"
                name="insiders_login_email"
                autoComplete="off"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                4–6 Digit PIN *
              </label>
              <input
                type="password"
                name="insiders_login_pin"
                autoComplete="new-password"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                placeholder="••••"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm tracking-widest"
              />
            </div>

            <LocationPermissionField
              value={location}
              onChange={setLocation}
              strictOsOnly={true}
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4f46e5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              <span>Sign In</span>
            </button>
          </form>
        )}

        {/* SIGNUP (Name + Email + Create PIN + Mandatory OS Location — No Age) */}
        {mode === "signup" && (
          <form onSubmit={handleSignup} autoComplete="off" className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Full Name *
              </label>
              <input
                type="text"
                name="insiders_signup_name"
                autoComplete="off"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Email Address *
              </label>
              <input
                type="email"
                name="insiders_signup_email"
                autoComplete="off"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Create 4–6 Digit PIN *
              </label>
              <input
                type="password"
                name="insiders_signup_pin"
                autoComplete="new-password"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g., 1234"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm tracking-widest"
              />
            </div>

            <LocationPermissionField
              value={location}
              onChange={setLocation}
              strictOsOnly={true}
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4f46e5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>Create Account &amp; Continue</span>
            </button>
          </form>
        )}

        {/* FORGOT PIN (Email Reset) */}
        {mode === "forgot" && (
          <div className="mt-5 space-y-4">
            <form onSubmit={handleRequestReset} autoComplete="off" className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Registered Email Address *
                </label>
                <input
                  type="email"
                  name="insiders_forgot_email"
                  autoComplete="off"
                  data-lpignore="true"
                  readOnly={!inputsUnlocked}
                  onFocus={() => setInputsUnlocked(true)}
                  onPointerDown={() => setInputsUnlocked(true)}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#4f46e5] py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] disabled:opacity-60"
              >
                <Mail className="h-4 w-4" />
                <span>Send PIN Reset Code to Email</span>
              </button>
            </form>

            {resetRequested && (
              <form
                onSubmit={handleCompleteReset}
                autoComplete="off"
                className="space-y-3 border-t border-[#e2e8f0] pt-4"
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#333333]">
                    6-Digit Email Reset Code *
                  </label>
                  <input
                    type="text"
                    name="insiders_reset_code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={resetCode}
                    onChange={(e) =>
                      setResetCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="123456"
                    className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 font-mono text-sm tracking-widest"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#333333]">
                    New 4–6 Digit PIN *
                  </label>
                  <input
                    type="password"
                    name="insiders_reset_new_pin"
                    autoComplete="new-password"
                    data-lpignore="true"
                    readOnly={!inputsUnlocked}
                    onFocus={() => setInputsUnlocked(true)}
                    onPointerDown={() => setInputsUnlocked(true)}
                    inputMode="numeric"
                    pattern="\d{4,6}"
                    maxLength={6}
                    required
                    value={newPin}
                    onChange={(e) =>
                      setNewPin(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="••••"
                    className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm tracking-widest"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4f46e5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Save New PIN &amp; Sign In</span>
                </button>
              </form>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[#666666]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#057642]" />
          <span>Your PIN is hashed securely and never stored in plain text.</span>
        </div>

        <p className="mt-3 text-center text-[11px] leading-relaxed text-[#64748b]">
          By continuing, you agree to our{" "}
          <Link href="/terms" className="font-medium text-[#4f46e5] hover:underline">
            Terms
          </Link>
          ,{" "}
          <Link href="/privacy" className="font-medium text-[#4f46e5] hover:underline">
            Privacy Policy
          </Link>{" "}
          &amp;{" "}
          <Link href="/cookies" className="font-medium text-[#4f46e5] hover:underline">
            Cookie Policy
          </Link>
          . Need help?{" "}
          <Link href="/support" className="font-medium text-[#4f46e5] hover:underline">
            Support
          </Link>{" "}
          (
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-[#4f46e5] hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
          )
        </p>
      </div>
    </div>
  );
}
