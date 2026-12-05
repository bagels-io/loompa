// Screenshots of the three tabs with demo data (the permit desk), for the pitch.
// Run after `npm run build`, with the app started on 3292 against an empty DATA_DIR:
//   node pitch/tools/app-shots.mjs <DATA_DIR>
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const B = "http://127.0.0.1:3292";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "shots");
const D = process.argv[2];
const now = Date.now();
const min = 60_000;

const { token } = await (
  await fetch(B + "/api/devices", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Permit desk" }),
  })
).json();

const b = await chromium.launch();
// Fake "screens" a permit clerk would see, so the thumbnails look real.
const screens = [
  ["ePermits · Application 24-118", "Zone R-2 · Front setback 5.5 m · Height 8.9 m · Lot 612 m²"],
  ["Parcel Viewer · 14 Elm St", "Zone R-2 · Lot area 612 m² · Overlay: none"],
  ["Zoning Code § 12.4", "R-2 front setback min 6.0 m · max height 9.0 m"],
  ["Outlook · Re: permit 24-118", "Hi Dana, a few changes are needed before we can approve…"],
];
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
for (const [i, [title, body]] of screens.entries()) {
  await page.setContent(
    `<body style="margin:0;font:22px Helvetica;background:#eef1f5"><div style="background:#1f4e8c;color:#fff;padding:18px 28px;font-weight:bold">${title}</div><div style="margin:40px;background:#fff;padding:30px;border:1px solid #ccd;line-height:2">${body}<br><br><span style="background:#1f4e8c;color:#fff;padding:8px 16px">Next</span></div></body>`,
  );
  const fd = new FormData();
  fd.set(
    "meta",
    JSON.stringify({
      client_id: "s" + i,
      captured_at: new Date(now - (i + 1) * 7 * min).toISOString(),
      app_name: title.split(" · ")[0],
    }),
  );
  fd.set("image", new Blob([await page.screenshot({ type: "jpeg" })], { type: "image/jpeg" }), "s.jpg");
  await fetch(B + "/api/captures", { method: "POST", headers: { authorization: "Bearer " + token }, body: fd });
}
await page.close();

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const art = (hue) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" fill="#faf7ef"/><circle cx="80" cy="52" r="34" fill="${hue}" opacity=".18"/><rect x="52" y="26" width="56" height="50" rx="8" fill="#fff" stroke="#652c90" stroke-width="3"/><path d="M62 42h36M62 52h28M62 62h20" stroke="#652c90" stroke-width="3" stroke-linecap="round"/><circle cx="104" cy="70" r="12" fill="#e9bc62"/><path d="M98 70l4 4 8-8" stroke="#261433" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
const stages = (state) =>
  JSON.stringify(
    ["Intake", "Triage", "Planning", "Building", "Review", "Publish"].map((name, i) => ({
      name,
      state: state === "done" || i < 3 ? "done" : i === 3 ? "active" : "waiting",
      detail: "",
    })),
  );
// Let the app's own analysis attempts (which fail without a real key) finish first, so they
await new Promise((r) => setTimeout(r, 4000)); // don't overwrite the demo descriptions.
execFileSync("sqlite3", [
  join(D, "app.db"),
  `
INSERT OR REPLACE INTO capture_analyses (capture_id,status,title,activity,app,category,details,repetitive,sensitive,repetitive_reason,attempts,updated_at) VALUES
 (1,'done','Checking a permit application','Comparing the front setback and height with the R-2 limits.','ePermits','forms','["Application 24-118","Setback 5.5 m","Height 8.9 m"]',1,0,'Same checks as the last four applications.',1,0),
 (2,'done','Looking up a parcel','Finding the zone and lot area for 14 Elm St.','Parcel Viewer','research','["14 Elm St","Zone R-2"]',1,0,'Done for every application.',1,0),
 (3,'done','Reading the zoning code','Looking up the R-2 setback and height limits.','Zoning Code','research','["§ 12.4"]',1,0,'Looked up again for each application.',1,0),
 (4,'done','Writing to an applicant','Drafting the changes needed before approval.','Outlook','email','["Permit 24-118"]',1,0,'A similar letter goes out most days.',1,0);
INSERT INTO discovery_runs (user_email,status,screenshots,sessions,patterns,ideas,started_at,finished_at) VALUES ('local','done',48,6,1,2,${now - 2 * min},${now - min});
INSERT INTO patterns (run_id,user_email,name,summary,steps,apps,occurrences,times_seen,minutes_observed,created_at) VALUES (1,'local','Permit intake check','Checks each application against the zoning code and writes to the applicant.','[]','["ePermits","Parcel Viewer","Outlook"]','[]',6,90,0);
INSERT INTO ideas (run_id,pattern_id,user_email,name,blurb,problem,solution,prd,evidence,minutes_saved,times_per_week,hours_per_month,assumptions,confidence,complexity,created_at,updated_at) VALUES
 (1,1,'local','Permit checker','Checks an application against its zone and drafts the letter.','Three systems and a sum, by hand, every time.','Enter the application; it runs the checks and writes the letter.','## Problem','[1,2,3,4]',10,30,21.7,'["10 min saved each time."]','high','low',0,0),
 (1,1,'local','Zoning code assistant','Answers questions about any zone from the full code.','Looking up limits in a long PDF.','Ask a question; it finds the rule.','## Problem','[3]',3,10,2.2,'[]','medium','high',0,0);
INSERT INTO builds (user_email,idea_id,name,blurb,prd,status,stage,stages,checks,art_svg,widget_html,created_at,updated_at) VALUES
 ('local',1,'Permit checker','Checks an application against its zone and drafts the letter.','## Problem','done','Publish',${q(stages("done"))},'{"total":24,"passed":24,"failed":0}',${q(art("#652c90"))},'<p>Permit checker</p>',${now - 90 * min},${now - 60 * min}),
 ('local',null,'Fee calculator','Works out permit fees from the schedule.','## Problem','done','Publish',${q(stages("done"))},'{"total":12,"passed":12,"failed":0}',${q(art("#e9bc62"))},'<p>Fees</p>',${now - 300 * min},${now - 280 * min}),
 ('local',2,'Zoning code assistant','Answers questions about any zone from the full code.','## Problem','building','Building',${q(stages("building"))},'{"total":18,"passed":11,"failed":0}','','',${now - 5 * min},${now - min});`,
]);

for (const [name, path, height] of [
  ["activity", "/app", 900],
  ["ideas", "/app/ideas", 900],
  ["apps", "/app/apps", 900],
]) {
  const p = await b.newPage({ viewport: { width: 1440, height }, deviceScaleFactor: 1.5 });
  await p.goto(B + path);
  await p.waitForTimeout(800);
  await p.screenshot({ path: join(OUT, `${name}.png`) });
  await p.close();
}
await b.close();
console.log("shots in", OUT);
