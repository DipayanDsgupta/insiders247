"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";

type AdminAuthMode = "login" | "register" | "forgot" | "bootstrap";

interface AdminAuthStatus {
  hasPrimaryAdmin: boolean;
  allowAdminRegistration: boolean;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [statusLoading, setStatusLoading] = useState(true);
  const [hasPrimaryAdmin, setHasPrimaryAdmin] = useState(true);
  const [allowAdminRegistration, setAllowAdminRegistration] = useState(false);

  const [mode, setMode] = useState<AdminAuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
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

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdminAuthStatus | null) => {
        if (!active || !data) return;
        setHasPrimaryAdmin(data.hasPrimaryAdmin);
        setAllowAdminRegistration(data.allowAdminRegistration);
        if (!data.hasPrimaryAdmin) {
          setMode("bootstrap");
        }
      })
      .catch(() => {
        // default to login mode
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function switchMode(next: AdminAuthMode) {
    setMode(next);
    setError(null);
    setSuccess(null);
    setUsername("");
    setEmail("");
    setPassword("");
    setIdentifier("");
    setResetCode("");
    setNewPassword("");
    setResetRequested(false);
    setDevPreviewCode(null);
    setInputsUnlocked(false);
  }

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not initialize Primary Admin.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error during Primary Admin setup.");
    } finally {
      setLoading(false);
    }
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
      const data = (await res.json()) as { error?: string; code?: string };
      if (!res.ok) {
        if (data.code === "NO_PRIMARY_ADMIN") {
          setHasPrimaryAdmin(false);
          switchMode("bootstrap");
        }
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

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Admin registration failed.");
        return;
      }
      setSuccess(
        data.message ||
          "Registration submitted. Ask the Primary Admin to approve your account in the Admin Portal."
      );
      setUsername("");
      setEmail("");
      setPassword("");
    } catch {
      setError("Network error during admin registration.");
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
        data.message || "Recovery code sent to your configured email inbox."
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
        body: JSON.stringify({ identifier, code: resetCode, newPassword }),
      });
      const data = (await res.json()) as {
        error?: string;
        pendingApproval?: boolean;
        message?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not reset admin password.");
        return;
      }
      if (data.pendingApproval) {
        setSuccess(data.message || "Password updated.");
        switchMode("login");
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
            {mode === "bootstrap" ? (
              <ShieldCheck className="h-5 w-5" />
            ) : mode === "forgot" ? (
              <KeyRound className="h-5 w-5" />
            ) : mode === "register" ? (
              <UserPlus className="h-5 w-5" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#0f172a]">
            {mode === "bootstrap"
              ? "Initialize Primary Admin"
              : mode === "register"
                ? "Register Secondary Admin"
                : mode === "forgot"
                  ? "Reset Admin Password"
                  : "Admin Portal Sign In"}
          </h1>
          <p className="mt-1 text-xs text-[#5e5e5e]">
            {mode === "bootstrap"
              ? "Create the first Admin account stored securely with a salted password hash in the database."
              : mode === "register"
                ? "Allowed only when enabled by the Primary Admin; requires Primary Admin approval."
                : mode === "forgot"
                  ? "Receive a 6-digit recovery code at your database-registered admin email."
                  : "Sign in with your database-stored hashed admin credentials."}
          </p>
        </div>

        {!statusLoading && hasPrimaryAdmin && (
          <div className="mt-5 grid grid-cols-3 rounded-full border border-[#e2e8f0] bg-[#faf9f7] p-1 text-xs font-semibold">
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
              onClick={() => switchMode("register")}
              className={`rounded-full py-1.5 transition-colors ${
                mode === "register"
                  ? "bg-[#0f172a] text-white"
                  : "text-[#5e5e5e] hover:text-[#0f172a]"
              }`}
            >
              Register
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
        )}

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

        {mode === "bootstrap" && (
          <form
            onSubmit={handleBootstrap}
            autoComplete="off"
            className="mt-5 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Primary Admin Username *
              </label>
              <input
                type="text"
                autoComplete="off"
                data-lpignore="true"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., dipayan or admin"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Recovery Email Address *
              </label>
              <input
                type="email"
                autoComplete="off"
                data-lpignore="true"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Create Strong Password (min 8 chars) *
              </label>
              <input
                type="password"
                minLength={8}
                autoComplete="new-password"
                data-lpignore="true"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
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
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>Create Primary Admin &amp; Open Portal</span>
            </button>
          </form>
        )}

        {mode === "login" && (
          <form
            onSubmit={handleSubmit}
            autoComplete="off"
            className="mt-5 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Admin Username or Email *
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
                placeholder="Enter admin username or email"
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
        )}

        {mode === "register" &&
          (!allowAdminRegistration ? (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-amber-700" />
                <span>Admin Registration Disabled</span>
              </div>
              <p className="text-amber-900">
                New admin sign-ups are blocked by default. The Primary Admin must
                enable <strong>Allow Admin Registration</strong> (or invite you)
                inside their Admin Portal under <strong>Admins &amp; Email</strong>.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleRegister}
              autoComplete="off"
              className="mt-5 space-y-3.5"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Username *
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  data-lpignore="true"
                  readOnly={!inputsUnlocked}
                  onFocus={() => setInputsUnlocked(true)}
                  onPointerDown={() => setInputsUnlocked(true)}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Choose admin username"
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Email Address *
                </label>
                <input
                  type="email"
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
                  Password (min 8 chars) *
                </label>
                <input
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  data-lpignore="true"
                  readOnly={!inputsUnlocked}
                  onFocus={() => setInputsUnlocked(true)}
                  onPointerDown={() => setInputsUnlocked(true)}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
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
                  <UserPlus className="h-4 w-4" />
                )}
                <span>Submit Admin Registration</span>
              </button>
            </form>
          ))}

        {mode === "forgot" &&
          (!resetRequested ? (
            <form
              onSubmit={handleRequestReset}
              autoComplete="off"
              className="mt-5 space-y-3.5"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Admin Username or Email *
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
                  placeholder="username or registered admin email"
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
          ))}
      </div>
    </div>
  );
}
