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

test("shows the total due", async ({ page }) => {
  await expect(page.getByTestId("total-amount")).toHaveText("$1,686.25");
});
