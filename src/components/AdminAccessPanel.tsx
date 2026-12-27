"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { AiConfigStatus } from "@/lib/ai";
import { SUPPORT_EMAIL } from "@/lib/constants";

interface AdminAccountRow {
  id: string;
  username: string;
  email: string | null;
  isPrimary: boolean;
  isApproved: boolean;
  createdAt: string;
}

interface EmailStatusSummary {
  mode: "real" | "sandbox" | "none";
  activeProvider: "resend" | "brevo" | "smtp" | "mailpit" | "none";
  source: "database" | "environment" | "none";
  emailFrom: string;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean;
  smtpUser: string | null;
  hasResendKey: boolean;
  hasBrevoKey: boolean;
  hasSmtpPass: boolean;
}

export function AdminAccessPanel() {
  const [loading, setLoading] = useState(true);
  const [currentAdmin, setCurrentAdmin] = useState<AdminAccountRow | null>(null);
  const [admins, setAdmins] = useState<AdminAccountRow[]>([]);
  const [allowRegistration, setAllowRegistration] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailStatusSummary | null>(null);
  const [aiStatus, setAiStatus] = useState<AiConfigStatus | null>(null);

  const [notice, setNotice] = useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(null);

  // Own password change
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [savingPass, setSavingPass] = useState(false);

  // Add approved secondary admin
  const [newAdminUser, setNewAdminUser] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPass, setNewAdminPass] = useState("");
  const [addingAdmin, setAddingAdmin] = useState(false);

  // Outbound email settings
  const [emailProvider, setEmailProvider] = useState<"resend" | "brevo" | "smtp">("brevo");
  const [emailFrom, setEmailFrom] = useState(`Insiders247 <${SUPPORT_EMAIL}>`);
  const [resendKey, setResendKey] = useState("");
  const [brevoKey, setBrevoKey] = useState("");
  const [smtpHost, setSmtpHost] = useState("smtp.hostinger.com");
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUser, setSmtpUser] = useState(SUPPORT_EMAIL);
  const [smtpPass, setSmtpPass] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const [testToEmail, setTestToEmail] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  // AI Engine settings (Free Gemini / Groq / OpenRouter / Anthropic Claude)
  const [aiProvider, setAiProvider] = useState<
    "gemini" | "groq" | "openrouter" | "anthropic"
  >("gemini");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [groqApiKey, setGroqApiKey] = useState("");
  const [openrouterApiKey, setOpenrouterApiKey] = useState("");
  const [anthropicApiKey, setAnthropicApiKey] = useState("");
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth/manage")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            currentAdmin: AdminAccountRow;
            allowAdminRegistration: boolean;
            emailStatus: EmailStatusSummary;
            aiStatus?: AiConfigStatus;
            admins: AdminAccountRow[];
          } | null
        ) => {
          if (!active || !data) return;
          setCurrentAdmin(data.currentAdmin);
          setAllowRegistration(data.allowAdminRegistration);
          setEmailStatus(data.emailStatus);
          if (data.aiStatus) {
            setAiStatus(data.aiStatus);
            if (
              data.aiStatus.activeProvider === "anthropic" ||
              data.aiStatus.activeProvider === "gemini" ||
              data.aiStatus.activeProvider === "groq" ||
              data.aiStatus.activeProvider === "openrouter"
            ) {
              setAiProvider(data.aiStatus.activeProvider);
            }
          }
          setAdmins(data.admins);
          if (data.currentAdmin?.email) {
            setTestToEmail(data.currentAdmin.email);
          }
          if (data.emailStatus) {
            if (data.emailStatus.activeProvider === "resend")
              setEmailProvider("resend");
            else if (data.emailStatus.activeProvider === "brevo")
              setEmailProvider("brevo");
            else setEmailProvider("smtp");
            setEmailFrom(data.emailStatus.emailFrom || "");
            if (data.emailStatus.smtpHost)
              setSmtpHost(data.emailStatus.smtpHost);
            if (data.emailStatus.smtpPort)
              setSmtpPort(String(data.emailStatus.smtpPort));
            setSmtpSecure(Boolean(data.emailStatus.smtpSecure));
            if (data.emailStatus.smtpUser)
              setSmtpUser(data.emailStatus.smtpUser);
          }
        }
      )
      .catch(() => {
        // ignore fetch error on mount
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPass(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/auth/manage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change-password",
          currentPassword: curPass,
          newPassword: newPass,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not update password." });
        return;
      }
      setCurPass("");
      setNewPass("");
      setNotice({
        type: "success",
        text: data.message || "Admin password updated securely.",
      });
    } finally {
      setSavingPass(false);
    }
  }

  async function handleToggleRegistration() {
    const next = !allowRegistration;
    setNotice(null);
    const res = await fetch("/api/admin/auth/manage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle-registration",
        allowAdminRegistration: next,
      }),
    });
    const data = (await res.json()) as {
      allowAdminRegistration?: boolean;
      error?: string;
    };
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Failed to update setting." });
      return;
    }
    setAllowRegistration(Boolean(data.allowAdminRegistration));
    setNotice({
      type: "success",
      text: data.allowAdminRegistration
        ? "Secondary admin registration is now ALLOWED (new sign-ups still require your approval)."
        : "Secondary admin registration is now CLOSED.",
    });
  }

  async function handleApproval(targetId: string, approve: boolean) {
    setNotice(null);
    const res = await fetch("/api/admin/auth/manage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "set-approval",
        targetAdminId: targetId,
        isApproved: approve,
      }),
    });
    const data = (await res.json()) as {
      admin?: AdminAccountRow;
      error?: string;
    };
    if (!res.ok || !data.admin) {
      setNotice({ type: "error", text: data.error || "Failed to update approval." });
      return;
    }
    setAdmins((prev) =>
      prev.map((a) => (a.id === targetId ? data.admin! : a))
    );
    setNotice({
      type: "success",
      text: approve
        ? `Approved admin "${data.admin.username}".`
        : `Revoked access for "${data.admin.username}".`,
    });
  }

  async function handleDeleteAdmin(a: AdminAccountRow) {
    if (!confirm(`Delete secondary admin "${a.username}"?`)) return;
    const res = await fetch(`/api/admin/auth/manage?id=${encodeURIComponent(a.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAdmins((prev) => prev.filter((item) => item.id !== a.id));
      setNotice({ type: "success", text: `Deleted admin "${a.username}".` });
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setAddingAdmin(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/auth/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create-admin",
          username: newAdminUser,
          email: newAdminEmail,
          password: newAdminPass,
        }),
      });
      const data = (await res.json()) as {
        admin?: AdminAccountRow;
        error?: string;
      };
      if (!res.ok || !data.admin) {
        setNotice({ type: "error", text: data.error || "Could not create admin." });
        return;
      }
      setAdmins((prev) => [...prev, data.admin!]);
      setNewAdminUser("");
      setNewAdminEmail("");
      setNewAdminPass("");
      setNotice({
        type: "success",
        text: `Created & approved admin "${data.admin.username}".`,
      });
    } finally {
      setAddingAdmin(false);
    }
  }

  async function handleSaveEmail(e: React.FormEvent) {
    e.preventDefault();
    setSavingEmail(true);
    setNotice(null);
    try {
      const payload =
        emailProvider === "resend"
          ? {
              action: "save-email",
              emailProvider: "resend",
              emailFrom,
              resendApiKey: resendKey || undefined,
            }
          : emailProvider === "brevo"
            ? {
                action: "save-email",
                emailProvider: "brevo",
                emailFrom,
                brevoApiKey: brevoKey || undefined,
              }
            : {
                action: "save-email",
                emailProvider: "smtp",
                emailFrom,
                smtpHost,
                smtpPort: Number(smtpPort) || 465,
                smtpSecure,
                smtpUser,
                smtpPass: smtpPass || undefined,
              };

      const res = await fetch("/api/admin/auth/manage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        emailStatus?: EmailStatusSummary;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not save email config." });
        return;
      }
      if (data.emailStatus) setEmailStatus(data.emailStatus);
      setResendKey("");
      setBrevoKey("");
      setSmtpPass("");
      setNotice({
        type: "success",
        text: data.message || "Email delivery settings saved.",
      });
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleTestEmail() {
    setSendingTest(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/auth/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test-email", toEmail: testToEmail }),
      });
      const data = (await res.json()) as {
        message?: string;
        isSandbox?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Failed sending test email.",
        });
        return;
      }
      setNotice({
        type: data.isSandbox ? "warning" : "success",
        text: data.message || "Test email sent!",
      });
    } finally {
      setSendingTest(false);
    }
  }

  async function handleSaveAi(e: React.FormEvent) {
    e.preventDefault();
    setSavingAi(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/auth/manage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save-ai",
          aiProvider,
          geminiApiKey: geminiApiKey || undefined,
          groqApiKey: groqApiKey || undefined,
          openrouterApiKey: openrouterApiKey || undefined,
          anthropicApiKey: anthropicApiKey || undefined,
        }),
      });
      const data = (await res.json()) as {
        aiStatus?: AiConfigStatus;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Could not save AI engine config.",
        });
        return;
      }
      if (data.aiStatus) setAiStatus(data.aiStatus);
      setGeminiApiKey("");
      setGroqApiKey("");
      setOpenrouterApiKey("");
      setAnthropicApiKey("");
      setNotice({
        type: "success",
        text: data.message || "AI engine settings saved.",
      });
    } finally {
      setSavingAi(false);
    }
  }

  async function handleTestAi() {
    setTestingAi(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/auth/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test-ai" }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "AI test failed.",
        });
        return;
      }
      setNotice({
        type: "success",
        text: data.message || "AI engine connected cleanly!",
      });
    } finally {
      setTestingAi(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-8 text-center text-sm text-[#5e5e5e]">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#4f46e5]" />
        <p className="mt-2">Loading admin access &amp; email configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === "success"
              ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
              : notice.type === "warning"
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Primary Admin Registration Gate & Admin Accounts */}
        <div className="lg:col-span-6 space-y-5">
          {currentAdmin?.isPrimary && (
            <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                    <ShieldCheck className="h-4 w-4 text-[#4f46e5]" />
                    Admin Accounts &amp; Registration Gate
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5e5e5e]">
                    All admin passwords are salted <code>scrypt</code> hashes stored
                    in the database (never from environment files). Secondary admins
                    cannot register or sign in without your approval.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleRegistration}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    allowRegistration
                      ? "bg-[#057642] text-white hover:bg-[#046236]"
                      : "border border-[#cbd5e1] bg-[#f8fafc] text-[#334155] hover:bg-[#e2e8f0]"
                  }`}
                >
                  {allowRegistration
                    ? "Registration: ALLOWED"
                    : "Registration: LOCKED"}
                </button>
              </div>

              <div className="space-y-2">
                {admins.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-[#0f172a]">
                        <span>{a.username}</span>
                        {a.isPrimary ? (
                          <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold text-[#4f46e5]">
                            Primary Admin
                          </span>
                        ) : a.isApproved ? (
                          <span className="rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10px] font-bold text-[#057642]">
                            Approved
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Pending Approval
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {a.email || "No recovery email"}
                      </div>
                    </div>

                    {!a.isPrimary && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleApproval(a.id, !a.isApproved)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            a.isApproved
                              ? "border border-amber-300 bg-amber-50 text-amber-900"
                              : "bg-[#057642] text-white"
                          }`}
                        >
                          {a.isApproved ? (
                            <>
                              <X className="h-3 w-3" />
                              <span>Revoke</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Approve</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAdmin(a)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Delete admin"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleCreateAdmin}
                className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f172a]">
                  <UserPlus className="h-3.5 w-3.5 text-[#4f46e5]" />
                  <span>Directly Add Approved Secondary Admin</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={newAdminUser}
                    onChange={(e) => setNewAdminUser(e.target.value)}
                    placeholder="Username"
                    className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Email"
                    className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newAdminPass}
                    onChange={(e) => setNewAdminPass(e.target.value)}
                    placeholder="Password (8+)"
                    className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingAdmin}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
                >
                  {addingAdmin ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  <span>Add Approved Admin</span>
                </button>
              </form>
            </section>
          )}

          {/* Change Own Password */}
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs space-y-3">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
              <KeyRound className="h-4 w-4 text-[#4f46e5]" />
              Change My Admin Password ({currentAdmin?.username})
            </h3>
            <form onSubmit={handleChangePassword} className="space-y-2.5">
              <input
                type="password"
                required
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                placeholder="Current Password"
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-xs"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New Password (minimum 8 characters)"
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-xs"
              />
              <button
                type="submit"
                disabled={savingPass}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] px-4 py-2 text-xs font-semibold text-white hover:bg-black disabled:opacity-60"
              >
                {savingPass ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span>Update Password</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right: Real Email Delivery Setup for Forgot PIN & Admin Forgot Password */}
        {currentAdmin?.isPrimary && (
          <section className="lg:col-span-6 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                  <Mail className="h-4 w-4 text-[#4f46e5]" />
                  Outbound Email Service (Forgot PIN &amp; Password Reset)
                </h2>
                <p className="mt-0.5 text-xs text-[#5e5e5e]">
                  Powers real inbox delivery for both Users (<strong>Forgot PIN</strong>)
                  and Admins (<strong>Forgot Password</strong>).
                </p>
              </div>
              {emailStatus?.mode === "real" ? (
                <span className="rounded-full bg-[#e8f5ee] border border-[#b7e4c7] px-2.5 py-1 text-[11px] font-bold text-[#057642]">
                  Real Email: {emailStatus.activeProvider.toUpperCase()}
                </span>
              ) : emailStatus?.mode === "sandbox" ? (
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                  Sandbox Only (No Real Inbox)
                </span>
              ) : (
                <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-bold text-red-700">
                  Not Configured
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 rounded-full border border-[#e2e8f0] bg-[#f8fafc] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setEmailProvider("smtp");
                  if (!smtpHost || smtpHost.includes("mailpit")) {
                    setSmtpHost("smtp.hostinger.com");
                    setSmtpPort("465");
                    setSmtpSecure(true);
                  }
                }}
                className={`rounded-full py-1.5 ${
                  emailProvider === "smtp"
                    ? "bg-[#4f46e5] text-white"
                    : "text-[#5e5e5e]"
                }`}
              >
                Hostinger / SMTP
              </button>
              <button
                type="button"
                onClick={() => setEmailProvider("resend")}
                className={`rounded-full py-1.5 ${
                  emailProvider === "resend"
                    ? "bg-[#4f46e5] text-white"
                    : "text-[#5e5e5e]"
                }`}
              >
                Resend API (Recommended)
              </button>
              <button
                type="button"
                onClick={() => setEmailProvider("brevo")}
                className={`rounded-full py-1.5 ${
                  emailProvider === "brevo"
                    ? "bg-[#4f46e5] text-white"
                    : "text-[#5e5e5e]"
                }`}
              >
                Brevo API (Free 300/day)
              </button>
            </div>

            <form
              onSubmit={handleSaveEmail}
              autoComplete="off"
              className="space-y-3 text-xs"
            >
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-[#334155]">
                    Sender Name &amp; Email (From)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEmailFrom(`Insiders247 <${SUPPORT_EMAIL}>`)}
                    className="text-[11px] font-semibold text-[#4f46e5] hover:underline"
                  >
                    Use {SUPPORT_EMAIL}
                  </button>
                </div>
                <input
                  type="text"
                  name="insiders_email_from"
                  autoComplete="off"
                  value={emailFrom}
                  onChange={(e) => setEmailFrom(e.target.value)}
                  placeholder={`Insiders247 <${SUPPORT_EMAIL}>`}
                  className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3"
                />
              </div>

              {emailProvider === "smtp" && (
                <div className="space-y-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
                    <span>
                      For <strong>Hostinger Mail</strong>: Host{" "}
                      <code>smtp.hostinger.com</code>, Port <code>465</code>{" "}
                      (SSL), Username = <code>{SUPPORT_EMAIL}</code>.{" "}
                      <span className="text-amber-700 font-medium">
                        (Note: Railway Hobby blocks port 465/587 — use Brevo or
                        Resend API below if SMTP times out.)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailFrom(`Insiders247 <${SUPPORT_EMAIL}>`);
                        setSmtpHost("smtp.hostinger.com");
                        setSmtpPort("465");
                        setSmtpSecure(true);
                        setSmtpUser(SUPPORT_EMAIL);
                      }}
                      className="rounded-full border border-[#4f46e5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
                    >
                      Apply Hostinger Preset
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      name="insiders_smtp_host"
                      autoComplete="off"
                      required
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.hostinger.com"
                      className="h-9 sm:col-span-2 rounded-lg border border-[#cbd5e1] bg-white px-2.5"
                    />
                    <input
                      type="number"
                      name="insiders_smtp_port"
                      autoComplete="off"
                      required
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(e.target.value)}
                      placeholder="465"
                      className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      name="insiders_smtp_user"
                      autoComplete="off"
                      data-lpignore="true"
                      required
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder={SUPPORT_EMAIL}
                      className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5"
                    />
                    <input
                      type="password"
                      name="insiders_smtp_pass"
                      autoComplete="new-password"
                      data-lpignore="true"
                      value={smtpPass}
                      onChange={(e) => setSmtpPass(e.target.value)}
                      placeholder={
                        emailStatus?.hasSmtpPass
                          ? "Leave blank to keep saved password"
                          : "Hostinger mailbox password"
                      }
                      className="h-9 rounded-lg border border-[#cbd5e1] bg-white px-2.5"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-[#334155]">
                    <input
                      type="checkbox"
                      checked={smtpSecure}
                      onChange={(e) => setSmtpSecure(e.target.checked)}
                    />
                    <span>Use SSL/TLS (check for port 465, uncheck for 587)</span>
                  </label>
                </div>
              )}

              {emailProvider === "resend" && (
                <div className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="text-[11px] text-[#475569]">
                    <strong>Best on Railway (HTTPS):</strong> In Resend → Domains,
                    verify <code>insiders247.com</code> using Hostinger DNS, set
                    From = <code>Insiders247 &lt;{SUPPORT_EMAIL}&gt;</code>, and
                    paste your <code>re_...</code> key below.
                  </div>
                  <input
                    type="password"
                    name="insiders_resend_key"
                    autoComplete="new-password"
                    value={resendKey}
                    onChange={(e) => setResendKey(e.target.value)}
                    placeholder={
                      emailStatus?.hasResendKey
                        ? "Saved (enter new re_... key to replace)"
                        : "re_xxxxxxxxxxxxx"
                    }
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3"
                  />
                </div>
              )}

              {emailProvider === "brevo" && (
                <div className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="text-[11px] text-[#475569]">
                    <strong>Easiest on Railway (HTTPS, 300 free/day):</strong> In
                    Brevo → Senders, add &amp; confirm <code>{SUPPORT_EMAIL}</code>{" "}
                    (no extra DNS needed), then paste your <code>xkeysib-...</code>{" "}
                    SMTP/API v3 key below.
                  </div>
                  <input
                    type="password"
                    name="insiders_brevo_key"
                    autoComplete="new-password"
                    value={brevoKey}
                    onChange={(e) => setBrevoKey(e.target.value)}
                    placeholder={
                      emailStatus?.hasBrevoKey
                        ? "Saved (enter new key to replace)"
                        : "xkeysib-xxxxxxxxxxxxx"
                    }
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={savingEmail}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-5 py-2 font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
              >
                {savingEmail ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Save Email Settings</span>
              </button>
            </form>

            {/* Test Delivery */}
            <div className="border-t border-[#e2e8f0] pt-3 space-y-2">
              <div className="text-xs font-bold text-[#0f172a]">
                Verify Real Inbox Delivery
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  value={testToEmail}
                  onChange={(e) => setTestToEmail(e.target.value)}
                  placeholder="Enter your Gmail/email to test..."
                  className="h-9 flex-1 rounded-lg border border-[#cbd5e1] px-3 text-xs"
                />
                <button
                  type="button"
                  disabled={sendingTest}
                  onClick={handleTestEmail}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#4f46e5] px-4 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] disabled:opacity-60"
                >
                  {sendingTest ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Send Test Email</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* AI Engine Configuration (Primary Admin Only) */}
        {currentAdmin?.isPrimary && (
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs space-y-4 lg:col-span-12">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#4f46e5]" />
                <div>
                  <h3 className="text-sm font-bold text-[#0f172a]">
                    AI Engine (Free Tier Keys &amp; Claude Grants)
                  </h3>
                  <p className="text-xs text-[#5e5e5e]">
                    Powers AI Career Matcher &amp; Role Copilot. Start free with
                    Google Gemini or Groq, or plug in Anthropic Claude API
                    credits.
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  aiStatus?.mode === "live-llm"
                    ? "bg-[#e8f5ee] text-[#057642]"
                    : "bg-[#eef2ff] text-[#4f46e5]"
                }`}
              >
                {aiStatus?.mode === "live-llm"
                  ? `Active: ${aiStatus.activeProvider.toUpperCase()} (${aiStatus.activeModel})`
                  : "Active: Built-In Fallback (Add free key to upgrade)"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 rounded-full border border-[#e2e8f0] bg-[#f8fafc] p-1 text-xs font-semibold">
              {(
                [
                  { id: "gemini", label: "Gemini (Free)" },
                  { id: "groq", label: "Groq (Free)" },
                  { id: "openrouter", label: "OpenRouter (Free)" },
                  { id: "anthropic", label: "Claude API" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAiProvider(tab.id)}
                  className={`rounded-full py-1.5 transition-colors ${
                    aiProvider === tab.id
                      ? "bg-[#4f46e5] text-white"
                      : "text-[#5e5e5e]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveAi} className="space-y-3 text-xs">
              {aiProvider === "gemini" && (
                <div className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="text-[11px] text-[#475569]">
                    Get a 100% free API key (no credit card) from{" "}
                    <strong>Google AI Studio (aistudio.google.com)</strong>{" "}
                    and paste it below (`AIza...`). Uses{" "}
                    <code>gemini-3.8-flash</code> (with automatic model fallback).
                  </div>
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder={
                      aiStatus?.hasGeminiKey
                        ? "Saved (enter new AIza... key to replace)"
                        : "AIzaSy..."
                    }
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3"
                  />
                </div>
              )}

              {aiProvider === "groq" && (
                <div className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="text-[11px] text-[#475569]">
                    Get a free API key from{" "}
                    <strong>Groq Console (console.groq.com)</strong> and paste
                    it below (`gsk_...`). Uses{" "}
                    <code>llama-3.3-70b-versatile</code>.
                  </div>
                  <input
                    type="password"
                    value={groqApiKey}
                    onChange={(e) => setGroqApiKey(e.target.value)}
                    placeholder={
                      aiStatus?.hasGroqKey
                        ? "Saved (enter new gsk_... key to replace)"
                        : "gsk_..."
                    }
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3"
                  />
                </div>
              )}

              {aiProvider === "openrouter" && (
                <div className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="text-[11px] text-[#475569]">
                    Paste a free-tier key from{" "}
                    <strong>openrouter.ai</strong> (`sk-or-v1-...`). Uses free{" "}
                    <code>meta-llama/llama-3.3-70b-instruct:free</code>.
                  </div>
                  <input
                    type="password"
                    value={openrouterApiKey}
                    onChange={(e) => setOpenrouterApiKey(e.target.value)}
                    placeholder={
                      aiStatus?.hasOpenrouterKey
                        ? "Saved (enter new sk-or-... key to replace)"
                        : "sk-or-v1-..."
                    }
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3"
                  />
                </div>
              )}

              {aiProvider === "anthropic" && (
                <div className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <div className="text-[11px] text-[#475569]">
                    Paste your <strong>Anthropic Claude</strong> API key
                    (`sk-ant-...`) once startup credits are granted. Defaults to{" "}
                    <code>claude-3-5-haiku-latest</code>.
                  </div>
                  <input
                    type="password"
                    value={anthropicApiKey}
                    onChange={(e) => setAnthropicApiKey(e.target.value)}
                    placeholder={
                      aiStatus?.hasAnthropicKey
                        ? "Saved (enter new sk-ant-... key to replace)"
                        : "sk-ant-api03-..."
                    }
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingAi}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-5 py-2 font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
                >
                  {savingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>Save AI Settings</span>
                </button>
                <button
                  type="button"
                  disabled={testingAi}
                  onClick={handleTestAi}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-2 font-semibold text-[#4f46e5] hover:bg-[#eef2ff] disabled:opacity-60"
                >
                  {testingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Test AI Connection</span>
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
