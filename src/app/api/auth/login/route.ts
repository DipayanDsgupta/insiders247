import { NextRequest, NextResponse } from "next/server";
import {
  setSessionCookie,
  signSessionToken,
  USER_COOKIE_NAME,
  verifyPin,
} from "@/lib/auth";
import { reverseGeocodeCoords } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import {
  checkAccountLockout,
  checkRateLimit,
  clearFailedAttempts,
  getClientIp,
  rateLimitExceededResponse,
  recordFailedAttempt,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const ip = getClientIp(request);
  const ipRate = checkRateLimit("user-login-ip", ip, 25, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many login attempts from your network."
    );
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      pin?: string;
      latitude?: number | null;
      longitude?: number | null;
      city?: string | null;
      region?: string | null;
      country?: string | null;
      locationLabel?: string | null;
    };

    const email = (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();
    const pin = sanitizeTextInput(body.pin, 12) ?? "";

    if (!email || !pin) {
      return NextResponse.json(
        { error: "Email and PIN are required." },
        { status: 400 }
      );
    }

    const lockoutKey = `${ip}:${email}`;
    const lockout = checkAccountLockout("user-login", lockoutKey);
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: `Too many incorrect PIN attempts. Account sign-in paused for ${lockout.retryAfterSeconds}s.`,
          retryAfterSeconds: lockout.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(lockout.retryAfterSeconds) },
        }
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
            "Location permission is mandatory for every login session. Please allow OS/browser location access.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPin(pin, user.pinHash)) {
      const fail = recordFailedAttempt(
        "user-login",
        lockoutKey,
        5,
        15 * 60 * 1000
      );
      if (fail.lockedNow) {
        return NextResponse.json(
          {
            error: `Too many incorrect PIN attempts. Sign-in locked for ${fail.retryAfterSeconds}s.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(fail.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid email or PIN." },
        { status: 401 }
      );
    }

    clearFailedAttempts("user-login", lockoutKey);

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

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        latitude: lat,
        longitude: lng,
        city: city ?? user.city,
        region: region ?? user.region,
        country: country ?? user.country,
        locationLabel: locationLabel ?? user.locationLabel,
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
        path: "/login",
        visitorToken: `user:${updatedUser.id}`,
        userId: updatedUser.id,
        city: updatedUser.city,
        country: updatedUser.country,
        latitude: updatedUser.latitude,
        longitude: updatedUser.longitude,
      },
    });

    const token = signSessionToken({
      sub: updatedUser.id,
      role: "user",
      ver: updatedUser.tokenVersion,
    });
    const safeUser = {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      locationLabel: updatedUser.locationLabel,
      city: updatedUser.city,
      region: updatedUser.region,
      country: updatedUser.country,
      latitude: updatedUser.latitude,
      longitude: updatedUser.longitude,
    };
    const response = NextResponse.json({ user: safeUser });
    setSessionCookie(response, USER_COOKIE_NAME, token, request);
    return response;
  } catch {
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
