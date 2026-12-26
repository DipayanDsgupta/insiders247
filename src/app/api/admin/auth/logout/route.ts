import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, clearSessionCookie } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, ADMIN_COOKIE_NAME, request);
  return response;
}
