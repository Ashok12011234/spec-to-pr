# spec: add an 8.5% sales tax row to the invoice

### Task ID

add-tax-row

### Specification

Add a sales tax line to the invoice, between the subtotal and the total.

### Acceptance criteria

- `TAX_RATE` is exported and equals 0.085
- `taxCents(INVOICE)` returns 14333 (rounded to the nearest cent, not truncated)
- `totalCents(INVOICE)` returns 182958, i.e. subtotal plus tax
- the rendered tax row reads "Sales tax (8.5%)" with an amount of "$143.33"
- the rendered total reads "$1,829.58"
- the footer rows appear in the order subtotal, tax, total
