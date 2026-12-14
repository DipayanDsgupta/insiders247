"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Lock,
  MousePointerClick,
  Pencil,
  Plus,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { CompanySyncPanel } from "@/components/CompanySyncPanel";
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  WORKPLACE_TYPES,
} from "@/lib/constants";
import type { ExtractedJobDraft } from "@/lib/link-extractor";
import type {
  CompanyWithCount,
  JobWithCompany,
  SyncConfigSummary,
} from "@/lib/types";
import { formatRelativeTime, parseSkills } from "@/lib/utils";

interface AdminPortalClientProps {
  initialJobs: JobWithCompany[];
  initialCompanies: CompanyWithCount[];
  initialSyncConfig: SyncConfigSummary;
}

type AdminTab = "post" | "sync" | "jobs" | "companies";

interface JobFormState {
  editingId: string | null;
  referralUrl: string;
  sourceUrl: string;
  title: string;
  companyId: string;
  newCompanyName: string;
  newCompanyWebsite: string;
  newCompanyLogoUrl: string;
  newCompanyIndustry: string;
  newCompanyHeadquarters: string;
  newCompanyDescription: string;
  newCompanyReferralInfo: string;
  summary: string;
  description: string;
  category: string;
  jobType: string;
  workplaceType: string;
  location: string;
  languages: string;
  compensation: string;
  referralReward: string;
  skillsText: string;
  isFeatured: boolean;
  isActive: boolean;
}

const EMPTY_JOB_FORM: JobFormState = {
  editingId: null,
  referralUrl: "",
  sourceUrl: "",
  title: "",
  companyId: "__new__",
  newCompanyName: "",
  newCompanyWebsite: "",
  newCompanyLogoUrl: "",
  newCompanyIndustry: "Technology & Services",
  newCompanyHeadquarters: "Remote / Global",
  newCompanyDescription: "",
  newCompanyReferralInfo: "",
  summary: "",
  description: "",
  category: "Freelance & Contract",
  jobType: "Freelance",
  workplaceType: "Remote",
  location: "Worldwide",
  languages: "English",
  compensation: "",
  referralReward: "Direct referral link access included",
  skillsText: "",
  isFeatured: false,
  isActive: true,
};

