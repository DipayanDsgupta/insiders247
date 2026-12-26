"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Moon, Settings, Sun, Trash2 } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

export function SettingsClient() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDeleteProfile() {
    setDeleting(true);
    try {
      const res = await fetch("/api/auth/profile", { method: "DELETE" });
      if (res.ok) {
        router.push("/");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-3 sm:px-6 py-6 sm:py-8 space-y-5">
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs">
        <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-[#0f172a]">
          <Settings className="h-5 w-5 text-[#4f46e5]" />
          <span>Settings</span>
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#5e5e5e]">
          Manage your appearance preference and account controls.
        </p>
      </div>

      {/* Appearance: White / Black Theme */}
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs">
        <h2 className="text-base font-bold text-[#0f172a]">
          Appearance — White &amp; Black Theme
        </h2>
        <p className="mt-0.5 text-xs text-[#5e5e5e]">
          Choose how Insiders247 looks across your devices.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
              theme === "light"
                ? "border-[#4f46e5] bg-[#eef2ff]"
                : "border-[#e2e8f0] hover:bg-[#f8fafc]"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-[#e2e8f0]">
              <Sun className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0f172a]">
                White Theme
              </div>
              <div className="text-xs text-[#5e5e5e]">
                Clean LinkedIn-style light mode
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
              theme === "dark"
                ? "border-[#4f46e5] bg-[#eef2ff]"
                : "border-[#e2e8f0] hover:bg-[#f8fafc]"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#09090b] border border-[#27272a]">
              <Moon className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0f172a]">
                Black Theme
              </div>
              <div className="text-xs text-[#5e5e5e]">
                High-contrast dark mode
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Delete Profile (Only resides here in Settings) */}
      <section className="rounded-xl border border-red-200 bg-white p-5 sm:p-6 shadow-2xs">
        <h2 className="text-base font-bold text-red-600">Delete Profile</h2>
        <p className="mt-0.5 text-xs text-[#5e5e5e]">
          Permanently removes your account, saved location, and applied job
          history. This cannot be undone.
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-red-300 px-5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete My Profile</span>
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteProfile}
              className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {deleting ? "Deleting..." : "Confirm Permanent Delete"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-full border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#0f172a]"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
