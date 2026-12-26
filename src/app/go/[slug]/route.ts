import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidHttpUrl } from "@/lib/utils";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  const job = await prisma.job.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
    },
    select: {
      id: true,
      referralUrl: true,
      isActive: true,
    },
  });

  if (!job || !job.isActive || !isValidHttpUrl(job.referralUrl)) {
    return NextResponse.redirect(new URL("/jobs", request.url), { status: 302 });
  }

  const currentUser = await getCurrentUser();
  const referrer = request.headers.get("referer")?.slice(0, 500) ?? null;
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

  await prisma.$transaction([
    prisma.job.update({
      where: { id: job.id },
      data: { clickCount: { increment: 1 } },
    }),
    prisma.referralClick.create({
      data: {
        jobId: job.id,
        referrer,
        userAgent,
      },
    }),
    ...(currentUser
      ? [
          prisma.jobApplication.create({
            data: {
              jobId: job.id,
              userId: currentUser.id,
              applicantName: currentUser.name,
              applicantEmail: currentUser.email,
              isGuest: false,
              locationLabel: currentUser.locationLabel,
              city: currentUser.city,
              country: currentUser.country,
              latitude: currentUser.latitude,
              longitude: currentUser.longitude,
            },
          }),
        ]
      : []),
  ]);

  const response = NextResponse.redirect(job.referralUrl, { status: 302 });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
