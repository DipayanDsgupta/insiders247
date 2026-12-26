import { prisma } from "@/lib/prisma";

export interface DailyVisitPoint {
  dateKey: string;
  label: string;
  visits: number;
  uniqueVisitors: number;
  applications: number;
}

export interface LocationHeatBucket {
  key: string;
  country: string;
  city: string | null;
  usersCount: number;
  applicationsCount: number;
  visitsCount: number;
  totalIntensity: number;
  latitude: number | null;
  longitude: number | null;
}

export interface AnalyticsPayload {
  summary: {
    totalVisits: number;
    todayVisits: number;
    uniqueVisitorsToday: number;
    registeredUsers: number;
    totalApplications: number;
    guestApplications: number;
  };
  dailySeries: DailyVisitPoint[];
  locationHeatmap: LocationHeatBucket[];
  users: Array<{
    id: string;
    name: string;
    email: string;
    locationLabel: string | null;
    country: string | null;
    city: string | null;
    createdAt: string;
    applicationsCount: number;
  }>;
  recentApplications: Array<{
    id: string;
    applicantName: string;
    applicantEmail: string;
    isGuest: boolean;
    locationLabel: string | null;
    createdAt: string;
    jobTitle: string;
    jobSlug: string;
    companyName: string;
  }>;
}

export async function buildAnalyticsPayload(): Promise<AnalyticsPayload> {
  const days = 14;
  const dateKeys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    dateKeys.push(d.toISOString().slice(0, 10));
  }
  const todayKey = dateKeys[dateKeys.length - 1];

  const [
    totalVisits,
    visitsRecent,
    totalApplications,
    guestApplications,
    usersRaw,
    allAppsForHeat,
    recentAppsRaw,
  ] = await Promise.all([
    prisma.siteVisit.count(),
    prisma.siteVisit.findMany({
      where: { dateKey: { in: dateKeys } },
      select: {
        dateKey: true,
        visitorToken: true,
        country: true,
        city: true,
        latitude: true,
        longitude: true,
      },
    }),
    prisma.jobApplication.count(),
    prisma.jobApplication.count({ where: { isGuest: true } }),
    prisma.user.findMany({
      include: { _count: { select: { applications: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.jobApplication.findMany({
      select: {
        createdAt: true,
        country: true,
        city: true,
        latitude: true,
        longitude: true,
      },
    }),
    prisma.jobApplication.findMany({
      include: {
        job: {
          select: {
            title: true,
            slug: true,
            company: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const dailyMap = new Map<
    string,
    { visits: number; visitors: Set<string>; applications: number }
  >();
  for (const key of dateKeys) {
    dailyMap.set(key, { visits: 0, visitors: new Set(), applications: 0 });
  }
  for (const v of visitsRecent) {
    const bucket = dailyMap.get(v.dateKey);
    if (bucket) {
      bucket.visits += 1;
      bucket.visitors.add(v.visitorToken);
    }
  }
  for (const app of allAppsForHeat) {
    const key = app.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) bucket.applications += 1;
  }

  const dailySeries: DailyVisitPoint[] = dateKeys.map((key) => {
    const bucket = dailyMap.get(key)!;
    return {
      dateKey: key,
      label: key.slice(5),
      visits: bucket.visits,
      uniqueVisitors: bucket.visitors.size,
      applications: bucket.applications,
    };
  });

  const todayBucket = dailyMap.get(todayKey);

  const heatMap = new Map<string, LocationHeatBucket>();

  function touchHeat(
    country: string | null,
    city: string | null,
    lat: number | null,
    lng: number | null,
    field: "usersCount" | "applicationsCount" | "visitsCount"
  ) {
    const cName = country?.trim() || "Unknown";
    const cityName = city?.trim() || null;
    if (cName === "Unknown" && lat === null) return;
    const key = `${cName}|${cityName ?? ""}`;
    let entry = heatMap.get(key);
    if (!entry) {
      entry = {
        key,
        country: cName,
        city: cityName,
        usersCount: 0,
        applicationsCount: 0,
        visitsCount: 0,
        totalIntensity: 0,
        latitude: lat,
        longitude: lng,
      };
      heatMap.set(key, entry);
    }
    entry[field] += 1;
    entry.totalIntensity += field === "visitsCount" ? 1 : 2;
    if (entry.latitude === null && lat !== null) entry.latitude = lat;
    if (entry.longitude === null && lng !== null) entry.longitude = lng;
  }

  for (const u of usersRaw) {
    touchHeat(u.country, u.city, u.latitude, u.longitude, "usersCount");
  }
  for (const a of allAppsForHeat) {
    touchHeat(a.country, a.city, a.latitude, a.longitude, "applicationsCount");
  }
  for (const v of visitsRecent) {
    touchHeat(v.country, v.city, v.latitude, v.longitude, "visitsCount");
  }

  const locationHeatmap = Array.from(heatMap.values()).sort(
    (a, b) => b.totalIntensity - a.totalIntensity
  );

  return {
    summary: {
      totalVisits,
      todayVisits: todayBucket?.visits ?? 0,
      uniqueVisitorsToday: todayBucket?.visitors.size ?? 0,
      registeredUsers: usersRaw.length,
      totalApplications,
      guestApplications,
    },
    dailySeries,
    locationHeatmap,
    users: usersRaw.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      locationLabel: u.locationLabel,
      country: u.country,
      city: u.city,
      createdAt: u.createdAt.toISOString(),
      applicationsCount: u._count.applications,
    })),
    recentApplications: recentAppsRaw.map((a) => ({
      id: a.id,
      applicantName: a.applicantName,
      applicantEmail: a.applicantEmail,
      isGuest: a.isGuest,
      locationLabel: a.locationLabel,
      createdAt: a.createdAt.toISOString(),
      jobTitle: a.job.title,
      jobSlug: a.job.slug,
      companyName: a.job.company.name,
    })),
  };
}
