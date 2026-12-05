// Builds the pitch video: each slide (slides.html?s=N, rendered frame by frame) with that slide's
// webcam clip as a round bubble in the bottom-right corner, then all slides joined into one MP4.
//
//   node pitch/tools/make-video.mjs            render missing slides, then build the video
//   node pitch/tools/make-video.mjs --slides   re-render every slide first (after editing slides.html)
//
// Clips go in pitch/clips (any format ffmpeg reads; iPhone HDR is converted to normal colour).
// The edit is pitch/cuts.json, one entry per slide:
//   "2": { "parts": [{ "clip": "2.mov", "from": 1.0, "to": 5.6 }, …],   pieces of takes, played in order
//          "zoom": 1.1, "focus_y": 0.3, "hflip": false }                 bubble framing (optional)
// The slide lasts as long as its parts. A slide with no entry and a clip named by its number (2.mov)
// gets an entry written for it, with the silence at each end trimmed, so the first run makes a
// cut list to adjust. A slide with neither gets a placeholder bubble and its planned length, so the
// video can be previewed before anything is recorded. Output: pitch/out/loompa-pitch.mp4.
import { chromium } from "@playwright/test";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const WORK = join(OUT, "work");
const FPS = 30;
const W = 1920;
const H = 1080;
const BUBBLE = 340; // diameter of the webcam bubble
const MARGIN = 56; // from the right and bottom edges

// Planned length of each slide in seconds (90 in all): used when a slide has no clip yet, and as
// the length of the slide's animation.
const SLIDES = [5, 6, 8, 8, 12, 7, 10, 12, 10, 7, 5];
// Slides that are a video (before and after at the permit desk): the clip fills the frame, with its own
// sound, and there is no webcam bubble.
const FULL = new Set([7, 9]);

mkdirSync(WORK, { recursive: true });
const ff = (args) =>
  execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const probe = (file) =>
  Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString(),
  );

// 1 · Slides, and the bubble's mask, ring and placeholders, all drawn in the browser.
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });

async function drawPng(file, size, html) {
  if (existsSync(file)) return;
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;background:transparent">${html}</body>`);
  await p.screenshot({ path: file, omitBackground: true });
  await p.close();
}
const ring = BUBBLE + 40;
await drawPng(
  join(WORK, "mask.png"),
  BUBBLE,
  `<div style="width:${BUBBLE}px;height:${BUBBLE}px;background:#000"><div style="width:100%;height:100%;border-radius:50%;background:#fff"></div></div>`,
);
await drawPng(
  join(WORK, "ring.png"),
  ring,
  `<div style="position:absolute;left:20px;top:20px;width:${BUBBLE}px;height:${BUBBLE}px;border-radius:50%;box-shadow:0 0 0 7px #e9bc62,0 14px 34px rgb(38 20 51 / .45)"></div>`,
);
for (let n = 1; n <= SLIDES.length; n++)
  await drawPng(
    join(WORK, `placeholder-${n}.png`),
    BUBBLE,
    `<div style="width:${BUBBLE}px;height:${BUBBLE}px;border-radius:50%;background:#261433;color:#e9ddf5;display:grid;place-items:center;text-align:center;font:600 34px sans-serif">Clip ${n}<br><span style="font-size:22px;font-weight:400;opacity:.7">record and drop in<br>pitch/clips/${n}.mov</span></div>`,
  );

const reRender = process.argv.includes("--slides");
for (const [i, seconds] of SLIDES.entries()) {
  const n = i + 1;
  const file = join(WORK, `slide-${n}.mp4`);
  if (existsSync(file) && !reRender) continue;
  await page.goto(pathToFileURL(join(ROOT, "slides.html")).href + `?s=${n}`);
  // The song line for slide 3 is kept out of the repo: pitch/lyric.txt (blank shows the headline).
  const lyricFile = join(ROOT, "lyric.txt");
  const lyric = existsSync(lyricFile) ? readFileSync(lyricFile, "utf8").trim() : "";
  await page.evaluate((lyric) => {
    const el = document.getElementById("lyric");
    if (el && lyric) el.textContent = `“${lyric}”`;
  }, lyric);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
    document.getAnimations().forEach((a) => a.pause());
  });
  // Render a little longer than planned, so a slide can run on while someone finishes a sentence.
  const frames = Math.round((seconds + 4) * FPS);
  const enc = spawn(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-"].concat([
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "17",
      "-pix_fmt",
      "yuv420p",
      file,
    ]),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  for (let f = 0; f < frames; f++) {
    const t = (f * 1000) / FPS;
    await page.evaluate((t) => document.getAnimations().forEach((a) => (a.currentTime = t)), t);
    const jpg = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!enc.stdin.write(jpg)) await new Promise((r) => enc.stdin.once("drain", r));
  }
  enc.stdin.end();
  await new Promise((r, j) => enc.on("close", (c) => (c ? j(new Error(`ffmpeg ${c}`)) : r())));
  console.log(`slide ${n}: rendered ${frames} frames`);
}
await browser.close();

