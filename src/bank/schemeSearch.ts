import { questionIdentity, type BankCatalogue, type BankListQuestion, type BankTopic } from "./model";
import type { TagFile } from "./readiness";
import { mightBeSchemeCode, SCHEME_CODE } from "./schemeCodes";

// Searching the Question bank by school scheme unit ("A7") or objective ("A7.03"). Each exam question part is tagged
// with the objectives it practises (`on` in bank schemes/question-tags.json). Those codes are added to the parts and
// questions the viewer searches, beside their Sparx codes, so a scheme code opens like any topic. The Paper builder and
// the catalogue itself are left on Sparx codes.

export { mightBeSchemeCode, normalizeSchemeCode, SCHEME_CODE } from "./schemeCodes";
export const SCHEME_STRAND = "School scheme";

/** A unit's code from an objective code ("A7.03" gives "A7"); tags with a Higher-only part end "+H". */
const objectiveOf = (code: string) => code.replace(/\+H$/, "");
const unitOf = (objective: string) => objective.includes(".") ? objective.slice(0, objective.indexOf(".")) : objective;

/**
 * The catalogue with scheme unit and objective codes added to each tagged part and its question, and a topic for each
 * scheme code that has a question. Unit titles come from the school scheme when it loaded, else "Unit A7".
 */
export function withSchemeCodes<Q extends BankListQuestion, C extends BankCatalogue<Q>>(catalogue: C, tags: TagFile, unitTitles: Record<string, string> = {}): C {
  const byPart = new Map<string, Set<string>>();
  for (const [key, part] of Object.entries(tags.parts)) {
    const hash = key.indexOf("#");
    if (hash < 0) continue;
    const id = key.slice(0, hash);
    const codes = (part.on ?? []).map(objectiveOf).filter(code => SCHEME_CODE.test(code) && tags.objectives[code]);
    if (!codes.length) continue;
    for (const label of key.slice(hash + 1).split("+")) {
      const found = byPart.get(`${id}#${label}`) ?? new Set<string>();
      for (const code of codes) found.add(code).add(unitOf(code));
      byPart.set(`${id}#${label}`, found);
    }
  }
  const counts = new Map<string, Set<string>>();
  const questions = catalogue.questions.map(q => {
    const found = new Set<string>();
    const parts = q.parts.map(p => {
      const scheme = [...byPart.get(`${q.id}#${p.label}`) ?? []];
      scheme.forEach(code => found.add(code));
      const added = scheme.filter(code => !p.codes.includes(code));
      return added.length ? {...p, codes: [...p.codes, ...added]} : p;
    });
    if (!found.size) return q;
    for (const code of found) (counts.get(code) ?? counts.set(code, new Set()).get(code)!).add(questionIdentity(q));
    const added = [...new Set(parts.flatMap(p => p.codes))].filter(code => !q.codes.includes(code));
    return added.length || parts.some((p, i) => p !== q.parts[i]) ? {...q, parts, codes: [...q.codes, ...added]} : q;
  });
  const order = Object.keys(tags.objectives), units = [...new Set(order.map(unitOf))];
  const topic = (code: string, title: string): BankTopic => {
    const n = counts.get(code)?.size ?? 0;
    return {code, title, strand: SCHEME_STRAND, bankCount: n, pilotCount: n, availableCount: n};
  };
  const scheme = units.flatMap(unit => [
    topic(unit, unitTitles[unit] || `Unit ${unit}`),
    ...order.filter(code => unitOf(code) === unit).map(code => topic(code, tags.objectives[code].text)),
  ]).filter(t => counts.has(t.code));
  return {...catalogue, questions, topics: [...catalogue.topics.filter(t => t.strand !== SCHEME_STRAND), ...scheme]};
}

