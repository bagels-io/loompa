import { expect, test } from "@playwright/test";

// The Kestrel Falls demo pages (public/demo/kestrel-falls), served by the app. See docs/demo-scenario.md.
const base = "/demo/kestrel-falls";

test("the demo permit portal opens an application and its parcel", async ({ page, context }) => {
  await page.goto(`${base}/portal.html`);
  await expect(page.getByRole("heading", { name: "Intake queue" })).toBeVisible();
  await page.getByRole("link", { name: "BP-26-0142" }).click();
  await expect(page).toHaveTitle("ePermits · BP-26-0142 · 52 Quarry Street");
  await expect(page.getByText("13.5 m")).toBeVisible();

  // The parcel number opens the Parcel Viewer in its own window, as on the clerk's Mac.
  const [parcels] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: "KF-308-021" }).click(),
  ]);
  await expect(parcels.getByRole("heading", { name: "Parcel KF-308-021" })).toBeVisible();
  await expect(parcels.getByText("Neighbourhood Commercial")).toBeVisible();
  await expect(parcels.getByText("350 m²").first()).toBeVisible();
});

test("the demo zoning code shows the limits", async ({ page }) => {
  await page.goto(`${base}/code.html`);
  const r1 = page.locator("#district-R-1");
  await expect(r1).toContainText("9.0 m");
  await expect(r1).toContainText("40%");
});

test("the demo's answer key is not served", async ({ request }) => {
  expect((await request.get(`${base}/expected.json`)).status()).toBe(404);
  expect((await request.get("/docs/demo-answer-key.json")).status()).toBe(404);
});