// 2 · Each slide with its bubble.
const clipsDir = join(ROOT, "clips");
const clips = existsSync(clipsDir) ? readdirSync(clipsDir) : [];

// iPhone takes are usually HDR (HLG or PQ) and come out grey and flat in an SDR video. This tone
// map is the one tuned for iPhone footage in ~/code/videoedit/reel/hdr.py.
const TONEMAP =
  "zscale=t=linear:npl=150,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:desat=0," +
  "zscale=t=bt709:m=bt709:r=tv,format=yuv420p,eq=contrast=1.06:saturation=1.15";
const isHdr = (file) =>
  ["arib-std-b67", "smpte2084"].includes(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=color_transfer",
      "-of",
      "csv=p=0",
      file,
    ])
      .toString()
      .trim()
      .split(",")[0],
  );

const cutsFile = join(ROOT, "cuts.json");
const cuts = existsSync(cutsFile) ? JSON.parse(readFileSync(cutsFile, "utf8")) : {};
const round = (x) => Math.round(x * 100) / 100;
for (let n = 1; n <= SLIDES.length; n++) {
  if (cuts[n]) continue;
  const clip = clips.find((f) => f.replace(/\.[^.]+$/, "") === String(n));
  if (!clip) continue;
  const { from, to } = speech(join(clipsDir, clip));
  cuts[n] = { parts: [{ clip, from: round(from), to: round(to) }] };
  console.log(`slide ${n}: added ${clip} ${round(from)}–${round(to)} s to cuts.json`);
}
writeFileSync(cutsFile, JSON.stringify(cuts, null, 2) + "\n");

/** Where speech starts and stops in a clip, from ffmpeg's silence detection (with a little air). */
function speech(file) {
  const total = probe(file);
  // ffmpeg writes its silence report to stderr.
  const log = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-35dB:d=0.35", "-vn", "-f", "null", "-"],
    { encoding: "utf8" },
  ).stderr;
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  let from = 0;
  let to = total;
  if (starts.length && starts[0] < 0.1 && ends.length) from = ends[0];
  const last = starts.at(-1);
  if (last !== undefined && last > from && (ends.length < starts.length || ends.at(-1) >= total - 0.1)) to = last;
  return { from: Math.max(0, from - 0.2), to: Math.min(total, to + 0.3) };
}

