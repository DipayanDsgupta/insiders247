import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      logoUrl?: string | null;
      bannerUrl?: string | null;
      website?: string | null;
      industry?: string;
      headquarters?: string;
      companySize?: string | null;
      description?: string;
      referralInfo?: string | null;
      isVerified?: boolean;
    };

    const company = await prisma.company.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.logoUrl !== undefined
          ? { logoUrl: body.logoUrl?.trim() || null }
          : {}),
        ...(body.bannerUrl !== undefined
          ? { bannerUrl: body.bannerUrl?.trim() || null }
          : {}),
        ...(body.website !== undefined
          ? { website: body.website?.trim() || null }
          : {}),
        ...(body.industry !== undefined ? { industry: body.industry.trim() } : {}),
        ...(body.headquarters !== undefined
          ? { headquarters: body.headquarters.trim() }
          : {}),
        ...(body.companySize !== undefined
          ? { companySize: body.companySize?.trim() || null }
          : {}),
        ...(body.description !== undefined
          ? { description: body.description.trim() }
          : {}),
        ...(body.referralInfo !== undefined
          ? { referralInfo: body.referralInfo?.trim() || null }
          : {}),
        ...(body.isVerified !== undefined ? { isVerified: body.isVerified } : {}),
      },
      include: {
        _count: {
          select: { jobs: true },
        },
      },
    });

    return NextResponse.json({ company });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update company." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;
  try {
    const { id } = await context.params;
    await prisma.company.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete company." },
      { status: 500 }
    );
  }
}
