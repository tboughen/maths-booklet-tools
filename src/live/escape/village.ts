/**
 * The North Pole village at night, as SVG markup: four buildings, each with a garland for each of its three repairs
 * and one bulb on it for each team; the Great Tree in the square, whose lights come on with the whole class's
 * progress; the star on top when every light is on; and Santa's sleigh, which takes off and keeps flying across the
 * moon once the class launches it. Windows, lamps, chimney smoke and the aurora warm up as the lights come back.
 * Only fixed names and colours go into the markup (never typed text). The moving parts are CSS classes in escape.css.
 */
import { ROOMS, ROOM_QUESTIONS, TEAMS } from "./lightsOut";

type Building = { x: number; w: number; y: number; wall: string; shade: string; roof: string; kind: "workshop" | "bakery" | "stables" | "observatory" };
const BUILDINGS: Building[] = [
  { x: 16, w: 134, y: 300, wall: "#9b3030", shade: "#7a2222", roof: "#4e1717", kind: "workshop" },
  { x: 176, w: 118, y: 330, wall: "#c08a52", shade: "#9a6a3a", roof: "#5e3820", kind: "bakery" },
  { x: 508, w: 118, y: 322, wall: "#7c5434", shade: "#5f3f26", roof: "#3e2717", kind: "stables" },
  { x: 646, w: 138, y: 298, wall: "#40538c", shade: "#2f3f70", roof: "#28355e", kind: "observatory" },
];
const GROUND = 430;
// Bulb spots on the tree, from a fixed little generator so the tree looks the same on every board.
const TREE: [number, number][] = (() => {
  const out: [number, number][] = [];
  let sd = 11;
  const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  while (out.length < 70) {
    const y = 120 + r() * 270, half = (y - 95) * 0.29, x = 400 + (r() * 2 - 1) * half;
    if (Math.abs(x - 400) < half - 5) out.push([x, y]);
  }
  return out.sort((a, b) => b[1] - a[1]);
})();
const STARS = [[60, 50], [150, 90], [250, 40], [540, 60], [600, 150], [770, 190], [110, 170], [300, 120], [470, 30], [350, 64], [560, 210], [200, 20], [420, 18], [30, 120], [760, 24]];
const TREE_COLOURS = ["#ffd35a", "#e03a3e", "#8fd3ff", "#4cc27a", "#ff8a3d"];
const f1 = (x: number) => x.toFixed(1);

/** A star with five points, centred on (x, y). */
function star(x: number, y: number, r: number, fill: string, extra = ""): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    return `${f1(x + rr * Math.cos(a))},${f1(y + rr * Math.sin(a))}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}" ${extra}/>`;
}

/** A row of icicles hanging under an eave from x0 to x1. */
function icicles(x0: number, x1: number, y: number): string {
  let s = "";
  for (let x = x0 + 4, i = 0; x < x1 - 4; x += 9, i++) {
    const len = 5 + ((i * 7) % 4) * 3;
    s += `<path d="M${f1(x)} ${y} l3 ${len} l3 -${len}Z" fill="#dff1ff" opacity=".9"/>`;
  }
  return s;
}

/** A four-pane window with a frame, a snowy sill and a warm glow when the lights are back. */
function window4(x: number, y: number, w: number, h: number, glow: string, lit: boolean): string {
  return `${lit ? `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="8" fill="#ffd98a" opacity=".22"/>` : ""}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${glow}" stroke="#3a2416" stroke-width="2.5"/>
    <path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="#3a2416" stroke-width="2"/>
    <rect x="${x - 3}" y="${y + h}" width="${w + 6}" height="4" rx="2" fill="#f6f8ff"/>`;
}

/** A holly wreath with a red bow. */
const wreath = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#1f7a4d" stroke-width="4.5"/><circle cx="${x - 4}" cy="${y - 5}" r="1.4" fill="#e03a3e"/><circle cx="${x + 5}" cy="${y - 2}" r="1.4" fill="#e03a3e"/><path d="M${x - 4} ${y + 7} l4 -3 l4 3 l-2 4 l-2 -2 l-2 2Z" fill="#e03a3e"/>`;