const bx = W - BUBBLE - MARGIN;
const by = H - BUBBLE - MARGIN;
const segments = [];
let total = 0;
for (const [i, planned] of SLIDES.entries()) {
  const n = i + 1;
  const cut = cuts[n];
  const seg = join(WORK, `segment-${n}.mp4`);
  const slide = join(WORK, `slide-${n}.mp4`);
  const common = ["-i", slide, "-loop", "1", "-i", join(WORK, "ring.png")];
  let length;
  if (cut?.parts?.length) {
    const zoom = cut.zoom ?? 1.1;
    const fy = cut.focus_y ?? 0.3;
    const inputs = [];
    const chains = [];
    let joins = "";
    length = 0;
    cut.parts.forEach((part, k) => {
      const file = join(clipsDir, part.clip);
      if (!existsSync(file)) throw new Error(`slide ${n}: no clip ${part.clip} in pitch/clips`);
      const to = part.to ?? probe(file);
      const from = part.from ?? 0;
      length += to - from;
      inputs.push("-i", file);
      const i = 3 + k;
      const side = `min(iw\\,ih)/${zoom}`;
      const frame = FULL.has(n)
        ? `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=yuv420p`
        : `crop=w='${side}':h='${side}':x='(iw-ow)/2':y='(ih-oh)*${fy}',scale=${BUBBLE}:${BUBBLE},setsar=1,format=yuv420p`;
      chains.push(
        `[${i}:v]trim=start=${from}:end=${to},setpts=PTS-STARTPTS,${isHdr(file) ? TONEMAP + "," : ""}fps=${FPS},${cut.hflip ? "hflip," : ""}` +
          `${frame}[v${k}]`,
        `[${i}:a]atrim=start=${from}:end=${to},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo[a${k}]`,
      );
      joins += `[v${k}][a${k}]`;
    });
    ff([
      ...common,
      "-loop",
      "1",
      "-i",
      join(WORK, "mask.png"),
      ...inputs,
      "-filter_complex",
      (FULL.has(n)
        ? [...chains, `${joins}concat=n=${cut.parts.length}:v=1:a=1[v][aud]`, `[aud]apad,atrim=duration=${length}[a]`]
        : [
        ...chains,
        `${joins}concat=n=${cut.parts.length}:v=1:a=1[camraw][aud]`,
        `[0:v]tpad=stop_mode=clone:stop_duration=${length},trim=duration=${length},setpts=PTS-STARTPTS[bg]`,
        `[camraw]tpad=stop_mode=clone:stop_duration=1,trim=duration=${length}[cam0]`,
        `[2:v]format=gray,trim=duration=${length}[m]`,
        `[cam0][m]alphamerge[cam]`,
        `[bg][cam]overlay=${bx}:${by}:shortest=1[v1]`,
        `[v1][1:v]overlay=${bx - 20}:${by - 20}:shortest=1,format=yuv420p[v]`,
        `[aud]apad,atrim=duration=${length}[a]`,
      ]).join(";"),
      ...["-map", "[v]", "-map", "[a]", "-t", String(length)],
      ...["-c:v", "libx264", "-crf", "18", "-preset", "medium", "-r", String(FPS), "-c:a", "aac", "-b:a", "192k", seg],
    ]);
  } else {
    length = planned;
    ff([
      ...common,
      "-loop",
      "1",
      "-i",
      join(WORK, `placeholder-${n}.png`),
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=48000:cl=stereo",
      "-filter_complex",
      FULL.has(n)
        ? `[0:v]trim=duration=${length},setpts=PTS-STARTPTS,format=yuv420p[v]`
        : `[0:v]trim=duration=${length},setpts=PTS-STARTPTS[bg];[bg][2:v]overlay=${bx}:${by}:shortest=1[v1];[v1][1:v]overlay=${bx - 20}:${by - 20}:shortest=1,format=yuv420p[v]`,
      ...["-map", "[v]", "-map", "3:a", "-t", String(length)],
      ...["-c:v", "libx264", "-crf", "18", "-preset", "medium", "-r", String(FPS), "-c:a", "aac", "-b:a", "192k", seg],
    ]);
  }
  total += length;
  segments.push(seg);
  console.log(
    `slide ${n}: ${length.toFixed(1)} s ${cut ? `(${cut.parts.map((p) => p.clip).join(" + ")})` : "(placeholder)"}`,
  );
}

// 3 · Join, and level the sound.
const list = join(WORK, "segments.txt");
writeFileSync(list, segments.map((s) => `file '${s}'`).join("\n"));
const joined = join(WORK, "joined.mp4");
ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined]);
const final = join(OUT, "loompa-pitch.mp4");
// The song's sign-off, if it's there (pitch/audio/doo.m4a, kept out of the repo): it ends with the video,
// under the last slide.
const doo = join(ROOT, "audio", "doo.m4a");
const sting = existsSync(doo) ? probe(doo) : 0;
ff([
  "-i",
  joined,
  ...(sting ? ["-i", doo] : []),
  "-c:v",
  "copy",
  ...(sting
    ? [
        "-filter_complex",
        `[1:a]adelay=${Math.max(0, Math.round((total - sting) * 1000))}:all=1,volume=0.8[s];[0:a][s]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]`,
        "-map",
        "0:v",
        "-map",
        "[a]",
      ]
    : ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11"]),
  "-c:a",
  "aac",
  "-b:a",
  "192k",
  "-movflags",
  "+faststart",
  final,
]);
rmSync(joined);
console.log(
  `\n${final}\n${total.toFixed(1)} s${total > 90 ? `: ${(total - 90).toFixed(1)} s over the 90 s limit` : ""}`,
);
