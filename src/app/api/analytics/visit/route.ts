import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const rate = checkRateLimit(
    "analytics-visit",
    getClientIp(request),
    60,
    60 * 1000
  );
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "Visit rate limit reached.");
  }

  try {
    const body = (await request.json()) as {
      path?: string;
      visitorToken?: string;
      city?: string | null;
      country?: string | null;
      latitude?: number | null;
      longitude?: number | null;
    };

    const path = sanitizeTextInput(body.path, 200) || "/";
    if (path.startsWith("/admin")) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const visitorToken = sanitizeTextInput(body.visitorToken, 80) || "anon";
    const dateKey = new Date().toISOString().slice(0, 10);
    const currentUser = await getCurrentUser();

    const lat =
      typeof body.latitude === "number" &&
      Number.isFinite(body.latitude) &&
      body.latitude >= -90 &&
      body.latitude <= 90
        ? body.latitude
        : currentUser?.latitude ?? null;
    const lng =
      typeof body.longitude === "number" &&
      Number.isFinite(body.longitude) &&
      body.longitude >= -180 &&
      body.longitude <= 180
        ? body.longitude
        : currentUser?.longitude ?? null;

    await prisma.siteVisit.create({
      data: {
        dateKey,
        path,
        visitorToken,
        userId: currentUser?.id ?? null,
        city: sanitizeTextInput(body.city, 100) || currentUser?.city || null,
        country:
          sanitizeTextInput(body.country, 100) || currentUser?.country || null,
        latitude: lat,
        longitude: lng,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
