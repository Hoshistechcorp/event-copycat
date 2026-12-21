import { describe, expect, it } from "vitest";
import {
  isPayoutMethodAllowed,
  payoutOptionsFor,
  suggestedPayoutCurrency,
  validatePayoutDetails,
  type PayoutDetails,
} from "@/lib/payoutOptions";

const ids = (c: string) => payoutOptionsFor(c).map((o) => o.id);

const valid: PayoutDetails = {
  business_name: "Bloov Nights Ltd",
  business_type: "company",
  country: "US",
  city: "Austin",
  business_address: "",
  contact_email: "pay@bloovnights.com",
  registration_number: "",
  payout_method: "stripe_connect",
  payout_currency: "USD",
};

describe("payout options by region", () => {
  it("offers Stripe first to a US business", () => {
    expect(ids("US")[0]).toBe("stripe_connect");
  });

  it("offers local providers, not Stripe, to a Nigerian business", () => {
    expect(ids("NG")).toEqual(["paystack", "flutterwave"]);
    expect(isPayoutMethodAllowed("NG", "stripe_connect")).toBe(false);
  });

  it("gives every country at least one option", () => {
    expect(ids("AR").length).toBeGreaterThan(0);
    expect(ids("EG")).toContain("flutterwave");
  });

  it("suggests the local currency, or USD when unknown", () => {
    expect(suggestedPayoutCurrency("NG")).toBe("NGN");
    expect(suggestedPayoutCurrency("AR")).toBe("USD");
  });
});

describe("validatePayoutDetails", () => {
  it("accepts complete details", () => {
    expect(validatePayoutDetails(valid)).toEqual({});
  });

  it("rejects a provider that is not available in the chosen country", () => {
    expect(validatePayoutDetails({ ...valid, country: "NG" }).payout_method).toBeTruthy();
  });

  it("rejects a missing name and a bad email", () => {
    const e = validatePayoutDetails({ ...valid, business_name: " ", contact_email: "nope" });
    expect(e.business_name).toBeTruthy();
    expect(e.contact_email).toBeTruthy();
  });
});
