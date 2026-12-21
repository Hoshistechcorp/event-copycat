import { beforeEach, describe, expect, it } from "vitest";
import { isSafeReturnPath, saveReturnTo, takeReturnTo } from "@/lib/returnTo";

describe("return path after sign-in", () => {
  beforeEach(() => sessionStorage.clear());
  it("brings the visitor back to the page they wanted, once", () => {
    saveReturnTo("/dashboard?tab=wallet");
    expect(takeReturnTo()).toBe("/dashboard?tab=wallet");
    expect(takeReturnTo()).toBeNull();
  });
  it("never returns to another site or to an auth page", () => {
    expect(isSafeReturnPath("//evil.example")).toBe(false);
    expect(isSafeReturnPath("https://evil.example")).toBe(false);
    expect(isSafeReturnPath("/signin")).toBe(false);
    saveReturnTo("//evil.example");
    expect(takeReturnTo()).toBeNull();
  });
  it("forgets a saved page after 15 minutes", () => {
    saveReturnTo("/profile");
    expect(takeReturnTo(Date.now() + 16 * 60 * 1000)).toBeNull();
  });
});
