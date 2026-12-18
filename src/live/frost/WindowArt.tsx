/**
 * The great window of Santa's Grotto on the board. A frosted pane melts with a flash of its team's colour, a sparkle
 * and a drip, then settles into its stained-glass colour with a thin rim of the team's colour, so the picture (star,
 * tree, sleigh, village, snowman) appears as the class melts the frost. Light comes through the clear glass: it glows,
 * blooms over the leading and spills coloured light onto the stone; as more clears, sunbeams fall into the Grotto, the
 * garland round the arch lights up bulb by bulb and the icicles shrink. A finished panel comes alive (the star
 * twinkles, the tree's lights flash, a sleigh crosses the moon, the village windows glow, the snowman tips his hat).
 * Only fixed shapes, numbers and colours go into the markup.
 */
import { memo, useMemo } from "react";
import { TEAMS } from "./frozenWindow";
import { ARCH, path, pointedArch, VIEW, type Panel } from "./windowArt";

type Props = {
  panels: Panel[];
  /** Lit puzzles: [round][team] lists the puzzle numbers (0 to 11) whose pane is clear. */
  lit: number[][][];
  /** Panes cleared in the last few seconds ("round-team-k"), for the sparkle. */
  fresh: string[];
  /** How much of the whole window is clear, 0 to 1. */
  clear: number;
};

const STONE = "#6d6258";

