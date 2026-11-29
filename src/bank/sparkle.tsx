/**
 * Rainbow and Galaxy sparkle pens (Tim, 28 Nov 2026: "kids love them", for special occasions). Each reveals one
 * glitter picture lying under the whole page: every stroke of that pen on a page shares one mask, so going over the
 * same place again shows the same glitter, never a second layer. A faint field of sparkles twinkles on top, still
 * when the computer asks for reduced motion. Screen only, like all annotations.
 */
import { memo, useMemo } from "react";
import { penOutline } from "./inkShape";
import { polylinePath, type Stroke } from "./annotations";
import { SPARKLES, sparkleWidth, type Sparkle } from "./sparkleColours";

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
const still = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Four-pointed sparkles spread across the page, in three sets that twinkle out of step. */
const Field = memo(function Field({ x: left, y: top, width, height, calm }: { x: number; y: number; width: number; height: number; calm: boolean }) {
  const sets = useMemo(() => {
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const count = Math.min(1500, Math.round(width * height * 0.00058));
    return [0, 1, 2].map(() => Array.from({ length: count }, () => {
      const cx = left + r() * width, cy = top + r() * height, k = 0.85 + r() * 1;
      return `M${cx} ${cy - k}L${cx + k * 0.2} ${cy - k * 0.2}L${cx + k} ${cy}L${cx + k * 0.2} ${cy + k * 0.2}L${cx} ${cy + k}L${cx - k * 0.2} ${cy + k * 0.2}L${cx - k} ${cy}L${cx - k * 0.2} ${cy - k * 0.2}Z`;
    }).join(""));
  }, [left, top, width, height]);
  return <>{sets.map((d, k) => <g key={k} opacity={calm ? 0.45 : 0.2}>
    {!calm && <animate attributeName="opacity" values=".1;.7;.1" dur={`${3.2 + k * 0.7}s`} begin={`${k * 1.1}s`} repeatCount="indefinite"/>}
    <path d={d} fill="#fff"/>
  </g>)}</>;
});

/** One stroke's shape in its pen's mask; finished strokes are memoised, so only the stroke being drawn is reshaped. */
const MaskPath = memo(function MaskPath({ stroke: s }: { stroke: Stroke }) {
  return s.ruled
    ? <path d={polylinePath(s.points)} fill="none" stroke="#fff" strokeWidth={sparkleWidth(s.size)} strokeLinecap="round" strokeLinejoin="round"/>
    : <path d={penOutline(s.points, sparkleWidth(s.size), s.scale)} fill="#fff" stroke="#fff" strokeWidth={0.5}/>;
});

/** The sparkle ink on one page: for each sparkle pen used, its glitter picture shown through all its strokes. */
export function SparkleInk({ strokes, width, height, id }: { strokes: Stroke[]; width: number; height: number; id: string }) {
  const used = (Object.keys(SPARKLES) as Sparkle[]).filter(kind => strokes.some(s => s.colour === kind));
  if (!used.length) return null;
  const { grain, nebula } = glitter(), calm = still();
  // Ink can run off the page into the white space around it, so the glitter reaches well past the page edges.
  const pad = Math.max(width, height) / 2, box = { x: -pad, y: -pad, width: width + 2 * pad, height: height + 2 * pad };
  return <g className="qb-ink-sparkle">
    <defs>
      <pattern id={`${id}-grain`} patternUnits="userSpaceOnUse" width={45} height={45}>{grain && <image href={grain} width={45} height={45} preserveAspectRatio="none"/>}</pattern>
      <linearGradient id={`${id}-rainbow`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={255} y2={128} spreadMethod="repeat">
        {RAINBOW.map((c, i) => <stop key={i} offset={i / (RAINBOW.length - 1)} stopColor={c}/>)}
        {!calm && <animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="255 128" dur="9s" repeatCount="indefinite"/>}
      </linearGradient>
      <pattern id={`${id}-galaxy`} patternUnits="userSpaceOnUse" width={128} height={128}>
        <rect width={128} height={128} fill="#4a2fd0"/>{nebula && <image href={nebula} width={128} height={128} preserveAspectRatio="none"/>}
        {!calm && <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="128 64" dur="30s" repeatCount="indefinite"/>}
      </pattern>
    </defs>
    {used.map(kind => <g key={kind} data-sparkle={kind}>
      <mask id={`${id}-${kind}-mask`} maskUnits="userSpaceOnUse" {...box}>
        {strokes.filter(s => s.colour === kind).map(s => <MaskPath key={s.id} stroke={s}/>)}
      </mask>
      <g mask={`url(#${id}-${kind}-mask)`}>
        <rect {...box} fill={`url(#${id}-${kind})`}/>
        <rect {...box} fill={`url(#${id}-grain)`}/>
        <Field {...box} calm={calm}/>
      </g>
    </g>)}
  </g>;
}
