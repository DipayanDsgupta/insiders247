import { NextRequest, NextResponse } from "next/server";
import { hashPin } from "@/lib/auth";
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
  const ipRate = checkRateLimit("admin-register-ip", ip, 8, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return rateLimitExceededResponse(
      ipRate,
      "Too many admin registration attempts from this IP."
    );
  }

  try {
    const adminCount = await prisma.adminCredential.count();
    if (adminCount === 0) {
      return NextResponse.json(
        { error: "No Primary Admin exists yet. Use initial Admin Setup first." },
        { status: 400 }
      );
    }

    const syncConfig = await prisma.syncConfig.findUnique({
      where: { id: "default" },
      select: { allowAdminRegistration: true },
    });

    if (!syncConfig?.allowAdminRegistration) {
      return NextResponse.json(
        {
          error:
            "Admin registration is disabled. Only the Primary Admin can allow new admin registrations from their Admin Portal.",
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
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const duplicate = await prisma.adminCredential.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "An admin account with this username or email already exists." },
        { status: 409 }
      );
    }

    await prisma.adminCredential.create({
      data: {
        username,
        email,
        passwordHash: hashPin(password),
        isPrimary: false,
        isApproved: false,
        tokenVersion: 0,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        pendingApproval: true,
        message:
          "Admin registration submitted. The Primary Admin must approve your account in the Admin Portal before you can sign in.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to register admin account." },
      { status: 500 }
    );
  }
}
