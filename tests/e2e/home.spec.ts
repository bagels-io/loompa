import { expect, test } from "@playwright/test";

// Runs at phone and desktop widths (playwright.config.ts), against a throwaway database.
test("the health check answers", async ({ request }) => {
  const res = await request.get("/up");
  expect(res.ok()).toBe(true);
  expect(await res.text()).toMatch(/^ok, schema \d+/);
});

test("add a note, and an empty one is refused", async ({ page }) => {
  await page.goto("/app");
  const text = `note ${Date.now()}`;
  await page.getByLabel("New note").fill(text);
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("list", { name: "Notes" }).getByText(text)).toBeVisible();

  await page.getByLabel("New note").fill("   ");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Write something first")).toBeVisible();
});

test("no sideways scrolling", async ({ page }) => {
  await page.goto("/app");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
