export interface GeoResolvedLocation {
  city: string | null;
  region: string | null;
  country: string | null;
  locationLabel: string | null;
}

export async function reverseGeocodeCoords(
  latitude: number,
  longitude: number
): Promise<GeoResolvedLocation> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("zoom", "10");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "Insiders247-JobPortal/1.0 (https://insiders247.com)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      return {
        city: null,
        region: null,
        country: null,
        locationLabel: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
      };
    }

    const data = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
        state?: string;
        country?: string;
      };
    };

    const addr = data.address;
    const city =
      addr?.city || addr?.town || addr?.village || addr?.state_district || null;
    const region = addr?.state || null;
    const country = addr?.country || null;

    const parts = [city, region, country].filter(
      (p): p is string => Boolean(p && p.trim())
    );

    return {
      city,
      region,
      country,
      locationLabel:
        parts.length > 0
          ? parts.join(", ")
          : `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
    };
  } catch {
    return {
      city: null,
      region: null,
      country: null,
      locationLabel: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
    };
  }
}
