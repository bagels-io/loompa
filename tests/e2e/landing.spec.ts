import { expect, test } from "@playwright/test";

test("the landing page offers the Mac download", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("See how the work really gets done.");
  await expect(page.getByRole("link", { name: "Download for Mac" })).toHaveAttribute(
    "href",
    /releases\/latest\/download\/Loompa\.zip$/,
  );
  await expect(
    page.getByText("User research that runs itself: evidence instead of anecdotes, and a spec ready to build."),
  ).toBeVisible();
  // The pitch video's place, with a placeholder until the video is ready.
  await expect(page.getByRole("region", { name: "The 90-second pitch" })).toContainText("Coming soon.");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
