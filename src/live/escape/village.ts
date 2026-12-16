/**
 * The North Pole village at night, as SVG markup: four buildings, each with a garland for each of its three questions
 * and one bulb on it for each team; the Great Tree in the square, whose lights come on with the whole class's
 * progress; the star on top when every light is on; and Santa's sleigh, which flies when the class launches it.
 * Only fixed names and colours go into the markup (never typed text).
 */
import { ROOMS, ROOM_QUESTIONS, TEAMS } from "./lightsOut";

const BUILDINGS = [
  { x: 20, w: 150, y: 300, wall: "#8e2b2b", roof: "#5b1b1b", dome: false },
  { x: 168, w: 126, y: 330, wall: "#b07b47", roof: "#6b3d22", dome: false },
  { x: 506, w: 128, y: 325, wall: "#7a5233", roof: "#4a2f1c", dome: false },
  { x: 640, w: 140, y: 295, wall: "#3d4f86", roof: "#28355e", dome: true },
];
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
const STARS = [[60, 50], [150, 90], [250, 40], [540, 60], [600, 140], [760, 170], [110, 180], [300, 120], [470, 30], [350, 60], [560, 200]];
const TREE_COLOURS = ["#ffd35a", "#e03a3e", "#8fd3ff", "#4cc27a", "#ff8a3d"];
const f1 = (x: number) => x.toFixed(1);

