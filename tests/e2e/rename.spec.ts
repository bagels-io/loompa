import { expect, test } from "@playwright/test";

test("rename a computer: click the name, type, Enter", async ({ page, request }) => {
  const tag = `Rename me ${Date.now()}`;
  expect((await request.post("/api/devices", { data: { name: tag } })).ok()).toBe(true);
  await page.goto("/app");

  await page.getByRole("button", { name: `Rename ${tag}` }).click();
  const field = page.getByLabel("Computer name");
  await field.fill("Clerk's MacBook");
  await field.press("Enter");
  await expect(page.getByRole("button", { name: "Rename Clerk's MacBook" }).first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: `Rename ${tag}` })).toHaveCount(0);

  // Escape leaves it as it was.
  await page.getByRole("button", { name: "Rename Clerk's MacBook" }).first().click();
  await page.getByLabel("Computer name").fill("Nope");
  await page.getByLabel("Computer name").press("Escape");
  await expect(page.getByRole("button", { name: "Rename Clerk's MacBook" }).first()).toBeVisible();

  expect((await request.patch("/api/devices/1", { data: { name: "  " } })).status()).toBe(400);
});
