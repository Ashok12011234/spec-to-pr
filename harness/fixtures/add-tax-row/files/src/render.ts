import {
  INVOICE,
  TAX_RATE,
  formatUsd,
  lineTotalCents,
  subtotalCents,
  taxCents,
  totalCents,
} from "./invoice.js";
import type { LineItem } from "./invoice.js";

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });

/** Renders the tax rate as a percentage with one decimal place: 0.085 -> "8.5%". */
const formatRate = (rate: number): string => `${(rate * 100).toFixed(1)}%`;

const lineRow = (item: LineItem): string => `
        <tr data-testid="line-item">
          <td>${escapeHtml(item.description)}</td>
          <td class="num" data-testid="quantity">${item.quantity}</td>
          <td class="num" data-testid="unit-price">${formatUsd(item.unitPriceCents)}</td>
          <td class="num" data-testid="line-total">${formatUsd(lineTotalCents(item))}</td>
        </tr>`;

export function renderInvoiceHtml(items: LineItem[] = INVOICE): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Invoice INV-2041</title>
    <style>
      :root { color-scheme: light dark; }
      body { font: 16px/1.5 ui-sans-serif, system-ui, sans-serif; margin: 0; padding: 2.5rem 1.25rem; }
      main { max-width: 44rem; margin: 0 auto; }
      h1 { font-size: 1.5rem; margin: 0 0 0.25rem; }
      p.meta { margin: 0 0 2rem; opacity: 0.7; }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 0.6rem 0.5rem; border-bottom: 1px solid rgb(128 128 128 / 0.3); text-align: left; }
      th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }
      tfoot td { border-bottom: none; }
      tfoot tr[data-testid="total"] td { font-weight: 700; border-top: 2px solid currentColor; }
    </style>
  </head>
  <body>
    <main>
      <h1>Invoice INV-2041</h1>
      <p class="meta">Riverside Coffee Co. &middot; due 09/15/26</p>
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th class="num">Qty</th>
            <th class="num">Unit price</th>
            <th class="num">Amount</th>
          </tr>
        </thead>
        <tbody>${items.map(lineRow).join("")}
        </tbody>
        <tfoot>
          <tr data-testid="subtotal">
            <td colspan="3">Subtotal</td>
            <td class="num" data-testid="subtotal-amount">${formatUsd(subtotalCents(items))}</td>
          </tr>
          <tr data-testid="tax">
            <td colspan="3">Sales tax (${formatRate(TAX_RATE)})</td>
            <td class="num" data-testid="tax-amount">${formatUsd(taxCents(items))}</td>
          </tr>
          <tr data-testid="total">
            <td colspan="3">Total due</td>
            <td class="num" data-testid="total-amount">${formatUsd(totalCents(items))}</td>
          </tr>
        </tfoot>
      </table>
    </main>
  </body>
</html>
`;
}
