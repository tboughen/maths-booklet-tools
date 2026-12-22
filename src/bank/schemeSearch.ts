import { questionIdentity, type BankCatalogue, type BankListQuestion, type BankTopic } from "./model";
import type { TagFile } from "./readiness";
import { mightBeSchemeCode, SCHEME_CODE } from "./schemeCodes";

// Searching the Question bank by school scheme unit ("A7") or objective ("A7.03"). Each exam question part is tagged
// with the objectives it practises (`on` in bank schemes/question-tags.json). Those codes are added to the parts and
// questions the viewer searches, beside their Sparx codes, so a scheme code opens like any topic. The Paper builder uses
// scheme codes only (schemePaperCatalogue); the catalogue file itself keeps its Sparx codes.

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

/** A scheme unit as the term picker shows it: its year and term come from its first objective (Year 11 is one block). */
export interface SchemeUnit { code: string; title: string; year: number; term: number; /** Its last objective's place in the teaching order. */ last: number }

/** Every unit in the tag file's objectives table, in the 2026/27 teaching order. */
export function schemeUnits(tags: TagFile, unitTitles: Record<string, string> = {}): SchemeUnit[] {
  const units: SchemeUnit[] = [];
  Object.entries(tags.objectives).forEach(([code, objective], i) => {
    const unit = unitOf(code), known = units.find(u => u.code === unit);
    if (known) known.last = i;
    else units.push({code: unit, title: unitTitles[unit] || `Unit ${unit}`, year: objective.year, term: objective.year >= 11 ? 1 : objective.term, last: i});
  });
  return units;
}

export const TERM_NAMES: Record<number, string> = {1: "Autumn", 2: "Spring", 3: "Summer"};

/** One line for the chosen units: "Y8 all · Y9 autumn, spring (part) · 16 units". */
export function unitSummary(units: SchemeUnit[], chosen: ReadonlySet<string>): string {
  const picked = units.filter(u => chosen.has(u.code));
  if (!picked.length) return "";
  const years = [...new Set(units.map(u => u.year))].flatMap(year => {
    const inYear = units.filter(u => u.year === year), mine = inYear.filter(u => chosen.has(u.code));
    if (!mine.length) return [];
    if (mine.length === inYear.length) return [`Y${year} all`];
    if (year >= 11) return [`Y${year} (part)`];
    const terms = [...new Set(inYear.map(u => u.term))].flatMap(term => {
      const all = inYear.filter(u => u.term === term), on = all.filter(u => chosen.has(u.code)).length;
      return on ? [`${TERM_NAMES[term].toLowerCase()}${on < all.length ? " (part)" : ""}`] : [];
    });
    return [`Y${year} ${terms.join(", ")}`];
  });
  return `${years.join(" · ")} · ${picked.length} unit${picked.length === 1 ? "" : "s"}`;
}

/** The "id#label" of every tagged part on the chosen units (see withinUnits), or undefined when none is chosen. */
function partsWithin(tags: TagFile, units: SchemeUnit[], chosen: ReadonlySet<string>, anyTaught: boolean): Set<string> | undefined {
  const picked = units.filter(u => chosen.has(u.code));
  if (!picked.length) return undefined;
  const rank = new Map(Object.keys(tags.objectives).map((code, i) => [code, i]));
  const limit = Math.max(...picked.map(u => u.last));
  const inside = new Set<string>();
  for (const [key, part] of Object.entries(tags.parts)) {
    const hash = key.indexOf("#");
    if (hash < 0) continue;
    // A "+H" code (needs the objective's Higher-only part) sits at its objective in the order.
    const ready = part.readyAfter ? rank.get(objectiveOf(part.readyAfter)) : undefined;
    const known = (part.on ?? []).map(objectiveOf).filter(code => rank.has(code));
    const practised = (known.length ? known : part.readyAfter ? [objectiveOf(part.readyAfter)] : []).map(unitOf);
    if (!practised.some(unit => chosen.has(unit))) continue;
    if (!anyTaught && (ready === undefined || ready > limit)) continue;
    for (const label of key.slice(hash + 1).split("+")) inside.add(`${key.slice(0, hash)}#${label}`);
  }
  return inside;
}

/**
 * Only the question parts on the chosen units: a part practises one of them (`on`; a part whose practised codes are all
 * retired from the scheme counts by its readyAfter's unit). Unless `anyTaught`, a part must also need nothing taught
 * after the last chosen unit (its readyAfter). A question keeps just those parts, so it opens with only them; a
 * question with none is left out.
 */
export function withinUnits<Q extends BankListQuestion, C extends BankCatalogue<Q>>(catalogue: C, tags: TagFile, units: SchemeUnit[], chosen: ReadonlySet<string>, anyTaught = false): C {
  const inside = partsWithin(tags, units, chosen, anyTaught);
  if (!inside) return catalogue;
  const questions = catalogue.questions.flatMap(q => {
    const parts = q.parts.filter(p => inside.has(`${q.id}#${p.label}`));
    if (!parts.length) return [];
    if (parts.length === q.parts.length) return [q];
    // Per-part facts (typical grades, assessment objectives) follow the parts kept, so their filters and badges see only those parts.
    const kept = <T extends {label: string}>(list: T[] | undefined) => list?.filter(item => parts.some(p => p.label === item.label));
    return [{...q, parts, codes: [...new Set(parts.flatMap(p => p.codes))], ...(q.typicalGrades ? {typicalGrades: kept(q.typicalGrades)} : {}), ...(q.aos ? {aos: kept(q.aos)} : {})}];
  });
  return {...catalogue, questions};
}

/**
 * The Paper builder's catalogue: every part keeps only its scheme unit and objective codes (Sparx codes are dropped), and
 * its topics are the scheme's units and objectives in teaching order, those without questions included. With units
 * chosen, only parts on those units keep their codes (withinUnits' rule) and only those units are listed; every question
 * stays, so a question added by hand is never lost. The units of `ticked` codes are listed too, so a ticked code outside
 * the chosen units can still be unticked. `schemed` is the catalogue from withSchemeCodes.
 */
export function schemePaperCatalogue<Q extends BankListQuestion, C extends BankCatalogue<Q>>(schemed: C, tags: TagFile, units: SchemeUnit[], chosen: ReadonlySet<string> = new Set(), anyTaught = false, ticked: readonly string[] = []): C {
  const inside = partsWithin(tags, units, chosen, anyTaught);
  const questions = schemed.questions.map(q => {
    const parts = q.parts.map(p => ({...p, codes: inside && !inside.has(`${q.id}#${p.label}`) ? [] : p.codes.filter(code => SCHEME_CODE.test(code))}));
    return {...q, parts, codes: [...new Set(parts.flatMap(p => p.codes))]};
  });
  const tickedUnits = new Set(ticked.map(unitOf));
  const listed = units.filter(u => !inside || chosen.has(u.code) || tickedUnits.has(u.code)), order = Object.keys(tags.objectives);
  const topic = (code: string, title: string): BankTopic => ({code, title, strand: SCHEME_STRAND, bankCount: 0, pilotCount: 0, availableCount: 0});
  const topics = listed.flatMap(unit => [topic(unit.code, unit.title), ...order.filter(code => unitOf(code) === unit.code).map(code => topic(code, tags.objectives[code].text))]);
  return {...schemed, questions, topics, aliases: {}};
}
