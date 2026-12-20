/**
 * The maths tools walk through a construction on the Model board (Tim, 12 Dec 2026; docs/tools/PRESENT-BOOKLETS.md
 * "Construction tools"). Between two steps of a construction card the ruler and compasses do what a pupil does to draw
 * that step's parts: the ruler is laid with 0 at the needle and the compasses opened against it, the compasses swing
 * each arc (always upright: turned over, as the pen's Flip does, when they face the other way), the ruler is lined up and
 * the pencil runs along it. The moves come from the drawing (construction-core tool-moves.ts).
 *
 * The tools are the pen's own ruler and compasses: a step starts from where they lie, and after it they stay put on the
 * board as the pen's tools, to drag or draw with (or hide, in Settings > Preferences > Present), pen up or down (Tim,
 * 19 Dec 2026: with the pen down they move, turn and open; swinging the compasses picks the pen up). They belong to the
 * steps: stepping back, another card or whiteboard and closing the board put them away, giving back the teacher's own.
 * While a step plays they are held inside its card. Both go once the construction is done.
 * Screen only: nothing reaches ink, prints or exports. Step back, and "No motion" or the system's reduce-motion setting,
 * never animate.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ToolMove } from "../../../packages/construction-core/src/tool-moves";
import { RULER, rulerAt, rulerOverflow, type MathsToolsState } from "../../bank/mathsToolsGeometry";
import { readSettings, type ModelToolsSetting } from "../../site/siteSettings";

type XY = [number, number];
/** In screen pixels: the needle, the radius (printed mm), the pencil's direction (radians, screen) and which way up
 *  (`f` 1 or -1, in between only while turning over). */
type Comp = { x: number; y: number; r: number; a: number; f: number; vis: number };
/** In screen pixels: the ruler's middle and its turn (radians). */
type Rul = { x: number; y: number; t: number; vis: number };
type Ink = { kind: "arc"; c: XY; r: number; a0: number; a1: number; p: number } | { kind: "line"; from: XY; to: XY; p: number } | { kind: "mark"; at: XY; p: number };
export type ToolScene = { comp: Comp; rul: Rul; pen: XY | null; ink: Ink[]; k: number };
type Segment = { d: number; reveal?: boolean; init?: (s: ToolScene) => unknown; run: (s: ToolScene, ctx: unknown, p: number) => void };

/** The pen's tools: where they lie, a way to set them, and the tools' own frame (their positions are within it). */
export type PenTools = { state: MathsToolsState; set: (next: MathsToolsState) => void };

const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const upright = (a: number) => (Math.cos(a) >= 0 ? 1 : -1);
const turnTo = (from: number, to: number) => { let d = to - from; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return from + d; };

/** The screen place of a drawing's centimetres, from its marked frame in the card on screen. */
export function drawingFrame(picture: HTMLElement, item: string) {
  const el = picture.querySelector<SVGGElement>(`g[data-item="${item}"] [data-cframe]`);
  const m = el?.getScreenCTM();
  if (!el || !m) return null;
  const [fx, fy, fh] = (el.getAttribute("data-cframe") ?? "").split(" ").map(Number);
  const toScreen = (x: number, y: number): XY => { const lx = fx + x * 10, ly = fy + fh - y * 10; return [m.a * lx + m.c * ly + m.e, m.b * lx + m.d * ly + m.f]; };
  const k = Math.hypot(m.a, m.b);
  // The drawing's frame on screen: its bottom left and right corners and its top.
  const bottomLeft: XY = [m.a * fx + m.c * (fy + fh) + m.e, m.b * fx + m.d * (fy + fh) + m.f];
  const box = (el.ownerSVGElement ?? el).getBoundingClientRect();
  // The card the drawing is on: a step's tools stay inside it.
  const card = picture.closest(".present-model-bodywrap")?.getBoundingClientRect() ?? box;
  return { toScreen, k, bottomLeft, box, card };
}
type Frame = NonNullable<ReturnType<typeof drawingFrame>>;

/** The ruler's middle when the mark `mm` on its edge lies at `p`, turned to t. */
const rulerWith = (p: XY, t: number, k: number, mm = 0): { x: number; y: number } => { const [x, y] = rulerAt(p, t, k, mm); return { x, y }; };
/** Where the tools rest beside a drawing: the ruler under it, 0 at its left; the compasses to its right. */
function rest(f: Frame, r: number) {
  const below: XY = [f.box.left + 4 * f.k, f.box.bottom + 4 * f.k];
  return {
    rul: { ...rulerWith(below, 0, f.k), t: 0 },
    comp: { x: f.box.right + 8 * f.k, y: f.box.bottom - 2 * f.k, r, a: -1.75, f: -1 },
  };
}

