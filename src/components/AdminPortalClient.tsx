"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Download,
  DownloadCloud,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MousePointerClick,
  Pencil,
  Plus,
  Puzzle,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { AdminAccessPanel } from "@/components/AdminAccessPanel";
import { AnalyticsPanel } from "@/components/AnalyticsPanel";
import { AppliesDisplayControl } from "@/components/AppliesDisplayControl";
import { CompanyBanner } from "@/components/CompanyBanner";
import { CompanyLogo } from "@/components/CompanyLogo";
import { CompanySyncPanel } from "@/components/CompanySyncPanel";
import type { AnalyticsPayload } from "@/lib/analytics";
import { BANNER_PRESETS } from "@/lib/banner-colors";
import {
  DEFAULT_APPLIES_DISPLAY_CONFIG,
  type AppliesDisplayConfig,
} from "@/lib/display-counts";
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
  initialAnalytics: AnalyticsPayload;
  initialDisplayConfig?: AppliesDisplayConfig;
}

type AdminTab = "post" | "sync" | "jobs" | "companies" | "analytics" | "security";

interface JobFormState {
  editingId: string | null;
  referralUrl: string;
  sourceUrl: string;
  externalId: string;
  sourcePlatform: string;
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
  externalId: "",
  sourcePlatform: "Manual",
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
  initialAnalytics,
  initialDisplayConfig = DEFAULT_APPLIES_DISPLAY_CONFIG,
}: AdminPortalClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("post");
  const [jobs, setJobs] = useState<JobWithCompany[]>(initialJobs);
  const [companies, setCompanies] = useState<CompanyWithCount[]>(initialCompanies);
  const [displayConfig, setDisplayConfig] =
    useState<AppliesDisplayConfig>(initialDisplayConfig);

  // Link fetcher state
  const [pasteUrl, setPasteUrl] = useState("");
  const [showTextParser, setShowTextParser] = useState(false);
  const [showExtensionGuide, setShowExtensionGuide] = useState(false);
  const [rawJobText, setRawJobText] = useState("");
  const [fetchingLink, setFetchingLink] = useState(false);
  const [fetchNotice, setFetchNotice] = useState<{
    type: "success" | "warning" | "error";
    text: string;
    showClipperCta?: boolean;
  } | null>(null);
  const [availableChoices, setAvailableChoices] = useState<
    NonNullable<ExtractedJobDraft["availableChoices"]>
  >([]);
  const [duplicateConflict, setDuplicateConflict] =
    useState<JobWithCompany | null>(null);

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
    bannerUrl: "",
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

  const activeJobsForDisplay = useMemo(
    () =>
      jobs
        .filter((j) => j.isActive)
        .map((j) => ({ id: j.id, clickCount: j.clickCount })),
    [jobs]
  );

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

  const applyDraftToForm = useCallback(
    (draft: ExtractedJobDraft, matchedCompanyId: string | null) => {
      if (draft.referralUrl) {
        setPasteUrl((prev) => prev.trim() || draft.referralUrl);
      }
      setJobForm((prev) => ({
        ...prev,
        referralUrl: draft.referralUrl || prev.referralUrl,
        sourceUrl: draft.sourceUrl,
        externalId: draft.externalId ?? "",
        sourcePlatform: draft.sourcePlatform || "Manual",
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
    },
    []
  );

  const runFetchExtract = useCallback(
    async (useRawText: boolean, targetUrl: string, rawTextValue: string) => {
      setFetchingLink(true);
      setFetchNotice(null);
      setDuplicateConflict(null);
      setJobActionMsg(null);

      try {
        const res = await fetch("/api/admin/fetch-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: targetUrl,
            rawText: useRawText ? rawTextValue : undefined,
          }),
        });
        const data = (await res.json()) as {
          draft?: ExtractedJobDraft;
          matchedCompanyId?: string | null;
          duplicateJob?: JobWithCompany | null;
          error?: string;
        };

        if (!res.ok || !data.draft) {
          setFetchNotice({
            type: "error",
            text: data.error || "Could not extract details from that URL.",
            showClipperCta: true,
          });
          return;
        }

        applyDraftToForm(data.draft, data.matchedCompanyId ?? null);
        if (data.draft.availableChoices && data.draft.availableChoices.length > 0) {
          setAvailableChoices(data.draft.availableChoices);
        }

        if (data.duplicateJob) {
          setDuplicateConflict(data.duplicateJob);
          setFetchNotice({
            type: "warning",
            text: `Already published: "${data.duplicateJob.title}" at ${data.duplicateJob.company.name}. Duplicates cannot be re-published—click Modify Existing Job below if you want to update it.`,
          });
        } else if (data.draft.fetchStatus === "blocked") {
          setShowTextParser(true);
          setFetchNotice({
            type: "warning",
            text: data.draft.fetchMessage,
            showClipperCta: true,
          });
        } else if (data.draft.fetchStatus === "partial") {
          setShowTextParser(true);
          setFetchNotice({
            type: "warning",
            text: data.draft.fetchMessage,
            showClipperCta: /403|cloudflare|could not fetch|dynamically/i.test(
              data.draft.fetchMessage
            ),
          });
        } else {
          setShowExtensionGuide(false);
          setFetchNotice({ type: "success", text: data.draft.fetchMessage });
        }
      } catch {
        setFetchNotice({
          type: "error",
          text: "Network error while fetching link details.",
          showClipperCta: true,
        });
      } finally {
        setFetchingLink(false);
      }
    },
    [applyDraftToForm]
  );

  async function handleFetchLink(
    useRawText = false,
    overrideUrl?: string,
    overrideRawText?: string
  ) {
    const targetUrl =
      overrideUrl?.trim() || pasteUrl.trim() || jobForm.referralUrl.trim();
    const rawTextValue = overrideRawText?.trim() ?? rawJobText.trim();
    if (!useRawText && !targetUrl) {
      setFetchNotice({
        type: "error",
        text: "Paste your Mercor, micro1, or partner referral link first.",
      });
      return;
    }
    if (useRawText && !rawTextValue) {
      setFetchNotice({
        type: "error",
        text: "Paste the job description text or HTML first.",
      });
      return;
    }

    if (!overrideUrl) setAvailableChoices([]);
    await runFetchExtract(useRawText, targetUrl, rawTextValue);
  }

  async function handlePasteFromClipboard() {
    try {
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        setShowTextParser(true);
        setFetchNotice({
          type: "warning",
          text: "Your clipboard is empty. Copy the job page text (Ctrl+A, Ctrl+C) or use the Chrome Clipper Extension first.",
          showClipperCta: true,
        });
        return;
      }
      setRawJobText(clipText);
      setShowTextParser(true);
      await handleFetchLink(true, undefined, clipText);
    } catch {
      setShowTextParser(true);
      setFetchNotice({
        type: "warning",
        text: "Browser clipboard permission was blocked. Paste directly into the box below with Ctrl+V and click Parse Text / HTML.",
        showClipperCta: true,
      });
    }
  }

  useEffect(() => {
    function processClipPayload(raw: string | null) {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as {
          url?: string;
          rawHtml?: string;
        };
        if (!parsed.rawHtml) return;
        localStorage.removeItem("insiders247_clip_payload");
        setActiveTab("post");
        if (parsed.url) {
          setPasteUrl(parsed.url);
        }
        setRawJobText(parsed.rawHtml);
        setShowTextParser(true);
        void runFetchExtract(true, parsed.url || "", parsed.rawHtml);
      } catch {
        // ignore invalid payload
      }
    }

    processClipPayload(localStorage.getItem("insiders247_clip_payload"));

    function onClipEvent(event: Event) {
      const detail = (event as CustomEvent<{ url?: string; rawHtml?: string }>)
        .detail;
      if (detail?.rawHtml) {
        localStorage.removeItem("insiders247_clip_payload");
        setActiveTab("post");
        if (detail.url) {
          setPasteUrl(detail.url);
        }
        setRawJobText(detail.rawHtml);
        setShowTextParser(true);
        void runFetchExtract(true, detail.url || "", detail.rawHtml);
      } else {
        processClipPayload(localStorage.getItem("insiders247_clip_payload"));
      }
    }

    function onBatchImported(event: Event) {
      const created = (event as CustomEvent<JobWithCompany>).detail;
      if (!created?.id) return;
      setJobs((prev) =>
        prev.some((j) => j.id === created.id)
          ? prev.map((j) => (j.id === created.id ? created : j))
          : [created, ...prev]
      );
      void refreshCompanies();
    }

    function onBatchArchived(event: Event) {
      const archivedIds = (event as CustomEvent<{ ids?: string[] }>).detail?.ids;
      if (!Array.isArray(archivedIds) || archivedIds.length === 0) return;
      const idSet = new Set(archivedIds);
      setJobs((prev) =>
        prev.map((j) => (idSet.has(j.id) ? { ...j, isActive: false } : j))
      );
      void refreshCompanies();
    }

    window.addEventListener("insiders247:clip", onClipEvent);
    window.addEventListener("insiders247:batch-imported", onBatchImported);
    window.addEventListener("insiders247:batch-archived", onBatchArchived);
    return () => {
      window.removeEventListener("insiders247:clip", onClipEvent);
      window.removeEventListener("insiders247:batch-imported", onBatchImported);
      window.removeEventListener("insiders247:batch-archived", onBatchArchived);
    };
  }, [runFetchExtract]);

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
            externalId: jobForm.externalId || undefined,
            sourcePlatform: jobForm.sourcePlatform || "Manual",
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
          code?: string;
          existingJob?: JobWithCompany;
          error?: string;
        };
        if (!res.ok || !data.job) {
          if (res.status === 409 && data.existingJob) {
            setDuplicateConflict(data.existingJob);
          }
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
        setDuplicateConflict(null);
        setAvailableChoices([]);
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
      externalId: job.externalId ?? "",
      sourcePlatform: job.sourcePlatform,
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
    setDuplicateConflict(null);
    setAvailableChoices([]);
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

  async function publishDraftJob(job: JobWithCompany) {
    setSavingJobId(job.id);
    try {
      const res = await fetch(`/api/admin/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive: true,
          isFeatured: getEffectiveStatus(job).isFeatured,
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

  async function publishAllDraftJobs() {
    const drafts = jobs.filter((j) => !j.isActive);
    if (drafts.length === 0) return;
    setSavingAllJobs(true);
    try {
      await Promise.all(
        drafts.map(async (j) => {
          const res = await fetch(`/api/admin/jobs/${j.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: true }),
          });
          if (res.ok) {
            const data = (await res.json()) as { job: JobWithCompany };
            setJobs((prev) => prev.map((item) => (item.id === j.id ? data.job : item)));
          }
        })
      );
      setDraftStatuses({});
      await refreshCompanies();
    } finally {
      setSavingAllJobs(false);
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
        bannerUrl: "",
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
      bannerUrl: c.bannerUrl ?? "",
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
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#0f172a]">Admin Portal</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] border border-[#b7e4c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#057642]">
              <Lock className="h-3 w-3" />
              Protected Admin Session
            </span>
          </div>
          <p className="mt-1 text-sm text-[#5e5e5e]">
            Paste any referral link to auto-fetch job details, manage companies,
            and inspect user &amp; location analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#4f46e5] px-4 py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
          >
            <span>View Public Job Board</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/admin/auth/logout", { method: "POST" });
              router.push("/admin/login");
              router.refresh();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#333333] hover:bg-[#f8fafc]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Total Jobs</span>
            <Briefcase className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0f172a]">
            {stats.totalJobs}
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Active Listings</span>
            <Sparkles className="h-4 w-4 text-[#057642]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#057642]">
            {stats.activeJobs}
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Companies</span>
            <Building2 className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0f172a]">
            {stats.companies}
          </div>
        </div>
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5e5e5e]">
            <span>Referral Clicks</span>
            <MousePointerClick className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#4f46e5]">
            {stats.totalClicks}
          </div>
        </div>
      </div>

      {/* Draft Queue Banner (when drafts exist) */}
      {jobs.some((j) => !j.isActive) && (
        <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs">
          <div className="text-amber-950">
            <strong className="text-sm font-bold">
              {jobs.filter((j) => !j.isActive).length} Draft Job(s) Pending Review (OFF)
            </strong>
            <span className="block text-amber-900">
              Saved as hidden drafts so you can verify exact referral links &amp; details before users see them.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setJobStatusFilter("draft");
                setActiveTab("jobs");
              }}
              className="rounded-full border border-amber-400 bg-white px-3.5 py-1.5 font-semibold text-amber-950 hover:bg-amber-100"
            >
              View Drafts ({jobs.filter((j) => !j.isActive).length})
            </button>
            <button
              type="button"
              disabled={savingAllJobs}
              onClick={publishAllDraftJobs}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#057642] px-4 py-1.5 font-semibold text-white hover:bg-[#046236] disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Publish All Drafts</span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("post")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "post"
              ? "bg-[#4f46e5] text-white"
              : "border border-[#e2e8f0] bg-white text-[#333333] hover:bg-[#f8fafc]"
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
              ? "bg-[#4f46e5] text-white"
              : "border border-[#e2e8f0] bg-white text-[#333333] hover:bg-[#f8fafc]"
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
              ? "bg-[#4f46e5] text-white"
              : "border border-[#e2e8f0] bg-white text-[#333333] hover:bg-[#f8fafc]"
          }`}
        >
          <Briefcase className="h-4 w-4" />
          <span>Manage Jobs ({jobs.length})</span>
          {jobs.some((j) => !j.isActive) && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activeTab === "jobs"
                  ? "bg-white/20 text-white"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {jobs.filter((j) => !j.isActive).length} drafts
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("companies")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "companies"
              ? "bg-[#4f46e5] text-white"
              : "border border-[#e2e8f0] bg-white text-[#333333] hover:bg-[#f8fafc]"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Manage Companies ({companies.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "analytics"
              ? "bg-[#4f46e5] text-white"
              : "border border-[#e2e8f0] bg-white text-[#333333] hover:bg-[#f8fafc]"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Analytics &amp; Heatmap
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "security"
              ? "bg-[#4f46e5] text-white"
              : "border border-[#e2e8f0] bg-white text-[#333333] hover:bg-[#f8fafc]"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Admins &amp; Email
        </button>
      </div>

      {/* TAB: Admins & Email Settings */}
      {activeTab === "security" && <AdminAccessPanel />}

      {/* TAB: Analytics & Location Heatmap */}
      {activeTab === "analytics" && (
        <div className="space-y-5">
          <AppliesDisplayControl
            key={`analytics-${displayConfig.mode}-${displayConfig.syntheticMax}`}
            initialConfig={displayConfig}
            activeJobs={activeJobsForDisplay}
            realApplicationsCount={initialAnalytics.summary.totalApplications}
            onUpdated={setDisplayConfig}
          />
          <AnalyticsPanel initialAnalytics={initialAnalytics} />
        </div>
      )}

      {/* TAB 1: Post Job via Referral Link */}
      {activeTab === "post" && (
        <div className="space-y-5">
          {/* Smart Fetcher Box */}
          <section className="rounded-xl border border-[#c7d2fe] bg-gradient-to-br from-[#eef2ff] to-white p-5 shadow-2xs">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                  <Link2 className="h-4 w-4 text-[#4f46e5]" />
                  Step 1: Paste Your Mercor, micro1, or Partner Referral Link
                </h2>
                <p className="text-xs text-[#5e5e5e]">
                  Fetches full job metadata (rate, skills, description, company),
                  binds your exact referral link to the Apply button, and blocks
                  duplicate publishes automatically.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start">
                <button
                  type="button"
                  onClick={() => setShowExtensionGuide((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#c7d2fe] bg-white px-3 py-1 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] transition-colors"
                >
                  <Puzzle className="h-3.5 w-3.5" />
                  <span>Chrome Clipper Extension</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTextParser((v) => !v)}
                  className="text-xs font-semibold text-[#4f46e5] hover:underline"
                >
                  {showTextParser
                    ? "Hide Text / HTML Helper"
                    : "Paste text / HTML instead"}
                </button>
              </div>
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
                placeholder="https://jobs.micro1.ai/post/...?referralCode=... or https://t.mercor.com/..."
                className="h-11 flex-1 rounded-lg border border-[#c7d2fe] bg-white px-3.5 text-sm text-[#0f172a] placeholder:text-[#666666] focus:border-[#4f46e5] focus:outline-none"
              />
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  disabled={fetchingLink}
                  onClick={() => handleFetchLink(false)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#4f46e5] px-5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60 transition-colors"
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
                <button
                  type="button"
                  disabled={fetchingLink}
                  onClick={handlePasteFromClipboard}
                  title="Read copied job text or HTML from clipboard and auto-fill"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-[#c7d2fe] bg-white px-3.5 text-xs font-semibold text-[#0f172a] hover:bg-[#eef2ff] disabled:opacity-60 transition-colors"
                >
                  <ClipboardPaste className="h-4 w-4 text-[#4f46e5]" />
                  <span>Paste &amp; Auto-Fill</span>
                </button>
              </div>
            </div>

            {showTextParser && (
              <div className="mt-3 rounded-lg border border-[#cbd5e1] bg-white p-3.5">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0f172a]">
                    <FileText className="h-3.5 w-3.5 text-[#4f46e5]" />
                    Fallback: Paste copied Mercor/job page text OR full HTML source (auto-extracts rate, description, skills &amp; link)
                  </label>
                  <button
                    type="button"
                    disabled={fetchingLink}
                    onClick={handlePasteFromClipboard}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] hover:underline"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>Read from Clipboard</span>
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={rawJobText}
                  onChange={(e) => setRawJobText(e.target.value)}
                  placeholder="Paste the copied job page text (Ctrl+A, Ctrl+C) OR full page HTML source (<!DOCTYPE html>...) if the site uses Cloudflare..."
                  className="w-full rounded-lg border border-[#cbd5e1] p-2.5 text-xs text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <a
                    href="/api/admin/clipper-extension"
                    download="insiders247-chrome-clipper.zip"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4f46e5] hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Tired of copying? Download 1-Click Chrome Clipper (.zip)</span>
                  </a>
                  <button
                    type="button"
                    disabled={fetchingLink}
                    onClick={() => handleFetchLink(true)}
                    className="rounded-lg border border-[#4f46e5] px-3.5 py-1.5 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
                  >
                    Parse Text / HTML
                  </button>
                </div>
              </div>
            )}

            {fetchNotice && (
              <div
                className={`mt-3 rounded-lg border px-3.5 py-3 text-xs font-medium ${
                  fetchNotice.type === "success"
                    ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                    : fetchNotice.type === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                <div className="flex items-start gap-2">
                  {fetchNotice.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 space-y-2">
                    <p>{fetchNotice.text}</p>
                    {fetchNotice.showClipperCta && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href="/api/admin/clipper-extension"
                          download="insiders247-chrome-clipper.zip"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-black transition-colors"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Single-Job Clipper (.zip)</span>
                        </a>
                        <a
                          href="/api/admin/clipper-extension-beta"
                          download="insiders247-mercor-bulk-sync-beta.zip"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca] transition-colors"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Mercor Bulk Sync Beta (.zip)</span>
                        </a>
                        <a
                          href="/api/admin/clipper-extension-micro1"
                          download="insiders247-micro1-bulk-sync.zip"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#057642] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#046236] transition-colors"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>micro1 Infinite Sync (.zip)</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setShowExtensionGuide((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] hover:bg-amber-100/50 transition-colors"
                        >
                          <Puzzle className="h-3.5 w-3.5 text-[#4f46e5]" />
                          <span>
                            {showExtensionGuide
                              ? "Hide Setup Guide"
                              : "How to Install & Use"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {showExtensionGuide && (
              <div className="mt-3 rounded-xl border border-[#c7d2fe] bg-white p-4 text-xs text-[#333333] shadow-2xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 font-bold text-[#0f172a]">
                    <Puzzle className="h-4 w-4 text-[#4f46e5]" />
                    <span>
                      Insiders247 Chrome Extensions (Works on Localhost &amp; Any Railway Domain)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExtensionGuide(false)}
                    aria-label="Close extension guide"
                    className="rounded-md p-1 text-[#5e5e5e] hover:bg-[#f8fafc]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 leading-relaxed text-[#4b5563]">
                  <li>
                    Download either <strong>Single-Job Clipper (Stable)</strong> or{" "}
                    <strong>Mercor Bulk Sync (Beta)</strong> below and unzip it (both can stay installed together!).
                  </li>
                  <li>
                    Open{" "}
                    <code className="rounded bg-[#f8fafc] px-1 py-0.5 text-[11px]">
                      chrome://extensions
                    </code>{" "}
                    → enable <strong>Developer mode</strong> → click{" "}
                    <strong>Load unpacked</strong> → select the unzipped folder.
                  </li>
                  <li>
                    <strong>Single Clipper:</strong> Open any Mercor/micro1/partner job page → click <strong>Clip Current Job</strong>.<br />
                    <strong>Mercor Bulk Sync (Beta):</strong> Open{" "}
                    <code className="rounded bg-[#f8fafc] px-1 py-0.5 text-[11px]">
                      work.mercor.com/explore
                    </code>{" "}
                    while signed in → click <strong>Sync All Unpublished Mercor Jobs</strong>.<br />
                    <strong>micro1 Infinite Sync:</strong> Open{" "}
                    <code className="rounded bg-[#f8fafc] px-1 py-0.5 text-[11px]">
                      refer.micro1.ai/opportunities
                    </code>{" "}
                    while signed in → click <strong>Sync All micro1 Opportunities</strong>. It auto-scrolls the feed and captures each role&apos;s modal referral link automatically.
                  </li>
                </ol>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <a
                    href="/api/admin/clipper-extension"
                    download="insiders247-chrome-clipper.zip"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#4f46e5] bg-white px-4 py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Stable: Single-Job Clipper (.zip)</span>
                  </a>
                  <a
                    href="/api/admin/clipper-extension-beta"
                    download="insiders247-mercor-bulk-sync-beta.zip"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338ca] transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Beta: Mercor Fetch-All Sync (.zip)</span>
                  </a>
                  <a
                    href="/api/admin/clipper-extension-micro1"
                    download="insiders247-micro1-bulk-sync.zip"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#057642] px-4 py-2 text-xs font-semibold text-white hover:bg-[#046236] transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>micro1: Infinite-Scroll Sync (.zip)</span>
                  </a>
                </div>
                <p className="mt-2 text-[11px] text-[#5e5e5e]">
                  Both ZIPs automatically pre-configure to this site&apos;s domain (or change Portal URL anytime in the extension popup).
                </p>
              </div>
            )}

            {availableChoices.length > 0 && (
              <div className="mt-3 rounded-lg border border-[#c7d2fe] bg-white p-3.5">
                <div className="mb-2 text-xs font-bold text-[#4f46e5]">
                  Select a specific micro1 role tied to your referral code ({availableChoices.length} shown):
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto thin-scrollbar pr-1">
                  {availableChoices.map((choice) => (
                    <button
                      key={choice.jobId}
                      type="button"
                      onClick={() => {
                        setPasteUrl(choice.referralUrl);
                        handleFetchLink(false, choice.referralUrl);
                      }}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] px-3 py-2 text-left text-xs hover:border-[#4f46e5] hover:bg-[#f8fbff]"
                    >
                      <span className="font-semibold text-[#0f172a] truncate">
                        {choice.title}
                      </span>
                      {choice.compensation && (
                        <span className="shrink-0 rounded-md bg-[#e8f5ee] px-2 py-0.5 text-[11px] font-bold text-[#057642]">
                          {choice.compensation}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {duplicateConflict && (
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs">
                <div className="text-red-800">
                  <strong className="block text-sm">
                    Already Published — Duplicate Blocked
                  </strong>
                  <span>
                    &ldquo;{duplicateConflict.title}&rdquo; at{" "}
                    {duplicateConflict.company.name} is already in your portal (
                    {duplicateConflict.isActive ? "ON • Live" : "OFF • Draft"}).
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditJob(duplicateConflict)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Modify Existing Job</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJobSearch(duplicateConflict.title);
                      setActiveTab("jobs");
                    }}
                    className="rounded-full border border-[#cbd5e1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                  >
                    View in Manage Jobs
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Job Composer Form */}
          <form
            onSubmit={handlePublishOrUpdateJob}
            className="rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6 shadow-2xs space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-3">
              <h2 className="text-base font-bold text-[#0f172a]">
                Step 2: Review &amp; Publish Job Post
              </h2>
              {jobForm.editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setJobForm(EMPTY_JOB_FORM);
                    setPasteUrl("");
                  }}
                  className="text-xs font-semibold text-[#5e5e5e] hover:text-[#0f172a]"
                >
                  Cancel Editing (Switch to New Post)
                </button>
              )}
            </div>

            {jobActionMsg && (
              <div
                className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border px-4 py-3 text-sm font-medium ${
                  jobActionMsg.type === "success"
                    ? "border-[#b7e4c7] bg-[#f1faf5] text-[#057642]"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  {jobActionMsg.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{jobActionMsg.text}</span>
                </div>
                {jobActionMsg.type === "error" && duplicateConflict && (
                  <button
                    type="button"
                    onClick={() => startEditJob(duplicateConflict)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Modify Existing Job</span>
                  </button>
                )}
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
                className="h-10 w-full rounded-lg border border-[#b7e4c7] bg-white px-3 font-mono text-xs text-[#0f172a] focus:border-[#057642] focus:outline-none"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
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
              <div className="rounded-xl border border-[#e2e8f0] bg-[#faf9f7] p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide text-[#4f46e5]">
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
                      className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm"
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
                      className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm"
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
                      className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm"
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
                      className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm"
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
                      className="w-full rounded-lg border border-[#cbd5e1] bg-white p-2.5 text-sm"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                className="h-10 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                className="w-full rounded-lg border border-[#cbd5e1] p-3 text-sm"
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
                className="w-full rounded-lg border border-[#cbd5e1] p-3 text-sm font-sans"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e2e8f0] pt-4">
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
                    className="h-4 w-4 accent-[#4f46e5]"
                  />
                  <span className="font-medium text-[#0f172a]">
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
                className="inline-flex items-center gap-2 rounded-full bg-[#4f46e5] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60 transition-colors"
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
        <div className="space-y-5">
          <AppliesDisplayControl
            key={`jobs-${displayConfig.mode}-${displayConfig.syntheticMax}`}
            initialConfig={displayConfig}
            activeJobs={activeJobsForDisplay}
            realApplicationsCount={initialAnalytics.summary.totalApplications}
            onUpdated={setDisplayConfig}
          />
          <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#0f172a]">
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
              <div className="inline-flex rounded-full border border-[#cbd5e1] bg-[#faf9f7] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setJobStatusFilter("all")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    jobStatusFilter === "all"
                      ? "bg-[#4f46e5] text-white"
                      : "text-[#5e5e5e] hover:text-[#0f172a]"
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
                      : "text-[#5e5e5e] hover:text-[#0f172a]"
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
                      : "text-[#5e5e5e] hover:text-[#0f172a]"
                  }`}
                >
                  OFF / Drafts ({jobs.filter((j) => !j.isActive).length})
                </button>
              </div>
              {jobs.some((j) => !j.isActive) && (
                <button
                  type="button"
                  disabled={savingAllJobs}
                  onClick={publishAllDraftJobs}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#057642] px-4 text-xs font-semibold text-white hover:bg-[#046236] disabled:opacity-60"
                >
                  {savingAllJobs ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>
                    Publish All Drafts ({jobs.filter((j) => !j.isActive).length})
                  </span>
                </button>
              )}
              {Object.keys(draftStatuses).length > 0 && (
                <button
                  type="button"
                  disabled={savingAllJobs}
                  onClick={saveAllPendingStatuses}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#4f46e5] px-4 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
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
                  className="h-9 w-full rounded-lg border border-[#cbd5e1] pl-9 pr-3 text-sm"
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
                      ? "border-[#4f46e5] bg-[#f8fbff]"
                      : status.isActive
                        ? "border-[#e2e8f0] bg-white"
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
                              ? "text-[#4f46e5]"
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
                          <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4f46e5]">
                            Featured
                          </span>
                        )}
                        <span className="rounded-full bg-[#f8fafc] px-2 py-0.5 text-[10px] font-semibold text-[#5e5e5e]">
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
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                        {/^https?:\/\/t\.mercor\.com\/[A-Za-z0-9_-]{4,}/i.test(
                          job.referralUrl
                        ) ? (
                          <span className="inline-flex items-center rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10px] font-bold text-[#057642]">
                            Exact Job Referral Shortlink
                          </span>
                        ) : /[?&](?:referralCode|ref)=/i.test(
                            job.referralUrl
                          ) ? (
                          <span className="inline-flex items-center rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold text-[#4f46e5]">
                            Exact Job + Referral Code
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Direct URL (Verify Link)
                          </span>
                        )}
                        {job.externalId && (
                          <span className="rounded bg-[#f1f5f9] px-1.5 py-0.5 font-mono text-[10px] text-[#475569]">
                            ID: {job.externalId}
                          </span>
                        )}
                        <span className="truncate max-w-md font-mono text-[#666666]">
                          {job.referralUrl}
                        </span>
                      </div>

                      {editingReferralJobId === job.id && (
                        <div className="mt-2.5 rounded-lg border border-[#c7d2fe] bg-[#f8fbff] p-3 space-y-2">
                          <div className="text-[11px] font-bold text-[#4f46e5]">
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
                            className="h-8 w-full rounded-md border border-[#c7d2fe] bg-white px-2.5 font-mono text-xs"
                          />
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={referralDraftReward}
                              onChange={(e) =>
                                setReferralDraftReward(e.target.value)
                              }
                              placeholder="Referral note (optional)"
                              className="h-8 flex-1 rounded-md border border-[#cbd5e1] bg-white px-2.5 text-xs"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingReferralJobId === job.id}
                                onClick={() => saveInlineReferralLink(job)}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#4f46e5] px-3 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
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
                                className="h-8 rounded-md border border-[#cbd5e1] bg-white px-2.5 text-xs text-[#5e5e5e]"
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
                          ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                          : "border-[#cbd5e1] text-[#5e5e5e] hover:bg-[#f8fafc]"
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>

                    {/* One-click Publish Draft button for OFF / Draft items */}
                    {!job.isActive && (
                      <button
                        type="button"
                        disabled={isSavingRow}
                        onClick={() => publishDraftJob(job)}
                        title="Publish this draft immediately so users can see it"
                        className="inline-flex items-center gap-1 rounded-full bg-[#057642] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#046236] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Publish Draft</span>
                      </button>
                    )}

                    {/* Explicit Save Button */}
                    <button
                      type="button"
                      disabled={isSavingRow}
                      onClick={() => saveJobStatus(job)}
                      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        isDirty
                          ? "bg-[#4f46e5] text-white hover:bg-[#4338ca] shadow-xs"
                          : isJustSaved
                            ? "border border-[#b7e4c7] bg-[#e8f5ee] text-[#057642]"
                            : "border border-[#cbd5e1] bg-white text-[#333333] hover:bg-[#f8fafc]"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-[#cbd5e1] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] hover:bg-[#f8fafc]"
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
                          ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                          : "border-[#cbd5e1] text-[#0f172a] hover:bg-[#f8fafc]"
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Referral Link</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditJob(job)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#cbd5e1] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] hover:bg-[#f8fafc]"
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
        </div>
      )}

      {/* TAB 3: Manage Companies */}
      {activeTab === "companies" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveCompany}
            className="lg:col-span-5 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0f172a]">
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
                      bannerUrl: "",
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
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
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
                className="h-9 w-full rounded-lg border border-[#cbd5e1] px-3 text-sm"
              />
            </div>

            <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0f172a]">
                  Adaptive Banner Color Decider
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCompanyForm((p) => ({ ...p, bannerUrl: "" }))
                  }
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    !companyForm.bannerUrl
                      ? "bg-[#4f46e5] text-white"
                      : "border border-[#cbd5e1] bg-white text-[#475569] hover:bg-[#eef2ff]"
                  }`}
                >
                  Auto (Brand / Logo)
                </button>
              </div>
              <div className="overflow-hidden rounded-lg border border-[#e2e8f0]">
                <CompanyBanner
                  name={companyForm.name || "Company"}
                  logoUrl={companyForm.logoUrl}
                  website={companyForm.website}
                  industry={companyForm.industry}
                  bannerUrl={companyForm.bannerUrl}
                  className="h-10"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {BANNER_PRESETS.map((preset) => {
                  const value = `preset:${preset.id}`;
                  const active = companyForm.bannerUrl === value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      onClick={() =>
                        setCompanyForm((p) => ({ ...p, bannerUrl: value }))
                      }
                      className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                        active
                          ? "border-[#0f172a] ring-2 ring-[#4f46e5]/40"
                          : "border-white shadow-xs"
                      }`}
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${preset.from}, ${preset.to})`,
                      }}
                    />
                  );
                })}
                <label
                  title="Pick custom hex banner color"
                  className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] cursor-pointer"
                >
                  <span>Custom:</span>
                  <input
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(
                        companyForm.bannerUrl.replace(/^color:/i, "")
                      )
                        ? companyForm.bannerUrl.replace(/^color:/i, "")
                        : "#4f46e5"
                    }
                    onChange={(e) =>
                      setCompanyForm((p) => ({
                        ...p,
                        bannerUrl: `color:${e.target.value}`,
                      }))
                    }
                    className="h-6 w-8 cursor-pointer rounded border border-[#cbd5e1] p-0"
                  />
                </label>
              </div>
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
                className="w-full rounded-lg border border-[#cbd5e1] p-2.5 text-sm"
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
                className="w-full rounded-lg border border-[#cbd5e1] p-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingCompany}
              className="w-full rounded-full bg-[#4f46e5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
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
                className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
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
                      className="font-bold text-[#4f46e5] hover:underline"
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
                    className="inline-flex items-center gap-1 rounded-lg border border-[#cbd5e1] px-3 py-1.5 text-xs font-medium hover:bg-[#f8fafc]"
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
