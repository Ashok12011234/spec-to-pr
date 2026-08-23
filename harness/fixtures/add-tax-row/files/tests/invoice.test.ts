import { describe, expect, it } from "vitest";
import {
  INVOICE,
  TAX_RATE,
  formatUsd,
  lineTotalCents,
  subtotalCents,
  taxCents,
  totalCents,
} from "../src/invoice.js";

describe("lineTotalCents", () => {
  it("multiplies quantity by unit price", () => {
    expect(lineTotalCents({ description: "x", quantity: 3, unitPriceCents: 1_875 })).toBe(5_625);
  });

  it("is zero for a zero quantity", () => {
    expect(lineTotalCents({ description: "x", quantity: 0, unitPriceCents: 9_500 })).toBe(0);
  });
});

describe("subtotalCents", () => {
  it("sums the demo invoice", () => {
    expect(subtotalCents(INVOICE)).toBe(168_625);
  });

  it("is zero for an empty invoice", () => {
    expect(subtotalCents([])).toBe(0);
  });
});

describe("taxCents", () => {
  it("applies 8.5% to the demo invoice subtotal", () => {
    expect(TAX_RATE).toBe(0.085);
    expect(taxCents(INVOICE)).toBe(14_333);
  });

  it("rounds to the nearest whole cent rather than truncating", () => {
    // 168625 * 0.085 = 14333.125, which must land on 14333, not 14334.
    expect(taxCents(INVOICE)).toBe(Math.round(168_625 * 0.085));
  });

  it("rounds a half-cent up", () => {
    // 1000 * 0.085 = 85 exactly; 1006 * 0.085 = 85.51 -> 86.
    expect(taxCents([{ description: "x", quantity: 1, unitPriceCents: 1_006 }])).toBe(86);
  });

  it("is zero for an empty invoice", () => {
    expect(taxCents([])).toBe(0);
  });
});

describe("totalCents", () => {
  it("is the subtotal plus tax", () => {
    expect(totalCents(INVOICE)).toBe(182_958);
    expect(totalCents(INVOICE)).toBe(subtotalCents(INVOICE) + taxCents(INVOICE));
  });

  it("is zero for an empty invoice", () => {
    expect(totalCents([])).toBe(0);
  });
});

describe("formatUsd", () => {
  it("groups thousands with commas", () => {
    expect(formatUsd(168_625)).toBe("$1,686.25");
  });

  it("formats the taxed total", () => {
    expect(formatUsd(182_958)).toBe("$1,829.58");
  });

  it("pads a single-digit cents remainder", () => {
    expect(formatUsd(1_205)).toBe("$12.05");
  });

  it("formats zero", () => {
    expect(formatUsd(0)).toBe("$0.00");
  });

  it("groups millions", () => {
    expect(formatUsd(123_456_789)).toBe("$1,234,567.89");
  });

  it("keeps the sign outside the currency symbol", () => {
    expect(formatUsd(-2_550)).toBe("-$25.50");
  });
});
