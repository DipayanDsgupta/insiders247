# Changelog — Insiders247

All notable changes and releases for **Insiders247** (`insiders247.com`) are documented here.

## [Unreleased]
- `v0.8.0` Railway Production Deployment & Custom Domain (`insiders247.com`)

## [0.7.0] - 2026-12-26
### Added
- **Clean Public Navigation**: Removed all public `Admin Portal` links from Navbar, Footer, and empty states; added `Sign In`, `Join Free`, and `History` (`/dashboard`)
- **PIN-Based User Authentication & Forgot PIN**: `/login` and `/signup` supporting Name + Email + 4–6 digit PIN + OS/Browser Location Permission (`navigator.geolocation` + reverse geocoding, no age field, no email verification gate on signup), plus Forgot PIN email reset
- **Guest Quick-Apply Capture**: Guests clicking Apply submit Name, Email (for future updates), and OS location permission via modal before redirecting to the affiliate/referral URL
- **Protected Admin Login & Analytics Dashboard**: Separate `/admin/login` gate protecting `/admin` and `/api/admin/*`, plus an **Analytics & Heatmap** tab with 14-day daily visits graph, SVG location-wise heat map, registered users database, and job applied history log

## [0.6.0] - 2026-12-26
### Added
- **Mercor & micro1 Referral Link Integration**: Dedicated extractors in `/api/admin/fetch-link` supporting `jobs.micro1.ai/post/...`, `refer.micro1.ai/referral/jobs?...` (with multi-role picker), and `work.mercor.com/...`, binding the affiliate referral URL directly to the Apply button
- **Strict Duplicate Blocking & Modify Option**: Blocks re-publishing duplicate jobs with HTTP `409 DUPLICATE_JOB` and provides a 1-click **Modify Existing Job** action
- **Fresh Empty-State Onboarding**: Clean empty-state views on `/`, `/jobs`, and `/companies`

## [0.5.0] - 2026-12-15
### Added
- **10-Company Watchlist Auto-Fetcher** (`/admin` -> `Auto-Fetch (Max 10)`) via Greenhouse, Ashby, Lever, and optional JSearch / SerpAPI keys
- **Strict Non-LinkedIn Apply Filter** & **Draft-First (`OFF • Crossed`)** import with post-publish referral link editing

## [0.4.0] - 2026-12-15
### Added
- Admin Portal (`/admin`), smart referral-link metadata extractor, and Job/Company CRUD endpoints

## [0.3.0] - 2026-12-15
### Added
- Companies Directory (`/companies`) and Company Profile pages (`/companies/[slug]`)

## [0.2.0] - 2026-12-15
### Added
- LinkedIn-inspired split-pane Job Board (`/`, `/jobs`), `/jobs/[slug]`, and `/go/[slug]` referral redirects

## [0.1.0] - 2026-12-15
### Added
- Next.js 16 App Router + TypeScript + Tailwind CSS + Prisma ORM foundation
