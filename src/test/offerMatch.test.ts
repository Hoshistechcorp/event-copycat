import { describe, expect, it } from "vitest";
import { canAcceptOffer } from "@/lib/offerMatch";

describe("canAcceptOffer", () => {
  it("blocks accepting while an AI match still needs a person's review", () => {
    expect(canAcceptOffer({ review_status: "needs_review" })).toBe(false);
  });
  it("allows accepting once a person confirmed or rejected the match", () => {
    expect(canAcceptOffer({ review_status: "confirmed" })).toBe(true);
    expect(canAcceptOffer({ review_status: "rejected" })).toBe(true);
  });
  it("allows accepting an offer that has no AI match to review", () => {
    expect(canAcceptOffer(null)).toBe(true);
  });
});
