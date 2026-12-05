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
  // How it works: three steps, each with a screenshot.
  const how = page.getByRole("region", { name: "From the work people do to the apps that help them" });
  await expect(how.getByRole("listitem")).toHaveCount(3);
  await expect(how.getByRole("heading", { level: 3 })).toHaveText([
    /It watches the work/,
    /It spots the opportunities/,
    /It builds the apps/,
  ]);
  await expect(how.getByRole("img")).toHaveCount(3);
  // The pitch video's place, with a placeholder until the video is ready.
  await expect(page.getByRole("region", { name: "The 90-second pitch" })).toContainText("Coming soon.");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
