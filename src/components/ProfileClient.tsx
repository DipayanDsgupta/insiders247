"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  User as UserIcon,
} from "lucide-react";
import {
  LocationPermissionField,
  type CapturedLocation,
} from "@/components/LocationPermissionField";
import type { SessionUserSummary } from "@/lib/auth";

interface ProfileClientProps {
  initialUser: SessionUserSummary;
}

export function ProfileClient({ initialUser }: ProfileClientProps) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUserSummary>(initialUser);
  const [name, setName] = useState(initialUser.name);
  const [newPin, setNewPin] = useState("");
  const [pinEditable, setPinEditable] = useState(false);
  const [location, setLocation] = useState<CapturedLocation>({
    latitude: initialUser.latitude,
    longitude: initialUser.longitude,
    city: initialUser.city ?? "",
    region: initialUser.region ?? "",
    country: initialUser.country ?? "",
    locationLabel: initialUser.locationLabel ?? "",
  });

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          newPin: newPin.trim() || undefined,
          latitude: location.latitude,
          longitude: location.longitude,
          city: location.city || null,
          region: location.region || null,
          country: location.country || null,
          locationLabel: location.locationLabel || null,
        }),
      });
      const data = (await res.json()) as {
        user?: SessionUserSummary;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setMsg({
          type: "error",
          text: data.error || "Failed to update profile.",
        });
        return;
      }
      setUser(data.user);
      setNewPin("");
      setMsg({ type: "success", text: "Profile updated successfully." });
      router.refresh();
    } catch {
      setMsg({ type: "error", text: "Network error updating profile." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-3 sm:px-6 py-6 sm:py-8">
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-7 shadow-2xs">
        <div className="flex items-center gap-3.5 border-b border-[#e2e8f0] pb-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4f46e5] text-white font-bold text-lg">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-[#0f172a]">
              <UserIcon className="h-5 w-5 text-[#4f46e5]" />
              <span>Profile Details</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#5e5e5e] truncate">
              Manage your personal info, saved location, and 4–6 digit PIN.
            </p>
          </div>
        </div>

        {msg && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              msg.type === "success"
                ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {msg.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}

        <form
          onSubmit={handleSaveProfile}
          autoComplete="off"
          className="mt-5 space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#333333]">
              Full Name *
            </label>
            <input
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
            />
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-[#333333]">
              Email Address
            </span>
            <div className="flex h-10 w-full items-center rounded-lg border border-[#e2e8f0] bg-[#faf9f7] px-3 text-sm text-[#5e5e5e]">
              {user.email}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#333333]">
              Change PIN (optional, 4–6 digits)
            </label>
            <input
              type="password"
              name="change_pin_field"
              autoComplete="new-password"
              data-lpignore="true"
              data-1p-ignore="true"
              readOnly={!pinEditable}
              onFocus={() => setPinEditable(true)}
              inputMode="numeric"
              pattern="\d{4,6}"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
              placeholder="Leave blank to keep current PIN"
              className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm tracking-widest"
            />
          </div>

          <LocationPermissionField
            value={location}
            onChange={setLocation}
            requiredHint={true}
          />

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#4f46e5] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Profile Changes</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
