"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";

type AdminAuthMode = "login" | "forgot";

export default function AdminLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AdminAuthMode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [inputsUnlocked, setInputsUnlocked] = useState(false);

  function switchMode(next: AdminAuthMode) {
    setMode(next);
    setError(null);
    setSuccess(null);
    setUsername("");
    setPassword("");
    setIdentifier("");
    setResetCode("");
    setNewPassword("");
    setResetRequested(false);
    setDevPreviewCode(null);
    setInputsUnlocked(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Invalid admin credentials.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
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
      const res = await fetch("/api/admin/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = (await res.json()) as {
        message?: string;
        devPreviewCode?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Failed to send recovery code.");
        return;
      }
      setResetRequested(true);
      if (data.devPreviewCode) setDevPreviewCode(data.devPreviewCode);
      setSuccess(
        data.message || "Recovery code sent to the configured admin email."
      );
    } catch {
      setError("Network error while requesting admin reset.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: resetCode, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not reset admin password.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error while resetting admin password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f172a] text-white">
            {mode === "login" ? (
              <Lock className="h-5 w-5" />
            ) : (
              <KeyRound className="h-5 w-5" />
            )}
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#0f172a]">
            {mode === "login" ? "Admin Portal Sign In" : "Reset Admin Password"}
          </h1>
          <p className="mt-1 text-xs text-[#5e5e5e]">
            {mode === "login"
              ? "Protected workspace for managing jobs, partner links, and analytics."
              : "Send a 6-digit recovery code to your Railway-configured admin email."}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-full border border-[#e2e8f0] bg-[#faf9f7] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-full py-1.5 transition-colors ${
              mode === "login"
                ? "bg-[#0f172a] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("forgot")}
            className={`rounded-full py-1.5 transition-colors ${
              mode === "forgot"
                ? "bg-[#0f172a] text-white"
                : "text-[#5e5e5e] hover:text-[#0f172a]"
            }`}
          >
            Forgot Password
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {devPreviewCode && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <strong>Local Dev Preview Code:</strong>{" "}
            <span className="font-mono font-bold tracking-widest">
              {devPreviewCode}
            </span>
          </div>
        )}

        {mode === "login" ? (
          <form
            onSubmit={handleSubmit}
            autoComplete="off"
            className="mt-5 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Admin Username *
              </label>
              <input
                type="text"
                name="insiders_admin_user"
                autoComplete="off"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Admin Password *
              </label>
              <input
                type="password"
                name="insiders_admin_secret"
                autoComplete="new-password"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0f172a] py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>Unlock Admin Portal</span>
            </button>
          </form>
        ) : !resetRequested ? (
          <form
            onSubmit={handleRequestReset}
            autoComplete="off"
            className="mt-5 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Admin Username or Recovery Email *
              </label>
              <input
                type="text"
                autoComplete="off"
                data-lpignore="true"
                readOnly={!inputsUnlocked}
                onFocus={() => setInputsUnlocked(true)}
                onPointerDown={() => setInputsUnlocked(true)}
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin or recovery email"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0f172a] py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>Send Recovery Code</span>
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleCompleteReset}
            autoComplete="off"
            className="mt-5 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                6-Digit Recovery Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm font-mono tracking-widest"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                New Admin Password (min 8 chars) *
              </label>
              <input
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a strong new password"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0f172a] py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Update Password &amp; Unlock Admin</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
