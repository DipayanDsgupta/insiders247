# Changelog — Insiders247

All notable changes and releases for **Insiders247** (`insiders247.com`) are documented here.

## [Unreleased]
- `v0.6.0` Railway Production Deployment & Custom Domain (`insiders247.com`)
- `v0.7.0+` Admin Authentication & User Accounts *(Deferred)*

## [0.5.0] - 2026-12-15
### Added
- **10-Company Watchlist Auto-Fetcher** (`/admin` -> `Auto-Fetch (Max 10)`): select and save up to 10 companies across all portal companies, configure optional keyword/ATS board filters, and fetch new jobs via official company ATS feeds (Greenhouse, Ashby, Lever) plus optional RapidAPI JSearch / SerpAPI keys
- **Strict Non-LinkedIn Apply Filter**: skips any job whose apply link stays on or redirects to `linkedin.com` / `lnkd.in`, ensuring only direct company apply URLs are imported
- **Draft-First Import & Post-Publish Referral Link Editor**: imported jobs land as `OFF (Crossed/Draft)` with inline `Referral Link` editing before or after posting, plus `ON / OFF` toggle and `Save` button

## [0.4.0] - 2026-12-15
### Added
- Open Admin Portal (`/admin`) with overview metrics, job composer, job manager, and company manager
- Smart Referral Link Extractor (`/api/admin/fetch-link`) supporting JSON-LD `JobPosting`, OpenGraph, meta tags, company auto-matching, and paste-text fallback parsing
- Admin CRUD REST endpoints (`/api/admin/jobs`, `/api/admin/jobs/[id]`, `/api/admin/companies`, `/api/admin/companies/[id]`)

## [0.3.0] - 2026-12-15
### Added
- LinkedIn-style Companies Directory (`/companies`) with industry filter and search
- Dedicated Company Profile pages (`/companies/[slug]`) with overview, referral program highlights, and company-specific open roles

## [0.2.0] - 2026-12-15
### Added
- LinkedIn-inspired split-pane Job Board (`/`, `/jobs`) with category pills, multi-facet filters, and sticky Job Detail panel
- Dedicated SEO Job Detail pages (`/jobs/[slug]`)
- Verbatim Referral Redirect Engine (`/go/[slug]`) with click tracking and attribution preservation

## [0.1.0] - 2026-12-15
### Added
- Next.js 16 App Router + TypeScript + Tailwind CSS foundation
- Prisma ORM schema (`Company`, `Job`, `ReferralClick`) supporting local SQLite dev & Railway PostgreSQL production
- `/api/health` endpoint and database seed script
