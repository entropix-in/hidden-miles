import "server-only";
import { and, eq, isNotNull, notInArray } from "drizzle-orm";
import { getDb } from "@/db";
import { testimonials } from "@/db/schema";

function requireDb() {
  const db = getDb();
  if (!db) throw new Error("The database is not configured.");
  return db;
}

/**
 * Copies the business's Google reviews into testimonials, using the Business
 * Profile API (it needs manager access to the profile and Google's API approval).
 */
const keys = ["GOOGLE_BUSINESS_CLIENT_ID", "GOOGLE_BUSINESS_CLIENT_SECRET", "GOOGLE_BUSINESS_REFRESH_TOKEN", "GOOGLE_BUSINESS_LOCATION"] as const;

export function googleReviewsConfigured() {
  return keys.every((key) => process.env[key]?.trim());
}

type GoogleReview = {
  reviewId: string;
  reviewer?: { displayName?: string; profilePhotoUrl?: string; isAnonymous?: boolean };
  starRating?: "ONE" | "TWO" | "THREE" | "FOUR" | "FIVE";
  comment?: string;
  createTime?: string;
  reviewMediaItems?: Array<{ thumbnailUrl?: string; videoUrl?: string }>;
};

const stars = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 } as const;
const httpsUrl = (value?: string) => (value?.startsWith("https://") ? value.slice(0, 1000) : "");

/** Google appends a translation to reviews in other languages; keep what the guest wrote. */
function original(comment: string) {
  const marked = comment.split("(Original)")[1];
  return (marked ?? comment.split("(Translated by Google)")[0]).trim();
}

async function accessToken() {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.GOOGLE_BUSINESS_CLIENT_ID!,
      client_secret: process.env.GOOGLE_BUSINESS_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_BUSINESS_REFRESH_TOKEN!,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Google sign-in failed (${response.status}).`);
  return ((await response.json()) as { access_token: string }).access_token;
}

async function fetchReviews() {
  const token = await accessToken();
  // "accounts/123/locations/456"
  const location = process.env.GOOGLE_BUSINESS_LOCATION!.trim();
  const reviews: GoogleReview[] = [];
  let page = "";
  do {
    const url = new URL(`https://mybusiness.googleapis.com/v4/${location}/reviews`);
    url.searchParams.set("pageSize", "50");
    if (page) url.searchParams.set("pageToken", page);
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!response.ok) throw new Error(`Google reviews request failed (${response.status}).`);
    const body = (await response.json()) as { reviews?: GoogleReview[]; nextPageToken?: string };
    reviews.push(...(body.reviews ?? []));
    page = body.nextPageToken ?? "";
  } while (page);
  return reviews;
}

export async function syncGoogleReviews() {
  if (!googleReviewsConfigured()) return { configured: false, imported: 0 };
  const db = requireDb();
  const reviews = await fetchReviews();
  const kept: string[] = [];

  for (const review of reviews) {
    const quote = original(review.comment ?? "");
    const media = (review.reviewMediaItems ?? []).flatMap((item) => {
      const url = httpsUrl(item.thumbnailUrl);
      return url ? [{ url, video: httpsUrl(item.videoUrl) || undefined }] : [];
    });
    // A bare star rating has nothing to show.
    if (!quote && !media.length) continue;
    const anonymous = review.reviewer?.isAnonymous;
    const values = {
      name: (anonymous ? "" : review.reviewer?.displayName?.slice(0, 190)) || "Google user",
      rating: review.starRating ? stars[review.starRating] : 5,
      quote,
      authorPhoto: anonymous ? null : httpsUrl(review.reviewer?.profilePhotoUrl) || null,
      media,
    };
    await db.insert(testimonials)
      .values({ ...values, externalId: review.reviewId, createdAt: review.createTime ? new Date(review.createTime) : new Date() })
      // Re-syncing refreshes the review but keeps whether an admin hid it.
      .onDuplicateKeyUpdate({ set: { ...values, richFields: null } });
    kept.push(review.reviewId);
  }

  // Reviews removed on Google leave the site too. An empty answer is not trusted enough to clear them all.
  if (kept.length) {
    await db.delete(testimonials).where(and(isNotNull(testimonials.externalId), notInArray(testimonials.externalId, kept)));
  }
  return { configured: true, imported: kept.length };
}

export async function setTestimonialHidden(id: number, hidden: boolean) {
  await requireDb().update(testimonials).set({ hidden: hidden ? 1 : 0 }).where(eq(testimonials.id, id));
}
