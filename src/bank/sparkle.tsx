/**
 * Rainbow and Galaxy sparkle pens (Tim, 28 Nov 2026: "kids love them", for special occasions). Each reveals one
 * glitter picture lying under the whole page: every stroke of that pen on a page shares one mask, so going over the
 * same place again shows the same glitter, never a second layer. A faint field of sparkles twinkles on top. The
 * movement runs on one shared, gentle clock (`sparkleClock.ts`), whatever the computer's reduced-motion setting, and
 * only paints where there is sparkle ink on a page that is on screen. Screen only, like all annotations.
 */
import { memo, useEffect, useMemo, useRef } from "react";
import { penOutline } from "./inkShape";
import { polylinePath, type Stroke } from "./annotations";
import { SPARKLES, sparkleWidth, type Sparkle } from "./sparkleColours";
import { onSparkleTick, sparkleTime } from "./sparkleClock";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const textures: { grain?: string; nebula?: string } = {};
function picture(w: number, h: number, paint: (x: CanvasRenderingContext2D, w: number, h: number) => void): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  let context: CanvasRenderingContext2D | null = null;
  try { context = canvas.getContext("2d"); } catch { /* No canvas (tests): plain colours stand in. */ }
  if (!context) return "";
  paint(context, w, h);
  return canvas.toDataURL();
}
/** Fine glitter grain, and a seamless nebula with stars; made once and shared by every page. */
function glitter() {
  textures.grain ??= picture(160, 160, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) { const v = rnd(); if (v < 0.22) { img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 40 + rnd() * 150; } else if (v < 0.5) img.data[i + 3] = 30 + rnd() * 90; }
    x.putImageData(img, 0, 0);
  });
  textures.nebula ??= picture(400, 400, (x, w, h) => {
    x.fillStyle = "#2b1470"; x.fillRect(0, 0, w, h);
    const blobs = ["#8e2ad0", "#d23a9a", "#1f6fe0", "#2fc0d8", "#9be3a8", "#4a2fd0", "#1a3fa8", "#8e2ad0"];
    // Every blob and star is drawn in all nine neighbouring tiles, so the picture repeats without a seam.
    const around = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [i * w, j * h]));
    for (let i = 0; i < 34; i++) {
      const cx = rnd() * w, cy = rnd() * h, r = 30 + rnd() * 80, c = blobs[i % blobs.length];
      for (const [dx, dy] of around) { const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r); g.addColorStop(0, c + "dd"); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    }
    for (let i = 0; i < 260; i++) {
      const sx = rnd() * w, sy = rnd() * h, a = 0.4 + rnd() * 0.6, r = rnd() < 0.9 ? 0.6 + rnd() * 0.8 : 1.6 + rnd() * 1.4;
      x.fillStyle = `rgba(255,255,255,${a})`;
      for (const [dx, dy] of around) { x.beginPath(); x.arc(sx + dx, sy + dy, r, 0, 7); x.fill(); }
    }
  });
  return textures as { grain: string; nebula: string };
}
const RAINBOW = ["#ff2d2d", "#ff9a1a", "#ffd91a", "#2fc850", "#1aa0ff", "#3b3fd8", "#a03be0", "#ff2d8a", "#ff2d2d"];

/** Where the moving pictures are after `ms` of movement: the rainbow drifts 255 by 128 every 9 s, the galaxy 128 by 64 every 30 s. */
const rainbowAt = (ms: number) => { const f = (ms / 9000) % 1; return `translate(${(255 * f).toFixed(2)} ${(128 * f).toFixed(2)})`; };
const galaxyAt = (ms: number) => { const f = (ms / 30000) % 1; return `translate(${(128 * f).toFixed(2)} ${(64 * f).toFixed(2)})`; };
/** Each of the three sparkle sets fades .1 → .7 → .1, out of step with the others. */
const twinkleAt = (ms: number, k: number) => {
  const dur = 3200 + k * 700, f = ((((ms - k * 1100) % dur) + dur) % dur) / dur;
  return (0.1 + 1.2 * (f < 0.5 ? f : 1 - f)).toFixed(3);
};

/** Glitter is painted in square tiles: only the tiles under sparkle ink, so a few strokes never repaint the whole page. */
const TILE = 96;
type Box = { x: number; y: number; width: number; height: number };
/** The tiles covering a pen's strokes, with room for the ink's width. */
function inkBox(strokes: Stroke[]): Box | undefined {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) {
    const pad = sparkleWidth(s.size) + 2;
    for (const [x, y] of s.points) { x0 = Math.min(x0, x - pad); y0 = Math.min(y0, y - pad); x1 = Math.max(x1, x + pad); y1 = Math.max(y1, y + pad); }
  }
  if (!(x1 > x0)) return undefined;
  const x = Math.floor(x0 / TILE) * TILE, y = Math.floor(y0 / TILE) * TILE;
  return { x, y, width: Math.ceil(x1 / TILE) * TILE - x, height: Math.ceil(y1 / TILE) * TILE - y };
}

