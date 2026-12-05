import { expect, test } from "@playwright/test";

test("the team page shows everyone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Team" }).click();
  await expect(page).toHaveURL(/\/team$/);
  const team = page.getByRole("list", { name: "Team" });
  await expect(team.getByRole("listitem")).toHaveCount(4);
  await expect(team.getByRole("img", { name: /Keith Mander/ })).toBeVisible();
  await expect(team.getByText("Harshit Srivastava")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
