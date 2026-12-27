import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

interface RateEntry {
  timestamps: number[];
  lastSeen: number;
}

interface LockoutEntry {
  failures: number;
  lockedUntil: number;
  lastAttempt: number;
}

const MAX_STORE_SIZE = 10000;
const rateLimitStore = new Map<string, RateEntry>();
const lockoutStore = new Map<string, LockoutEntry>();

function pruneRateLimitStore(now: number, maxWindowMs: number) {
  if (rateLimitStore.size < MAX_STORE_SIZE) return;
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now - entry.lastSeen > maxWindowMs) {
      rateLimitStore.delete(key);
    }
  }
  if (rateLimitStore.size >= MAX_STORE_SIZE) {
    const excess = rateLimitStore.size - MAX_STORE_SIZE + 500;
    let removed = 0;
    for (const key of rateLimitStore.keys()) {
      rateLimitStore.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function pruneLockoutStore(now: number) {
  if (lockoutStore.size < MAX_STORE_SIZE) return;
  for (const [key, entry] of lockoutStore.entries()) {
    if (entry.lockedUntil < now && now - entry.lastAttempt > 60 * 60 * 1000) {
      lockoutStore.delete(key);
    }
  }
}

export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp.slice(0, 64);

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  return "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  bucket: string,
  identifier: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  pruneRateLimitStore(now, windowMs);

  const key = `${bucket}:${identifier}`;
  const cutoff = now - windowMs;
  const existing = rateLimitStore.get(key);
  const active = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    rateLimitStore.set(key, { timestamps: active, lastSeen: now });
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  active.push(now);
  rateLimitStore.set(key, { timestamps: active, lastSeen: now });
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - active.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitExceededResponse(
  result: RateLimitResult,
  message = "Too many requests. Please slow down and try again shortly."
): NextResponse {
  return NextResponse.json(
    {
      error: `${message} Try again in ${result.retryAfterSeconds}s.`,
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}

export function checkAccountLockout(
  scope: string,
  key: string
): { locked: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = lockoutStore.get(`${scope}:${key}`);
  if (!entry) return { locked: false, retryAfterSeconds: 0 };

  if (entry.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((entry.lockedUntil - now) / 1000)
      ),
    };
  }

  // Reset expired lockout window cleanly
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    lockoutStore.delete(`${scope}:${key}`);
  }
  return { locked: false, retryAfterSeconds: 0 };
}

export function recordFailedAttempt(
  scope: string,
  key: string,
  maxFailures = 5,
  lockoutDurationMs = 15 * 60 * 1000
): { lockedNow: boolean; failures: number; retryAfterSeconds: number } {
  const now = Date.now();
  pruneLockoutStore(now);

  const fullKey = `${scope}:${key}`;
  const current = lockoutStore.get(fullKey);
  const withinWindow =
    current && now - current.lastAttempt <= 30 * 60 * 1000 ? current : null;

  const failures = (withinWindow?.failures ?? 0) + 1;
  const lockedUntil = failures >= maxFailures ? now + lockoutDurationMs : 0;

  lockoutStore.set(fullKey, {
    failures,
    lockedUntil,
    lastAttempt: now,
  });

  return {
    lockedNow: lockedUntil > now,
    failures,
    retryAfterSeconds:
      lockedUntil > now ? Math.ceil(lockoutDurationMs / 1000) : 0,
  };
}

export function clearFailedAttempts(scope: string, key: string) {
  lockoutStore.delete(`${scope}:${key}`);
}

export function safeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a, "utf8").digest();
  const digestB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function verifySameOrigin(
  request: NextRequest,
  options?: { allowChromeExtension?: boolean }
): NextResponse | null {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    // Non-browser API clients (curl, server-to-server) or same-origin tools
    return null;
  }

  if (
    options?.allowChromeExtension &&
    /^chrome-extension:\/\/[a-p]{32}$/i.test(originHeader.trim())
  ) {
    return null;
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const expectedHost = (forwardedHost || request.headers.get("host") || "").toLowerCase();

  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    if (!expectedHost || originHost !== expectedHost) {
      return NextResponse.json(
        { error: "Cross-origin request blocked." },
        { status: 403 }
      );
    }
    return null;
  } catch {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeTextInput(
  value: unknown,
  maxLength = 200
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}
