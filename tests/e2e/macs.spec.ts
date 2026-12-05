import { expect, test } from "@playwright/test";

// The Mac app's side of the web app: connect a computer, send a screenshot as it, disconnect it.
test("connect a computer, receive a screenshot, disconnect", async ({ page, request }) => {
  await page.goto("/app");
  const macs = page.getByRole("list", { name: "Computers" });
  const before = (await macs.count()) ? await macs.getByRole("listitem").count() : 0;

  // The button opens loompa://pair: the browser has nothing for that scheme, so the page stays.
  await page.getByRole("button", { name: "Connect a computer" }).click();
  const tokenField = page.getByLabel("Your code");
  await expect(tokenField).toHaveValue(/^lmp_/);
  const token = await tokenField.inputValue();

  expect((await request.get("/api/device", { headers: { authorization: `Bearer ${token}` } })).ok()).toBe(true);
  expect((await request.get("/api/device", { headers: { authorization: "Bearer lmp_wrong" } })).status()).toBe(401);

  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);
  const meta = JSON.stringify({
    client_id: `e2e-${Date.now()}`,
    captured_at: new Date().toISOString(),
    app_name: "Test",
  });
  const send = () =>
    request.post("/api/captures", {
      headers: { authorization: `Bearer ${token}` },
      multipart: { meta, image: { name: "shot.jpg", mimeType: "image/jpeg", buffer: jpeg } },
    });
  expect((await send()).status()).toBe(201);
  expect((await send()).status()).toBe(200); // the same client_id again: stored once

  await page.reload();
  await expect(macs.getByRole("listitem")).toHaveCount(before + 1);
  await expect(macs.getByRole("listitem").first()).toContainText("1 screenshot ·");
  // It shows on the timeline (tests run without an API key, so it isn't described).
  const shot = page
    .getByRole("list", { name: /^Screenshots/ })
    .first()
    .getByRole("listitem")
    .first();
  await expect(shot).toContainText("Test");
  await expect(shot).toContainText("AI descriptions are off.");
  const img = await request.get(`/api/captures/${(await (await send()).json()).id}/image`);
  expect(img.headers()["content-type"]).toBe("image/jpeg");

  await macs.getByRole("listitem").first().getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByRole("list", { name: "Computers" }).getByRole("listitem")).toHaveCount(before);
  expect((await send()).status()).toBe(401);
});
