import { describe, expect, it } from "vitest";
import {
  INVOICE,
  formatUsd,
  lineTotalCents,
  subtotalCents,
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

describe("totalCents", () => {
  it("matches the subtotal of the demo invoice", () => {
    expect(totalCents(INVOICE)).toBe(168_625);
  });
});

describe("formatUsd", () => {
  it("groups thousands with commas", () => {
    expect(formatUsd(168_625)).toBe("$1,686.25");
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
