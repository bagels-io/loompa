import { expect, test } from "@playwright/test";

// Runs at phone and desktop widths (playwright.config.ts), against a throwaway database.
test("the health check answers", async ({ request }) => {
  const res = await request.get("/up");
  expect(res.ok()).toBe(true);
  expect(await res.text()).toMatch(/^ok, schema \d+/);
});

test("no sideways scrolling", async ({ page }) => {
  await page.goto("/app");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