export function AdminPortalClient({
  initialJobs,
  initialCompanies,
  initialSyncConfig,
}: AdminPortalClientProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("post");
  const [jobs, setJobs] = useState<JobWithCompany[]>(initialJobs);
  const [companies, setCompanies] = useState<CompanyWithCount[]>(initialCompanies);

  // Link fetcher state
  const [pasteUrl, setPasteUrl] = useState("");
  const [showTextParser, setShowTextParser] = useState(false);
  const [rawJobText, setRawJobText] = useState("");
  const [fetchingLink, setFetchingLink] = useState(false);
  const [fetchNotice, setFetchNotice] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  // Job composer state
  const [jobForm, setJobForm] = useState<JobFormState>(EMPTY_JOB_FORM);
  const [savingJob, setSavingJob] = useState(false);
  const [jobActionMsg, setJobActionMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Manage jobs filter & staged On/Off + Save state
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState<
    "all" | "active" | "draft"
  >("all");
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, { isActive: boolean; isFeatured: boolean }>
  >({});
  const [savingJobId, setSavingJobId] = useState<string | null>(null);
  const [savingAllJobs, setSavingAllJobs] = useState(false);
  const [savedJobId, setSavedJobId] = useState<string | null>(null);
  const [editingReferralJobId, setEditingReferralJobId] = useState<string | null>(
    null
  );
  const [referralDraftUrl, setReferralDraftUrl] = useState("");
  const [referralDraftReward, setReferralDraftReward] = useState("");
  const [savingReferralJobId, setSavingReferralJobId] = useState<string | null>(
    null
  );

  // Company form state
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [companyForm, setCompanyForm] = useState({
    name: "",
    logoUrl: "",
    website: "",
    industry: "Technology & Services",
    headquarters: "Remote / Global",
    companySize: "",
    description: "",
    referralInfo: "",
    isVerified: true,
  });
  const [savingCompany, setSavingCompany] = useState(false);
  const [companyMsg, setCompanyMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const stats = useMemo(() => {
    const activeJobs = jobs.filter((j) => j.isActive).length;
    const totalClicks = jobs.reduce((acc, j) => acc + j.clickCount, 0);
    return {
      totalJobs: jobs.length,
      activeJobs,
      companies: companies.length,
      totalClicks,
    };
  }, [jobs, companies]);

  const filteredJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    return jobs.filter((j) => {
      if (jobStatusFilter === "active" && !j.isActive) return false;
      if (jobStatusFilter === "draft" && j.isActive) return false;
      if (!q) return true;
      return (
        j.title.toLowerCase().includes(q) ||
        j.company.name.toLowerCase().includes(q) ||
        j.category.toLowerCase().includes(q) ||
        j.sourcePlatform.toLowerCase().includes(q)
      );
    });
  }, [jobs, jobSearch, jobStatusFilter]);

  function applyDraftToForm(
    draft: ExtractedJobDraft,
    matchedCompanyId: string | null
  ) {
    setJobForm((prev) => ({
      ...prev,
      referralUrl: draft.referralUrl,
      sourceUrl: draft.sourceUrl,
      title: draft.title || prev.title,
      companyId: matchedCompanyId ?? "__new__",
      newCompanyName: matchedCompanyId ? "" : draft.companyName,
      newCompanyWebsite: matchedCompanyId ? "" : draft.companyWebsite,
      newCompanyLogoUrl: matchedCompanyId ? "" : draft.companyLogoUrl,
      newCompanyDescription: matchedCompanyId ? "" : draft.companyDescription,
      summary: draft.summary || prev.summary,
      description: draft.description || prev.description,
      category: draft.category || prev.category,
      jobType: draft.jobType || prev.jobType,
      workplaceType: draft.workplaceType || prev.workplaceType,
      location: draft.location || prev.location,
      languages: draft.languages || prev.languages,
      compensation: draft.compensation || prev.compensation,
      referralReward: draft.referralReward || prev.referralReward,
      skillsText: draft.skills.join(", "),
    }));
  }

  async function handleFetchLink(useRawText = false) {
    const targetUrl = pasteUrl.trim() || jobForm.referralUrl.trim();
    if (!useRawText && !targetUrl) {
      setFetchNotice({
        type: "error",
        text: "Paste your referral link first.",
      });
      return;
    }
    if (useRawText && !rawJobText.trim()) {
      setFetchNotice({
        type: "error",
        text: "Paste the job description text first.",
      });
      return;
    }

    setFetchingLink(true);
    setFetchNotice(null);

    try {
      const res = await fetch("/api/admin/fetch-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: targetUrl,
          rawText: useRawText ? rawJobText : undefined,
        }),
      });
      const data = (await res.json()) as {
        draft?: ExtractedJobDraft;
        matchedCompanyId?: string | null;
        error?: string;
      };

      if (!res.ok || !data.draft) {
        setFetchNotice({
          type: "error",
          text: data.error || "Could not extract details from that URL.",
        });
        return;
      }

      applyDraftToForm(data.draft, data.matchedCompanyId ?? null);

      if (data.draft.fetchStatus === "blocked") {
        setShowTextParser(true);
        setFetchNotice({ type: "warning", text: data.draft.fetchMessage });
      } else if (data.draft.fetchStatus === "partial") {
        setFetchNotice({ type: "warning", text: data.draft.fetchMessage });
      } else {
        setFetchNotice({ type: "success", text: data.draft.fetchMessage });
      }
    } catch {
      setFetchNotice({
        type: "error",
        text: "Network error while fetching link details.",
      });
    } finally {
      setFetchingLink(false);
    }
  }

  async function refreshCompanies() {
    const res = await fetch("/api/admin/companies");
    if (res.ok) {
      const data = (await res.json()) as { companies: CompanyWithCount[] };
      setCompanies(data.companies);
    }
  }

  async function handlePublishOrUpdateJob(e: React.FormEvent) {
    e.preventDefault();
    setSavingJob(true);
    setJobActionMsg(null);

    const skills = jobForm.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (jobForm.editingId) {
        const res = await fetch(`/api/admin/jobs/${jobForm.editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: jobForm.title,
            companyId:
              jobForm.companyId !== "__new__" ? jobForm.companyId : undefined,
            referralUrl: jobForm.referralUrl,
            summary: jobForm.summary,
            description: jobForm.description,
            category: jobForm.category,
            jobType: jobForm.jobType,
            workplaceType: jobForm.workplaceType,
            location: jobForm.location,
            languages: jobForm.languages,
            compensation: jobForm.compensation,
            referralReward: jobForm.referralReward,
            skills,
            isFeatured: jobForm.isFeatured,
            isActive: jobForm.isActive,
          }),
        });
        const data = (await res.json()) as {
          job?: JobWithCompany;
          error?: string;
        };
        if (!res.ok || !data.job) {
          setJobActionMsg({
            type: "error",
            text: data.error || "Failed to update job.",
          });
          return;
        }
        setJobs((prev) =>
          prev.map((j) => (j.id === data.job!.id ? data.job! : j))
        );
        setJobActionMsg({
          type: "success",
          text: `Updated "${data.job.title}" successfully.`,
        });
        setJobForm(EMPTY_JOB_FORM);
        setPasteUrl("");
        await refreshCompanies();
      } else {
        const res = await fetch("/api/admin/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: jobForm.title,
            referralUrl: jobForm.referralUrl,
            sourceUrl: jobForm.sourceUrl,
            summary: jobForm.summary,
            description: jobForm.description,
            category: jobForm.category,
            jobType: jobForm.jobType,
            workplaceType: jobForm.workplaceType,
            location: jobForm.location,
            languages: jobForm.languages,
            compensation: jobForm.compensation,
            referralReward: jobForm.referralReward,
            skills,
            isFeatured: jobForm.isFeatured,
            isActive: jobForm.isActive,
            companyId: jobForm.companyId,
            newCompany:
              jobForm.companyId === "__new__"
                ? {
                    name: jobForm.newCompanyName,
                    website: jobForm.newCompanyWebsite,
                    logoUrl: jobForm.newCompanyLogoUrl,
                    industry: jobForm.newCompanyIndustry,
                    headquarters: jobForm.newCompanyHeadquarters,
                    description: jobForm.newCompanyDescription,
                    referralInfo: jobForm.newCompanyReferralInfo,
                  }
                : undefined,
          }),
        });

        const data = (await res.json()) as {
          job?: JobWithCompany;
          error?: string;
        };
        if (!res.ok || !data.job) {
          setJobActionMsg({
            type: "error",
            text: data.error || "Failed to publish job.",
          });
          return;
        }

        setJobs((prev) => [data.job!, ...prev]);
        setJobActionMsg({
          type: "success",
          text: `Published "${data.job.title}"! Redirect link /go/${data.job.slug} is live.`,
        });
        setJobForm(EMPTY_JOB_FORM);
        setPasteUrl("");
        setRawJobText("");
        setFetchNotice(null);
        await refreshCompanies();
      }
    } catch {
      setJobActionMsg({
        type: "error",
        text: "Unexpected error saving job.",
      });
    } finally {
      setSavingJob(false);
    }
  }

  function startEditJob(job: JobWithCompany) {
    setJobForm({
      editingId: job.id,
      referralUrl: job.referralUrl,
      sourceUrl: job.sourceUrl ?? "",
      title: job.title,
      companyId: job.companyId,
      newCompanyName: "",
      newCompanyWebsite: "",
      newCompanyLogoUrl: "",
      newCompanyIndustry: "Technology & Services",
      newCompanyHeadquarters: "Remote / Global",
      newCompanyDescription: "",
      newCompanyReferralInfo: "",
      summary: job.summary,
      description: job.description,
      category: job.category,
      jobType: job.jobType,
      workplaceType: job.workplaceType,
      location: job.location,
      languages: job.languages,
      compensation: job.compensation ?? "",
      referralReward: job.referralReward ?? "",
      skillsText: parseSkills(job.skillsJson).join(", "),
      isFeatured: job.isFeatured,
      isActive: job.isActive,
    });
    setPasteUrl(job.referralUrl);
    setJobActionMsg(null);
    setFetchNotice(null);
    setActiveTab("post");
  }

  function getEffectiveStatus(job: JobWithCompany) {
    return (
      draftStatuses[job.id] ?? {
        isActive: job.isActive,
        isFeatured: job.isFeatured,
      }
    );
  }

  function hasPendingStatusChange(job: JobWithCompany): boolean {
    const draft = draftStatuses[job.id];
    if (!draft) return false;
    return draft.isActive !== job.isActive || draft.isFeatured !== job.isFeatured;
  }

  function stageJobToggle(
    job: JobWithCompany,
    field: "isActive" | "isFeatured"
  ) {
    const current = getEffectiveStatus(job);
    const next = { ...current, [field]: !current[field] };
    setDraftStatuses((prev) => {
      if (next.isActive === job.isActive && next.isFeatured === job.isFeatured) {
        const copy = { ...prev };
        delete copy[job.id];
        return copy;
      }
      return { ...prev, [job.id]: next };
    });
  }

  async function saveJobStatus(job: JobWithCompany) {
    const target = getEffectiveStatus(job);
    setSavingJobId(job.id);
    try {
      const res = await fetch(`/api/admin/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive: target.isActive,
          isFeatured: target.isFeatured,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { job: JobWithCompany };
        setJobs((prev) => prev.map((j) => (j.id === job.id ? data.job : j)));
        setDraftStatuses((prev) => {
          const copy = { ...prev };
          delete copy[job.id];
          return copy;
        });
        setSavedJobId(job.id);
        setTimeout(() => {
          setSavedJobId((cur) => (cur === job.id ? null : cur));
        }, 2500);
        await refreshCompanies();
      }
    } finally {
      setSavingJobId(null);
    }
  }

  async function saveAllPendingStatuses() {
    const pendingJobs = jobs.filter((j) => hasPendingStatusChange(j));
    if (pendingJobs.length === 0) return;
    setSavingAllJobs(true);
    try {
      await Promise.all(pendingJobs.map((j) => saveJobStatus(j)));
    } finally {
      setSavingAllJobs(false);
    }
  }

  function openInlineReferralEditor(job: JobWithCompany) {
    if (editingReferralJobId === job.id) {
      setEditingReferralJobId(null);
      return;
    }
    setEditingReferralJobId(job.id);
    setReferralDraftUrl(job.referralUrl);
    setReferralDraftReward(job.referralReward ?? "");
  }

  async function saveInlineReferralLink(job: JobWithCompany) {
    if (!referralDraftUrl.trim()) return;
    setSavingReferralJobId(job.id);
    try {
      const res = await fetch(`/api/admin/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referralUrl: referralDraftUrl.trim(),
          referralReward: referralDraftReward.trim() || null,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { job: JobWithCompany };
        setJobs((prev) => prev.map((j) => (j.id === job.id ? data.job : j)));
        setEditingReferralJobId(null);
        setSavedJobId(job.id);
        setTimeout(() => {
          setSavedJobId((cur) => (cur === job.id ? null : cur));
        }, 2500);
      }
    } finally {
      setSavingReferralJobId(null);
    }
  }

  async function deleteJob(job: JobWithCompany) {
    if (!confirm(`Delete "${job.title}" permanently?`)) return;
    const res = await fetch(`/api/admin/jobs/${job.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      await refreshCompanies();
    }
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSavingCompany(true);
    setCompanyMsg(null);

    try {
      const url = editingCompanyId
        ? `/api/admin/companies/${editingCompanyId}`
        : "/api/admin/companies";
      const method = editingCompanyId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(companyForm),
      });
      const data = (await res.json()) as {
        company?: CompanyWithCount;
        error?: string;
      };

      if (!res.ok || !data.company) {
        setCompanyMsg({
          type: "error",
          text: data.error || "Failed to save company.",
        });
        return;
      }

      if (editingCompanyId) {
        setCompanies((prev) =>
          prev.map((c) => (c.id === data.company!.id ? data.company! : c))
        );
        setCompanyMsg({
          type: "success",
          text: `Updated ${data.company.name}.`,
        });
      } else {
        setCompanies((prev) => [...prev, data.company!]);
        setCompanyMsg({
          type: "success",
          text: `Created company ${data.company.name}.`,
        });
      }

      setEditingCompanyId(null);
      setCompanyForm({
        name: "",
        logoUrl: "",
        website: "",
        industry: "Technology & Services",
        headquarters: "Remote / Global",
        companySize: "",
        description: "",
        referralInfo: "",
        isVerified: true,
      });
    } finally {
      setSavingCompany(false);
    }
  }

  function startEditCompany(c: CompanyWithCount) {
    setEditingCompanyId(c.id);
    setCompanyForm({
      name: c.name,
      logoUrl: c.logoUrl ?? "",
      website: c.website ?? "",
      industry: c.industry,
      headquarters: c.headquarters,
      companySize: c.companySize ?? "",
      description: c.description,
      referralInfo: c.referralInfo ?? "",
      isVerified: c.isVerified,
    });
    setCompanyMsg(null);
  }

  async function deleteCompany(c: CompanyWithCount) {
    if (
      !confirm(
        `Delete "${c.name}" and all ${c._count.jobs} associated job(s)?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/companies/${c.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCompanies((prev) => prev.filter((item) => item.id !== c.id));
      setJobs((prev) => prev.filter((j) => j.companyId !== c.id));
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#191919]">Admin Portal</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              Open Preview (Login deferred to v0.6.0)
            </span>
          </div>
          <p className="mt-1 text-sm text-[#5e5e5e]">
            Paste any referral link to auto-fetch job details, manage companies,
            and track referral redirects.
          </p>
        </div>

        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#0a66c2] px-4 py-2 text-xs font-semibold text-[#0a66c2] hover:bg-[#edf3f8]"
        >
          <span>View Public Job Board</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#e0dfdc] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Total Jobs</span>
            <Briefcase className="h-4 w-4 text-[#0a66c2]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#191919]">
            {stats.totalJobs}
          </div>
        </div>
        <div className="rounded-xl border border-[#e0dfdc] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Active Listings</span>
            <Sparkles className="h-4 w-4 text-[#057642]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#057642]">
            {stats.activeJobs}
          </div>
        </div>
        <div className="rounded-xl border border-[#e0dfdc] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Companies</span>
            <Building2 className="h-4 w-4 text-[#0a66c2]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#191919]">
            {stats.companies}
          </div>
        </div>
        <div className="rounded-xl border border-[#e0dfdc] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Referral Clicks</span>
            <MousePointerClick className="h-4 w-4 text-[#0a66c2]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0a66c2]">
            {stats.totalClicks}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("post")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "post"
              ? "bg-[#0a66c2] text-white"
              : "border border-[#e0dfdc] bg-white text-[#333333] hover:bg-[#f4f2ee]"
          }`}
        >
          <Wand2 className="h-4 w-4" />
          {jobForm.editingId ? "Edit Job Post" : "Post Job via Referral Link"}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sync")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "sync"
              ? "bg-[#0a66c2] text-white"
              : "border border-[#e0dfdc] bg-white text-[#333333] hover:bg-[#f4f2ee]"
          }`}
        >
          <DownloadCloud className="h-4 w-4" />
          Auto-Fetch (Max 10)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("jobs")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "jobs"
              ? "bg-[#0a66c2] text-white"
              : "border border-[#e0dfdc] bg-white text-[#333333] hover:bg-[#f4f2ee]"
          }`}
        >
          <Briefcase className="h-4 w-4" />
          Manage Jobs ({jobs.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("companies")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "companies"
              ? "bg-[#0a66c2] text-white"
              : "border border-[#e0dfdc] bg-white text-[#333333] hover:bg-[#f4f2ee]"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Manage Companies ({companies.length})
        </button>
      </div>

      {/* TAB 1: Post Job via Referral Link */}
      {activeTab === "post" && (
        <div className="space-y-5">
          {/* Smart Fetcher Box */}
          <section className="rounded-xl border border-[#bfdbfe] bg-gradient-to-br from-[#f0f7ff] to-white p-5 shadow-2xs">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-[#191919]">
                  <Link2 className="h-4 w-4 text-[#0a66c2]" />
                  Step 1: Paste Your Referral Link &amp; Auto-Fetch Details
                </h2>
                <p className="text-xs text-[#5e5e5e]">
                  We extract the job title, description, pay, skills, and company
                  metadata while locking your exact referral URL for redirects.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTextParser((v) => !v)}
                className="self-start text-xs font-semibold text-[#0a66c2] hover:underline"
              >
                {showTextParser
                  ? "Hide Text Paste Helper"
                  : "Site blocks bots? Paste job text instead"}
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="url"
                value={pasteUrl}
                onChange={(e) => {
                  setPasteUrl(e.target.value);
                  setJobForm((prev) => ({
                    ...prev,
                    referralUrl: e.target.value,
                  }));
                }}
                placeholder="https://platform.com/jobs/role?referralCode=YOUR_CODE"
                className="h-11 flex-1 rounded-lg border border-[#b6c7d9] bg-white px-3.5 text-sm text-[#191919] placeholder:text-[#666666] focus:border-[#0a66c2] focus:outline-none"
              />
              <button
                type="button"
                disabled={fetchingLink}
                onClick={() => handleFetchLink(false)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0a66c2] px-5 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-60 transition-colors"
              >
                {fetchingLink ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Fetching...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    <span>Fetch Details</span>
                  </>
                )}
              </button>
            </div>

            {showTextParser && (
              <div className="mt-3 rounded-lg border border-[#d0cec8] bg-white p-3.5">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#191919]">
                  <FileText className="h-3.5 w-3.5 text-[#0a66c2]" />
                  Fallback: Paste copied job description text (first line = title)
                </label>
                <textarea
                  rows={4}
                  value={rawJobText}
                  onChange={(e) => setRawJobText(e.target.value)}
                  placeholder="Paste the job page text here if the site uses Cloudflare or requires login..."
                  className="w-full rounded-lg border border-[#d0cec8] p-2.5 text-xs text-[#191919] focus:border-[#0a66c2] focus:outline-none"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={fetchingLink}
                    onClick={() => handleFetchLink(true)}
                    className="rounded-lg border border-[#0a66c2] px-3.5 py-1.5 text-xs font-semibold text-[#0a66c2] hover:bg-[#edf3f8]"
                  >
                    Parse Pasted Text
                  </button>
                </div>
              </div>
            )}

            {fetchNotice && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  fetchNotice.type === "success"
                    ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                    : fetchNotice.type === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {fetchNotice.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{fetchNotice.text}</span>
              </div>
            )}
          </section>

          {/* Job Composer Form */}
          <form
            onSubmit={handlePublishOrUpdateJob}
            className="rounded-xl border border-[#e0dfdc] bg-white p-5 sm:p-6 shadow-2xs space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceae6] pb-3">
              <h2 className="text-base font-bold text-[#191919]">
                Step 2: Review &amp; Publish Job Post
              </h2>
              {jobForm.editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setJobForm(EMPTY_JOB_FORM);
                    setPasteUrl("");
                  }}
                  className="text-xs font-semibold text-[#5e5e5e] hover:text-[#191919]"
                >
                  Cancel Editing (Switch to New Post)
                </button>
              )}
            </div>

            {jobActionMsg && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
                  jobActionMsg.type === "success"
                    ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {jobActionMsg.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{jobActionMsg.text}</span>
              </div>
            )}

            {/* Preserved Referral URL */}
            <div className="rounded-lg border border-[#b7e4c7] bg-[#f8fdf9] p-3.5">
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#057642]">
                <Lock className="h-3.5 w-3.5" />
                Exact Referral Destination URL (Preserved Verbatim on Redirect)
              </label>
              <input
                type="url"
                required
                value={jobForm.referralUrl}
                onChange={(e) =>
                  setJobForm((prev) => ({
                    ...prev,
                    referralUrl: e.target.value,
                  }))
                }
                placeholder="https://example.com/apply?referralCode=INSIDERS247"
                className="h-10 w-full rounded-lg border border-[#b7e4c7] bg-white px-3 font-mono text-xs text-[#191919] focus:border-[#057642] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  value={jobForm.title}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g., Software Engineer — AI Code Evaluation"
                  className="h-10 w-full rounded-lg border border-[#d0cec8] px-3 text-sm text-[#191919] focus:border-[#0a66c2] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Company *
                </label>
                <select
                  value={jobForm.companyId}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, companyId: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm text-[#191919] focus:border-[#0a66c2] focus:outline-none"
                >
                  <option value="__new__">+ Create New Company Inline</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Category
                </label>
                <select
                  value={jobForm.category}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm text-[#191919] focus:border-[#0a66c2] focus:outline-none"
                >
                  {JOB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Inline New Company Creation */}
            {jobForm.companyId === "__new__" && !jobForm.editingId && (
              <div className="rounded-xl border border-[#e0dfdc] bg-[#faf9f7] p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide text-[#0a66c2]">
                  New Company Details (Auto-creates LinkedIn-style Company Page)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#333333]">
                      Company Name *
                    </label>
                    <input
                      type="text"
                      required={jobForm.companyId === "__new__"}
                      value={jobForm.newCompanyName}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          newCompanyName: e.target.value,
                        }))
                      }
                      placeholder="e.g., Outlier AI"
                      className="h-9 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#333333]">
                      Company Industry
                    </label>
                    <input
                      type="text"
                      value={jobForm.newCompanyIndustry}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          newCompanyIndustry: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#333333]">
                      Website URL
                    </label>
                    <input
                      type="url"
                      value={jobForm.newCompanyWebsite}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          newCompanyWebsite: e.target.value,
                        }))
                      }
                      placeholder="https://company.com"
                      className="h-9 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#333333]">
                      Logo URL (Auto-detected favicon/OG)
                    </label>
                    <input
                      type="url"
                      value={jobForm.newCompanyLogoUrl}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          newCompanyLogoUrl: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#333333]">
                      Company Overview
                    </label>
                    <textarea
                      rows={2}
                      value={jobForm.newCompanyDescription}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          newCompanyDescription: e.target.value,
                        }))
                      }
                      placeholder="Short description shown on the company profile page..."
                      className="w-full rounded-lg border border-[#d0cec8] bg-white p-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Job Metadata */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Job Type
                </label>
                <select
                  value={jobForm.jobType}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, jobType: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm"
                >
                  {JOB_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Workplace
                </label>
                <select
                  value={jobForm.workplaceType}
                  onChange={(e) =>
                    setJobForm((prev) => ({
                      ...prev,
                      workplaceType: e.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-lg border border-[#d0cec8] bg-white px-3 text-sm"
                >
                  {WORKPLACE_TYPES.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Location
                </label>
                <input
                  type="text"
                  value={jobForm.location}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder="Worldwide / US / India / EU"
                  className="h-10 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Pay / Compensation
                </label>
                <input
                  type="text"
                  value={jobForm.compensation}
                  onChange={(e) =>
                    setJobForm((prev) => ({
                      ...prev,
                      compensation: e.target.value,
                    }))
                  }
                  placeholder="e.g., $35 – $65/hr or $250 bonus"
                  className="h-10 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Languages
                </label>
                <input
                  type="text"
                  value={jobForm.languages}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, languages: e.target.value }))
                  }
                  placeholder="English, Hindi, Spanish"
                  className="h-10 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#333333]">
                  Referral Note / Perk
                </label>
                <input
                  type="text"
                  value={jobForm.referralReward}
                  onChange={(e) =>
                    setJobForm((prev) => ({
                      ...prev,
                      referralReward: e.target.value,
                    }))
                  }
                  placeholder="Priority referral link / signup bonus"
                  className="h-10 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={jobForm.skillsText}
                onChange={(e) =>
                  setJobForm((prev) => ({ ...prev, skillsText: e.target.value }))
                }
                placeholder="TypeScript, Python, AI Evaluation, Figma"
                className="h-10 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Short Summary (Shown on Job Feed Cards) *
              </label>
              <textarea
                rows={2}
                required
                value={jobForm.summary}
                onChange={(e) =>
                  setJobForm((prev) => ({ ...prev, summary: e.target.value }))
                }
                placeholder="1-2 concise sentences describing the role and pay..."
                className="w-full rounded-lg border border-[#d0cec8] p-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Full Job Description (Supports ### Headings and - Bullet Lists) *
              </label>
              <textarea
                rows={7}
                required
                value={jobForm.description}
                onChange={(e) =>
                  setJobForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="### Role Overview&#10;Describe responsibilities and qualifications..."
                className="w-full rounded-lg border border-[#d0cec8] p-3 text-sm font-sans"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#eceae6] pt-4">
              <div className="flex flex-wrap items-center gap-5 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={jobForm.isFeatured}
                    onChange={(e) =>
                      setJobForm((prev) => ({
                        ...prev,
                        isFeatured: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#0a66c2]"
                  />
                  <span className="font-medium text-[#191919]">
                    Feature on top of feed
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    setJobForm((prev) => ({
                      ...prev,
                      isActive: !prev.isActive,
                    }))
                  }
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    jobForm.isActive
                      ? "border-[#b7e4c7] bg-[#e8f5ee] text-[#057642]"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {jobForm.isActive ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>ON — Present for Users</span>
                    </>
                  ) : (
                    <>
                      <X className="h-3.5 w-3.5" />
                      <span>OFF (Crossed) — Hidden from Users</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={savingJob}
                className="inline-flex items-center gap-2 rounded-full bg-[#0a66c2] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-60 transition-colors"
              >
                {savingJob ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : jobForm.editingId ? (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save Job</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>Publish Job Post</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB: Company Watchlist Auto-Fetch (10 Max) */}
      {activeTab === "sync" && (
        <CompanySyncPanel
          companies={companies}
          initialSyncConfig={initialSyncConfig}
          onSyncComplete={(updatedJobs, updatedCompanies) => {
            setJobs(updatedJobs);
            setCompanies(updatedCompanies);
          }}
          onViewDrafts={() => {
            setJobStatusFilter("draft");
            setActiveTab("jobs");
          }}
        />
      )}

      {/* TAB 2: Manage Jobs */}
      {activeTab === "jobs" && (
        <div className="rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#191919]">
                All Job Listings ({jobs.length})
              </h2>
              <p className="text-xs text-[#5e5e5e]">
                Toggle any job <strong>ON</strong> (present for users) or{" "}
                <strong>OFF / Crossed</strong> (hidden), edit or add its{" "}
                <strong>Referral Link</strong> anytime, then click{" "}
                <strong>Save</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-[#d0cec8] bg-[#faf9f7] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setJobStatusFilter("all")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    jobStatusFilter === "all"
                      ? "bg-[#0a66c2] text-white"
                      : "text-[#5e5e5e] hover:text-[#191919]"
                  }`}
                >
                  All ({jobs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setJobStatusFilter("active")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    jobStatusFilter === "active"
                      ? "bg-[#057642] text-white"
                      : "text-[#5e5e5e] hover:text-[#191919]"
                  }`}
                >
                  ON ({jobs.filter((j) => j.isActive).length})
                </button>
                <button
                  type="button"
                  onClick={() => setJobStatusFilter("draft")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    jobStatusFilter === "draft"
                      ? "bg-red-600 text-white"
                      : "text-[#5e5e5e] hover:text-[#191919]"
                  }`}
                >
                  OFF / Drafts ({jobs.filter((j) => !j.isActive).length})
                </button>
              </div>
              {Object.keys(draftStatuses).length > 0 && (
                <button
                  type="button"
                  disabled={savingAllJobs}
                  onClick={saveAllPendingStatuses}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0a66c2] px-4 text-xs font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
                >
                  {savingAllJobs ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>
                    Save All Changes ({Object.keys(draftStatuses).length})
                  </span>
                </button>
              )}
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Filter jobs or companies..."
                  className="h-9 w-full rounded-lg border border-[#d0cec8] pl-9 pr-3 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {filteredJobs.map((job) => {
              const status = getEffectiveStatus(job);
              const isDirty = hasPendingStatusChange(job);
              const isSavingRow = savingJobId === job.id;
              const isJustSaved = savedJobId === job.id;

              return (
                <div
                  key={job.id}
                  className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                    isDirty
                      ? "border-[#0a66c2] bg-[#f8fbff]"
                      : status.isActive
                        ? "border-[#eceae6] bg-white"
                        : "border-[#e2e8f0] bg-[#f8fafc]"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <CompanyLogo
                      name={job.company.name}
                      logoUrl={job.company.logoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/jobs/${job.slug}`}
                          className={`font-bold hover:underline truncate ${
                            status.isActive
                              ? "text-[#0a66c2]"
                              : "text-[#64748b] line-through"
                          }`}
                        >
                          {job.title}
                        </Link>
                        {status.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10px] font-bold uppercase text-[#057642]">
                            <Check className="h-3 w-3" />
                            ON • Live for Users
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                            <X className="h-3 w-3" />
                            OFF • Crossed
                          </span>
                        )}
                        {status.isFeatured && (
                          <span className="rounded-full bg-[#edf3f8] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0a66c2]">
                            Featured
                          </span>
                        )}
                        <span className="rounded-full bg-[#f4f2ee] px-2 py-0.5 text-[10px] font-semibold text-[#5e5e5e]">
                          {job.sourcePlatform}
                        </span>
                        {isDirty && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                            Unsaved
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5e5e5e]">
                        {job.company.name} • {job.category} •{" "}
                        {formatRelativeTime(job.createdAt)} •{" "}
                        <strong className="text-[#057642]">
                          {job.clickCount} referral clicks
                        </strong>
                      </div>
                      <div className="mt-1 truncate max-w-xl font-mono text-[11px] text-[#666666]">
                        Apply / Referral URL: {job.referralUrl}
                      </div>

                      {editingReferralJobId === job.id && (
                        <div className="mt-2.5 rounded-lg border border-[#bfdbfe] bg-[#f8fbff] p-3 space-y-2">
                          <div className="text-[11px] font-bold text-[#0a66c2]">
                            Modify / Add Referral Link (Works before or after
                            posting)
                          </div>
                          <input
                            type="url"
                            value={referralDraftUrl}
                            onChange={(e) =>
                              setReferralDraftUrl(e.target.value)
                            }
                            placeholder="https://company.com/apply?ref=YOUR_CODE"
                            className="h-8 w-full rounded-md border border-[#b6c7d9] bg-white px-2.5 font-mono text-xs"
                          />
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={referralDraftReward}
                              onChange={(e) =>
                                setReferralDraftReward(e.target.value)
                              }
                              placeholder="Referral note (optional)"
                              className="h-8 flex-1 rounded-md border border-[#d0cec8] bg-white px-2.5 text-xs"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingReferralJobId === job.id}
                                onClick={() => saveInlineReferralLink(job)}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0a66c2] px-3 text-xs font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
                              >
                                {savingReferralJobId === job.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Save className="h-3 w-3" />
                                )}
                                <span>Save Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingReferralJobId(null)}
                                className="h-8 rounded-md border border-[#d0cec8] bg-white px-2.5 text-xs text-[#5e5e5e]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {/* Cross / On-Off Toggle */}
                    <button
                      type="button"
                      onClick={() => stageJobToggle(job, "isActive")}
                      title={
                        status.isActive
                          ? "Turn OFF (Cross out / hide from users)"
                          : "Turn ON (Make present for users)"
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                        status.isActive
                          ? "border-[#057642] bg-[#e8f5ee] text-[#057642] hover:bg-[#d8f3dc]"
                          : "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                      }`}
                    >
                      {status.isActive ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>ON</span>
                        </>
                      ) : (
                        <>
                          <X className="h-3.5 w-3.5" />
                          <span>OFF</span>
                        </>
                      )}
                    </button>

                    {/* Featured Toggle */}
                    <button
                      type="button"
                      onClick={() => stageJobToggle(job, "isFeatured")}
                      title="Toggle Featured"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        status.isFeatured
                          ? "border-[#0a66c2] bg-[#edf3f8] text-[#0a66c2]"
                          : "border-[#d0cec8] text-[#5e5e5e] hover:bg-[#f4f2ee]"
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>

                    {/* Explicit Save Button */}
                    <button
                      type="button"
                      disabled={isSavingRow}
                      onClick={() => saveJobStatus(job)}
                      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        isDirty
                          ? "bg-[#0a66c2] text-white hover:bg-[#004182] shadow-xs"
                          : isJustSaved
                            ? "border border-[#b7e4c7] bg-[#e8f5ee] text-[#057642]"
                            : "border border-[#d0cec8] bg-white text-[#333333] hover:bg-[#f4f2ee]"
                      }`}
                    >
                      {isSavingRow ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isJustSaved ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>{isJustSaved ? "Saved" : "Save"}</span>
                    </button>

                    <a
                      href={`/go/${job.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Test referral redirect"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d0cec8] px-2.5 py-1.5 text-xs font-medium text-[#191919] hover:bg-[#f4f2ee]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Test</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => openInlineReferralEditor(job)}
                      title="Add or modify referral link"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                        editingReferralJobId === job.id
                          ? "border-[#0a66c2] bg-[#edf3f8] text-[#0a66c2]"
                          : "border-[#d0cec8] text-[#191919] hover:bg-[#f4f2ee]"
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Referral Link</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditJob(job)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d0cec8] px-2.5 py-1.5 text-xs font-medium text-[#191919] hover:bg-[#f4f2ee]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteJob(job)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Manage Companies */}
      {activeTab === "companies" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveCompany}
            className="lg:col-span-5 rounded-xl border border-[#e0dfdc] bg-white p-5 shadow-2xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#191919]">
                {editingCompanyId ? "Edit Company" : "Add New Company"}
              </h2>
              {editingCompanyId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCompanyId(null);
                    setCompanyForm({
                      name: "",
                      logoUrl: "",
                      website: "",
                      industry: "Technology & Services",
                      headquarters: "Remote / Global",
                      companySize: "",
                      description: "",
                      referralInfo: "",
                      isVerified: true,
                    });
                  }}
                  className="text-xs font-semibold text-[#5e5e5e]"
                >
                  Cancel
                </button>
              )}
            </div>

            {companyMsg && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  companyMsg.type === "success"
                    ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {companyMsg.text}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={companyForm.name}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, name: e.target.value }))
                }
                className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Industry
              </label>
              <input
                type="text"
                value={companyForm.industry}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, industry: e.target.value }))
                }
                className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Headquarters / Region
              </label>
              <input
                type="text"
                value={companyForm.headquarters}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, headquarters: e.target.value }))
                }
                className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Website URL
              </label>
              <input
                type="url"
                value={companyForm.website}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, website: e.target.value }))
                }
                placeholder="https://example.com"
                className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Logo URL
              </label>
              <input
                type="url"
                value={companyForm.logoUrl}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, logoUrl: e.target.value }))
                }
                placeholder="https://example.com/logo.png"
                className="h-9 w-full rounded-lg border border-[#d0cec8] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Company Overview *
              </label>
              <textarea
                rows={3}
                required
                value={companyForm.description}
                onChange={(e) =>
                  setCompanyForm((p) => ({ ...p, description: e.target.value }))
                }
                className="w-full rounded-lg border border-[#d0cec8] p-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#333333]">
                Referral Program Notes
              </label>
              <textarea
                rows={2}
                value={companyForm.referralInfo}
                onChange={(e) =>
                  setCompanyForm((p) => ({
                    ...p,
                    referralInfo: e.target.value,
                  }))
                }
                placeholder="Explain referral bonuses or onboarding perks..."
                className="w-full rounded-lg border border-[#d0cec8] p-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingCompany}
              className="w-full rounded-full bg-[#0a66c2] py-2.5 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
            >
              {savingCompany
                ? "Saving..."
                : editingCompanyId
                  ? "Update Company"
                  : "Create Company"}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {companies.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-3 rounded-xl border border-[#e0dfdc] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <CompanyLogo
                    name={c.name}
                    logoUrl={c.logoUrl}
                    size="md"
                  />
                  <div>
                    <Link
                      href={`/companies/${c.slug}`}
                      className="font-bold text-[#0a66c2] hover:underline"
                    >
                      {c.name}
                    </Link>
                    <div className="text-xs text-[#5e5e5e]">
                      {c.industry} • {c.headquarters} •{" "}
                      <strong>{c._count.jobs} jobs</strong>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditCompany(c)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d0cec8] px-3 py-1.5 text-xs font-medium hover:bg-[#f4f2ee]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCompany(c)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
