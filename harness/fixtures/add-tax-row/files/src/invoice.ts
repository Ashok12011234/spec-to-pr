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

/** Sales tax rate applied to the invoice subtotal: 8.5%. */
export const TAX_RATE = 0.085;

export function lineTotalCents(item: LineItem): number {
  return item.quantity * item.unitPriceCents;
}

export function subtotalCents(items: LineItem[]): number {
  return items.reduce((sum, item) => sum + lineTotalCents(item), 0);
}

/** Tax on the subtotal, rounded to the nearest whole cent. */
export function taxCents(items: LineItem[]): number {
  return Math.round(subtotalCents(items) * TAX_RATE);
}

export function totalCents(items: LineItem[]): number {
  return subtotalCents(items) + taxCents(items);
}

/** Formats integer cents as USD with thousands separators: 168625 -> "$1,686.25". */
export function formatUsd(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100).toLocaleString("en-US");
  const remainder = String(abs % 100).padStart(2, "0");
  return `${sign}$${dollars}.${remainder}`;
}
