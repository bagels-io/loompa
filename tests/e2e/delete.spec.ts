import { expect, test } from "@playwright/test";

// Delete one screenshot from its trash button, then several with Select.
test("delete screenshots one at a time and in bulk", async ({ page, request }) => {
  const { token } = await (await request.post("/api/devices", { data: { name: "Delete test" } })).json();
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);
  const tag = `del-${Date.now()}`;
  for (let i = 0; i < 3; i++) {
    const meta = JSON.stringify({
      client_id: `${tag}-${i}`,
      captured_at: new Date(Date.now() + 60_000 * (i + 1)).toISOString(),
      app_name: `${tag}-${i}`,
    });
    const res = await request.post("/api/captures", {
      headers: { authorization: `Bearer ${token}` },
      multipart: { meta, image: { name: "shot.jpg", mimeType: "image/jpeg", buffer: jpeg } },
    });
    expect(res.status()).toBe(201);
  }

  await page.goto("/app");
  const ours = page.getByRole("listitem").filter({ hasText: tag });
  await expect(ours).toHaveCount(3);

  // One, from its own trash button.
  await ours
    .filter({ hasText: `${tag}-2` })
    .getByRole("button", { name: /^Delete the screenshot/ })
    .click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete this screenshot?");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(ours).toHaveCount(2);

  // The rest, with Select.
  await page.getByRole("button", { name: "Select", exact: true }).click();
  for (const n of [0, 1])
    await ours
      .filter({ hasText: `${tag}-${n}` })
      .getByRole("checkbox")
      .click();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Delete 2" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete 2 screenshots?");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(ours).toHaveCount(0);

  // Bad input is refused.
  expect((await request.post("/api/captures/delete", { data: { ids: "all" } })).status()).toBe(400);
});
