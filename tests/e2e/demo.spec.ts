import { expect, test } from "@playwright/test";

// The Kestrel Falls demo pages (public/demo/kestrel-falls), served by the app. See docs/demo-scenario.md.
const base = "/demo/kestrel-falls";

test("the demo permit portal opens an application and its parcel, and Back returns", async ({ page }) => {
  await page.goto(`${base}/portal.html`);
  await expect(page.getByRole("heading", { name: "Intake queue" })).toBeVisible();
  await page.getByRole("link", { name: "BP-26-0142" }).click();
  await expect(page).toHaveTitle("ePermits · BP-26-0142 · 52 Quarry Street");
  await expect(page.getByText("13.5 m")).toBeVisible();

  // The parcel number opens the Parcel Viewer in the same tab, so Back returns to the application.
  await page.getByRole("link", { name: "KF-308-021" }).click();
  await expect(page.getByRole("heading", { name: "Parcel KF-308-021" })).toBeVisible();
  await expect(page.getByText("Neighbourhood Commercial")).toBeVisible();
  await expect(page.getByText("350 m²").first()).toBeVisible();

  await page.getByRole("link", { name: "Title 17, C-1 standards" }).click();
  await expect(page.locator("#district-C-1")).toContainText("12.0 m");

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Parcel KF-308-021" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: /BP-26-0142/ })).toBeVisible();
});

test("the demo portal records a rejection, and Back returns to the queue", async ({ page }) => {
  await page.goto(`${base}/portal.html`);
  await page.getByRole("link", { name: "BP-26-0143" }).click();
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("Rejected: returned for corrections.")).toBeVisible();
  await expect(page.getByRole("row", { name: /BP-26-0143/ })).toContainText("Rejected");

  await page.getByRole("link", { name: "BP-26-0141" }).click();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByRole("row", { name: /BP-26-0141/ })).toContainText("Accepted");

  // The browser's Back button steps back through the applications, then to the empty queue.
  await page.goBack();
  await expect(page.getByRole("heading", { name: /BP-26-0143/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Select an application" })).toBeVisible();
});

test("the demo Parcel Viewer's Back button returns to the previous parcel", async ({ page }) => {
  await page.goto(`${base}/parcels.html`);
  for (const id of ["KF-102-014", "KF-308-021"]) {
    await page.getByPlaceholder(/Parcel number/).fill(id);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByRole("heading", { name: `Parcel ${id}` })).toBeVisible();
  }
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Parcel KF-102-014" })).toBeVisible();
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
