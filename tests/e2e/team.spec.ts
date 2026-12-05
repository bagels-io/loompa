import { expect, test } from "@playwright/test";

test("the landing page shows the team below the video, and /team goes there", async ({ page }) => {
  await page.goto("/team");
  await expect(page).toHaveURL(/\/#team$/);
  const team = page.getByRole("list", { name: "Team" });
  await expect(team.getByRole("listitem")).toHaveCount(4);
  await expect(team.getByRole("img", { name: /Keith Mander/ })).toBeVisible();
  await expect(team.getByText("Harshit Srivastava")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the footer names the hackathon and links to GitHub; the menu bar doesn't", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("Built for c0mpiled-15: SanFransokyo");
  await expect(footer.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", /github\.com/);
  await expect(page.getByRole("banner").getByRole("link", { name: "GitHub" })).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("link", { name: "Team" })).toHaveCount(0);
});
