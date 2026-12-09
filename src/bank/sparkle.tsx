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
import { galaxyAt, glitter, inkBox, RAINBOW, rainbowAt, TILE, tileSparkles, twinkleAt, type Box } from "./sparklePaint";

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
