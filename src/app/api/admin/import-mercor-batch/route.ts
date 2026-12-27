import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  extractMercorListingId,
  findDuplicatePublishedJob,
  normalizeCanonicalJobUrl,
  normalizeTitleForDedup,
} from "@/lib/duplicate-check";
import { extractFromRawText, isSafePublicUrl } from "@/lib/link-extractor";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  verifySameOrigin,
} from "@/lib/security";
import { serializeSkills, slugify } from "@/lib/utils";

async function uniqueJobSlug(baseTitle: string): Promise<string> {
  const base = slugify(baseTitle) || "mercor-opportunity";
  const existing = await prisma.job.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request, { allowChromeExtension: true });
  if (originError) return originError;

  const denied = await requireAdminApi();
  if (denied) return denied;

  const rate = checkRateLimit(
    "admin-mercor-batch",
    getClientIp(request),
    120,
    60 * 1000
  );
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "Mercor batch import rate limit reached.");
  }

  try {
    const body = (await request.json()) as {
      mode?: "preflight" | "import" | "reopen" | "reconcile";
      url?: string;
      rawHtml?: string;
      isActive?: boolean;
      listId?: string;
      seenListIds?: string[];
      fullSweepVerified?: boolean;
      startedOnPage?: number;
      pagesScanned?: number;
      hasNextPage?: boolean;
      filterActive?: boolean;
    };

    if (body.mode === "preflight") {
      const mercorJobs = await prisma.job.findMany({
        select: {
          externalId: true,
          referralUrl: true,
          sourceUrl: true,
          title: true,
          isActive: true,
          company: { select: { name: true, slug: true } },
        },
      });

      const activeListIds = new Set<string>();
      const activeUrls = new Set<string>();
      const activeTitles = new Set<string>();
      const inactiveListIds = new Set<string>();
      const allKnownListIds = new Set<string>();

      for (const j of mercorJobs) {
        const lid =
          extractMercorListingId(j.externalId) ||
          extractMercorListingId(j.sourceUrl) ||
          extractMercorListingId(j.referralUrl);
        if (lid) {
          allKnownListIds.add(lid);
          if (j.isActive) {
            activeListIds.add(lid);
          } else {
            inactiveListIds.add(lid);
          }
        }
        if (j.isActive) {
          if (j.referralUrl) {
            activeUrls.add(normalizeCanonicalJobUrl(j.referralUrl));
          }
          if (j.sourceUrl) {
            activeUrls.add(normalizeCanonicalJobUrl(j.sourceUrl));
          }
          if (
            j.company.slug === "mercor" ||
            j.company.name.toLowerCase() === "mercor"
          ) {
            activeTitles.add(normalizeTitleForDedup(j.title));
          }
        }
      }

      return NextResponse.json({
        ok: true,
        existingListIds: Array.from(activeListIds),
        existingUrls: Array.from(activeUrls),
        existingTitles: Array.from(activeTitles),
        inactiveListIds: Array.from(inactiveListIds),
        allKnownListIds: Array.from(allKnownListIds),
      });
    }

    if (body.mode === "reopen") {
      const rawListId = (body.listId || "").trim();
      if (!/^list_[A-Za-z0-9_-]+$/.test(rawListId)) {
        return NextResponse.json(
          { error: "Valid Mercor listId is required to reopen." },
          { status: 400 }
        );
      }
      const existing = await prisma.job.findFirst({
        where: {
          OR: [
            { externalId: `mercor:${rawListId}` },
            { sourceUrl: { contains: rawListId } },
            { referralUrl: { contains: rawListId } },
          ],
        },
        include: { company: true },
      });

      if (!existing) {
        return NextResponse.json(
          { status: "not_found", error: "Role not found in portal." },
          { status: 404 }
        );
      }

      const updated = existing.isActive
        ? existing
        : await prisma.job.update({
            where: { id: existing.id },
            data: { isActive: true },
            include: { company: true },
          });

      return NextResponse.json({
        status: existing.isActive ? "duplicate" : "reopened",
        job: {
          ...updated,
          company: {
            ...updated.company,
            lastSyncedAt: updated.company.lastSyncedAt
              ? updated.company.lastSyncedAt.toISOString()
              : null,
          },
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    }

    if (body.mode === "reconcile") {
      const seenListIds = Array.isArray(body.seenListIds)
        ? body.seenListIds.filter((id) => /^list_[A-Za-z0-9_-]+$/.test(String(id)))
        : [];
      const fullSweepOk =
        body.fullSweepVerified === true &&
        body.startedOnPage === 1 &&
        body.hasNextPage === false &&
        body.filterActive === false &&
        typeof body.pagesScanned === "number" &&
        body.pagesScanned >= 1 &&
        seenListIds.length >= 5;

      if (!fullSweepOk) {
        return NextResponse.json({
          ok: true,
          skippedReconcile: true,
          reason:
            "Safety guard: full unfiltered sweep (Page 1 to last page) did not complete — skipped archiving.",
          archivedCount: 0,
          archivedJobs: [],
        });
      }

      const seenSet = new Set(seenListIds);
      const activeMercorJobs = await prisma.job.findMany({
        where: {
          isActive: true,
          externalId: { startsWith: "mercor:list_" },
        },
        select: {
          id: true,
          title: true,
          externalId: true,
        },
      });

      const expiredJobs = activeMercorJobs.filter((j) => {
        const lid = extractMercorListingId(j.externalId);
        return Boolean(lid && !seenSet.has(lid));
      });

      // Sanity threshold guard against partial/broken Mercor pagination responses
      if (
        activeMercorJobs.length > 10 &&
        expiredJobs.length / activeMercorJobs.length > 0.8
      ) {
        return NextResponse.json({
          ok: true,
          skippedReconcile: true,
          reason:
            "Safety guard: >80% of active Mercor roles appeared missing — verify Explore tab is unfiltered on Project-based.",
          archivedCount: 0,
          archivedJobs: [],
        });
      }

      if (expiredJobs.length > 0) {
        await prisma.job.updateMany({
          where: { id: { in: expiredJobs.map((j) => j.id) } },
          data: { isActive: false },
        });
      }

      return NextResponse.json({
        ok: true,
        skippedReconcile: false,
        archivedCount: expiredJobs.length,
        archivedJobs: expiredJobs.map((j) => ({
          id: j.id,
          title: j.title,
          externalId: j.externalId,
          listId: extractMercorListingId(j.externalId),
        })),
      });
    }

    const url = body.url?.trim().slice(0, 2048) ?? "";
    const rawHtml = body.rawHtml?.trim() ?? "";

    if (!rawHtml) {
      return NextResponse.json(
        { error: "Rendered HTML snapshot is required." },
        { status: 400 }
      );
    }
    if (rawHtml.length > 1_500_000) {
      return NextResponse.json(
        { error: "Clipped HTML payload exceeds 1.5 MB limit." },
        { status: 413 }
      );
    }
    if (url && !isSafePublicUrl(url)) {
      return NextResponse.json(
        { error: "Invalid public referral URL." },
        { status: 400 }
      );
    }

    const draft = extractFromRawText(rawHtml, url);
    if (!draft.title || !draft.referralUrl || !isSafePublicUrl(draft.referralUrl)) {
      return NextResponse.json(
        { error: "Could not extract a valid title and referral link from this Mercor page." },
        { status: 422 }
      );
    }

    const hasShortlink = /^https?:\/\/t\.mercor\.com\/[A-Za-z0-9_-]{4,}/i.test(
      draft.referralUrl
    );
    const hasJobRefCode =
      /work\.mercor\.com\/jobs\/list_[A-Za-z0-9_-]+/i.test(draft.referralUrl) &&
      /[?&]referralCode=[A-Za-z0-9_-]+/i.test(draft.referralUrl);

    if (!hasShortlink && !hasJobRefCode) {
      return NextResponse.json(
        {
          error:
            "Refused generic or unreferred link — exact job referral link (https://t.mercor.com/... or ?referralCode=...) was not found on this Mercor tab.",
        },
        { status: 422 }
      );
    }

    // Match or create Mercor company cleanly
    let company = await prisma.company.findFirst({
      where: {
        OR: [{ slug: "mercor" }, { name: draft.companyName }],
      },
    });

    if (!company) {
      company = await prisma.company.create({
        data: {
          name: draft.companyName || "Mercor",
          slug: slugify(draft.companyName || "mercor") || "mercor",
          website: draft.companyWebsite || "https://mercor.com",
          logoUrl:
            draft.companyLogoUrl ||
            "https://www.google.com/s2/favicons?domain=mercor.com&sz=128",
          industry: "AI Talent & Technical Consulting",
          headquarters: "Remote / Global",
          description:
            draft.companyDescription ||
            "Mercor matches vetted engineers, designers, researchers, and domain specialists with high-paying remote AI and consulting contracts.",
          referralInfo: draft.referralReward || null,
          isVerified: true,
        },
      });
    }

    // Strict duplicate check (externalId, Mercor list_ ID, URLs, and normalized title)
    const duplicate = await findDuplicatePublishedJob({
      referralUrl: draft.referralUrl,
      sourceUrl: draft.sourceUrl,
      externalId: draft.externalId,
      companyId: company.id,
      companyName: company.name,
      title: draft.title,
    });

    if (duplicate) {
      return NextResponse.json({
        status: "duplicate",
        duplicateJob: duplicate,
      });
    }

    const slug = await uniqueJobSlug(draft.title);
    const created = await prisma.job.create({
      data: {
        slug,
        externalId: draft.externalId || null,
        sourcePlatform: draft.sourcePlatform || "Mercor Referral",
        title: draft.title,
        companyId: company.id,
        referralUrl: draft.referralUrl,
        sourceUrl: draft.sourceUrl || null,
        summary: draft.summary || `Apply for ${draft.title} at ${company.name}.`,
        description: draft.description,
        category: draft.category || "Freelance & Contract",
        jobType: draft.jobType || "Contract",
        workplaceType: draft.workplaceType || "Remote",
        location: draft.location || "Remote",
        languages: draft.languages || "English",
        compensation: draft.compensation || null,
        referralReward: draft.referralReward || null,
        skillsJson: serializeSkills(draft.skills),
        isFeatured: false,
        isActive: body.isActive ?? false,
      },
      include: { company: true },
    });

    return NextResponse.json(
      {
        status: "created",
        referralType: hasShortlink ? "shortlink" : "direct_with_code",
        job: {
          ...created,
          company: {
            ...created.company,
            lastSyncedAt: created.company.lastSyncedAt
              ? created.company.lastSyncedAt.toISOString()
              : null,
          },
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to import Mercor role." },
      { status: 500 }
    );
  }
}
