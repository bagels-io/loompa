import { expect, test } from "@playwright/test";

test("the landing page offers the Mac download", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Software you didn't know you needed");
  await expect(page.getByRole("link", { name: "Download for Mac" })).toHaveAttribute(
    "href",
    /releases\/latest\/download\/Loompa\.zip$/,
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
