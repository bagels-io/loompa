import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { expect, test } from "@playwright/test";

// The e2e server has no OpenAI key, so this puts a finished run with one idea straight into its
// throwaway database (playwright.config.ts), then checks the Ideas tab shows it and can dismiss it.
function seed() {
  const db = new DatabaseSync(path.resolve("test-results/data/app.db"));
  db.exec("PRAGMA busy_timeout = 5000");
  const now = Date.now();
  db.prepare("DELETE FROM ideas WHERE user_email = 'local' AND status = 'new'").run();
  const run = db
    .prepare(
      `INSERT INTO discovery_runs (user_email, status, screenshots, sessions, patterns, ideas, started_at, finished_at)
       VALUES ('local', 'done', 12, 2, 1, 1, ?, ?)`,
    )
    .run(now - 60_000, now);
  const pattern = db
    .prepare(
      `INSERT INTO patterns (run_id, user_email, name, summary, steps, apps, occurrences, times_seen, minutes_observed, created_at)
       VALUES (?, 'local', 'Permit intake check', 'Opens an application and checks it against the zoning code.',
               '["Open application","Look up parcel"]', '["ePermits"]', '[]', 3, 18, ?)`,
    )
    .run(run.lastInsertRowid, now);
  db.prepare(
    `INSERT INTO ideas (run_id, pattern_id, user_email, name, blurb, problem, solution, prd, minutes_saved, times_per_week,
       hours_per_month, assumptions, confidence, complexity, created_at, updated_at)
     VALUES (?, ?, 'local', 'Permit checker', 'Checks an application against its zone.', 'Three systems, by hand.',
       'Paste it in; it checks the limits.', '## Problem\nA long enough PRD.', 5, 10, 3.6,
       '["Seen 3 times in 2 days."]', 'high', 'medium', ?, ?)`,
  ).run(run.lastInsertRowid, pattern.lastInsertRowid, now, now);
  db.close();
}

test("the Ideas tab shows an idea, dismisses, restores and resets", async ({ page }) => {
  await page.goto("/app/ideas"); // opens the database, so its tables exist
  seed();
  await page.reload();

  await expect(page.getByRole("button", { name: "Look for ideas" })).toBeDisabled();
  await expect(page.getByText("Set OPENAI_API_KEY to look for ideas.")).toBeVisible();

  const card = page.getByRole("list", { name: "Ideas" }).getByRole("listitem").filter({ hasText: "Permit checker" });
  await expect(card).toBeVisible();
  await expect(card.getByText("Could save about 3.6 h a month")).toBeVisible();
  await expect(card.getByText("Seen 3 times, about 6 min each")).toBeVisible();

  // The run's pattern shows under "Repetitive work".
  await expect(page.getByRole("list", { name: "Patterns" }).getByText("Permit intake check")).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Dismiss hides it; it can come back from the Dismissed list.
  await card.getByRole("button", { name: "Dismiss" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  const dismissed = page.getByText(/^Dismissed \(\d+\)$/);
  await dismissed.click();
  await page.getByRole("list", { name: "Dismissed ideas" }).getByRole("button", { name: "Restore" }).first().click();
  await expect(card).toBeVisible();

  // Reset clears everything, after asking.
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Clear ideas" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Patterns" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Permit checker")).toHaveCount(0);
});
