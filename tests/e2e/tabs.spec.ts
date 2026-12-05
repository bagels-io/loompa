import { expect, test } from "@playwright/test";

test("the app's three tabs", async ({ page }) => {
  await page.goto("/app");
  const tabs = page.getByRole("navigation");
  await expect(tabs.getByRole("link", { name: "Activity" })).toHaveAttribute("aria-current", "page");

  await tabs.getByRole("link", { name: "Ideas" }).click();
  await expect(page).toHaveURL(/\/app\/ideas$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ideas");
  await expect(page.getByRole("heading", { name: "Factory" })).toBeVisible();

  await tabs.getByRole("link", { name: "Apps" }).click();
  await expect(page).toHaveURL(/\/app\/apps$/);
  await expect(page.getByText("No apps yet")).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
