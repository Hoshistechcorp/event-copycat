import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/money";

describe("formatMoney", () => {
  it("shows a sponsorship amount in its own currency without converting it", () => {
    expect(formatMoney(5000, "USD").replace(/[^\d]/g, "")).toBe("5000");
    expect(formatMoney(5000, "EUR")).toContain("€");
  });
});
