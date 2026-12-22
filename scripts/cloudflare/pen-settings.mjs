// The screen pen's pens and highlighters, its rail's place, the shapes' line, the spotlight, the magnifier and the default maths objects (src/bank/annotations.ts SavedPens), saved on the site so each teacher's pens
// follow them between computers. One small JSON object per teacher in the private R2 bucket, under
// pen-settings/<hash of the signed-in email>.json. Only the signed-in teacher can read or write their own.
import { objectKinds, teacherFolder } from './present-ink.mjs';

export const pensPrefix = 'pen-settings/';
export const pensLimit = 8_000;
const colour = /^(#[0-9a-f]{6}|rainbow|galaxy)$/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const toolList = (list) => Array.isArray(list) && list.length >= 1 && list.length <= 24 && list.every(t => t && colour.test(t.colour) && Number.isInteger(t.size) && t.size >= 0 && t.size <= 5);
// Where the pen rail sits (a side, or floating at x, y pixels) and the line new shapes are drawn with; both optional.
const railPlace = (r) => r === undefined || ['right', 'left', 'top', 'bottom'].includes(r)
  || (!!r && typeof r === 'object' && Object.keys(r).length === 2 && [r.x, r.y].every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 20_000));
const shapeLine = (l) => l === undefined || (!!l && typeof l === 'object' && /^#[0-9a-f]{6}$/.test(l.colour) && Number.isInteger(l.size) && l.size >= 0 && l.size <= 5);
// The spotlight's starting shape, size and darkness, and the magnifier's size and zoom; both optional.
const spot = (v) => v === undefined || (!!v && typeof v === 'object' && ['circle', 'strip'].includes(v.shape) && typeof v.size === 'number' && v.size >= 0.06 && v.size <= 0.45 && typeof v.black === 'boolean');
const loupe = (v) => v === undefined || (!!v && typeof v === 'object' && Number.isInteger(v.size) && v.size >= 120 && v.size <= 400 && [2, 3, 4].includes(v.zoom));
// The coordinate grid the Maths button drops (src/bank/mathsObjects.ts GridSpec); optional.
const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1000;
const grid = (g) => g === undefined || (!!g && typeof g === 'object' && [g.xMin, g.xMax, g.yMin, g.yMax].every(num) && g.xMin <= 0 && g.xMax >= 0 && g.yMin <= 0 && g.yMax >= 0
  && [0.5, 1, 2, 5, 10].includes(g.step) && ['1cm', '5mm', '2mm', 'none'].includes(g.grid) && typeof g.axes === 'boolean' && ['O', '0'].includes(g.origin));
// The teacher's own default for each other maths object (src/bank/mathsKinds.ts): small flat settings, checked in full
// by the page; optional.
const flat = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length <= 12
  && Object.entries(o).every(([k, v]) => /^[a-zA-Z]{1,16}$/.test(k) && (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 16)));
const maths = (m) => m === undefined || (!!m && typeof m === 'object' && !Array.isArray(m) && Object.entries(m).every(([k, v]) => objectKinds.includes(k) && flat(v)));
const colourList = (list) => Array.isArray(list) && list.length <= 6 && list.every(c => typeof c === 'string' && colour.test(c));

/** Saved pens are sound when they have the shape the pen writes. */
export function soundPens(p) {
  return !!p && p.schema === 1 && typeof p.updated === 'string' && p.updated.length <= 40 && toolList(p.pens) && toolList(p.highlighters)
    && Number.isInteger(p.pen) && p.pen >= 0 && p.pen < p.pens.length && Number.isInteger(p.highlighter) && p.highlighter >= 0 && p.highlighter < p.highlighters.length
    && colourList(p.recentPens) && colourList(p.recentHighlighters) && railPlace(p.rail) && shapeLine(p.shapeLine) && spot(p.spot) && loupe(p.loupe) && grid(p.grid) && maths(p.maths);
}

/** GET: {pens} or {pens: null}. PUT {pens}: saves them (JSON only, so a cross-site form cannot write). */
export async function penSettings(request, env, claims) {
  if (!env.BANK) return json(503, { error: 'Saving on the site is not available.' });
  const email = claims?.email;
  if (!email) return json(403, { error: 'Sign in again to keep your pens.' });
  const key = `${pensPrefix}${await teacherFolder(email)}.json`;
  if (request.method === 'GET') {
    const object = await env.BANK.get(key);
    const pens = object ? await object.json().catch(() => null) : null;
    return json(200, { pens: soundPens(pens) ? pens : null });
  }
  if (request.method !== 'PUT') return json(405, { error: 'Method not allowed' });
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'The pens could not be read.' });
  const text = await request.text();
  if (text.length > pensLimit) return json(413, { error: 'The pens could not be saved.' });
  let body;
  try { body = JSON.parse(text); } catch { return json(400, { error: 'The pens could not be read.' }); }
  if (!soundPens(body?.pens)) return json(400, { error: 'The pens could not be read.' });
  const p = body.pens;
  await env.BANK.put(key, JSON.stringify({ schema: 1, updated: p.updated, pens: p.pens, highlighters: p.highlighters, pen: p.pen, highlighter: p.highlighter, recentPens: p.recentPens, recentHighlighters: p.recentHighlighters, ...(p.rail === undefined ? {} : { rail: typeof p.rail === 'string' ? p.rail : { x: p.rail.x, y: p.rail.y } }), ...(p.shapeLine ? { shapeLine: { colour: p.shapeLine.colour, size: p.shapeLine.size } } : {}), ...(p.spot ? { spot: { shape: p.spot.shape, size: p.spot.size, black: p.spot.black } } : {}), ...(p.loupe ? { loupe: { size: p.loupe.size, zoom: p.loupe.zoom } } : {}), ...(p.grid ? { grid: { xMin: p.grid.xMin, xMax: p.grid.xMax, yMin: p.grid.yMin, yMax: p.grid.yMax, step: p.grid.step, grid: p.grid.grid, axes: p.grid.axes, origin: p.grid.origin } } : {}), ...(p.maths ? { maths: p.maths } : {}) }), { httpMetadata: { contentType: 'application/json' } });
  return json(200, { ok: true });
}
