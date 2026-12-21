export type MatchReviewStatus = "needs_review" | "confirmed" | "rejected";

export interface OfferMatch {
  id: string;
  offer_id: string;
  score: number;
  reason: string;
  review_status: MatchReviewStatus;
  reviewed_at: string | null;
  created_at: string;
}

/** An AI match is only a suggestion: the host must confirm or reject it before accepting the offer. */
export const canAcceptOffer = (match: Pick<OfferMatch, "review_status"> | null | undefined) =>
  !match || match.review_status !== "needs_review";

export const matchLabel = (score: number) =>
  score >= 75 ? "Strong fit" : score >= 50 ? "Possible fit" : "Weak fit";
