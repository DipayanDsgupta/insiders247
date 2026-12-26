import { NextResponse } from "next/server";
import { buildAnalyticsPayload } from "@/lib/analytics";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const analytics = await buildAnalyticsPayload();
  return NextResponse.json(analytics);
}
