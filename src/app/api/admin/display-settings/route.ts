import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { normalizeAppliesDisplayConfig } from "@/lib/display-counts";
import { prisma } from "@/lib/prisma";
import { getAppliesDisplayConfig } from "@/lib/queries";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;
  const displayConfig = await getAppliesDisplayConfig();
  return NextResponse.json({ displayConfig });
}

export async function PATCH(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = (await request.json()) as {
      mode?: string;
      syntheticMax?: number;
    };

    const next = normalizeAppliesDisplayConfig(body.mode, body.syntheticMax);

    await prisma.syncConfig.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        appliesDisplayMode: next.mode,
        appliesSyntheticMax: next.syntheticMax,
      },
      update: {
        appliesDisplayMode: next.mode,
        appliesSyntheticMax: next.syntheticMax,
      },
    });

    revalidatePath("/");
    revalidatePath("/jobs");
    revalidatePath("/vision");
    revalidatePath("/admin");

    return NextResponse.json({
      ok: true,
      displayConfig: next,
      message:
        next.mode === "synthetic"
          ? `Public apply counts set to Synthetic + Real (0–${next.syntheticMax} per job).`
          : "Public apply counts switched back to strictly Real DB Data.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to save apply count display settings." },
      { status: 500 }
    );
  }
}
