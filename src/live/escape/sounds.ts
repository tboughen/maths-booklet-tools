/**
 * The board's sounds, made in the browser (no files): a bell for each correct answer, the first line of Jingle Bells
 * when a team lights a whole building, the chorus when the whole village is lit, a soft "bonk" for a wrong answer and
 * an electric "bzzt" when Pip's mistake is typed. Nothing plays until a tap has started the sound (browsers' rule).
 */
let ac: AudioContext | null = null;

function context(muted: boolean): AudioContext | null {
  if (muted) return null;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ac ??= new Ctx();
    if (ac.state === "suspended") void ac.resume();
    return ac;
  } catch {
    return null;
  }
}

/** Wakes the sound on the first tap. */
export const wakeSound = (muted: boolean) => void context(muted);

function bell(a: AudioContext, f: number, t: number, d: number) {
  [1, 2.76, 5.4].forEach((m, k) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = "sine";
    o.frequency.value = f * m;
    g.gain.setValueAtTime(0, a.currentTime + t);
    g.gain.linearRampToValueAtTime([0.28, 0.08, 0.04][k], a.currentTime + t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + d);
    o.connect(g).connect(a.destination);
    o.start(a.currentTime + t);
    o.stop(a.currentTime + t + d + 0.05);
  });
}
const E = 659.3, G = 784, C = 523.3, D = 587.3, Fa = 698.5;
// Jingle Bells (traditional): [note, beat, length in beats].
const PHRASE: [number, number, number?][] = [[E, 0], [E, 1], [E, 2, 2], [E, 4], [E, 5], [E, 6, 2], [E, 8], [G, 9], [C, 10], [D, 11], [E, 12, 4]];
const CHORUS: [number, number, number?][] = [...PHRASE, [Fa, 16], [Fa, 17], [Fa, 18, 1.5], [Fa, 19.5, 0.5], [Fa, 20], [E, 21], [E, 22], [E, 23, 0.5], [E, 23.5, 0.5], [G, 24], [G, 25], [Fa, 26], [D, 27], [C, 28, 4]];
const BEAT = 0.17;
function tune(muted: boolean, notes: [number, number, number?][]) {
  const a = context(muted);
  if (a) for (const [f, s, l] of notes) bell(a, f, s * BEAT, (l ?? 1) * BEAT + 0.5);
}

export const ding = (muted: boolean) => tune(muted, PHRASE.slice(0, 3));
export const jingle = (muted: boolean) => tune(muted, PHRASE);
export const chorus = (muted: boolean) => tune(muted, CHORUS);

export function bonk(muted: boolean) {
  const a = context(muted);
  if (!a) return;
  for (const [f, t] of [[196, 0], [147, 0.22]]) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(f, a.currentTime + t);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, a.currentTime + t + 0.3);
    g.gain.setValueAtTime(0.35, a.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.35);
    o.connect(g).connect(a.destination);
    o.start(a.currentTime + t);
    o.stop(a.currentTime + t + 0.4);
  }
}

export function bzzt(muted: boolean) {
  const a = context(muted);
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(110, a.currentTime);
  o.frequency.linearRampToValueAtTime(70, a.currentTime + 0.45);
  g.gain.setValueAtTime(0.18, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.5);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + 0.55);
  bell(a, 880, 0.5, 0.4);
}

/** The Frozen Window: a glassy tinkle running up the scale as frost melts (more notes for more panes). */
export function melt(muted: boolean, panes = 1) {
  const a = context(muted);
  if (!a) return;
  const notes = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
  for (let i = 0; i < Math.min(6, 2 + panes); i++) bell(a, notes[i], i * 0.08, 0.6);
}