function building(b: Building, ri: number, done: number[][], playing: number): string {
  const has = (t: number, q: number) => done[t]?.includes(q);
  const qs = ROOM_QUESTIONS[ri];
  let rl = 0;
  for (let t = 0; t < playing; t++) for (const q of qs) if (has(t, q)) rl++;
  const rf = playing ? rl / (playing * 3) : 0;
  const glow = rf >= 1 ? "#ffd98a" : rf > 0 ? `rgba(255,217,138,${(0.25 + rf * 0.6).toFixed(2)})` : "#1a2140";
  const cx = b.x + b.w / 2, h = GROUND - b.y;
  const wall = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${h}" fill="${b.wall}"/><rect x="${f1(b.x + b.w * 0.6)}" y="${b.y}" width="${f1(b.w * 0.4)}" height="${h}" fill="${b.shade}" opacity=".55"/>`;
  // Roof, with its own snow and a chimney (the observatory has a dome instead).
  let roof = "";
  if (b.kind === "observatory") {
    const r = b.w / 2 - 12;
    roof = `<path d="M${b.x + 12} ${b.y} A${r} ${r} 0 0 1 ${b.x + b.w - 12} ${b.y}Z" fill="${b.roof}"/>
      <path d="M${b.x + 20} ${b.y - 12} A${r - 9} ${r - 9} 0 0 1 ${cx - 6} ${b.y - r + 2}" stroke="#f6f8ff" stroke-width="7" fill="none" stroke-linecap="round"/>
      <rect x="${cx - 7}" y="${b.y - r + 4}" width="14" height="${r - 6}" fill="#0b1230"/>
      <g transform="rotate(-34 ${cx + 6} ${b.y - 36})"><rect x="${cx + 2}" y="${b.y - 42}" width="58" height="12" rx="5" fill="#c9d1ea"/><rect x="${cx + 54}" y="${b.y - 44}" width="9" height="16" rx="3" fill="#ffd35a"/></g>
      <path d="M${cx} ${b.y - r} V${b.y - r - 16}" stroke="#c9d1ea" stroke-width="2"/>${star(cx, b.y - r - 20, 7, rf > 0 ? "#ffd35a" : "#7d86a8", 'class="lo-spin"')}`;
  } else {
    const peak = b.y - 52, left = b.x - 10, right = b.x + b.w + 10;
    const chX = b.x + b.w * 0.68, roofAt = b.y - 52 * ((right - chX) / (right - cx));
    const smoke = rf > 0 ? [0, 1, 2].map((i) => `<circle class="lo-smoke" style="animation-delay:-${i * 1.3}s" cx="${f1(chX + 8)}" cy="${f1(roofAt - 26)}" r="${6 + i}" fill="#d9def0"/>`).join("") : "";
    roof = `${smoke}<rect x="${f1(chX)}" y="${f1(roofAt - 24)}" width="16" height="30" fill="#6b3a2a"/><rect x="${f1(chX - 2)}" y="${f1(roofAt - 28)}" width="20" height="6" rx="3" fill="#f6f8ff"/>
      <path d="M${left} ${b.y} L${cx} ${peak} L${right} ${b.y}Z" fill="${b.roof}"/>
      <path d="M${left - 2} ${b.y + 1} L${cx} ${peak - 3} L${right + 2} ${b.y + 1} Q${right - 6} ${b.y + 10} ${right - 14} ${b.y + 5} Q${right - 24} ${b.y + 12} ${right - 32} ${b.y + 6} L${cx} ${peak + 9} L${left + 30} ${b.y + 6} Q${left + 20} ${b.y + 13} ${left + 12} ${b.y + 6} Q${left + 5} ${b.y + 11} ${left - 2} ${b.y + 1}Z" fill="#f6f8ff"/>
      ${icicles(left + 14, right - 14, b.y + 4)}`;
  }
  // Each building's own touch.
  let extra = "";
  let door = `<path d="M${cx - 14} ${GROUND} V${GROUND - 34} a14 14 0 0 1 28 0 V${GROUND}Z" fill="${rf >= 1 ? "#ffd98a" : "#3a2216"}" stroke="#2a170e" stroke-width="2"/><circle cx="${cx + 8}" cy="${GROUND - 16}" r="1.8" fill="#ffd35a"/>${wreath(cx, GROUND - 38)}`;
  if (b.kind === "workshop")
    extra = `<g transform="translate(${cx - 13} ${b.y - 30})"><rect width="26" height="20" rx="2" fill="#4cc27a"/><rect x="11" width="4" height="20" fill="#ffd35a"/><path d="M13 0 q-12 -12 -12 -2 q0 4 12 2 q12 2 12 -2 q0 -10 -12 2" fill="#ffd35a"/></g>`;
  if (b.kind === "bakery")
    extra = `<path d="M${b.x + b.w - 26} ${b.y + 4} v10" stroke="#3a2216" stroke-width="2"/><circle cx="${b.x + b.w - 26}" cy="${b.y + 28}" r="14" fill="#f3e2c0" stroke="#3a2216" stroke-width="2"/><circle cx="${b.x + b.w - 26}" cy="${b.y + 28}" r="9" fill="#c98a45"/>${star(b.x + b.w - 26, b.y + 28, 6, "#f3e2c0")}`;
  if (b.kind === "stables") {
    door = `<rect x="${cx - 18}" y="${GROUND - 40}" width="36" height="40" fill="${rf >= 1 ? "#ffd98a" : "#5a2a1a"}" stroke="#f3e2c0" stroke-width="2.5"/><path d="M${cx - 18} ${GROUND - 40} L${cx + 18} ${GROUND} M${cx + 18} ${GROUND - 40} L${cx - 18} ${GROUND} M${cx} ${GROUND - 40} V${GROUND}" stroke="#f3e2c0" stroke-width="2.5"/>
      <path d="M${cx - 7} ${GROUND - 46} a7 7 0 1 1 14 0" stroke="#c9d1ea" stroke-width="3.5" fill="none"/>`;
    extra = `<rect x="${b.x + b.w - 30}" y="${GROUND - 16}" width="34" height="16" rx="3" fill="#e8c45a"/><path d="M${b.x + b.w - 26} ${GROUND - 11} h26 M${b.x + b.w - 26} ${GROUND - 5} h26" stroke="#b8902a" stroke-width="1.5"/>`;
  }
  const windows = window4(b.x + 12, GROUND - 46, 24, 22, glow, rf > 0) + window4(b.x + b.w - 36, GROUND - 46, 24, 22, glow, rf > 0);
  const garlands = qs.map((q, gi) => {
    const y0 = b.y + 16 + gi * 16;
    const bulbs = Array.from({ length: playing }, (_, t) => {
      const u = (t + 0.5) / playing, x = f1(b.x + 8 + u * (b.w - 16)), y = f1(y0 + 2 + Math.sin(u * Math.PI) * 8);
      return has(t, q)
        ? `<g class="lo-tw" style="animation-delay:-${((t * 0.37 + gi * 0.6) % 2.4).toFixed(2)}s"><circle cx="${x}" cy="${y}" r="7.5" fill="${TEAMS[t].colour}" opacity=".28"/><ellipse cx="${x}" cy="${y}" rx="3.2" ry="4" fill="${TEAMS[t].colour}"/></g>`
        : `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="3" fill="#2a3352"/>`;
    }).join("");
    return `<path d="M${b.x + 4} ${y0} Q${cx} ${y0 + 18} ${b.x + b.w - 4} ${y0}" stroke="#141a2e" stroke-width="1.3" fill="none"/>${bulbs}`;
  }).join("");
  const sign = signboard(cx, ROOMS[ri].replace(/^The /, ""), b.kind, rf >= 1);
  const pile = `<ellipse cx="${b.x + 18}" cy="${GROUND + 1}" rx="22" ry="7" fill="#f6f8ff"/><ellipse cx="${b.x + b.w - 14}" cy="${GROUND + 2}" rx="18" ry="6" fill="#eef3ff"/>`;
  return `<g>${wall}${roof}${extra}${windows}${door}${garlands}${pile}${sign}</g>`;
}

