import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { APP_VERSION } from "@/lib/constants";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [jobCount, companyCount] = await Promise.all([
      prisma.job.count({ where: { isActive: true } }),
      prisma.company.count(),
    ]);
    return NextResponse.json({
      ok: true,
      status: "healthy",
      version: APP_VERSION,
      database: "connected",
      stats: { activeJobs: jobCount, companies: companyCount },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        status: "unhealthy",
        version: APP_VERSION,
        error: error instanceof Error ? error.message : "Database check failed",
      },
      { status: 500 }
    );
  }
}
