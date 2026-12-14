"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  DownloadCloud,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import type { CompanySyncReport } from "@/lib/job-sync";
import type {
  CompanyWithCount,
  JobWithCompany,
  SyncConfigSummary,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";

const MAX_COMPANIES = 10;

interface CompanySyncPanelProps {
  companies: CompanyWithCount[];
  initialSyncConfig: SyncConfigSummary;
  onSyncComplete: (
    updatedJobs: JobWithCompany[],
    updatedCompanies: CompanyWithCount[]
  ) => void;
  onViewDrafts: () => void;
}

interface CompanyRowEdit {
  atsProvider: string;
  atsSlug: string;
  syncKeyword: string;
}

export function CompanySyncPanel({
  companies,
  initialSyncConfig,
  onSyncComplete,
  onViewDrafts,
}: CompanySyncPanelProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    companies
      .filter((c) => c.linkedinSyncEnabled)
      .slice(0, MAX_COMPANIES)
      .map((c) => c.id)
  );

  const [rowEdits, setRowEdits] = useState<Record<string, CompanyRowEdit>>(() =>
    Object.fromEntries(
      companies.map((c) => [
        c.id,
        {
          atsProvider: c.atsProvider ?? "",
          atsSlug: c.atsSlug ?? "",
          syncKeyword: c.syncKeyword ?? "",
        },
      ])
    )
  );

  const [companyFilter, setCompanyFilter] = useState("");
  const [showApiSettings, setShowApiSettings] = useState(false);
  const [syncConfig, setSyncConfig] =
    useState<SyncConfigSummary>(initialSyncConfig);
  const [jsearchApiKey, setJsearchApiKey] = useState("");
  const [serpApiKey, setSerpApiKey] = useState("");
  const [maxJobsPerCompany, setMaxJobsPerCompany] = useState(
    initialSyncConfig.maxJobsPerCompany
  );
  const [remoteOnly, setRemoteOnly] = useState(initialSyncConfig.remoteOnly);

  const [savingPrefs, setSavingPrefs] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingCompanyId, setSyncingCompanyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [reports, setReports] = useState<CompanySyncReport[] | null>(null);

  const filteredCompanies = useMemo(() => {
    const q = companyFilter.trim().toLowerCase();
    const sorted = [...companies].sort((a, b) => {
      const aSel = selectedIds.includes(a.id) ? 0 : 1;
      const bSel = selectedIds.includes(b.id) ? 0 : 1;
      if (aSel !== bSel) return aSel - bSel;
      return a.name.localeCompare(b.name);
    });
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q)
    );
  }, [companies, companyFilter, selectedIds]);

  function toggleCompanySelection(id: string) {
    setNotice(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_COMPANIES) {
        setNotice({
          type: "error",
          text: `Limit reached: you can only select up to ${MAX_COMPANIES} companies. Uncheck one first.`,
        });
        return prev;
      }
      return [...prev, id];
    });
  }

  function updateRowEdit(
    id: string,
    field: keyof CompanyRowEdit,
    value: string
  ) {
    setRowEdits((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? { atsProvider: "", atsSlug: "", syncKeyword: "" }),
        [field]: value,
      },
    }));
  }

  async function handleSavePreferences(silent = false): Promise<boolean> {
    setSavingPrefs(true);
    if (!silent) setNotice(null);

    try {
      const companyConfigs = companies.map((c) => {
        const edit = rowEdits[c.id];
        return {
          id: c.id,
          atsProvider: edit?.atsProvider ?? c.atsProvider ?? null,
          atsSlug: edit?.atsSlug ?? c.atsSlug ?? null,
          syncKeyword: edit?.syncKeyword ?? c.syncKeyword ?? null,
        };
      });

      const res = await fetch("/api/admin/sync-preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedCompanyIds: selectedIds,
          companyConfigs,
          jsearchApiKey: jsearchApiKey.trim() || undefined,
          serpApiKey: serpApiKey.trim() || undefined,
          maxJobsPerCompany,
          remoteOnly,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        selectedCount?: number;
        syncConfig?: SyncConfigSummary;
        error?: string;
      };

      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Failed to save company preferences.",
        });
        return false;
      }

      if (data.syncConfig) {
        setSyncConfig(data.syncConfig);
      }
      setJsearchApiKey("");
      setSerpApiKey("");

      if (!silent) {
        setNotice({
          type: "success",
          text: `Saved ${data.selectedCount ?? selectedIds.length} selected companies (max ${MAX_COMPANIES}).`,
        });
      }
      return true;
    } catch {
      setNotice({
        type: "error",
        text: "Network error while saving preferences.",
      });
      return false;
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleFetchJobs(singleCompanyId?: string) {
    setNotice(null);
    setReports(null);

    const saved = await handleSavePreferences(true);
    if (!saved) return;

    if (singleCompanyId) {
      setSyncingCompanyId(singleCompanyId);
    } else {
      setSyncingAll(true);
    }

    try {
      const res = await fetch("/api/admin/sync-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          singleCompanyId ? { companyId: singleCompanyId } : {}
        ),
      });

      const data = (await res.json()) as {
        reports?: CompanySyncReport[];
        jobs?: JobWithCompany[];
        companies?: CompanyWithCount[];
        error?: string;
      };

      if (!res.ok || !data.reports) {
        setNotice({
          type: "error",
          text: data.error || "Failed to fetch jobs.",
        });
        return;
      }

      setReports(data.reports);

      const totalImported = data.reports.reduce(
        (sum, r) => sum + r.importedAsDraft,
        0
      );
      const totalSkippedLinkedIn = data.reports.reduce(
        (sum, r) => sum + r.skippedLinkedInRedirects,
        0
      );

      setNotice({
        type: "success",
        text: `Sync complete: imported ${totalImported} new job(s) as OFF (Draft), skipped ${totalSkippedLinkedIn} LinkedIn-only/redirect link(s).`,
      });

      if (data.jobs && data.companies) {
        onSyncComplete(data.jobs, data.companies);
      }
    } catch {
      setNotice({
        type: "error",
        text: "Network error while fetching jobs.",
      });
    } finally {
      setSyncingAll(false);
      setSyncingCompanyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="rounded-xl border border-[#bfdbfe] bg-gradient-to-br from-[#f0f7ff] to-white p-5 shadow-2xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#191919]">
                Company-Wise Job Auto-Fetcher
              </h2>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                  selectedIds.length === MAX_COMPANIES
                    ? "bg-amber-100 text-amber-800"
                    : "bg-[#edf3f8] text-[#0a66c2]"
                }`}
              >
                Selected: {selectedIds.length} / {MAX_COMPANIES} Max
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#5e5e5e]">
              Select up to <strong>{MAX_COMPANIES} companies</strong> and click
              Save. Fetched jobs with a direct company apply link are saved as{" "}
              <strong>OFF (Crossed / Draft)</strong> so you can add your
              referral link and turn <strong>ON + Save</strong>. Any job that
              redirects to <code>linkedin.com</code> is automatically skipped.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowApiSettings((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d0cec8] bg-white px-4 text-xs font-semibold text-[#191919] hover:bg-[#f4f2ee]"
            >
              <Settings2 className="h-4 w-4" />
              <span>API &amp; Limits</span>
            </button>

            <button
              type="button"
              disabled={savingPrefs || syncingAll}
              onClick={() => handleSavePreferences(false)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#0a66c2] bg-white px-4 text-xs font-semibold text-[#0a66c2] hover:bg-[#edf3f8] disabled:opacity-60"
            >
              {savingPrefs ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Preferences ({selectedIds.length}/10)</span>
            </button>

            <button
              type="button"
              disabled={syncingAll || selectedIds.length === 0}
              onClick={() => handleFetchJobs()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0a66c2] px-5 text-xs font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
            >
              {syncingAll ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <DownloadCloud className="h-4 w-4" />
              )}
              <span>
                {syncingAll ? "Fetching..." : "Fetch Selected Companies"}
              </span>
            </button>
          </div>
        </div>

        {/* Optional LinkedIn / Google Jobs API Keys & Limits */}
        {showApiSettings && (
          <div className="mt-4 rounded-xl border border-[#d0cec8] bg-white p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0a66c2]">
              <KeyRound className="h-4 w-4" />
              Optional LinkedIn Search API Keys &amp; Fetch Rules
            </div>
            <p className="text-xs text-[#5e5e5e]">
              Official company ATS feeds (Greenhouse, Ashby, Lever) work{" "}
              <strong>free with no key</strong>. Add a RapidAPI JSearch or
              SerpAPI key below to also query LinkedIn-indexed jobs (non-LinkedIn
              apply links only).
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  RapidAPI JSearch Key{" "}
                  {syncConfig.hasJsearchKey && (
                    <span className="text-[#057642]">
                      ({syncConfig.jsearchKeyPreview})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={jsearchApiKey}
                  onChange={(e) => setJsearchApiKey(e.target.value)}
                  placeholder={
                    syncConfig.hasJsearchKey
                      ? "Saved (enter new key to replace)"
                      : "Optional RapidAPI key"
                  }
                  className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  SerpAPI Key{" "}
                  {syncConfig.hasSerpApiKey && (
                    <span className="text-[#057642]">
                      ({syncConfig.serpApiKeyPreview})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={serpApiKey}
                  onChange={(e) => setSerpApiKey(e.target.value)}
                  placeholder={
                    syncConfig.hasSerpApiKey
                      ? "Saved (enter new key to replace)"
                      : "Optional SerpAPI key"
                  }
                  className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Max Jobs Per Company
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={maxJobsPerCompany}
                  onChange={(e) =>
                    setMaxJobsPerCompany(
                      Math.min(25, Math.max(1, Number(e.target.value) || 5))
                    )
                  }
                  className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-xs"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#191919]">
                  <input
                    type="checkbox"
                    checked={remoteOnly}
                    onChange={(e) => setRemoteOnly(e.target.checked)}
                    className="h-4 w-4 accent-[#0a66c2]"
                  />
                  <span>Remote jobs only</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {notice && (
          <div
            className={`mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border px-4 py-2.5 text-xs font-medium ${
              notice.type === "success"
                ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
            {reports && (
              <button
                type="button"
                onClick={onViewDrafts}
                className="shrink-0 rounded-full bg-[#057642] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#045d34]"
              >
                Review Drafts in Manage Jobs →
              </button>
            )}
          </div>
        )}
      </section>

      {/* Per-Company Sync Report */}
      {reports && reports.length > 0 && (
        <section className="rounded-xl border border-[#e0dfdc] bg-white p-4 shadow-2xs">
          <h3 className="text-sm font-bold text-[#191919] mb-2.5">
            Latest Sync Breakdown
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((rep) => (
              <div
                key={rep.companyId}
                className="rounded-lg border border-[#eceae6] bg-[#faf9f7] p-3 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-[#191919]">
                  <span>{rep.companyName}</span>
                  <span className="text-[11px] font-normal text-[#0a66c2]">
                    {rep.sourcesUsed.join(", ") || "No source"}
                  </span>
                </div>
                {rep.error ? (
                  <p className="mt-1 text-red-600">{rep.error}</p>
                ) : (
                  <div className="mt-1.5 space-y-0.5 text-[#5e5e5e]">
                    <div>
                      Imported as OFF (Draft):{" "}
                      <strong className="text-[#057642]">
                        {rep.importedAsDraft}
                      </strong>
                    </div>
                    <div>
                      Duplicates skipped: <strong>{rep.skippedDuplicates}</strong>
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <ShieldAlert className="h-3 w-3 text-amber-600" />
                      LinkedIn-redirect skipped:{" "}
                      <strong>{rep.skippedLinkedInRedirects}</strong>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Company Selection List */}
      <section className="rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#191919]">
              All Portal Companies ({companies.length}) — Select up to{" "}
              {MAX_COMPANIES}
            </h3>
            <p className="text-xs text-[#5e5e5e]">
              Check up to 10 companies to include in auto-fetching, configure
              optional keyword or ATS board slug, and save.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" />
            <input
              type="text"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              placeholder="Search companies..."
              className="h-9 w-full rounded-lg border border-[#d0cec8] pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredCompanies.map((company) => {
            const isSelected = selectedIds.includes(company.id);
            const edit = rowEdits[company.id] ?? {
              atsProvider: company.atsProvider ?? "",
              atsSlug: company.atsSlug ?? "",
              syncKeyword: company.syncKeyword ?? "",
            };
            const isFetchingRow = syncingCompanyId === company.id;

            return (
              <div
                key={company.id}
                className={`flex flex-col gap-3 rounded-xl border p-3.5 lg:flex-row lg:items-center lg:justify-between transition-colors ${
                  isSelected
                    ? "border-[#0a66c2] bg-[#f8fbff]"
                    : "border-[#eceae6] bg-white"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={!isSelected && selectedIds.length >= MAX_COMPANIES}
                    onChange={() => toggleCompanySelection(company.id)}
                    aria-label={`Select ${company.name}`}
                    className="h-4 w-4 shrink-0 accent-[#0a66c2] cursor-pointer disabled:cursor-not-allowed"
                  />
                  <CompanyLogo
                    name={company.name}
                    logoUrl={company.logoUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#191919] truncate">
                        {company.name}
                      </span>
                      {isSelected && (
                        <span className="rounded-full bg-[#edf3f8] px-2 py-0.5 text-[10px] font-bold text-[#0a66c2]">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#5e5e5e]">
                      {company._count.jobs} live jobs •{" "}
                      {company.lastSyncedAt
                        ? `Last synced ${formatRelativeTime(company.lastSyncedAt)}`
                        : "Never synced"}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 lg:w-[60%] items-center">
                  <select
                    value={edit.atsProvider}
                    onChange={(e) =>
                      updateRowEdit(company.id, "atsProvider", e.target.value)
                    }
                    aria-label={`${company.name} ATS provider`}
                    className="h-8 rounded-lg border border-[#d0cec8] bg-white px-2 text-xs"
                  >
                    <option value="">Search API Only</option>
                    <option value="greenhouse">Greenhouse ATS</option>
                    <option value="ashby">Ashby ATS</option>
                    <option value="lever">Lever ATS</option>
                  </select>

                  <input
                    type="text"
                    value={edit.atsSlug}
                    onChange={(e) =>
                      updateRowEdit(company.id, "atsSlug", e.target.value)
                    }
                    placeholder="Board slug (e.g. stripe)"
                    className="h-8 rounded-lg border border-[#d0cec8] bg-white px-2.5 text-xs"
                  />

                  <input
                    type="text"
                    value={edit.syncKeyword}
                    onChange={(e) =>
                      updateRowEdit(company.id, "syncKeyword", e.target.value)
                    }
                    placeholder="Keyword (e.g. Remote)"
                    className="h-8 rounded-lg border border-[#d0cec8] bg-white px-2.5 text-xs"
                  />

                  <button
                    type="button"
                    disabled={isFetchingRow || syncingAll}
                    onClick={() => handleFetchJobs(company.id)}
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#0a66c2] bg-white px-3 text-xs font-semibold text-[#0a66c2] hover:bg-[#edf3f8] disabled:opacity-50"
                  >
                    {isFetchingRow ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>Fetch</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
