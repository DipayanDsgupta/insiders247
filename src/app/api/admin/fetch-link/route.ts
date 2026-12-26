import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { findDuplicatePublishedJob } from "@/lib/duplicate-check";
import {
  extractFromRawText,
  extractJobFromReferralUrl,
  isSafePublicUrl,
} from "@/lib/link-extractor";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  verifySameOrigin,
} from "@/lib/security";
import { slugify } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const denied = await requireAdminApi();
  if (denied) return denied;

  const rate = checkRateLimit("admin-fetch-link", getClientIp(request), 30, 60 * 1000);
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate, "Too many extraction requests.");
  }

  try {
    const body = (await request.json()) as {
      url?: string;
      rawText?: string;
    };

    const url = body.url?.trim().slice(0, 2048) ?? "";
    const rawText = body.rawText?.trim() ?? "";

    if (rawText.length > 1_500_000) {
      return NextResponse.json(
        { error: "Pasted text/HTML is too large (max 1.5 MB)." },
        { status: 413 }
      );
    }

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
      ? extractFromRawText(rawText, url)
      : await extractJobFromReferralUrl(url);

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

    const duplicateJob = await findDuplicatePublishedJob({
      referralUrl: draft.referralUrl,
      sourceUrl: draft.sourceUrl,
      externalId: draft.externalId,
      companyId: matched?.id ?? null,
      title: draft.title,
    });

    return NextResponse.json({
      draft,
      matchedCompanyId: matched?.id ?? null,
      duplicateJob,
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
