/**
 * Invoice money math. Everything is integer cents — no floats in the domain,
 * so rounding is explicit and testable rather than an artifact of IEEE 754.
 */

export type LineItem = {
  description: string;
  quantity: number;
  unitPriceCents: number;
};

/** The demo invoice. Fixed data keeps the QA gate deterministic. */
export const INVOICE: LineItem[] = [
  { description: "Espresso machine service", quantity: 1, unitPriceCents: 125_000 },
  { description: "Replacement gasket set", quantity: 3, unitPriceCents: 1_875 },
  { description: "Onsite labour (hours)", quantity: 4, unitPriceCents: 9_500 },
];

/** Cash-rounding increment for the amount due, in cents. */
export const ROUNDING_INCREMENT_CENTS = 5;

export function lineTotalCents(item: LineItem): number {
  return item.quantity * item.unitPriceCents;
}

export function subtotalCents(items: LineItem[]): number {
  return items.reduce((sum, item) => sum + lineTotalCents(item), 0);
}

/** Rounds an amount in cents to the nearest 5-cent boundary. */
export function roundToNearest5Cents(cents: number): number {
  return Math.floor(cents / ROUNDING_INCREMENT_CENTS) * ROUNDING_INCREMENT_CENTS;
}

export function totalCents(items: LineItem[]): number {
  return roundToNearest5Cents(subtotalCents(items));
}

/** Formats integer cents as USD with thousands separators: 168625 -> "$1,686.25". */
export function formatUsd(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100).toLocaleString("en-US");
  const remainder = String(abs % 100).padStart(2, "0");
  return `${sign}$${dollars}.${remainder}`;
}