/** done[t] lists the questions team t has lit. */
export function villageSvg(done: number[][], playing: number, launched: boolean): string {
  const has = (t: number, q: number) => done[t]?.includes(q);
  let lit = 0;
  for (let t = 0; t < playing; t++) lit += done[t].length;
  const total = playing * 12, frac = total ? lit / total : 0, all = lit === total && total > 0;
  const buildings = BUILDINGS.map((b, ri) => {
    const qs = ROOM_QUESTIONS[ri];
    let rl = 0;
    for (let t = 0; t < playing; t++) for (const q of qs) if (has(t, q)) rl++;
    const rf = rl / (playing * 3);
    const garlands = qs.map((q, gi) => {
      const y0 = b.y + 26 + gi * 22;
      const bulbs = Array.from({ length: playing }, (_, t) => {
        const u = (t + 0.5) / playing, x = f1(b.x + 8 + u * (b.w - 16)), y = f1(y0 + Math.sin(u * Math.PI) * 10);
        return has(t, q) ? `<circle cx="${x}" cy="${y}" r="7" fill="${TEAMS[t].colour}" opacity=".25"/><circle cx="${x}" cy="${y}" r="3.6" fill="${TEAMS[t].colour}"/>` : `<circle cx="${x}" cy="${y}" r="2.6" fill="#2a3352"/>`;
      }).join("");
      return `<path d="M${b.x + 6} ${y0} Q${b.x + b.w / 2} ${y0 + 20} ${b.x + b.w - 6} ${y0}" stroke="#141a2e" stroke-width="1.2" fill="none"/>${bulbs}`;
    }).join("");
    const win = rf >= 1 ? "#ffd98a" : rf > 0 ? `rgba(255,217,138,${(0.2 + rf * 0.6).toFixed(2)})` : "#1a2140";
    const h = 430 - b.y;
    const roof = b.dome
      ? `<path d="M${b.x + 10} ${b.y} A${b.w / 2 - 10} ${b.w / 2 - 10} 0 0 1 ${b.x + b.w - 10} ${b.y}Z" fill="${b.roof}"/><path d="M${b.x + b.w / 2 + 8} ${b.y - 38} l34 -24" stroke="#c9d1ea" stroke-width="7" stroke-linecap="round"/><path d="M${b.x + 18} ${b.y - 14} A${b.w / 2 - 14} ${b.w / 2 - 14} 0 0 1 ${b.x + b.w / 2} ${b.y - (b.w / 2 - 14)}" stroke="#fff" stroke-width="6" fill="none" opacity=".9"/>`
      : `<path d="M${b.x - 10} ${b.y} L${b.x + b.w / 2} ${b.y - 52} L${b.x + b.w + 10} ${b.y}Z" fill="${b.roof}"/><path d="M${b.x - 12} ${b.y + 2} L${b.x + b.w / 2} ${b.y - 54} L${b.x + b.w + 12} ${b.y + 2} L${b.x + b.w + 4} ${b.y + 6} L${b.x + b.w / 2} ${b.y - 44} L${b.x - 4} ${b.y + 6}Z" fill="#f6f8ff"/>`;
    return `<g><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${h}" fill="${b.wall}"/><rect x="${b.x + b.w * 0.55}" y="${b.y}" width="${b.w * 0.45}" height="${h}" fill="#0002"/>${roof}
      <rect x="${b.x + 14}" y="${b.y + h - 62}" width="30" height="26" rx="3" fill="${win}"/><rect x="${b.x + b.w - 44}" y="${b.y + h - 62}" width="30" height="26" rx="3" fill="${win}"/>
      <path d="M${b.x + b.w / 2 - 15} 430 V${b.y + h - 46} a15 15 0 0 1 30 0 V430Z" fill="${rf >= 1 ? "#ffd98a" : "#2b1a12"}"/>${garlands}
      <text x="${b.x + b.w / 2}" y="452" text-anchor="middle" fill="#14203f" font-weight="800" font-size="14">${ROOMS[ri].replace(/^The /, "")}</text></g>`;
  }).join("");
  const on = Math.round(frac * TREE.length);
  const tree = TREE.map(([x, y], i) => (i < on ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="9" fill="#ffd35a" opacity=".18"/><circle cx="${f1(x)}" cy="${f1(y)}" r="4" fill="${TREE_COLOURS[i % 5]}"/>` : `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.6" fill="#0b2a1c"/>`)).join("");
  const reindeer = [0, 1].map((i) => `<g transform="translate(${178 + i * 46} -6)"><ellipse cx="0" cy="0" rx="18" ry="10" fill="#8a5a3a"/><path d="M14 -4 l10 -14" stroke="#8a5a3a" stroke-width="7" stroke-linecap="round"/><circle cx="26" cy="-20" r="7" fill="#8a5a3a"/><path d="M24 -26 l-6 -10 M28 -26 l4 -10" stroke="#e8d3b0" stroke-width="2.5" stroke-linecap="round"/><path d="M-10 8 v12 M8 8 v12" stroke="#5a3a26" stroke-width="4" stroke-linecap="round"/>${i ? `<circle cx="33" cy="-19" r="3.5" fill="${frac > 0 ? "#ff3b3b" : "#6b2b2b"}"/>` : ""}</g>`).join("");
  return `<defs>
    <linearGradient id="lo-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1430"/><stop offset="1" stop-color="#26407e"/></linearGradient>
    <linearGradient id="lo-tree" x1="0" x2="1"><stop offset="0" stop-color="${frac > 0 ? "#2a9a62" : "#16553a"}"/><stop offset="1" stop-color="${frac > 0 ? "#145a38" : "#0d3424"}"/></linearGradient>
    <radialGradient id="lo-glow"><stop offset="0" stop-color="#ffd35a" stop-opacity="${(0.12 + frac * 0.45).toFixed(2)}"/><stop offset="1" stop-color="#ffd35a" stop-opacity="0"/></radialGradient></defs>
  <rect width="800" height="520" rx="26" fill="url(#lo-sky)"/>
  <circle cx="680" cy="80" r="34" fill="#fdf6d8"/><circle cx="694" cy="72" r="29" fill="#0f1d44"/>
  ${STARS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join("")}
  <path d="M0 330 Q150 260 300 320 T600 300 T800 290 V520 H0Z" fill="#1d2d5c"/>
  <ellipse cx="400" cy="250" rx="${(120 + frac * 80).toFixed(0)}" ry="${(150 + frac * 80).toFixed(0)}" fill="url(#lo-glow)"/>
  ${buildings}
  <rect x="388" y="390" width="24" height="40" fill="#5a3320"/>
  <path d="M400 95 L447 190 L429 190 L468 290 L447 290 L486 395 L314 395 L353 290 L332 290 L371 190 L353 190Z" fill="url(#lo-tree)"/>
  <path d="M400 95 L447 190 L429 190 L468 290 L447 290 L486 395 L400 395Z" fill="#0002"/>
  ${tree}
  ${all ? '<circle cx="400" cy="88" r="44" fill="#ffd35a" opacity=".25"/>' : ""}
  <path d="M400 62 l8 20 21 2 -16 14 5 21 -18 -12 -18 12 5 -21 -16 -14 21 -2z" fill="${all ? "#ffd35a" : "#3a4a78"}" stroke="#fff6" stroke-width="2"/>
  <path d="M0 430 Q200 418 400 432 T800 428 V520 H0Z" fill="#eef3ff"/>
  <g transform="translate(300 462)"><g class="lo-sleigh${launched ? " is-flying" : ""}">
    <path d="M0 22 H150 Q170 22 166 6" stroke="#ffd35a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M14 -18 H112 Q128 -18 126 0 L118 16 H22 Q6 16 8 0Z" fill="#c62828"/><path d="M14 -18 H112 Q128 -18 126 0 L120 4 H18Z" fill="#e03a3e"/>
    <rect x="40" y="-34" width="34" height="18" rx="3" fill="#4cc27a"/><rect x="54" y="-34" width="6" height="18" fill="#ffd35a"/><rect x="74" y="-28" width="26" height="12" rx="3" fill="#8fd3ff"/>
    ${reindeer}
  </g></g>
  <text x="400" y="505" text-anchor="middle" fill="#14203f" font-weight="800" font-size="14">The Great Tree, Village Square</text>`;
}