const tween = (d: number, target: (s: ToolScene) => { comp?: Partial<Comp>; rul?: Partial<Rul> }): Segment => ({
  d,
  init: (s) => { const t = target(s); return { t, comp: { ...s.comp }, rul: { ...s.rul } }; },
  run: (s, ctx, p) => {
    const c = ctx as { t: ReturnType<typeof target>; comp: Comp; rul: Rul }, e = ease(p);
    for (const [key, from] of [["comp", c.comp], ["rul", c.rul]] as const) {
      const to = c.t[key];
      if (!to) continue;
      const now = s[key] as Record<string, number>;
      for (const [f, v] of Object.entries(to)) now[f] = (from as Record<string, number>)[f] + ((v as number) - (from as Record<string, number>)[f]) * e;
    }
  },
});
const pause = (d: number): Segment => ({ d, run: () => {} });

/** The ruler slides down off the drawing and fades, so the construction shows (Tim, 12 Dec 2026). */
const away = (f: Frame, d: number) => tween(d, (s) => ({ rul: { y: Math.max(s.rul.y, f.box.bottom) + 25 * f.k, vis: 0 } }));

/** The compasses slide down off the drawing and fade, as the ruler does. */
const packUp = (f: Frame, d: number) => tween(d, (s) => ({ comp: { y: Math.max(s.comp.y, f.box.bottom) + 25 * f.k, vis: 0 } }));

/** The pen's ruler and compasses as they were before the board's first animated step, put back when the board closes. */
let entry: Pick<MathsToolsState, "ruler" | "compasses"> | null = null;
/** The tools to put back as the board closes (none when nothing animated), and forget them. */
export function toolsBeforeBoard() { const e = entry; entry = null; setBoardTools({ handed: false }); return e; }
/**
 * The tools to put back when the steps' tools are put away with the board still open (none when nothing animated), and
 * forget them, so tools the teacher puts out afterwards are theirs. A step still playing on another card ends first, so
 * it can't hand its tools back afterwards.
 */
export function toolsBeforeSteps() { endStep?.(); const e = entry; entry = null; setBoardTools({ handed: false }); return e; }

/**
 * What the board's steps are doing with the pen's tools: `playing`, a step has them (the rail shows them out, and its
 * button ends the step and puts that tool away); `handed`, a step has left them on the board as the pen's own, so they
 * show with the pen down too.
 */
type BoardTools = { playing: boolean; handed: boolean };
let boardTools: BoardTools = { playing: false, handed: false };
const boardListeners = new Set<() => void>();
function setBoardTools(next: Partial<BoardTools>) {
  const merged = { ...boardTools, ...next };
  if (merged.playing === boardTools.playing && merged.handed === boardTools.handed) return;
  boardTools = merged;
  for (const l of boardListeners) l();
}
export function useBoardTools(): BoardTools {
  return useSyncExternalStore((l) => { boardListeners.add(l); return () => boardListeners.delete(l); }, () => boardTools, () => boardTools);
}
/**
 * Ends the step that is playing at once (its drawing shows, the tools go to the pen), as if it had finished. True when
 * the step left its tools with the pen (stay put), false when they went away (hide).
 */
let endStep: (() => void) | null = null;
export function finishBoardStep() { endStep?.(); return boardTools.handed; }
/** Reads the pen's tools whether the pen is out or not (the board registers it), so `entry` is the teacher's own. */
let peekPen: (() => MathsToolsState) | null = null;
export function setPenPeek(peek: (() => MathsToolsState) | null) { peekPen = peek; }

/**
 * The segments that play one step's moves from the scene `s`. `last`: the construction's last step, after which the
 * ruler goes back below the drawing.
 */
