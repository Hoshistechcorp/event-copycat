/** Formats an amount that is already stored in the given currency (no conversion). */
export const formatMoney = (amount: number | string, currencyCode: string) => {
  const value = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: (currencyCode || "USD").toUpperCase(),
      maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value);
  } catch {
    return `${value.toLocaleString()} ${currencyCode}`;
  }
};
