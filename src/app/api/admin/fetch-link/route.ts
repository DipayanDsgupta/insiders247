import { NextRequest, NextResponse } from "next/server";
import {
  extractFromRawText,
  extractJobFromReferralUrl,
  isSafePublicUrl,
} from "@/lib/link-extractor";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      url?: string;
      rawText?: string;
    };

    const url = body.url?.trim() ?? "";
    const rawText = body.rawText?.trim() ?? "";

    if (!url && !rawText) {
      return NextResponse.json(
        { error: "Please provide a referral URL or job text to extract." },
        { status: 400 }
      );
    }

    if (url && !isSafePublicUrl(url)) {
      return NextResponse.json(
        { error: "Please enter a valid public http:// or https:// referral URL." },
        { status: 400 }
      );
    }

    const draft = rawText
      ? extractFromRawText(rawText, url || "https://example.com")
      : await extractJobFromReferralUrl(url);

    // Match against existing companies by slug, name, or website domain
    const companies = await prisma.company.findMany({
      select: { id: true, name: true, slug: true, website: true },
    });

    const candidateSlug = slugify(draft.companyName);
    let draftHost = "";
    try {
      draftHost = new URL(draft.companyWebsite || url).hostname.replace(/^www\./, "");
    } catch {
      draftHost = "";
    }

    const matched = companies.find((c) => {
      if (c.slug === candidateSlug) return true;
      if (c.name.toLowerCase() === draft.companyName.toLowerCase()) return true;
      if (draftHost && c.website) {
        try {
          const cHost = new URL(c.website).hostname.replace(/^www\./, "");
          return cHost === draftHost;
        } catch {
          return false;
        }
      }
      return false;
    });

    return NextResponse.json({
      draft,
      matchedCompanyId: matched?.id ?? null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to extract link details.",
      },
      { status: 500 }
    );
  }
}