function Frame({ lancets }: { lancets: number }) {
  const outer = pointedArch(ARCH.left - 34, ARCH.right + 34, ARCH.spring, ARCH.top - 40, ARCH.bottom + 8, 30);
  const inner = pointedArch(ARCH.left, ARCH.right, ARCH.spring, ARCH.top, ARCH.bottom, 30);
  const wl = (682 - 118 - 18 * (lancets - 1)) / lancets;
  const mullions = Array.from({ length: lancets - 1 }, (_, i) => 118 + (i + 1) * wl + i * 18);
  return (
    <g className="fw-frame">
      {/* The stone surround, the tracery between the openings, and its joints. */}
      <path d={`${path(outer)} ${path(inner)}`} fillRule="evenodd" fill="url(#fw-stone)" />
      <path d={path(outer)} fill="none" stroke="#2c2621" strokeWidth="4" />
      <path d={`${path(inner)} M400 268 m-188 0 a188 188 0 1 0 376 0 a188 188 0 1 0 -376 0 Z ${lancetHoles(lancets)}`} fillRule="evenodd" fill="url(#fw-stone)" />
      <circle cx="400" cy="268" r="179" fill="none" stroke="#3a322b" strokeWidth="18" />
      <circle cx="400" cy="268" r="179" fill="none" stroke="#8a7d70" strokeWidth="3" strokeDasharray="2 22" />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        return <circle key={i} cx={400 + 179 * Math.cos(a)} cy={268 + 179 * Math.sin(a)} r="9" fill="#7d7166" stroke="#3a322b" strokeWidth="3" />;
      })}
      {mullions.map((x) => <rect key={x} x={x} y={478} width={18} height={500} fill="url(#fw-stone)" stroke="#3a322b" strokeWidth="2" />)}
      {/* Small quatrefoils in the corners above the lancets, glowing with the window. */}
      {[[170, 430], [630, 430], [150, 150], [650, 150]].map(([x, y]) => (
        <g key={`${x}-${y}`} className="fw-foil" transform={`translate(${x} ${y})`}>
          {[[0, -9], [9, 0], [0, 9], [-9, 0]].map(([dx, dy]) => <circle key={`${dx}${dy}`} cx={dx} cy={dy} r="9" />)}
        </g>
      ))}
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${ARCH.left - 34} ${520 + i * 36} h34 M${ARCH.right} ${538 + i * 36} h34`} stroke="#4a4038" strokeWidth="2" />)}
    </g>
  );
}

function lancetHoles(lancets: number): string {
  const wl = (682 - 118 - 18 * (lancets - 1)) / lancets;
  return Array.from({ length: lancets }, (_, i) => {
    const x0 = 118 + i * (wl + 18);
    return path(pointedArch(x0, x0 + wl, 478 + wl * 0.62, 478, 975, 14));
  }).join(" ");
}

/** The windowsill: snow, three candles, a robin and a sprig of holly; icicles that shrink as the sun comes in. */
function Sill({ clear }: { clear: number }) {
  const drop = 1 - 0.85 * clear;
  return (
    <g className="fw-sill">
      <rect x={ARCH.left - 48} y={ARCH.bottom} width={ARCH.right - ARCH.left + 96} height="30" rx="4" fill="url(#fw-stone)" stroke="#2c2621" strokeWidth="3" />
      <path d={`M${ARCH.left - 50} ${ARCH.bottom + 4} q20 -16 46 -6 q26 -12 50 -2 q30 -14 62 -3 q24 -10 50 0 q34 -14 70 -2 q26 -11 52 0 q30 -12 64 -1 q28 -13 58 -1 q24 -10 48 1 q28 -12 56 -2 q20 -8 38 4 v8 h-600z`} fill="#f4f8ff" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = ARCH.left - 36 + i * 29.5, len = (10 + ((i * 7) % 5) * 7) * drop;
        return <path key={i} d={`M${x - 5} ${ARCH.bottom + 29} L${x} ${ARCH.bottom + 29 + len} L${x + 5} ${ARCH.bottom + 29}Z`} className="fw-icicle" />;
      })}
      {[150, 652].map((x, i) => (
        <g key={x} transform={`translate(${x} ${ARCH.bottom - 4})`}>
          <ellipse cx="0" cy="-58" rx="22" ry="30" className="fw-halo" style={{ animationDelay: `${i * 0.7}s` }} />
          <rect x="-11" y="-46" width="22" height="46" rx="3" fill={i ? "#c8323a" : "#f4ead2"} stroke="#2c2621" strokeWidth="2" />
          <path d="M-11 -40 q11 6 22 0" stroke="#fff" strokeOpacity=".5" strokeWidth="2" fill="none" />
          <path d="M0 -46 v-6" stroke="#2c2621" strokeWidth="2" />
          <path d="M0 -76 C 8 -64 7 -54 0 -51 C -7 -54 -8 -64 0 -76Z" className="fw-flame" style={{ animationDelay: `${i * 0.37}s` }} />
        </g>
      ))}
      <g transform={`translate(560 ${ARCH.bottom - 2})`}><g className="fw-robin">
        <ellipse cx="0" cy="-16" rx="17" ry="14" fill="#7a5236" />
        <ellipse cx="5" cy="-13" rx="10" ry="9" fill="#e2543a" />
        <circle cx="12" cy="-28" r="9" fill="#7a5236" />
        <circle cx="15" cy="-30" r="1.8" fill="#14110f" />
        <path d="M20 -28 l8 2 l-8 2z" fill="#e8a33c" />
        <path d="M-16 -18 l-12 -6 l2 8z" fill="#5d3e28" />
        <path d="M-2 -2 v4 M4 -2 v4" stroke="#3a2a1e" strokeWidth="2" />
      </g></g>
      <g transform={`translate(${ARCH.left + 40} ${ARCH.bottom + 2})`}>
        <path d="M0 0 C 6 -16 20 -18 26 -10 C 20 -8 22 0 16 2 C 10 -4 4 4 0 0Z" fill="#2f8a4e" stroke="#1d5a33" strokeWidth="1.5" />
        <path d="M2 0 C -6 -14 -22 -14 -26 -6 C -20 -6 -20 2 -14 4 C -10 -2 -2 6 2 0Z" fill="#2f8a4e" stroke="#1d5a33" strokeWidth="1.5" />
        <circle cx="0" cy="-4" r="4.5" fill="#d8262f" /><circle cx="6" cy="-1" r="4" fill="#d8262f" /><circle cx="-5" cy="0" r="4" fill="#d8262f" />
      </g>
    </g>
  );
}

const BULBS = ["#e03a3e", "#ffc233", "#3fbf6e", "#5cc8ff", "#e0558a", "#ff8a3d", "#a66bff"];

/** A fir garland round the arch whose bulbs light one by one as the window clears. */
function Garland({ clear }: { clear: number }) {
  const arch = pointedArch(ARCH.left - 50, ARCH.right + 50, ARCH.spring, ARCH.top - 56, ARCH.spring + 90, 40);
  const line = arch.slice(1, -1);
  const d = `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
  const every = 3, bulbs = line.filter((_, i) => i % every === 1);
  return (
    <g className="fw-garland">
      <path d={d} className="fw-fir" />
      <path d={d} className="fw-fir is-tips" />
      <path d={d} className="fw-wire" />
      {bulbs.map(([x, y], i) => {
        const on = clear >= (i + 1) / (bulbs.length + 1);
        const colour = BULBS[i % BULBS.length];
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${(y + 10).toFixed(1)})`} className={on ? "fw-bulb is-on" : "fw-bulb"} style={{ ["--b" as string]: colour, animationDelay: `${(i % 5) * 0.4}s` }}>
            <rect x="-3.5" y="-5" width="7" height="5" rx="1" fill="#5a5048" />
            <ellipse cx="0" cy="5" rx="6" ry="8.5" />
          </g>
        );
      })}
    </g>
  );
}

/** Two stockings hanging from the sill, waiting for Christmas morning. */
function Stockings() {
  return (
    <g className="fw-stockings">
      {[[260, "#c8323a", "#f4f8ff"], [540, "#1f7a4d", "#f4f8ff"]].map(([x, body, cuff]) => (
        <g key={x as number} transform={`translate(${x} ${ARCH.bottom + 24})`}><g className="fw-stocking">
          <path d="M-4 0 v-6 M4 0 v-6" stroke="#2c2621" strokeWidth="2" />
          <path d="M-14 10 h28 v26 q0 10 8 12 l10 3 q8 4 4 11 q-4 6 -14 4 l-20 -6 q-16 -4 -16 -20z" fill={body as string} stroke="#2c2621" strokeWidth="2" />
          <rect x="-16" y="0" width="32" height="12" rx="4" fill={cuff as string} stroke="#2c2621" strokeWidth="2" />
          <circle cx="0" cy="34" r="3" fill="#ffd35a" />
        </g></g>
      ))}
    </g>
  );
}

function WindowArtInner({ panels, lit, fresh, clear }: Props) {
  const isLit = useMemo(() => {
    const s = new Set<string>();
    lit.forEach((teams, r) => teams.forEach((ks, t) => ks.forEach((k) => s.add(`${r}-${t}-${k}`))));
    return s;
  }, [lit]);
  const freshSet = useMemo(() => new Set(fresh), [fresh]);
  const lancets = panels.length - 1;
  return (
    <div className="fw-windowwrap">
    <svg className="fw-window" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={`The great window of Santa’s Grotto: ${Math.round(clear * 100)}% of the frost has melted`}>
      <defs>
        <linearGradient id="fw-stone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9a8c7d" /><stop offset=".5" stopColor={STONE} /><stop offset="1" stopColor="#4d443c" />
        </linearGradient>
        <radialGradient id="fw-sun" cx=".35" cy=".2" r=".9">
          <stop offset="0" stopColor="#fff4c2" stopOpacity="1" /><stop offset=".55" stopColor="#ffcf6a" stopOpacity=".55" /><stop offset="1" stopColor="#ff9f43" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fw-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0" /><stop offset=".22" stopColor="#fff3c4" stopOpacity=".7" /><stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
        <pattern id="fw-frost" width="90" height="90" patternUnits="userSpaceOnUse">
          <rect width="90" height="90" fill="#d9e6f4" />
          <path d="M0 0 L90 90 M90 0 L0 90 M45 0 v90 M0 45 h90" stroke="#f4f9ff" strokeWidth="1.2" opacity=".7" />
          <path d="M20 20 l10 4 M20 20 l4 10 M70 70 l-10 -4 M70 70 l-4 -10 M70 20 l-10 4 M70 20 l-4 10 M20 70 l10 -4 M20 70 l4 -10 M45 30 l-6 -6 M45 30 l6 -6 M45 60 l-6 6 M45 60 l6 6" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="45" cy="45" r="3" fill="#fff" /><circle cx="12" cy="60" r="1.6" fill="#fff" /><circle cx="76" cy="38" r="1.4" fill="#fff" />
        </pattern>
        <filter id="fw-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id="fw-glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7" /></filter>
        <radialGradient id="fw-back" cx=".5" cy=".35" r=".75">
          <stop offset="0" stopColor="#fffbe8" /><stop offset=".6" stopColor="#ffe9a8" /><stop offset="1" stopColor="#f0b860" />
        </radialGradient>
        <linearGradient id="fw-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".22" /><stop offset=".35" stopColor="#ffffff" stopOpacity=".04" /><stop offset=".6" stopColor="#ffffff" stopOpacity="0" /><stop offset=".8" stopColor="#ffffff" stopOpacity=".12" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        {panels.map((p) => <clipPath key={p.round} id={`fw-clip-${p.round}`}><path d={path(p.outline)} /></clipPath>)}
      </defs>

      <Garland clear={clear} />

      {/* Coloured light through the glass, spilling round the frame onto the Grotto's stone. */}
      <g className="fw-spill" filter="url(#fw-blur)" style={{ opacity: Math.min(0.9, 0.15 + clear * 1.1) }}>
        {panels.map((p) => p.panes.map((pane) => isLit.has(`${p.round}-${pane.team}-${pane.k}`) && (
          <path key={`${p.round}-${pane.team}-${pane.k}`} d={path(pane.pts)} fill={pane.glass} transform="translate(400 540) scale(1.12) translate(-400 -540)" />
        )))}
      </g>

      {panels.map((p) => {
        const done = p.panes.every((pane) => isLit.has(`${p.round}-${pane.team}-${pane.k}`));
        const share = p.panes.filter((pane) => isLit.has(`${p.round}-${pane.team}-${pane.k}`)).length / p.panes.length;
        return (
          <g key={p.round} clipPath={`url(#fw-clip-${p.round})`} className={`fw-glasspanel fw-k-${p.kind}${done ? " is-done" : ""}`}>
            <path d={path(p.outline)} fill="#0d1530" />
            {/* Daylight behind the glass: it shows through every clear pane, brighter as the panel clears. */}
            <rect x={p.box[0]} y={p.box[1]} width={p.box[2] - p.box[0]} height={p.box[3] - p.box[1]} fill="url(#fw-back)" style={{ opacity: 0.35 + 0.45 * Math.max(share, clear) }} />
            {p.panes.map((pane) => {
              const key = `${p.round}-${pane.team}-${pane.k}`;
              if (!isLit.has(key)) return null;
              return (
                <g key={key}>
                  <path d={path(pane.pts)} fill={pane.glass} className={pane.tag ? `fw-glass fw-t-${pane.tag}` : "fw-glass"} />
                  <path d={path(pane.rim)} fill="none" stroke={TEAMS[pane.team].colour} className="fw-rim" />
                </g>
              );
            })}
            <rect x={p.box[0]} y={p.box[1]} width={p.box[2] - p.box[0]} height={p.box[3] - p.box[1]} fill="url(#fw-sheen)" className="fw-sheen" />
            <rect x={p.box[0]} y={p.box[1]} width={p.box[2] - p.box[0]} height={p.box[3] - p.box[1]} fill="url(#fw-sun)" className="fw-sun" style={{ opacity: 0.03 + 0.08 * Math.max(share, clear) }} />
            {p.panes.map((pane) => {
              const key = `${p.round}-${pane.team}-${pane.k}`;
              return <path key={key} d={path(pane.pts)} className={`fw-frost${isLit.has(key) ? " is-melted" : ""}`} />;
            })}
            {p.panes.map((pane) => {
              const key = `${p.round}-${pane.team}-${pane.k}`;
              return freshSet.has(key) ? <path key={`f${key}`} d={path(pane.pts)} fill={TEAMS[pane.team].colour} className="fw-flash" /> : null;
            })}
            <path d={p.panes.map((pane) => path(pane.pts)).join(" ")} className="fw-leads" />
            <path d={p.motif.map(path).join(" ")} className="fw-motif" />
            <g dangerouslySetInnerHTML={{ __html: p.paint }} />
          </g>
        );
      })}

      {/* Light blooming out of the clear glass over the leading. */}
      <g className="fw-bloom" filter="url(#fw-glow)" style={{ opacity: 0.12 + 0.14 * clear }}>
        {panels.map((p) => (
          <g key={p.round} clipPath={`url(#fw-clip-${p.round})`}>
            {p.panes.map((pane) => isLit.has(`${p.round}-${pane.team}-${pane.k}`) && <path key={`${pane.team}-${pane.k}`} d={path(pane.pts)} fill={pane.glass} />)}
          </g>
        ))}
      </g>

      {/* A sparkle and a drip on every pane that has just melted. */}
      {panels.map((p) => p.panes.map((pane) => {
        const key = `${p.round}-${pane.team}-${pane.k}`;
        if (!freshSet.has(key)) return null;
        return (
          <g key={`s${key}`} transform={`translate(${pane.c[0].toFixed(1)} ${pane.c[1].toFixed(1)})`}>
            <path className="fw-spark" d="M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5Z" />
            <ellipse className="fw-drip" cx="0" cy="6" rx="2.6" ry="4" />
          </g>
        );
      }))}

      <Frame lancets={lancets} />

    </svg>
    {/* The moving decoration sits in its own layer on top, so its animations never repaint the glass and its blurs. */}
    <svg className="fw-window fw-deco" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      {/* Sunbeams into the Grotto, with dust glittering in them. */}
      {clear > 0 && <g className="fw-beams" style={{ opacity: Math.min(0.75, clear * 0.9) }}>
        {[[230, 60], [400, 90], [560, 70]].map(([x, w], i) => (
          <path key={x} d={`M${x - w / 2} 300 L${x + w / 2} 300 L${x + w * 2.6} ${VIEW.h} L${x - w * 0.4} ${VIEW.h}Z`} fill="url(#fw-beam)" className="fw-beam" style={{ animationDelay: `${i * 1.3}s` }} />
        ))}
        {Array.from({ length: Math.round(8 + clear * 34) }, (_, i) => (
          <circle key={i} cx={180 + ((i * 97) % 470)} cy={160 + ((i * 211) % 800)} r={1 + (i % 3) * 0.7} className="fw-mote" style={{ animationDelay: `${-(i % 9) * 1.1}s`, animationDuration: `${7 + (i % 5)}s` }} />
        ))}
      </g>}

      <Sill clear={clear} />
      <Stockings />
    </svg>
    </div>
  );
}

export const WindowArt = memo(WindowArtInner);
