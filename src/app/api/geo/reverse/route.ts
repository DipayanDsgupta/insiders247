import { NextRequest, NextResponse } from "next/server";
import { reverseGeocodeCoords } from "@/lib/geo";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const rate = checkRateLimit("geo-reverse", getClientIp(request), 30, 60 * 1000);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "Too many location lookup requests.");
  }

  try {
    const body = (await request.json()) as {
      latitude?: number;
      longitude?: number;
    };

    const lat = Number(body.latitude);
    const lng = Number(body.longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { error: "Valid latitude and longitude are required." },
        { status: 400 }
      );
    }

    const resolved = await reverseGeocodeCoords(lat, lng);
    return NextResponse.json(resolved);
  } catch {
    return NextResponse.json(
      { error: "Failed to resolve location." },
      { status: 500 }
    );
  }
}