/** A wooden signboard on two posts, with snow on top and a sprig of holly; it lights up when the building is done. */
function signboard(cx: number, name: string, kind: Building["kind"], lit: boolean): string {
  const w = name.length * 7.1 + 24, x = cx - w / 2, y = GROUND + 2, h = 24;
  const board = kind === "stables"
    ? `<path d="M${f1(x)} ${y} H${f1(x + w - 8)} L${f1(x + w + 4)} ${y + h / 2} L${f1(x + w - 8)} ${y + h} H${f1(x)}Z" fill="#8a5530" stroke="#4a2a16" stroke-width="2"/>`
    : kind === "observatory"
      ? `<rect x="${f1(x)}" y="${y}" width="${f1(w)}" height="${h}" rx="12" fill="#2f3f70" stroke="#c9a24a" stroke-width="2"/>`
      : `<rect x="${f1(x)}" y="${y}" width="${f1(w)}" height="${h}" rx="5" fill="#8a5530" stroke="#4a2a16" stroke-width="2"/><path d="M${f1(x + 6)} ${y + 8} h${f1(w - 12)} M${f1(x + 6)} ${y + 17} h${f1(w - 12)}" stroke="#6e4224" stroke-width="1" opacity=".6"/>`;
  let snow = `M${f1(x - 2)} ${y + 3} Q${f1(x - 2)} ${y - 5} ${f1(x + 8)} ${y - 4}`;
  for (let k = 0; k < Math.floor(w / 16); k++) snow += ` q8 -4 16 0`;
  snow += ` L${f1(x + w)} ${y - 3} Q${f1(x + w + 3)} ${y + 2} ${f1(x + w - 4)} ${y + 3}Z`;
  const holly = `<g transform="translate(${f1(x + 4)} ${y + 2})"><path d="M0 0 q-8 -2 -10 4 q5 0 4 4 q6 -2 6 -8Z M0 0 q2 -8 8 -9 q-1 5 3 6 q-4 5 -11 3Z" fill="#1f7a4d"/><circle cx="1" cy="1" r="2" fill="#e03a3e"/><circle cx="4" cy="-1" r="2" fill="#e03a3e"/></g>`;
  return `${lit ? `<rect x="${f1(x - 6)}" y="${y - 6}" width="${f1(w + 12)}" height="${h + 12}" rx="14" fill="#ffd35a" opacity=".3"/>` : ""}
    <path d="M${f1(x + 10)} ${y + h} v14 M${f1(x + w - 14)} ${y + h} v14" stroke="#4a2a16" stroke-width="4" stroke-linecap="round"/>
    ${board}<path d="${snow}" fill="#f6f8ff"/>${holly}
    <text x="${f1(cx + 4)}" y="${y + 16.5}" text-anchor="middle" fill="${lit ? "#ffe9a8" : "#fff4d6"}" font-family="Georgia, serif" font-weight="700" font-size="13">${name}</text>`;
}

