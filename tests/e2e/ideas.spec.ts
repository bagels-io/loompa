import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { expect, test } from "@playwright/test";

// The e2e server has no OpenAI key, so this puts a finished run with one idea straight into its
// throwaway database (playwright.config.ts), then checks the Ideas tab shows it and can dismiss it.
const open = () => {
  const db = new DatabaseSync(path.resolve("test-results/data/app.db"));
  db.exec("PRAGMA busy_timeout = 5000");
  return db;
};

function seed() {
  const db = open();
  const now = Date.now();
  db.prepare("DELETE FROM spec_sources WHERE user_email = 'local'").run();
  db.prepare("DELETE FROM spec_questions WHERE user_email = 'local'").run();
  db.prepare("DELETE FROM ideas WHERE user_email = 'local'").run();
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
  const idea = db
    .prepare(
      `INSERT INTO ideas (run_id, pattern_id, user_email, name, blurb, problem, solution, prd, minutes_saved, times_per_week,
       hours_per_month, assumptions, confidence, complexity, kinds, removes, created_at, updated_at)
     VALUES (?, ?, 'local', 'Permit checker', 'Checks an application against its zone.', 'Three systems, by hand.',
       'Paste it in; it checks the limits.', '## Problem\nA long enough PRD.', 5, 10, 3.6,
       '["Seen 3 times in 2 days."]', 'high', 'medium', '["look_up","check_rules"]',
       '["Looking up the zone''s limits"]', ?, ?)`,
    )
    .run(run.lastInsertRowid, pattern.lastInsertRowid, now, now);
  db.close();
  return Number(idea.lastInsertRowid);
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
  await expect(card.getByRole("list", { name: "Kinds of work" })).toHaveText(/Look up and gather\s*Check against rules/);
  await expect(card.getByRole("list", { name: "Steps it removes" })).toHaveText("Looking up the zone's limits");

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
  // (A build of the same name from another test may be in the Factory panel: Reset keeps builds.)
  await expect(page.getByRole("list", { name: "Ideas" })).toHaveCount(0);
  await expect(page.getByText(/^Dismissed \(/)).toHaveCount(0);
});

// Finalize, with the model's work put straight into the database: questions waiting for answers, then a
// written spec, then Build.
test("Finalize: answer the questions in a popup, review the spec, build", async ({ page }) => {
  await page.goto("/app/ideas");
  const id = seed();
  const db = open();
  const now = Date.now();
  const q = db.prepare(
    `INSERT INTO spec_questions (idea_id, user_email, round, position, kind, prompt, why, options, suggested, created_at)
     VALUES (?, 'local', 1, ?, ?, ?, ?, ?, ?, ?)`,
  );
  q.run(id, 0, "url", "Where is the zoning code?", "The limits come from it.", "[]", "http://city.test/code.html", now);
  q.run(
    id,
    1,
    "choice",
    "What should it give you?",
    "",
    '["A decision","A decision and the letter"]',
    "A decision",
    now,
  );
  q.run(id, 2, "document", "Paste your letter template", "", "[]", "", now);
  db.prepare("UPDATE ideas SET spec_status = 'asking', spec_round = 1 WHERE id = ?").run(id);
  db.close();
  await page.reload();

  const card = page.getByRole("list", { name: "Ideas" }).getByRole("listitem").filter({ hasText: "Permit checker" });
  await card.getByRole("button", { name: "Continue finalizing" }).click();
  const dialog = page.getByRole("dialog", { name: "Finalize Permit checker" });
  await expect(dialog.getByLabel("Where is the zoning code?")).toHaveValue("http://city.test/code.html");
  await expect(dialog.getByRole("radio", { name: "A decision", exact: true })).toBeChecked();
  await dialog.getByRole("radio", { name: "A decision and the letter" }).check();
  await dialog.getByLabel("Paste your letter template").fill("Dear {applicant},");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Finish later keeps the answers.
  await dialog.getByRole("button", { name: "Finish later" }).click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(() => {
      const d = open();
      const r = d.prepare("SELECT answer FROM spec_questions WHERE idea_id = ? AND position = 2").get(id) as {
        answer: string | null;
      };
      d.close();
      return r.answer;
    })
    .toBe("Dear {applicant},");

  // The spec is written (as the model would): the popup shows the summary, and Build hands it over.
  const d = open();
  d.prepare(`UPDATE ideas SET spec_status = 'ready', prd = ?, spec_summary = ?, spec_sources = ? WHERE id = ?`).run(
    "## Problem\nThe written spec for the permit checker.",
    JSON.stringify({
      what: "Checks a permit application against its zone's limits.",
      inputs: ["Parcel number"],
      outputs: ["Accept or return, with reasons"],
      rules: ["R-1: lot coverage at most 40%"],
      wording: ["The return letter"],
      checks: ["300 m² lot, 120 m² footprint → accept"],
      open_points: [],
    }),
    JSON.stringify([{ address: "http://city.test/demo/data.js", holds: "Applications", format: "text" }]),
    id,
  );
  d.close();
  await page.reload();
  await card.getByRole("button", { name: "Review the spec" }).click();
  await expect(dialog.getByText("R-1: lot coverage at most 40%")).toBeVisible();
  await expect(dialog.getByText("http://city.test/demo/data.js")).toBeVisible();
  await dialog.getByText("The full spec").click();
  await expect(dialog.getByText("The written spec for the permit checker.")).toBeVisible();
  await dialog.getByRole("button", { name: "Build" }).click();
  await dialog.getByRole("button", { name: "See it in the Factory" }).click();
  await expect(card.getByText("The factory has it.")).toBeVisible();
});
