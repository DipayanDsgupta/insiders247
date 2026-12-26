import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const USER_COOKIE_NAME = "insiders_user_session";
export const ADMIN_COOKIE_NAME = "insiders_admin_session";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days
const EPHEMERAL_RUNTIME_SECRET = crypto.randomBytes(32).toString("hex");

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    // Ephemeral CSPRNG secret avoids predictable static secrets if env is unconfigured
    return EPHEMERAL_RUNTIME_SECRET;
  }
  return "insiders247-local-dev-secret-change-in-production";
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, keyHex] = parts;
    if (!salt || !keyHex || keyHex.length !== 128) return false;
    const derived = crypto.scryptSync(pin, salt, 64);
    const expected = Buffer.from(keyHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashResetCode(code: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(code.trim())
    .digest("hex");
}

interface SessionPayload {
  sub: string;
  role: "user" | "admin";
  ver?: number;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  expectedRole: "user" | "admin"
): SessionPayload | null {
  if (!token || token.length > 2048) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (
      parsed.role !== expectedRole ||
      typeof parsed.sub !== "string" ||
      !parsed.sub ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isSecureRequest(request?: NextRequest): boolean {
  if (!request) return false;
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  return request.nextUrl.protocol === "https:";
}

export function setSessionCookie(
  response: NextResponse,
  cookieName: string,
  token: string,
  request?: NextRequest
) {
  response.cookies.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(
  response: NextResponse,
  cookieName: string,
  request?: NextRequest
) {
  response.cookies.set(cookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
}

export interface SessionUserSummary {
  id: string;
  name: string;
  email: string;
  locationLabel: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
}

export async function getCurrentUser(): Promise<SessionUserSummary | null> {
  const store = await cookies();
  const token = store.get(USER_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token, "user");
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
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
  if (!user) return null;

  const tokenVer = typeof payload.ver === "number" ? payload.ver : 0;
  if (user.tokenVersion !== tokenVer) {
    return null;
  }

  return {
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
}

export interface AdminSessionSummary {
  id: string;
  username: string;
  email: string | null;
  isPrimary: boolean;
  isApproved: boolean;
}

export async function getCurrentAdmin(): Promise<AdminSessionSummary | null> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token, "admin");
  if (!payload) return null;

  try {
    const admin = await prisma.adminCredential.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        email: true,
        isPrimary: true,
        isApproved: true,
        tokenVersion: true,
      },
    });
    if (!admin || !admin.isApproved) return null;
    const tokenVer = typeof payload.ver === "number" ? payload.ver : 0;
    if (admin.tokenVersion !== tokenVer) return null;
    return {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      isPrimary: admin.isPrimary,
      isApproved: admin.isApproved,
    };
  } catch {
    return null;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  return (await getCurrentAdmin()) !== null;
}

export async function requireAdminApi(): Promise<NextResponse | null> {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json(
      { error: "Admin authentication required." },
      { status: 401 }
    );
  }
  return null;
}

export async function requirePrimaryAdminApi(): Promise<{
  admin: AdminSessionSummary | null;
  errorResponse: NextResponse | null;
}> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: "Admin authentication required." },
        { status: 401 }
      ),
    };
  }
  if (!admin.isPrimary) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: "Only the Primary Admin can perform this action." },
        { status: 403 }
      ),
    };
  }
  return { admin, errorResponse: null };
}
