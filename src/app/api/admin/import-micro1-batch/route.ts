import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  extractMicro1JobId,
  findDuplicatePublishedJob,
  normalizeCanonicalJobUrl,
  normalizeTitleForDedup,
} from "@/lib/duplicate-check";
import {
  extractCompensation,
  extractSkills,
  fetchMicro1ReferralJob,
  inferCategory,
  inferJobType,
  inferWorkplace,
  isSafePublicUrl,
  parseRenderedMicro1JobHtml,
} from "@/lib/link-extractor";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";
import { serializeSkills, slugify } from "@/lib/utils";

async function uniqueMicro1Slug(baseTitle: string): Promise<string> {
  const base = slugify(baseTitle) || "micro1-opportunity";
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
    "admin-micro1-batch",
    getClientIp(request),
    150,
    60 * 1000
  );
  if (!rate.allowed) {
    return rateLimitExceededResponse(
      rate,
      "micro1 batch import rate limit reached."
    );
  }

  try {
    const body = (await request.json()) as {
      mode?: "preflight" | "import" | "reopen" | "reconcile";
      jobId?: string;
      referralUrl?: string;
      rawHtml?: string;
      allowUpdateIfSparse?: boolean;
      title?: string;
      pay?: string;
      skills?: string[];
      openings?: string;
      postedText?: string;
      referReward?: string;
      isActive?: boolean;
      seenJobIds?: string[];
      fullSweepVerified?: boolean;
      filterActive?: boolean;
    };

    if (body.mode === "preflight") {
      const micro1Jobs = await prisma.job.findMany({
        where: {
          OR: [
            { externalId: { startsWith: "micro1:" } },
            { referralUrl: { contains: "micro1.ai" } },
            { sourceUrl: { contains: "micro1.ai" } },
            { company: { slug: "micro1" } },
          ],
        },
        select: {
          externalId: true,
          referralUrl: true,
          sourceUrl: true,
          title: true,
          description: true,
          isActive: true,
        },
      });

      const activeJobIds = new Set<string>();
      const activeUrls = new Set<string>();
      const activeTitles = new Set<string>();
      const inactiveJobIds = new Set<string>();
      const allKnownJobIds = new Set<string>();
      const sparseJobIds = new Set<string>();
      const sparseTitles = new Set<string>();

      for (const j of micro1Jobs) {
        const uuid =
          extractMicro1JobId(j.externalId) ||
          extractMicro1JobId(j.sourceUrl) ||
          extractMicro1JobId(j.referralUrl);
        const isSparse =
          !j.description ||
          j.description.length < 550 ||
          (!/about the opportunity|what you'll do|required qualifications/i.test(
            j.description
          ) &&
            /### Role Overview\s+Required Skills:/i.test(j.description));

        if (uuid) {
          allKnownJobIds.add(uuid);
          if (j.isActive) {
            activeJobIds.add(uuid);
            if (isSparse) sparseJobIds.add(uuid);
          } else {
            inactiveJobIds.add(uuid);
          }
        }
        if (j.isActive) {
          if (j.referralUrl) {
            activeUrls.add(normalizeCanonicalJobUrl(j.referralUrl));
          }
          if (j.sourceUrl) {
            activeUrls.add(normalizeCanonicalJobUrl(j.sourceUrl));
          }
          const normTitle = normalizeTitleForDedup(j.title);
          activeTitles.add(normTitle);
          if (isSparse) sparseTitles.add(normTitle);
        }
      }

      return NextResponse.json({
        ok: true,
        existingJobIds: Array.from(activeJobIds),
        existingUrls: Array.from(activeUrls),
        existingTitles: Array.from(activeTitles),
        inactiveJobIds: Array.from(inactiveJobIds),
        allKnownJobIds: Array.from(allKnownJobIds),
        sparseJobIds: Array.from(sparseJobIds),
        sparseTitles: Array.from(sparseTitles),
      });
    }

    if (body.mode === "reopen") {
      const uuid = extractMicro1JobId(body.jobId);
      if (!uuid) {
        return NextResponse.json(
          { error: "Valid micro1 job UUID is required to reopen." },
          { status: 400 }
        );
      }

      const existing = await prisma.job.findFirst({
        where: {
          OR: [
            { externalId: `micro1:${uuid}` },
            { sourceUrl: { contains: uuid } },
            { referralUrl: { contains: uuid } },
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
      const seenJobIds = Array.isArray(body.seenJobIds)
        ? body.seenJobIds
            .map((id) => extractMicro1JobId(String(id)))
            .filter(Boolean)
        : [];

      const fullSweepOk =
        body.fullSweepVerified === true &&
        body.filterActive === false &&
        seenJobIds.length >= 5;

      if (!fullSweepOk) {
        return NextResponse.json({
          ok: true,
          skippedReconcile: true,
          reason:
            "Safety guard: unfiltered full infinite-scroll sweep did not complete — skipped archiving.",
          archivedCount: 0,
          archivedJobs: [],
        });
      }

      const seenSet = new Set(seenJobIds);
      const activeMicro1Jobs = await prisma.job.findMany({
        where: {
          isActive: true,
          externalId: { startsWith: "micro1:" },
        },
        select: {
          id: true,
          title: true,
          externalId: true,
        },
      });

      const expiredJobs = activeMicro1Jobs.filter((j) => {
        const uuid = extractMicro1JobId(j.externalId);
        return Boolean(uuid && !seenSet.has(uuid));
      });

      if (
        activeMicro1Jobs.length > 10 &&
        expiredJobs.length / activeMicro1Jobs.length > 0.8
      ) {
        return NextResponse.json({
          ok: true,
          skippedReconcile: true,
          reason:
            "Safety guard: >80% of active micro1 roles appeared missing — confirm filters were empty and scroll finished.",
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
          jobId: extractMicro1JobId(j.externalId),
        })),
      });
    }

    // Default mode: import single scraped micro1 role with exact referral modal URL
    const referralUrl = body.referralUrl?.trim().slice(0, 2048) ?? "";
    if (!referralUrl || !isSafePublicUrl(referralUrl)) {
      return NextResponse.json(
        { error: "Valid micro1 referral URL is required." },
        { status: 400 }
      );
    }

    let parsedHost = "";
    try {
      parsedHost = new URL(referralUrl).hostname.toLowerCase();
    } catch {
      parsedHost = "";
    }
    if (!parsedHost.endsWith("micro1.ai")) {
      return NextResponse.json(
        { error: "Only micro1.ai referral URLs are accepted by this importer." },
        { status: 422 }
      );
    }

    const jobUuid =
      extractMicro1JobId(referralUrl) || extractMicro1JobId(body.jobId);
    const cardTitle = sanitizeTextInput(body.title, 180) ?? "";
    const cardPay = sanitizeTextInput(body.pay, 100)?.replace(/^Pay:\s*/i, "") ?? "";
    const cardOpenings = sanitizeTextInput(body.openings, 80) ?? "";
    const cardReferReward = sanitizeTextInput(body.referReward, 120) ?? "";
    const cardSkills = Array.isArray(body.skills)
      ? body.skills
          .map((s) => sanitizeTextInput(String(s), 60))
          .filter(
            (s): s is string =>
              s !== null && s.length > 0 && !/^\+\d+$/.test(s)
          )
      : [];

    // Prefer rendered tab HTML from extension; fall back to server fetch
    const rawHtml =
      typeof body.rawHtml === "string" ? body.rawHtml.slice(0, 1_500_000) : "";

    let enriched: Awaited<ReturnType<typeof fetchMicro1ReferralJob>> = null;
    if (rawHtml && rawHtml.length > 250) {
      try {
        enriched = parseRenderedMicro1JobHtml(rawHtml, referralUrl);
      } catch {
        enriched = null;
      }
    }

    if (
      !enriched ||
      !enriched.description ||
      enriched.description.length < 240
    ) {
      try {
        const apiEnriched = await fetchMicro1ReferralJob(referralUrl);
        if (
          apiEnriched &&
          (!enriched || apiEnriched.description.length > enriched.description.length)
        ) {
          enriched = apiEnriched;
        }
      } catch {
        // keep whatever enriched has
      }
    }

    const finalTitle =
      (enriched?.title && enriched.title !== "micro1 Remote Opportunity"
        ? enriched.title
        : cardTitle) ||
      enriched?.title ||
      "micro1 Remote Opportunity";

    const finalComp =
      enriched?.compensation ||
      cardPay ||
      extractCompensation(`${finalTitle} ${cardPay}`);

    const mergedSkills =
      enriched?.skills && enriched.skills.length > 0
        ? Array.from(new Set([...enriched.skills, ...cardSkills])).slice(0, 12)
        : cardSkills.length > 0
          ? cardSkills.slice(0, 12)
          : extractSkills(`${finalTitle} ${finalComp}`);

    const fallbackNotes = [
      cardOpenings ? `- **Open Positions:** ${cardOpenings}` : "",
      finalComp ? `- **Compensation:** ${finalComp}` : "",
      mergedSkills.length > 0
        ? `- **Required Skills:** ${mergedSkills.join(", ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const finalDescription =
      enriched?.description && enriched.description.length > 140
        ? enriched.description
        : [
            `### Role Overview\nApply for **${finalTitle}** at **micro1** using the verified application link.`,
            fallbackNotes ? `### Role Details\n${fallbackNotes}` : "",
          ]
            .filter(Boolean)
            .join("\n\n");

    const finalSummary =
      enriched?.summary ||
      `Remote ${finalTitle} opportunity at micro1${
        finalComp ? ` (${finalComp})` : ""
      }${mergedSkills.length > 0 ? ` — Skills: ${mergedSkills.slice(0, 4).join(", ")}` : ""}.`;

    const externalId =
      enriched?.externalId || (jobUuid ? `micro1:${jobUuid}` : null);
    const sourceUrl =
      enriched?.sourceUrl ||
      (jobUuid ? `https://jobs.micro1.ai/post/${jobUuid}` : null);

    let company = await prisma.company.findFirst({
      where: {
        OR: [{ slug: "micro1" }, { name: { equals: "micro1" } }],
      },
    });

    const bestLogoUrl =
      enriched?.companyLogoUrl &&
      !enriched.companyLogoUrl.includes("google.com/s2/favicons")
        ? enriched.companyLogoUrl
        : "https://refer.micro1.ai/icon.png";

    if (!company) {
      company = await prisma.company.create({
        data: {
          name: "micro1",
          slug: "micro1",
          website: "https://www.micro1.ai",
          logoUrl: bestLogoUrl,
          industry: "AI Talent & Engineering Platform",
          headquarters: "Remote / Global",
          description:
            "micro1 connects vetted software engineers, researchers, and domain specialists with frontier AI training and engineering contracts globally.",
          referralInfo: cardReferReward || enriched?.referralReward || null,
          isVerified: true,
        },
      });
    } else if (
      !company.logoUrl ||
      company.logoUrl.includes("google.com/s2/favicons")
    ) {
      company = await prisma.company.update({
        where: { id: company.id },
        data: { logoUrl: bestLogoUrl },
      });
    }

    const duplicate = await findDuplicatePublishedJob({
      referralUrl,
      sourceUrl,
      externalId,
      companyId: company.id,
      companyName: company.name,
      title: finalTitle,
    });

    if (duplicate) {
      const existingIsSparse =
        !duplicate.description ||
        duplicate.description.length < 550 ||
        (!/about the opportunity|what you'll do|required qualifications/i.test(
          duplicate.description
        ) &&
          /### Role Overview\s+Required Skills:/i.test(duplicate.description));

      if (
        body.allowUpdateIfSparse &&
        existingIsSparse &&
        finalDescription.length > duplicate.description.length
      ) {
        const upgraded = await prisma.job.update({
          where: { id: duplicate.id },
          data: {
            referralUrl,
            sourceUrl: sourceUrl || duplicate.sourceUrl,
            externalId: externalId || duplicate.externalId,
            summary: finalSummary.slice(0, 240),
            description: finalDescription,
            location: enriched?.location || duplicate.location,
            jobType: enriched?.jobType || duplicate.jobType,
            workplaceType: enriched?.workplaceType || duplicate.workplaceType,
            compensation: finalComp || duplicate.compensation,
            skillsJson: serializeSkills(mergedSkills),
          },
          include: { company: true },
        });
        return NextResponse.json({
          status: "updated",
          job: {
            ...upgraded,
            company: {
              ...upgraded.company,
              lastSyncedAt: upgraded.company.lastSyncedAt
                ? upgraded.company.lastSyncedAt.toISOString()
                : null,
            },
            createdAt: upgraded.createdAt.toISOString(),
            updatedAt: upgraded.updatedAt.toISOString(),
          },
        });
      }

      return NextResponse.json({
        status: "duplicate",
        duplicateJob: duplicate,
      });
    }

    const slug = await uniqueMicro1Slug(finalTitle);
    const created = await prisma.job.create({
      data: {
        slug,
        externalId,
        sourcePlatform: "micro1 Referral",
        title: finalTitle,
        companyId: company.id,
        referralUrl,
        sourceUrl,
        summary: finalSummary.slice(0, 240),
        description: finalDescription,
        category:
          enriched?.category || inferCategory(`${finalTitle} ${finalDescription}`),
        jobType:
          enriched?.jobType ||
          (/\/year/i.test(finalComp) ? "Full-Time" : inferJobType(`${finalTitle} ${finalDescription}`)),
        workplaceType:
          enriched?.workplaceType ||
          inferWorkplace(`${finalTitle} ${finalDescription}`),
        location: enriched?.location || "Worldwide (Remote)",
        languages: enriched?.languages || "English",
        compensation: finalComp || null,
        referralReward:
          cardReferReward || enriched?.referralReward || "micro1 referral link active",
        skillsJson: serializeSkills(mergedSkills),
        isFeatured: false,
        isActive: body.isActive ?? false,
      },
      include: { company: true },
    });

    return NextResponse.json(
      {
        status: "created",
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
      { error: "Failed to import micro1 role." },
      { status: 500 }
    );
  }
}
