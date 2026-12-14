export interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  website: string | null;
  industry: string;
  headquarters: string;
  companySize: string | null;
  description: string;
  referralInfo: string | null;
  isVerified: boolean;
  atsProvider: string | null;
  atsSlug: string | null;
  linkedinSyncEnabled: boolean;
  syncKeyword: string | null;
  lastSyncedAt: string | null;
}

export interface JobWithCompany {
  id: string;
  slug: string;
  externalId: string | null;
  sourcePlatform: string;
  title: string;
  companyId: string;
  company: CompanySummary;
  referralUrl: string;
  sourceUrl: string | null;
  summary: string;
  description: string;
  category: string;
  jobType: string;
  workplaceType: string;
  location: string;
  languages: string;
  compensation: string | null;
  referralReward: string | null;
  skillsJson: string;
  isFeatured: boolean;
  isActive: boolean;
  clickCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyWithCount extends CompanySummary {
  createdAt: string;
  _count: {
    jobs: number;
  };
}

export interface SyncConfigSummary {
  hasJsearchKey: boolean;
  jsearchKeyPreview: string | null;
  hasSerpApiKey: boolean;
  serpApiKeyPreview: string | null;
  maxJobsPerCompany: number;
  remoteOnly: boolean;
}
