import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidHttpUrl, serializeSkills } from "@/lib/utils";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      title?: string;
      companyId?: string;
      referralUrl?: string;
      summary?: string;
      description?: string;
      category?: string;
      jobType?: string;
      workplaceType?: string;
      location?: string;
      languages?: string;
      compensation?: string | null;
      referralReward?: string | null;
      skills?: string[];
      isFeatured?: boolean;
      isActive?: boolean;
    };

    if (body.referralUrl !== undefined && !isValidHttpUrl(body.referralUrl)) {
      return NextResponse.json(
        { error: "Referral URL must be a valid http(s) link." },
        { status: 400 }
      );
    }

    const job = await prisma.job.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(body.companyId !== undefined ? { companyId: body.companyId } : {}),
        ...(body.referralUrl !== undefined
          ? { referralUrl: body.referralUrl.trim() }
          : {}),
        ...(body.summary !== undefined ? { summary: body.summary.trim() } : {}),
        ...(body.description !== undefined
          ? { description: body.description.trim() }
          : {}),
        ...(body.category !== undefined ? { category: body.category.trim() } : {}),
        ...(body.jobType !== undefined ? { jobType: body.jobType.trim() } : {}),
        ...(body.workplaceType !== undefined
          ? { workplaceType: body.workplaceType.trim() }
          : {}),
        ...(body.location !== undefined ? { location: body.location.trim() } : {}),
        ...(body.languages !== undefined
          ? { languages: body.languages.trim() }
          : {}),
        ...(body.compensation !== undefined
          ? { compensation: body.compensation?.trim() || null }
          : {}),
        ...(body.referralReward !== undefined
          ? { referralReward: body.referralReward?.trim() || null }
          : {}),
        ...(body.skills !== undefined
          ? { skillsJson: serializeSkills(body.skills) }
          : {}),
        ...(body.isFeatured !== undefined ? { isFeatured: body.isFeatured } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
      include: { company: true },
    });

    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update job." },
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
    await prisma.job.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete job." },
      { status: 500 }
    );
  }
}
