// Little sounds for the landing page, made in the browser with Web Audio: no audio files, nothing
// licensed. Quiet and short. Browsers only allow sound after the visitor has clicked or pressed a key,
// so nothing plays on load. A click's own sound always plays; the ones that come from scrolling don't
// when the visitor asks for reduced motion.

export type Sound = "sparkle" | "rustle" | "chime";

let ctx: AudioContext | null = null;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The audio context, made on the first click. Before that (or if the browser says no) there is none. */
function audio(create: boolean): AudioContext | null {
  if (!ctx && create && typeof AudioContext !== "undefined") ctx = new AudioContext();
  if (ctx?.state === "suspended" && create) void ctx.resume();
  return ctx?.state === "running" || create ? ctx : null;
}

/** A soft bell: a sine and its octave, fading out. */
function bell(a: AudioContext, freq: number, at: number, length: number, volume: number) {
  const gain = a.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(a.destination);
  for (const [mult, level] of [
    [1, 1],
    [2, 0.25],
  ] as const) {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * mult;
    g.gain.value = level;
    osc.connect(g).connect(gain);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
}

/** Rising twinkles, like a magic sparkle: notes of a major chord going up. */
function sparkle(a: AudioContext) {
  const t = a.currentTime;
  [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => bell(a, f, t + i * 0.055, 0.45, 0.06));
}

/** Two bright notes, a fifth apart. */
function chime(a: AudioContext) {
  const t = a.currentTime;
  bell(a, 1318.5, t, 0.6, 0.09);
  bell(a, 1975.5, t + 0.09, 0.8, 0.07);
}

/** Crinkly foil: short bursts of filtered noise. */
function rustle(a: AudioContext) {
  const t = a.currentTime;
  const length = 0.45;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    // Crackles: noise that comes in random little bursts.
    const crackle = Math.random() < 0.04 ? 1 : 0.15;
    data[i] = (Math.random() * 2 - 1) * crackle;
  }
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 3000;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.05, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

/** Starts the audio, silently, on the visitor's first click or key press anywhere on the page. */
export function unlock() {
  audio(true);
}

/**
 * Plays a sound. From a click, `fromClick` lets it start the audio; otherwise (something scrolled
 * into view) it plays only if the visitor has already clicked once. Says whether it played.
 */
export function play(sound: Sound, fromClick = false): boolean {
  if (!fromClick && reducedMotion()) return false;
  const a = audio(fromClick);
  if (!a) return false;
  ({ sparkle, chime, rustle })[sound](a);
  return true;
}
