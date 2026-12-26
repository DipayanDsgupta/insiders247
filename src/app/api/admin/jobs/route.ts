import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { findDuplicatePublishedJob } from "@/lib/duplicate-check";
import { prisma } from "@/lib/prisma";
import { isValidHttpUrl, serializeSkills, slugify } from "@/lib/utils";

async function uniqueJobSlug(baseTitle: string): Promise<string> {
  const base = slugify(baseTitle) || "opportunity";
  const existing = await prisma.job.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

async function uniqueCompanySlug(baseName: string): Promise<string> {
  const base = slugify(baseName) || "company";
  const existing = await prisma.company.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;
  const jobs = await prisma.job.findMany({
    include: { company: true },
    orderBy: [{ createdAt: "desc" }],
  });
  return NextResponse.json({ jobs });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;
  try {
    const body = (await request.json()) as {
      title?: string;
      referralUrl?: string;
      sourceUrl?: string;
      externalId?: string;
      sourcePlatform?: string;
      summary?: string;
      description?: string;
      category?: string;
      jobType?: string;
      workplaceType?: string;
      location?: string;
      languages?: string;
      compensation?: string;
      referralReward?: string;
      skills?: string[];
      isFeatured?: boolean;
      isActive?: boolean;
      companyId?: string;
      newCompany?: {
        name?: string;
        website?: string;
        logoUrl?: string;
        industry?: string;
        headquarters?: string;
        companySize?: string;
        description?: string;
        referralInfo?: string;
      };
    };

    const title = body.title?.trim() ?? "";
    const referralUrl = body.referralUrl?.trim() ?? "";
    const sourceUrl = body.sourceUrl?.trim() || null;
    const externalId = body.externalId?.trim() || null;
    const description = body.description?.trim() ?? "";

    if (!title) {
      return NextResponse.json({ error: "Job title is required." }, { status: 400 });
    }
    if (!referralUrl || !isValidHttpUrl(referralUrl)) {
      return NextResponse.json(
        { error: "A valid http(s) referral URL is required." },
        { status: 400 }
      );
    }

    let companyId = body.companyId?.trim() ?? "";

    // If creating inline, check if a company with that slug/name already exists first
    if (!companyId || companyId === "__new__") {
      const companyName = body.newCompany?.name?.trim() ?? "";
      if (!companyName) {
        return NextResponse.json(
          { error: "Please select a company or enter a new company name." },
          { status: 400 }
        );
      }

      const existingCompany = await prisma.company.findFirst({
        where: {
          OR: [
            { slug: slugify(companyName) || "company" },
            { name: companyName },
          ],
        },
      });

      if (existingCompany) {
        companyId = existingCompany.id;
      } else {
        // Check duplicate job BEFORE creating a brand new company
        const earlyDup = await findDuplicatePublishedJob({
          referralUrl,
          sourceUrl,
          externalId,
          title,
        });
        if (earlyDup) {
          return NextResponse.json(
            {
              error: `Already published: "${earlyDup.title}" at ${earlyDup.company.name} already exists. Duplicates are blocked—use Modify Existing Job to update it.`,
              code: "DUPLICATE_JOB",
              existingJob: earlyDup,
            },
            { status: 409 }
          );
        }

        const companySlug = await uniqueCompanySlug(companyName);
        const createdCompany = await prisma.company.create({
          data: {
            name: companyName,
            slug: companySlug,
            website: body.newCompany?.website?.trim() || null,
            logoUrl: body.newCompany?.logoUrl?.trim() || null,
            industry: body.newCompany?.industry?.trim() || "Technology & Services",
            headquarters: body.newCompany?.headquarters?.trim() || "Remote / Global",
            companySize: body.newCompany?.companySize?.trim() || null,
            description:
              body.newCompany?.description?.trim() ||
              `${companyName} offers curated freelance and professional opportunities.`,
            referralInfo: body.newCompany?.referralInfo?.trim() || null,
            isVerified: true,
          },
        });
        companyId = createdCompany.id;
      }
    }

    // Strict duplicate check: block publishing an already-published job
    const duplicate = await findDuplicatePublishedJob({
      referralUrl,
      sourceUrl,
      externalId,
      companyId,
      title,
    });

    if (duplicate) {
      return NextResponse.json(
        {
          error: `Already published: "${duplicate.title}" at ${duplicate.company.name} already exists. Duplicates are blocked—click "Modify Existing Job" to update it.`,
          code: "DUPLICATE_JOB",
          existingJob: duplicate,
        },
        { status: 409 }
      );
    }

    const slug = await uniqueJobSlug(title);
    const summary =
      body.summary?.trim() ||
      description.replace(/###\s+/g, "").slice(0, 220) ||
      `Apply for ${title} with direct referral attribution.`;

    const job = await prisma.job.create({
      data: {
        slug,
        externalId,
        sourcePlatform: body.sourcePlatform?.trim() || "Manual",
        title,
        companyId,
        referralUrl,
        sourceUrl,
        summary,
        description: description || summary,
        category: body.category?.trim() || "Freelance & Contract",
        jobType: body.jobType?.trim() || "Freelance",
        workplaceType: body.workplaceType?.trim() || "Remote",
        location: body.location?.trim() || "Worldwide",
        languages: body.languages?.trim() || "English",
        compensation: body.compensation?.trim() || null,
        referralReward: body.referralReward?.trim() || null,
        skillsJson: serializeSkills(body.skills ?? []),
        isFeatured: Boolean(body.isFeatured),
        isActive: body.isActive ?? true,
      },
      include: { company: true },
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create job.",
      },
      { status: 500 }
    );
  }
}
