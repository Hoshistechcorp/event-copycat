// Which payout providers an event creator can choose, by the country their business is in.
// This only records the creator's choice; connecting the provider and moving money is separate.
export type PayoutMethod = "stripe_connect" | "paystack" | "flutterwave" | "wise";

export interface PayoutOption {
  id: PayoutMethod;
  label: string;
  description: string;
}

export const PAYOUT_METHODS: Record<PayoutMethod, PayoutOption> = {
  stripe_connect: {
    id: "stripe_connect",
    label: "Stripe Connect",
    description: "Payouts to your business bank account through Stripe.",
  },
  paystack: {
    id: "paystack",
    label: "Paystack",
    description: "Local bank settlement through Paystack.",
  },
  flutterwave: {
    id: "flutterwave",
    label: "Flutterwave",
    description: "Bank and mobile-money settlement through Flutterwave.",
  },
  wise: {
    id: "wise",
    label: "Wise",
    description: "International bank transfer through Wise.",
  },
};

const STRIPE_COUNTRIES = ["US", "CA", "GB", "AU", "FR", "DE", "ES", "IT", "NL", "PT", "IE", "SE", "CH", "JP", "SG", "AE"];
const PAYSTACK_COUNTRIES = ["NG", "GH", "KE", "ZA"];
const FLUTTERWAVE_COUNTRIES = ["NG", "GH", "KE", "ZA", "EG"];

/** Options for a country, recommended one first. Every country gets at least one. */
export function payoutOptionsFor(country: string): PayoutOption[] {
  const c = (country || "").toUpperCase();
  const ids: PayoutMethod[] = [];
  if (STRIPE_COUNTRIES.includes(c)) ids.push("stripe_connect");
  if (PAYSTACK_COUNTRIES.includes(c)) ids.push("paystack");
  if (FLUTTERWAVE_COUNTRIES.includes(c)) ids.push("flutterwave");
  // Wise is the fallback everywhere local African rails are not the main choice.
  if (!PAYSTACK_COUNTRIES.includes(c)) ids.push("wise");
  return ids.map((id) => PAYOUT_METHODS[id]);
}

export function isPayoutMethodAllowed(country: string, method: string): boolean {
  return payoutOptionsFor(country).some((o) => o.id === method);
}

const COUNTRY_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", JP: "JPY", AE: "AED", IN: "INR", BR: "BRL",
  ZA: "ZAR", NG: "NGN", KE: "KES", GH: "GHS",
  FR: "EUR", DE: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", PT: "EUR", IE: "EUR",
};

/** Local payout currency for a country, or USD when we do not list its currency. */
export function suggestedPayoutCurrency(country: string): string {
  return COUNTRY_CURRENCY[(country || "").toUpperCase()] ?? "USD";
}

export interface PayoutDetails {
  business_name: string;
  business_type: "individual" | "company" | "nonprofit";
  country: string;
  city: string;
  business_address: string;
  contact_email: string;
  registration_number: string;
  payout_method: string;
  payout_currency: string;
}

export type PayoutErrors = Partial<Record<keyof PayoutDetails, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns one message per invalid field; an empty object means the details can be saved. */
export function validatePayoutDetails(d: PayoutDetails): PayoutErrors {
  const errors: PayoutErrors = {};
  const name = d.business_name.trim();
  if (name.length < 2) errors.business_name = "Enter your business or legal name.";
  else if (name.length > 120) errors.business_name = "Keep the name under 120 characters.";
  if (!/^[A-Z]{2}$/.test(d.country)) errors.country = "Choose a country.";
  const email = d.contact_email.trim();
  if (!EMAIL_RE.test(email) || email.length > 255) errors.contact_email = "Enter a valid email address.";
  if (d.city.trim().length > 80) errors.city = "Keep the city under 80 characters.";
  if (d.business_address.trim().length > 240) errors.business_address = "Keep the address under 240 characters.";
  if (d.registration_number.trim().length > 60) errors.registration_number = "Keep this under 60 characters.";
  if (!errors.country && !isPayoutMethodAllowed(d.country, d.payout_method))
    errors.payout_method = "Choose a payout option available in your country.";
  if (!/^[A-Z]{3}$/.test(d.payout_currency)) errors.payout_currency = "Choose a payout currency.";
  return errors;
}
