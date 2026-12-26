import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { reverseGeocodeCoords } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";
import { isValidHttpUrl } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ipRate = checkRateLimit(
    "apply-ip",
    getClientIp(request),
    30,
    60 * 1000
  );
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many application requests. Please try again shortly."
    );
  }

  try {
    const body = (await request.json()) as {
      slug?: string;
      name?: string;
      email?: string;
      latitude?: number | null;
      longitude?: number | null;
      city?: string | null;
      region?: string | null;
      country?: string | null;
      locationLabel?: string | null;
    };

    const slug = sanitizeTextInput(body.slug, 140) ?? "";
    if (!slug) {
      return NextResponse.json(
        { error: "Job slug is required." },
        { status: 400 }
      );
    }

    const job = await prisma.job.findFirst({
      where: { OR: [{ slug }, { id: slug }] },
      select: { id: true, slug: true, referralUrl: true, isActive: true },
    });

    if (!job || !job.isActive || !isValidHttpUrl(job.referralUrl)) {
      return NextResponse.json(
        { error: "This job is not currently active." },
        { status: 404 }
      );
    }

    const currentUser = await getCurrentUser();
    const applicantName =
      currentUser?.name ?? sanitizeTextInput(body.name, 80) ?? "";
    const applicantEmail =
      currentUser?.email ??
      (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();

    if (!currentUser) {
      if (applicantName.length < 2) {
        return NextResponse.json(
          { error: "Please enter your name." },
          { status: 400 }
        );
      }
      if (!applicantEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
    }

    const rawLat = body.latitude ?? currentUser?.latitude ?? null;
    const rawLng = body.longitude ?? currentUser?.longitude ?? null;
    const lat = rawLat !== null ? Number(rawLat) : null;
    const lng = rawLng !== null ? Number(rawLng) : null;

    if (
      lat === null ||
      lng === null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        {
          error:
            "Location permission is mandatory to apply. Please allow OS/browser location access.",
        },
        { status: 400 }
      );
    }

    let city = sanitizeTextInput(body.city, 100) || currentUser?.city || null;
    let country =
      sanitizeTextInput(body.country, 100) || currentUser?.country || null;
    let locationLabel =
      sanitizeTextInput(body.locationLabel, 140) ||
      currentUser?.locationLabel ||
      null;

    if (!country || !locationLabel) {
      const geo = await reverseGeocodeCoords(lat, lng);
      city = city ?? geo.city;
      country = country ?? geo.country;
      locationLabel = locationLabel ?? geo.locationLabel;
    }

    const referrer = request.headers.get("referer")?.slice(0, 500) ?? null;
    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

    await prisma.$transaction([
      prisma.job.update({
        where: { id: job.id },
        data: { clickCount: { increment: 1 } },
      }),
      prisma.referralClick.create({
        data: { jobId: job.id, referrer, userAgent },
      }),
      prisma.jobApplication.create({
        data: {
          jobId: job.id,
          userId: currentUser?.id ?? null,
          applicantName,
          applicantEmail,
          isGuest: !currentUser,
          city,
          country,
          locationLabel,
          latitude: lat,
          longitude: lng,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      redirectUrl: job.referralUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to record application." },
      { status: 500 }
    );
  }
}