function lamp(x: number, on: boolean): string {
  return `${on ? `<circle cx="${x}" cy="${GROUND - 52}" r="22" fill="#ffd98a" opacity=".25"/>` : ""}<path d="M${x} ${GROUND + 2} V${GROUND - 46}" stroke="#20263a" stroke-width="4"/>
    <rect x="${x - 7}" y="${GROUND - 60}" width="14" height="16" rx="3" fill="${on ? "#ffe9a8" : "#39405a"}" stroke="#20263a" stroke-width="3"/><path d="M${x - 9} ${GROUND - 60} h18 l-9 -7Z" fill="#20263a"/><rect x="${x - 9}" y="${GROUND - 68}" width="18" height="4" rx="2" fill="#f6f8ff"/>
    <path d="M${x - 3} ${GROUND - 36} c-8 -6 -8 6 0 4 M${x + 3} ${GROUND - 36} c8 -6 8 6 0 4" stroke="#e03a3e" stroke-width="3" fill="none"/>`;
}

/** Santa, his sleigh of presents and two reindeer, the second with a nose that glows once any light is on. */
export function santaSleighSvg(glowNose: boolean): string {
  const reindeer = [0, 1].map((i) => `<g transform="translate(${190 + i * 50} -8)">
      <ellipse cx="0" cy="0" rx="19" ry="10" fill="#9a6640"/><ellipse cx="-2" cy="3" rx="11" ry="5" fill="#c8956a"/>
      <path d="M14 -4 l10 -14" stroke="#9a6640" stroke-width="8" stroke-linecap="round"/><ellipse cx="27" cy="-21" rx="8" ry="6.5" fill="#9a6640"/>
      <path d="M23 -26 l-5 -11 l-5 3 M23 -32 l-1 -6 M29 -27 l4 -11 l5 2" stroke="#e8d3b0" stroke-width="2.5" stroke-linecap="round" fill="none"/>
      <circle cx="28" cy="-23" r="1.6" fill="#14203f"/><path d="M-11 8 l-3 13 M-3 9 v13 M7 9 l2 13 M13 7 l5 12" stroke="#5a3a26" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M-14 -6 Q-2 2 12 -8" stroke="#e03a3e" stroke-width="3" fill="none"/><circle cx="0" cy="-1" r="2.2" fill="#ffd35a"/>
      ${i ? `<circle cx="35" cy="-20" r="${glowNose ? 7 : 0}" fill="#ff3b3b" opacity=".3"/><circle cx="35" cy="-20" r="3.8" fill="${glowNose ? "#ff3b3b" : "#6b2b2b"}"/>` : `<circle cx="35" cy="-20" r="2.6" fill="#3a2216"/>`}
    </g>`).join("");
  const trail = Array.from({ length: 9 }, (_, i) => star(-14 - i * 17, 14 + Math.sin(i * 0.9) * 8, 6 - i * 0.5, i % 2 ? "#fff6c2" : "#ffd35a", `class="lo-trail" style="animation-delay:-${(i * 0.15).toFixed(2)}s"`)).join("");
  return `<g class="lo-trailset">${trail}</g>
    <path d="M128 -6 Q160 -14 176 -10 M128 0 Q170 2 222 -14" stroke="#7a4a2a" stroke-width="2" fill="none"/>
    ${reindeer}
    <path d="M2 24 H144 Q164 24 160 8" stroke="#ffd35a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M30 16 v8 M110 16 v8" stroke="#ffd35a" stroke-width="3"/>
    <ellipse cx="40" cy="-32" rx="22" ry="16" fill="#8a5a2a"/><path d="M28 -46 q12 -8 24 0" stroke="#5a3a1a" stroke-width="3" fill="none"/>
    <rect x="22" y="-30" width="16" height="14" rx="2" fill="#4cc27a"/><rect x="28" y="-30" width="4" height="14" fill="#ffd35a"/>
    <g><path d="M70 -14 q2 -28 18 -30 q16 2 18 30Z" fill="#d6262c"/><path d="M72 -20 h32" stroke="#14203f" stroke-width="5"/><rect x="84" y="-23" width="8" height="6" fill="#ffd35a"/>
      <circle cx="88" cy="-52" r="10" fill="#f7d2b2"/><path d="M78 -50 q10 22 20 0 q-4 6 -10 6 q-6 0 -10 -6Z" fill="#fff"/><circle cx="85" cy="-54" r="1.5" fill="#14203f"/><circle cx="92" cy="-54" r="1.5" fill="#14203f"/><circle cx="88.5" cy="-50" r="2.4" fill="#f59a9a"/>
      <path d="M77 -58 q10 -20 26 -6 l-3 4 q-8 -6 -21 4Z" fill="#d6262c"/><circle cx="104" cy="-52" r="4" fill="#fff"/><rect x="76" y="-61" width="25" height="6" rx="3" fill="#fff"/>
      <g class="lo-wave"><path d="M102 -34 l16 -18" stroke="#d6262c" stroke-width="7" stroke-linecap="round"/><circle cx="119" cy="-53" r="4.5" fill="#14203f"/></g></g>
    <path d="M10 -18 H118 Q134 -18 132 0 L124 18 H24 Q6 18 8 0Z" fill="#b71c1c"/><path d="M10 -18 H118 Q134 -18 132 0 L126 4 H16Z" fill="#e03a3e"/>
    <path d="M18 -8 q20 10 40 0 q20 10 40 0 q16 8 28 0" stroke="#ffd35a" stroke-width="2.5" fill="none"/>`;
}

/** done[t] lists the questions team t has lit. */
export function villageSvg(done: number[][], playing: number, launched: boolean): string {
  let lit = 0;
  for (let t = 0; t < playing; t++) lit += done[t].length;
  const total = playing * 12, frac = total ? lit / total : 0, all = lit === total && total > 0;
  const on = Math.round(frac * TREE.length);
  const tree = TREE.map(([x, y], i) => (i < on
    ? `<g class="lo-tw" style="animation-delay:-${((i * 0.29) % 2.4).toFixed(2)}s"><circle cx="${f1(x)}" cy="${f1(y)}" r="9" fill="#ffd35a" opacity=".2"/><circle cx="${f1(x)}" cy="${f1(y)}" r="4" fill="${TREE_COLOURS[i % 5]}"/></g>`
    : `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.6" fill="#0b2a1c"/>`)).join("");
  const pines = [[40, 300], [95, 290], [455, 300], [600, 286], [700, 292], [262, 296], [770, 300]].map(([x, y]) => `<path d="M${x} ${y - 40} l14 40 h-28Z" fill="#14294d"/><path d="M${x} ${y - 40} l5 14 h-10Z" fill="#c9d6f0" opacity=".6"/>`).join("");
  const gifts = `<rect x="350" y="${GROUND - 22}" width="26" height="22" rx="2" fill="#e03a3e"/><rect x="360" y="${GROUND - 22}" width="6" height="22" fill="#ffd35a"/>
    <rect x="424" y="${GROUND - 16}" width="30" height="16" rx="2" fill="#4c7ae0"/><rect x="436" y="${GROUND - 16}" width="6" height="16" fill="#fff"/>
    <rect x="384" y="${GROUND - 12}" width="18" height="12" rx="2" fill="#ffd35a"/><rect x="391" y="${GROUND - 12}" width="4" height="12" fill="#e03a3e"/>`;
  const snowman = `<g transform="translate(772 498) scale(.68)"><ellipse cx="0" cy="26" rx="26" ry="6" fill="#dde6fa"/><circle cx="0" cy="12" r="18" fill="#fff"/><circle cx="0" cy="-14" r="13" fill="#fff"/><circle cx="0" cy="-34" r="10" fill="#fff"/>
    <rect x="-9" y="-56" width="18" height="14" fill="#14203f"/><rect x="-13" y="-44" width="26" height="4" fill="#14203f"/><rect x="-9" y="-48" width="18" height="3" fill="#e03a3e"/>
    <circle cx="-3.5" cy="-36" r="1.6" fill="#14203f"/><circle cx="3.5" cy="-36" r="1.6" fill="#14203f"/><path d="M0 -33 l9 2 l-9 2Z" fill="#ff8a3d"/>
    <path d="M-11 -24 q11 7 22 0 l2 5 q-13 7 -26 0Z" fill="#e03a3e"/><path d="M6 -20 l4 14 l5 -1 l-3 -13Z" fill="#e03a3e"/>
    <circle cx="0" cy="-16" r="1.8" fill="#14203f"/><circle cx="0" cy="-8" r="1.8" fill="#14203f"/>
    <path d="M-12 -12 l-18 -12 M-26 -21 l-3 -7 M12 -12 l18 -10" stroke="#5a3320" stroke-width="2.5" stroke-linecap="round"/></g>`;
  return `<defs>
    <linearGradient id="lo-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071029"/><stop offset=".7" stop-color="#1b2f66"/><stop offset="1" stop-color="#2c4a8f"/></linearGradient>
    <linearGradient id="lo-aur" x1="0" x2="1"><stop offset="0" stop-color="#4cffb0" stop-opacity="0"/><stop offset=".3" stop-color="#4cffb0"/><stop offset=".7" stop-color="#7ad7ff"/><stop offset="1" stop-color="#b48cff" stop-opacity="0"/></linearGradient>
    <linearGradient id="lo-tree" x1="0" x2="1"><stop offset="0" stop-color="${frac > 0 ? "#2a9a62" : "#16553a"}"/><stop offset="1" stop-color="${frac > 0 ? "#145a38" : "#0d3424"}"/></linearGradient>
    <radialGradient id="lo-glow"><stop offset="0" stop-color="#ffd35a" stop-opacity="${(0.12 + frac * 0.45).toFixed(2)}"/><stop offset="1" stop-color="#ffd35a" stop-opacity="0"/></radialGradient>
    <radialGradient id="lo-moon" cx=".4" cy=".35"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#f0e3b0"/></radialGradient></defs>
  <rect width="800" height="520" rx="26" fill="url(#lo-sky)"/>
  <g class="lo-aurora" opacity="${(0.16 + frac * 0.5).toFixed(2)}"><path d="M-40 120 C120 40 260 150 420 80 S700 40 860 110 L860 150 C700 90 560 150 420 120 S120 90 -40 160Z" fill="url(#lo-aur)"/></g>
  ${STARS.map(([x, y], i) => `<circle class="lo-twinkle" style="animation-delay:-${((i * 0.7) % 3).toFixed(1)}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.4 : 2.2}" fill="#fff"/>`).join("")}
  <circle cx="680" cy="78" r="58" fill="#fff6d0" opacity=".1"/><circle cx="680" cy="78" r="40" fill="url(#lo-moon)"/><circle cx="668" cy="68" r="7" fill="#e6d69c" opacity=".6"/><circle cx="692" cy="92" r="5" fill="#e6d69c" opacity=".6"/><circle cx="694" cy="66" r="3.5" fill="#e6d69c" opacity=".6"/>
  <path d="M0 320 Q150 250 300 312 T600 292 T800 282 V520 H0Z" fill="#1d2d5c"/>${pines}
  <ellipse cx="400" cy="250" rx="${(120 + frac * 90).toFixed(0)}" ry="${(150 + frac * 90).toFixed(0)}" fill="url(#lo-glow)"/>
  <path d="M0 ${GROUND} Q200 ${GROUND - 12} 400 ${GROUND + 2} T800 ${GROUND - 2} V520 H0Z" fill="#eef3ff"/>
  <path d="M0 ${GROUND + 30} Q250 ${GROUND + 18} 520 ${GROUND + 34} T800 ${GROUND + 26}" stroke="#d6e1f7" stroke-width="3" fill="none"/>
  ${BUILDINGS.map((b, ri) => building(b, ri, done, playing)).join("")}
  <rect x="388" y="390" width="24" height="40" fill="#5a3320"/>
  <path d="M400 95 L447 190 L429 190 L468 290 L447 290 L486 395 L314 395 L353 290 L332 290 L371 190 L353 190Z" fill="url(#lo-tree)"/>
  <path d="M400 95 L447 190 L429 190 L468 290 L447 290 L486 395 L400 395Z" fill="#0002"/>
  <path d="M353 190 Q370 198 385 190 Q400 199 415 190 Q432 198 447 190 M332 290 Q350 300 368 290 Q384 300 400 290 Q416 300 432 290 Q450 300 468 290 M314 395 Q334 404 354 395 Q374 405 400 395 Q426 405 446 395 Q466 404 486 395" stroke="#f6f8ff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".9"/>
  <path d="M372 165 Q400 182 430 160 M356 250 Q400 272 452 244 M340 350 Q400 378 466 344" stroke="${frac > 0 ? "#ffd35a" : "#8a7a40"}" stroke-width="2.5" fill="none" stroke-dasharray="1 5" stroke-linecap="round"/>
  ${tree}${gifts}
  ${all ? '<circle class="lo-starglow" cx="400" cy="86" r="46" fill="#ffd35a" opacity=".3"/>' : ""}
  ${star(400, 86, 24, all ? "#ffd35a" : "#3a4a78", 'stroke="#fff8" stroke-width="2"')}
  ${lamp(300, frac > 0)}${lamp(500, frac > 0)}
  ${snowman}
  <g transform="translate(292 494)"><g class="lo-sleigh${launched ? " is-flying" : ""}">${santaSleighSvg(frac > 0)}</g></g>`;
}