export function stepSegments(moves: ToolMove[], f: Frame, last: boolean): Segment[] {
  const out: Segment[] = [];
  const { toScreen, k } = f;
  const at = (p: { x: number; y: number }) => toScreen(p.x, p.y);
  const show = tween(250, () => ({ comp: { vis: 1 } }));
  out.push(show);
  for (const m of moves) {
    if (m.kind === "measure") {
      // The ruler is laid along the width or the opposite way, whichever stays inside the card (0 at the needle).
      const c = at(m.at), t0 = (-m.toward * Math.PI) / 180, flipped = t0 + Math.PI;
      const fits = (t: number) => { const r = rulerWith(c, t, k); return rulerOverflow([r.x, r.y], t, k, f.card); };
      const t = fits(flipped) < fits(t0) - 1 ? flipped : t0;
      out.push(tween(650, () => ({ rul: { ...rulerWith(c, t, k), t, vis: 1 } })));
      out.push(tween(700, (s) => ({ comp: { x: c[0], y: c[1], r: 20, a: turnTo(s.comp.a, t), f: upright(t) } })));
      out.push(tween(900, () => ({ comp: { r: m.radius * 10 } })));
      out.push(pause(250));
      out.push(away(f, 600));
    } else if (m.kind === "swing") {
      const c = at(m.at), a0 = (-m.start * Math.PI) / 180, a1 = (-(m.start + m.sweep) * Math.PI) / 180;
      const way = upright((a0 + a1) / 2);
      out.push(tween(650, (s) => ({ comp: { x: c[0], y: c[1], r: m.radius * 10, a: turnTo(s.comp.a, a0), f: way } })));
      let ink: Ink | null = null;
      out.push({
        d: Math.max(500, Math.abs(m.sweep) * 9),
        init: (s) => { s.comp.a = a0; ink = { kind: "arc", c, r: m.radius * 10 * k, a0, a1, p: 0 }; s.ink.push(ink); return null; },
        run: (s, _c, p) => { s.comp.a = a0 + (a1 - a0) * p; if (ink) ink.p = p; },
      });
    } else if (m.kind === "rule") {
      const a = at(m.from), b = at(m.to), t = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]) / k;
      // The line lies along the middle of the ruler, or slides along it so the ruler stays inside the card.
      const middle = Math.max(0, (RULER - len) / 2);
      const fits = (mm: number) => { const r = rulerWith(a, t, k, mm); return rulerOverflow([r.x, r.y], t, k, f.card); };
      let mark = middle, least = fits(middle);
      for (let mm = 0; mm <= Math.max(0, RULER - len); mm += 2) { const o = fits(mm); if (o < least - 1 || (Math.abs(o - least) <= 1 && Math.abs(mm - middle) < Math.abs(mark - middle) && o <= least)) { least = Math.min(least, o); mark = mm; } }
      out.push(tween(800, () => ({ rul: { ...rulerWith(a, t, k, mark), t, vis: 1 } })));
      let ink: Ink | null = null;
      out.push({
        d: Math.max(500, len * 12),
        init: (s) => { ink = { kind: "line", from: a, to: b, p: 0 }; s.ink.push(ink); return null; },
        run: (s, _c, p) => { if (ink) ink.p = p; s.pen = p < 1 ? [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p] : null; },
      });
    } else if (m.kind === "mark") {
      const p = at(m.at);
      let ink: Ink | null = null;
      out.push({ d: 450, init: (s) => { ink = { kind: "mark", at: p, p: 0 }; s.ink.push(ink); return null; }, run: (s, _c, q) => { if (ink) ink.p = q; s.pen = q < 1 ? p : null; } });
    }
  }
  // The step's own frame shows as the ruler goes, so nothing drawn vanishes while it slides away.
  // After the last step both tools go, so the finished construction shows (Tim, 14 Dec 2026).
  if (last) out.push({ d: 0, reveal: true, run: () => {} }, away(f, 800), packUp(f, 800));
  return out;
}

/** Only the setting up of a whiteboard's first construction step (Tools ready): ruler, compasses opened, ruler away. */
export function readySegments(moves: ToolMove[], f: Frame): Segment[] {
  const first = moves.find((m) => m.kind === "measure");
  if (!first || first.kind !== "measure") return [];
  const swing = moves.find((m) => m.kind === "swing");
  const out = stepSegments([first], f, false);
  if (swing?.kind === "swing") {
    const a0 = (-swing.start * Math.PI) / 180;
    out.push(tween(500, (s) => ({ comp: { a: turnTo(s.comp.a, a0), f: upright(a0) } })));
  }
  return out;
}