/** Search suggestions: a scheme code puts its unit and objectives first; other text keeps Sparx topics first. */
export function rankSuggestions(topics: BankTopic[], text: string): BankTopic[] {
  const query = text.trim().toLowerCase(), code = query.replace(/\s/g, "");
  const matches = topics.filter(t => `${t.code} ${t.title}`.toLowerCase().includes(query));
  if (!mightBeSchemeCode(code)) return [...matches.filter(t => t.strand !== SCHEME_STRAND), ...matches.filter(t => t.strand === SCHEME_STRAND)];
  const exact = (t: BankTopic) => t.code.toLowerCase() === code;
  const inUnit = (t: BankTopic) => t.strand === SCHEME_STRAND && t.code.toLowerCase().startsWith(`${code}.`);
  return [...matches.filter(exact), ...matches.filter(t => !exact(t) && inUnit(t)), ...matches.filter(t => !exact(t) && !inUnit(t))];
}

/** A From / Up to window over the class teaching order (2026/27 sequence, the order of the tag file's objectives). */
export interface SchemeWindow { from?: string; upTo?: string }
export interface WindowBounds { from?: number; upTo?: number; errors: { from?: string; upTo?: string } }

/** Where a window starts and ends in the teaching order: a unit's From is its first objective and its Up to its last. */
export function windowBounds(tags: TagFile, window: SchemeWindow): WindowBounds {
  const order = Object.keys(tags.objectives);
  const find = (code: string, end: "first" | "last") => {
    if (tags.objectives[code]) return order.indexOf(code);
    const inUnit = order.flatMap((c, i) => unitOf(c) === code ? [i] : []);
    return inUnit.length ? end === "first" ? inUnit[0] : inUnit[inUnit.length - 1] : -1;
  };
  const bounds: WindowBounds = { errors: {} };
  if (window.from) { const i = find(window.from, "first"); if (i < 0) bounds.errors.from = `${window.from} is not in the scheme.`; else bounds.from = i; }
  if (window.upTo) { const i = find(window.upTo, "last"); if (i < 0) bounds.errors.upTo = `${window.upTo} is not in the scheme.`; else bounds.upTo = i; }
  if (bounds.from !== undefined && bounds.upTo !== undefined && bounds.from > bounds.upTo) { bounds.errors.from = `${window.from} comes after ${window.upTo} in the teaching order.`; delete bounds.from; delete bounds.upTo; }
  return bounds;
}

/**
 * Only the question parts inside the window: every objective the part needs is taught by Up to (its readyAfter), and it
 * practises something from From on. A question keeps just those parts, so it opens with only its parts in range; a
 * question with none is left out. An untagged part is never in a window.
 */
export function withinWindow<Q extends BankListQuestion, C extends BankCatalogue<Q>>(catalogue: C, tags: TagFile, bounds: WindowBounds): C {
  if (bounds.from === undefined && bounds.upTo === undefined) return catalogue;
  const rank = new Map(Object.keys(tags.objectives).map((code, i) => [code, i]));
  const inside = new Set<string>();
  for (const [key, part] of Object.entries(tags.parts)) {
    const hash = key.indexOf("#");
    if (hash < 0) continue;
    const ready = part.readyAfter === undefined ? undefined : rank.get(objectiveOf(part.readyAfter));
    // A "+H" code (needs the objective's Higher-only part) sits at its objective in the order. A part whose practised
    // codes are all retired from the scheme is placed by its readyAfter, which is always a current objective.
    const known = (part.on ?? []).flatMap(code => { const i = rank.get(objectiveOf(code)); return i === undefined ? [] : [i]; });
    const practised = known.length ? known : ready === undefined ? [] : [ready];
    if (bounds.upTo !== undefined && (ready === undefined || ready > bounds.upTo)) continue;
    if (bounds.from !== undefined && !practised.some(i => i >= bounds.from!)) continue;
    for (const label of key.slice(hash + 1).split("+")) inside.add(`${key.slice(0, hash)}#${label}`);
  }
  const questions = catalogue.questions.flatMap(q => {
    const parts = q.parts.filter(p => inside.has(`${q.id}#${p.label}`));
    if (!parts.length) return [];
    return parts.length === q.parts.length ? [q] : [{...q, parts, codes: [...new Set(parts.flatMap(p => p.codes))]}];
  });
  return {...catalogue, questions};
}