/** One tile's four-pointed sparkles for one set: always the same for the same tile, so they never move as ink is added. */
const tileCache = new Map<string, string>();
function tileSparkles(i: number, j: number, k: number): string {
  const key = `${i},${j},${k}`;
  let d = tileCache.get(key);
  if (d !== undefined) return d;
  let s = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k + 1, 83492791)) >>> 0;
  s = s % 2147483646 + 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // About the old density of 0.00058 sparkles a square point: 5.35 a tile.
  const count = 5 + (r() < 0.35 ? 1 : 0);
  d = "";
  for (let n = 0; n < count; n++) {
    const cx = +((i + r()) * TILE).toFixed(1), cy = +((j + r()) * TILE).toFixed(1), q = +(0.85 + r()).toFixed(2), m = +(q * 0.2).toFixed(2);
    d += `M${cx} ${cy - q}L${cx + m} ${cy - m}L${cx + q} ${cy}L${cx + m} ${cy + m}L${cx} ${cy + q}L${cx - m} ${cy + m}L${cx - q} ${cy}L${cx - m} ${cy - m}Z`;
  }
  if (tileCache.size > 20000) tileCache.clear();
  tileCache.set(key, d);
  return d;
}

/** Four-pointed sparkles over the ink's tiles, in three sets that twinkle out of step; the shared clock sets their opacity. */
const Field = memo(function Field({ x, y, width, height }: Box) {
  const sets = useMemo(() => [0, 1, 2].map(k => {
    let d = "";
    for (let i = x / TILE; i < (x + width) / TILE; i++) for (let j = y / TILE; j < (y + height) / TILE; j++) d += tileSparkles(i, j, k);
    return d;
  }), [x, y, width, height]);
  const ms = sparkleTime();
  return <>{sets.map((d, k) => <g key={k} data-twinkle={k} opacity={twinkleAt(ms, k)}><path d={d} fill="#fff"/></g>)}</>;
});

/** One stroke's shape in its pen's mask; finished strokes are memoised, so only the stroke being drawn is reshaped. */
const MaskPath = memo(function MaskPath({ stroke: s }: { stroke: Stroke }) {
  return s.ruled
    ? <path d={polylinePath(s.points)} fill="none" stroke="#fff" strokeWidth={sparkleWidth(s.size)} strokeLinecap="round" strokeLinejoin="round"/>
    : <path d={penOutline(s.points, sparkleWidth(s.size), s.scale)} fill="#fff" stroke="#fff" strokeWidth={0.5}/>;
});

/**
 * The sparkle ink on one page: for each sparkle pen used, its glitter picture shown through all its strokes. The
 * glitter only moves while the page is on screen; `width` and `height` are the page's, kept for the callers.
 */
export function SparkleInk({ strokes, id }: { strokes: Stroke[]; width: number; height: number; id: string }) {
  const root = useRef<SVGGElement>(null), rainbow = useRef<SVGLinearGradientElement>(null), galaxy = useRef<SVGPatternElement>(null);
  const used = (Object.keys(SPARKLES) as Sparkle[]).filter(kind => strokes.some(s => s.colour === kind));
  const any = used.length > 0;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let stop: (() => void) | undefined;
    const tick = (ms: number) => {
      rainbow.current?.setAttribute("gradientTransform", rainbowAt(ms));
      galaxy.current?.setAttribute("patternTransform", galaxyAt(ms));
      el.querySelectorAll("[data-twinkle]").forEach(g => g.setAttribute("opacity", twinkleAt(ms, Number(g.getAttribute("data-twinkle")))));
    };
    const run = (on: boolean) => { if (on && !stop) stop = onSparkleTick(tick); else if (!on && stop) { stop(); stop = undefined; } };
    // Pages scrolled out of sight, and paper put away, cost nothing.
    if (typeof IntersectionObserver !== "function") { run(true); return () => run(false); }
    const seen = new IntersectionObserver(entries => run(entries.some(e => e.isIntersecting)));
    seen.observe(el);
    return () => { seen.disconnect(); run(false); };
  }, [any]);
  if (!any) return null;
  const { grain, nebula } = glitter(), ms = sparkleTime();
  return <g ref={root} className="qb-ink-sparkle">
    <defs>
      <pattern id={`${id}-grain`} patternUnits="userSpaceOnUse" width={45} height={45}>{grain && <image href={grain} width={45} height={45} preserveAspectRatio="none"/>}</pattern>
      <linearGradient ref={rainbow} id={`${id}-rainbow`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={255} y2={128} spreadMethod="repeat" gradientTransform={rainbowAt(ms)}>
        {RAINBOW.map((c, i) => <stop key={i} offset={i / (RAINBOW.length - 1)} stopColor={c}/>)}
      </linearGradient>
      <pattern ref={galaxy} id={`${id}-galaxy`} patternUnits="userSpaceOnUse" width={128} height={128} patternTransform={galaxyAt(ms)}>
        <rect width={128} height={128} fill="#4a2fd0"/>{nebula && <image href={nebula} width={128} height={128} preserveAspectRatio="none"/>}
      </pattern>
    </defs>
    {used.map(kind => {
      const mine = strokes.filter(s => s.colour === kind), box = inkBox(mine);
      if (!box) return null;
      return <g key={kind} data-sparkle={kind}>
        <mask id={`${id}-${kind}-mask`} maskUnits="userSpaceOnUse" {...box}>
          {mine.map(s => <MaskPath key={s.id} stroke={s}/>)}
        </mask>
        <g mask={`url(#${id}-${kind}-mask)`}>
          <rect {...box} fill={`url(#${id}-${kind})`}/>
          <rect {...box} fill={`url(#${id}-grain)`}/>
          <Field {...box}/>
        </g>
      </g>;
    })}
  </g>;
}