export function inkPath(i: Ink): string {
  if (i.kind === "arc") {
    const e = i.a0 + (i.a1 - i.a0) * i.p, s: XY = [i.c[0] + i.r * Math.cos(i.a0), i.c[1] + i.r * Math.sin(i.a0)], t: XY = [i.c[0] + i.r * Math.cos(e), i.c[1] + i.r * Math.sin(e)];
    if (Math.abs(e - i.a0) >= 2 * Math.PI - 1e-3) {
      // A whole circle: two halves, as one arc whose ends meet draws nothing.
      const o: XY = [2 * i.c[0] - s[0], 2 * i.c[1] - s[1]];
      return `M${s[0]} ${s[1]}A${i.r} ${i.r} 0 1 1 ${o[0]} ${o[1]}A${i.r} ${i.r} 0 1 1 ${s[0]} ${s[1]}`;
    }
    return Math.abs(e - i.a0) < 1e-3 ? "" : `M${s[0]} ${s[1]}A${i.r} ${i.r} 0 ${Math.abs(e - i.a0) > Math.PI ? 1 : 0} ${e > i.a0 ? 1 : 0} ${t[0]} ${t[1]}`;
  }
  if (i.kind === "line") return `M${i.from[0]} ${i.from[1]}L${i.from[0] + (i.to[0] - i.from[0]) * i.p} ${i.from[1] + (i.to[1] - i.from[1]) * i.p}`;
  return "";
}

/** The pen's tools in screen pixels, from the tools' own frame (the frame they lie in, with the pen down too). */
const toolsOrigin = (): XY | null => { const svg = document.querySelector("svg.qb-maths-tools") ?? document.querySelector(".present .qb-stage-frame"); if (!svg) return null; const r = svg.getBoundingClientRect(); return [r.left, r.top]; };

/** How a teacher has the tools: stay put or hide after a step, and how fast (Settings > Preferences > Present). */
export function toolsSetting(): Required<ModelToolsSetting> {
  const s = readSettings().modelTools ?? {};
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { after: s.after ?? "stay", speed: reduce ? "off" : s.speed ?? "normal" };
}

/**
 * Plays construction steps over a Model board card. `play(moves, frame, last)` animates one step and calls `done`
 * when it ends (or is cut short by `finish`). The scene stays on screen afterwards when the pen's tools cannot take it.
 */
