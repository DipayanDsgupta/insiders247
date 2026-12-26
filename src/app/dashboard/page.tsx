import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserDashboardClient } from "@/components/UserDashboardClient";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile, Settings & Applied History",
};

export default async function UserDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const applications = await prisma.jobApplication.findMany({
    where: {
      OR: [{ userId: user.id }, { applicantEmail: user.email }],
    },
    include: {
      job: {
        select: {
          id: true,
          slug: true,
          title: true,
          referralUrl: true,
          company: {
            select: {
              name: true,
              slug: true,
              logoUrl: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const serializedApps = applications.map((app) => ({
    id: app.id,
    createdAt: app.createdAt.toISOString(),
    locationLabel: app.locationLabel,
    job: app.job,
  }));

  return (
    <UserDashboardClient initialUser={user} applications={serializedApps} />
  );
}
