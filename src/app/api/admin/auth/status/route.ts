import { NextResponse } from "next/server";
import { getEmailConfigStatus } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [adminCount, syncConfig, emailStatus] = await Promise.all([
    prisma.adminCredential.count(),
    prisma.syncConfig.findUnique({
      where: { id: "default" },
      select: { allowAdminRegistration: true },
    }),
    getEmailConfigStatus(),
  ]);

  return NextResponse.json({
    hasPrimaryAdmin: adminCount > 0,
    allowAdminRegistration: Boolean(syncConfig?.allowAdminRegistration),
    emailStatus,
  });
}
