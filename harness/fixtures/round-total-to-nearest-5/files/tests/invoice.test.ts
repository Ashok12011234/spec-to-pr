import { describe, expect, it } from "vitest";
import {
  INVOICE,
  ROUNDING_INCREMENT_CENTS,
  formatUsd,
  lineTotalCents,
  roundToNearest5Cents,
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

describe("roundToNearest5Cents", () => {
  it("rounds a 3-remainder up to the next boundary", () => {
    // Acceptance criterion: 182958 -> 182960.
    expect(roundToNearest5Cents(182_958)).toBe(182_960);
  });

  it("rounds a 2-remainder down to the previous boundary", () => {
    // Acceptance criterion: 182952 -> 182950.
    expect(roundToNearest5Cents(182_952)).toBe(182_950);
  });

  it("leaves an amount already on a boundary untouched", () => {
    // Acceptance criterion: 182955 -> 182955.
    expect(roundToNearest5Cents(182_955)).toBe(182_955);
  });

  it("rounds the halfway remainder up", () => {
    // Acceptance criterion: 3 -> 5.
    expect(roundToNearest5Cents(3)).toBe(5);
  });

  it("leaves zero at zero", () => {
    expect(roundToNearest5Cents(0)).toBe(0);
  });

  it("uses a 5-cent increment", () => {
    expect(ROUNDING_INCREMENT_CENTS).toBe(5);
  });
});

describe("totalCents", () => {
  it("rounds the demo invoice total to a 5-cent boundary", () => {
    expect(totalCents(INVOICE)).toBe(168_625);
    expect(totalCents(INVOICE) % ROUNDING_INCREMENT_CENTS).toBe(0);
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
