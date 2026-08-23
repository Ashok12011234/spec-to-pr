import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("renders every line item on the invoice", async ({ page }) => {
  await expect(page.getByTestId("line-item")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Invoice INV-2041" })).toBeVisible();
});

test("shows a subtotal formatted with a thousands separator", async ({ page }) => {
  await expect(page.getByTestId("subtotal-amount")).toHaveText("$1,686.25");
});

test("shows a sales tax row labelled with the rate", async ({ page }) => {
  await expect(page.getByTestId("tax")).toContainText("Sales tax (8.5%)");
  await expect(page.getByTestId("tax-amount")).toHaveText("$143.33");
});

test("shows a total that includes the tax", async ({ page }) => {
  await expect(page.getByTestId("total-amount")).toHaveText("$1,829.58");
});

test("orders the footer subtotal, then tax, then total", async ({ page }) => {
  const rows = page.locator("tfoot tr");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveAttribute("data-testid", "subtotal");
  await expect(rows.nth(1)).toHaveAttribute("data-testid", "tax");
  await expect(rows.nth(2)).toHaveAttribute("data-testid", "total");
});
