# spec: round the amount due to the nearest 5 cents

### Task ID

round-total-to-nearest-5

### Specification

Cash payments cannot settle sub-5-cent amounts, so round the invoice total to
the nearest 5-cent boundary. Ties round up.

### Acceptance criteria

- `roundToNearest5Cents(182958)` returns 182960
- `roundToNearest5Cents(182952)` returns 182950
- `roundToNearest5Cents(182955)` returns 182955
- `roundToNearest5Cents(3)` returns 5
- `roundToNearest5Cents(0)` returns 0
- `totalCents(INVOICE)` is always a multiple of 5
