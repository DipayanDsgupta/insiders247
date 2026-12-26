import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  hashPin,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";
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
  const ipRate = checkRateLimit("admin-bootstrap-ip", ip, 10, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many setup attempts from this IP."
    );
  }

  try {
    const existingCount = await prisma.adminCredential.count();
    if (existingCount > 0) {
      return NextResponse.json(
        {
          error:
            "Primary Admin already exists. Additional admins cannot register unless allowed by the Primary Admin inside the Admin Portal.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      username?: string;
      email?: string;
      password?: string;
    };

    const username = (sanitizeTextInput(body.username, 60) ?? "").toLowerCase();
    const email = (sanitizeTextInput(body.email, 160) ?? "").toLowerCase();
    const password = sanitizeTextInput(body.password, 128) ?? "";

    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–40 characters (letters, numbers, dot, underscore, or hyphen).",
        },
        { status: 400 }
      );
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "A valid recovery email address is required." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Admin password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const countNow = await tx.adminCredential.count();
      if (countNow > 0) {
        return null;
      }
      return tx.adminCredential.create({
        data: {
          username,
          email,
          passwordHash: hashPin(password),
          isPrimary: true,
          isApproved: true,
          tokenVersion: 0,
        },
      });
    });

    if (!created) {
      return NextResponse.json(
        { error: "Primary Admin already initialized." },
        { status: 403 }
      );
    }

    const token = signSessionToken({
      sub: created.id,
      role: "admin",
      ver: created.tokenVersion,
    });
    const response = NextResponse.json(
      { ok: true, username: created.username, isPrimary: true },
      { status: 201 }
    );
    setSessionCookie(response, ADMIN_COOKIE_NAME, token, request);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to initialize Primary Admin." },
      { status: 500 }
    );
  }
}
