import { expect, test } from "@playwright/test";

test("the landing page offers the Mac download", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your work is the prompt.");
  await expect(page.getByRole("link", { name: "Download for Mac" })).toHaveAttribute(
    "href",
    /releases\/latest\/download\/Loompa\.zip$/,
  );
  await expect(page.getByText("We are the music makers")).toBeVisible();
  await expect(page.getByText("If you can do it twice, loompa can build it once.")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
