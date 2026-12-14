import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

export async function GET() {
  const companies = await prisma.company.findMany({
    include: {
      _count: {
        select: { jobs: true },
      },
    },
    orderBy: [{ name: "asc" }],
  });
  return NextResponse.json({ companies });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      logoUrl?: string;
      website?: string;
      industry?: string;
      headquarters?: string;
      companySize?: string;
      description?: string;
      referralInfo?: string;
      isVerified?: boolean;
    };

    const name = body.name?.trim() ?? "";
    if (!name) {
      return NextResponse.json(
        { error: "Company name is required." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(name) || "company";
    const existing = await prisma.company.findUnique({ where: { slug: baseSlug } });
    const slug = existing
      ? `${baseSlug}-${Date.now().toString(36).slice(-4)}`
      : baseSlug;

    const company = await prisma.company.create({
      data: {
        name,
        slug,
        logoUrl: body.logoUrl?.trim() || null,
        website: body.website?.trim() || null,
        industry: body.industry?.trim() || "Technology & Services",
        headquarters: body.headquarters?.trim() || "Remote / Global",
        companySize: body.companySize?.trim() || null,
        description:
          body.description?.trim() ||
          `${name} offers remote and freelance career opportunities.`,
        referralInfo: body.referralInfo?.trim() || null,
        isVerified: body.isVerified ?? true,
      },
      include: {
        _count: {
          select: { jobs: true },
        },
      },
    });

    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create company." },
      { status: 500 }
    );
  }
}