export function useConstructionTools(tools: PenTools | undefined) {
  const [scene, setScene] = useState<ToolScene | null>(null);
  const run = useRef<{ raf: number; segments: Segment[]; i: number; t0: number | null; ctx: unknown; s: ToolScene; done: () => void; frame: Frame; shown: boolean } | null>(null);
  const toolsRef = useRef(tools); toolsRef.current = tools;
  const held = useRef<ToolScene | null>(null);

  /** The scene to start from: the pen's tools where they lie, else the last scene, else resting by the drawing. */
  const startScene = (f: Frame): ToolScene => {
    const k = f.k, here = rest(f, 30), pen = toolsRef.current, origin = toolsOrigin();
    const before = held.current;
    let comp: Comp = { ...here.comp, vis: 0 }, rul: Rul = { ...here.rul, vis: 0 };
    if (before) { comp = { ...before.comp, vis: 1 }; rul = { ...before.rul }; }
    if (pen && origin) {
      const c = pen.state.compasses, r = pen.state.ruler;
      if (c && !Number.isNaN(c.x)) comp = { x: c.x + origin[0], y: c.y + origin[1], r: c.r, a: c.a, f: c.flip ?? 1, vis: 1 };
      if (r && !Number.isNaN(r.x)) rul = { x: r.x + origin[0], y: r.y + origin[1], t: r.t, vis: 1 };
    }
    return { comp, rul, pen: null, ink: [], k };
  };
  /** Ends the step: its last frame shows, and the tools go to the pen (stay put) or away (hide). */
  /** This board card's way to end its step at once (the rail's ruler or compasses pressed while it plays). */
  const finishRef = useRef<(() => unknown) | null>(null);
  const stopRef = useRef<() => void>(() => { finishRef.current?.(); });
  const finish = useCallback((handOver = true): ToolScene | null => {
    const r = run.current;
    if (!r) return null;
    cancelAnimationFrame(r.raf);
    if (endStep === stopRef.current) endStep = null;
    setBoardTools({ playing: false });
    for (; r.i < r.segments.length; r.i++) { const g = r.segments[r.i]; const ctx = r.t0 === null ? g.init?.(r.s) : r.ctx; g.run(r.s, ctx, 1); r.t0 = null; }
    run.current = null;
    // Cut short by the next step: that step carries on from here, so nothing goes to the pen in between.
    const shown = () => { if (!r.shown) { r.shown = true; r.done(); } };
    if (!handOver) return { ...r.s, comp: { ...r.s.comp }, rul: { ...r.s.rul }, ink: [], pen: null };
    const s = r.s, after = toolsSetting().after, pen = toolsRef.current, origin = toolsOrigin();
    s.ink = []; s.pen = null;
    // Hidden, the teacher's own ruler and compasses come back where they were.
    if (after === "hide") { held.current = null; setScene(null); setBoardTools({ handed: false }); if (pen && entry) pen.set({ ...pen.state, ruler: entry.ruler, compasses: entry.compasses }); }
    else if (pen && origin) {
      const flip: 1 | -1 = s.comp.f >= 0 ? 1 : -1;
      setBoardTools({ handed: s.rul.vis > 0.5 || s.comp.vis > 0.5 });
      pen.set({ ...pen.state, ruler: s.rul.vis > 0.5 ? { x: s.rul.x - origin[0], y: s.rul.y - origin[1], t: s.rul.t } : entry?.ruler, compasses: s.comp.vis > 0.5 ? { x: s.comp.x - origin[0], y: s.comp.y - origin[1], r: Math.round(s.comp.r), a: s.comp.a, flip } : entry?.compasses });
      held.current = null; setScene(null);
    } else { held.current = { ...s, comp: { ...s.comp }, rul: { ...s.rul } }; setScene(held.current); }
    shown();
    return null;
  }, []);
  finishRef.current = finish;
  const play = useCallback((segments: Segment[], f: Frame, done: () => void) => {
    const speed = toolsSetting().speed;
    const going = finish(!segments.length);
    if (!segments.length) { done(); return; }
    const s = going ? { ...going, k: f.k } : startScene(f);
    const pen = toolsRef.current;
    if (!entry) { const own = peekPen?.() ?? pen?.state; entry = { ruler: own?.ruler, compasses: own?.compasses }; }
    // The pen's ruler and compasses become the moving ones for the step.
    if (pen && (pen.state.ruler || pen.state.compasses)) pen.set({ ...pen.state, ruler: undefined, compasses: undefined });
    const rate = speed === "slow" ? 0.6 : 1;
    run.current = { raf: 0, segments, i: 0, t0: null, ctx: null, s, done, frame: f, shown: false };
    endStep = stopRef.current; setBoardTools({ playing: true });
    // No motion: the tools go straight to where the step leaves them.
    if (speed === "off") { finish(); return; }
    const tick = (ts: number) => {
      const r = run.current;
      if (!r) return;
      const g = r.segments[r.i];
      if (!g) { finish(); return; }
      if (g.reveal && !r.shown) { r.shown = true; r.done(); }
      if (r.t0 === null) { r.t0 = ts; r.ctx = g.init?.(r.s); }
      const d = g.d / rate, p = d ? Math.min(1, (ts - r.t0) / d) : 1;
      g.run(r.s, r.ctx, p);
      setScene({ ...r.s, comp: { ...r.s.comp }, rul: { ...r.s.rul }, ink: r.s.ink.map((i) => ({ ...i })) });
      if (p >= 1) { r.i++; r.t0 = null; }
      r.raf = requestAnimationFrame(tick);
    };
    run.current.raf = requestAnimationFrame(tick);
  }, [finish]);
  // A board closed mid-step leaves nothing behind.
  // The board puts the teacher's own tools back as it closes (toolsBeforeBoard), so a step cut short just stops.
  useEffect(() => () => { if (run.current) cancelAnimationFrame(run.current.raf); run.current = null; if (endStep === stopRef.current) { endStep = null; setBoardTools({ playing: false }); } }, []);
  // The pen coming out takes over tools left on the board.
  const penOut = !!tools;
  useEffect(() => {
    const h = held.current, pen = toolsRef.current, origin = toolsOrigin();
    if (!penOut || !h || !pen || !origin) return;
    held.current = null; setScene(null);
    pen.set({ ...pen.state, ...(h.rul.vis > 0.5 ? { ruler: { x: h.rul.x - origin[0], y: h.rul.y - origin[1], t: h.rul.t } } : {}), ...(h.comp.vis > 0.5 ? { compasses: { x: h.comp.x - origin[0], y: h.comp.y - origin[1], r: Math.round(h.comp.r), a: h.comp.a, flip: h.comp.f >= 0 ? 1 : -1 } } : {}) });
  }, [penOut]);
  /** Puts away tools still held on the board (the pen came out, or the card changed). */
  const drop = useCallback(() => { held.current = null; setScene(null); }, []);
  return { scene, play, finish, drop, playing: () => !!run.current };
}
