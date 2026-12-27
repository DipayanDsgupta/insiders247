import { NextRequest, NextResponse } from "next/server";
import {
  hashPin,
  setSessionCookie,
  signSessionToken,
  USER_COOKIE_NAME,
} from "@/lib/auth";
import { reverseGeocodeCoords } from "@/lib/geo";
import { buildWelcomeEmail } from "@/lib/email-templates";
import { sendSecurityEmail } from "@/lib/mailer";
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

  const ip = getClientIp(request);
  const ipRate = checkRateLimit("user-signup-ip", ip, 10, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many sign-up attempts from your network."
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      pin?: string;
      latitude?: number | null;
      longitude?: number | null;
      city?: string | null;
      region?: string | null;
      country?: string | null;
      locationLabel?: string | null;
    };

    const name = sanitizeTextInput(body.name, 80) ?? "";
    const email = (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();
    const pin = sanitizeTextInput(body.pin, 12) ?? "";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (!/^\d{4,6}$/.test(pin)) {
      return NextResponse.json(
        { error: "PIN must be 4 to 6 digits." },
        { status: 400 }
      );
    }

    const lat = Number(body.latitude);
    const lng = Number(body.longitude);
    if (
      body.latitude === null ||
      body.latitude === undefined ||
      body.longitude === null ||
      body.longitude === undefined ||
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
            "Location permission is mandatory to create an account. Please allow OS/browser location access.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Please sign in with your PIN or use Forgot PIN.",
        },
        { status: 409 }
      );
    }

    let city = sanitizeTextInput(body.city, 100);
    let region = sanitizeTextInput(body.region, 100);
    let country = sanitizeTextInput(body.country, 100);
    let locationLabel = sanitizeTextInput(body.locationLabel, 140);

    if (!country || !locationLabel) {
      const geo = await reverseGeocodeCoords(lat, lng);
      city = city ?? geo.city;
      region = region ?? geo.region;
      country = country ?? geo.country;
      locationLabel = locationLabel ?? geo.locationLabel;
    }

    if (!locationLabel && (city || country)) {
      locationLabel = [city, region, country].filter(Boolean).join(", ");
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        pinHash: hashPin(pin),
        latitude: lat,
        longitude: lng,
        city,
        region,
        country,
        locationLabel,
      },
      select: {
        id: true,
        name: true,
        email: true,
        tokenVersion: true,
        locationLabel: true,
        city: true,
        region: true,
        country: true,
        latitude: true,
        longitude: true,
      },
    });

    await prisma.siteVisit.create({
      data: {
        dateKey: new Date().toISOString().slice(0, 10),
        path: "/signup",
        visitorToken: `user:${user.id}`,
        userId: user.id,
        city: user.city,
        country: user.country,
        latitude: user.latitude,
        longitude: user.longitude,
      },
    });

    const token = signSessionToken({
      sub: user.id,
      role: "user",
      ver: user.tokenVersion,
    });
    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      locationLabel: user.locationLabel,
      city: user.city,
      region: user.region,
      country: user.country,
      latitude: user.latitude,
      longitude: user.longitude,
    };
    const response = NextResponse.json({ user: safeUser }, { status: 201 });
    setSessionCookie(response, USER_COOKIE_NAME, token, request);

    const welcomeTpl = buildWelcomeEmail({
      name: user.name,
      email: user.email,
      locationLabel: user.locationLabel,
    });
    void sendSecurityEmail({
      to: user.email,
      ...welcomeTpl,
    }).catch(() => {});

    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to create account." },
      { status: 500 }
    );
  }
}
