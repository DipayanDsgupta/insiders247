import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  buildMicro1ExtensionZip,
  resolvePortalOriginFromRequest,
} from "@/lib/chrome-extension";

export async function GET(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const portalOrigin = resolvePortalOriginFromRequest(request);
  const zipBuffer = buildMicro1ExtensionZip(portalOrigin);

  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition":
        'attachment; filename="insiders247-micro1-bulk-sync.zip"',
      "Cache-Control": "no-store",
    },
  });
}
