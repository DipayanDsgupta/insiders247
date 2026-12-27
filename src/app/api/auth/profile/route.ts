import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getCurrentUser,
  hashPin,
  setSessionCookie,
  signSessionToken,
  USER_COOKIE_NAME,
} from "@/lib/auth";
import { reverseGeocodeCoords } from "@/lib/geo";
import { buildSecurityUpdateEmail } from "@/lib/email-templates";
import { sendSecurityEmail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  sanitizeTextInput,
  verifySameOrigin,
} from "@/lib/security";

export async function PATCH(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(
    "profile-update",
    `${getClientIp(request)}:${user.id}`,
    25,
    15 * 60 * 1000
  );
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "Too many profile update requests.");
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      newPin?: string;
      latitude?: number | null;
      longitude?: number | null;
      city?: string | null;
      region?: string | null;
      country?: string | null;
      locationLabel?: string | null;
    };

    const name =
      body.name !== undefined ? sanitizeTextInput(body.name, 80) : undefined;
    if (body.name !== undefined && (!name || name.length < 2)) {
      return NextResponse.json(
        { error: "Name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const cleanNewPin =
      body.newPin !== undefined ? sanitizeTextInput(body.newPin, 12) : null;
    const isChangingPin = Boolean(cleanNewPin);
    if (body.newPin !== undefined && body.newPin.trim() !== "") {
      if (!cleanNewPin || !/^\d{4,6}$/.test(cleanNewPin)) {
        return NextResponse.json(
          { error: "PIN must be 4 to 6 digits." },
          { status: 400 }
        );
      }
    }

    let lat = user.latitude;
    let lng = user.longitude;
    if (
      typeof body.latitude === "number" &&
      typeof body.longitude === "number" &&
      Number.isFinite(body.latitude) &&
      Number.isFinite(body.longitude) &&
      body.latitude >= -90 &&
      body.latitude <= 90 &&
      body.longitude >= -180 &&
      body.longitude <= 180
    ) {
      lat = body.latitude;
      lng = body.longitude;
    }

    let city =
      body.city !== undefined ? sanitizeTextInput(body.city, 100) : user.city;
    let region =
      body.region !== undefined
        ? sanitizeTextInput(body.region, 100)
        : user.region;
    let country =
      body.country !== undefined
        ? sanitizeTextInput(body.country, 100)
        : user.country;
    let locationLabel =
      body.locationLabel !== undefined
        ? sanitizeTextInput(body.locationLabel, 140)
        : user.locationLabel;

    if (lat !== null && lng !== null && (!country || !locationLabel)) {
      const geo = await reverseGeocodeCoords(lat, lng);
      city = city ?? geo.city;
      region = region ?? geo.region;
      country = country ?? geo.country;
      locationLabel = locationLabel ?? geo.locationLabel;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(name ? { name } : {}),
        ...(isChangingPin && cleanNewPin
          ? {
              pinHash: hashPin(cleanNewPin),
              tokenVersion: { increment: 1 },
            }
          : {}),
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

    const safeUser = {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      locationLabel: updated.locationLabel,
      city: updated.city,
      region: updated.region,
      country: updated.country,
      latitude: updated.latitude,
      longitude: updated.longitude,
    };

    const response = NextResponse.json({ user: safeUser });
    if (isChangingPin) {
      const newToken = signSessionToken({
        sub: updated.id,
        role: "user",
        ver: updated.tokenVersion,
      });
      setSessionCookie(response, USER_COOKIE_NAME, newToken, request);
    }

    if (isChangingPin || Boolean(name && name !== user.name)) {
      const changeSummary =
        isChangingPin && name && name !== user.name
          ? "Your profile name and sign-in PIN were updated."
          : isChangingPin
            ? "Your account sign-in PIN was changed from Settings."
            : `Your profile display name was updated to "${updated.name}".`;

      const tpl = buildSecurityUpdateEmail({
        recipientName: updated.name,
        subjectTitle: isChangingPin ? "Account PIN Updated" : "Profile Updated",
        heading: isChangingPin
          ? "Your Account PIN Was Changed"
          : "Your Profile Was Updated",
        summary: changeSummary,
        detailLines: isChangingPin
          ? ["All older active sessions have been signed out automatically."]
          : undefined,
        ctaLabel: "View Profile Settings",
        ctaUrl: "https://insiders247.com/settings",
      });
      void sendSecurityEmail({
        to: updated.email,
        ...tpl,
      }).catch(() => {});
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.$transaction([
    prisma.jobApplication.deleteMany({
      where: { OR: [{ userId: user.id }, { applicantEmail: user.email }] },
    }),
    prisma.siteVisit.deleteMany({ where: { userId: user.id } }),
    prisma.user.delete({ where: { id: user.id } }),
  ]);

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, USER_COOKIE_NAME, request);
  return response;
}
