import { questionIdentity, type BankCatalogue, type BankListQuestion, type BankTopic } from "./model";
import type { TagFile } from "./readiness";

// Searching the Question bank by school scheme unit ("A7") or objective ("A7.03"). Each exam question part is tagged
// with the objectives it practises (`on` in bank schemes/question-tags.json). Those codes are added to the parts and
// questions the viewer searches, beside their Sparx codes, so a scheme code opens like any topic. The Paper builder and
// the catalogue itself are left on Sparx codes.

/** A school scheme unit or objective code as a teacher types it: NP1, A7, GM13, SP3.04. */
export const SCHEME_CODE = /^(?:NP|A|GM|SP)\d{1,2}(?:\.\d{1,2})?$/;
/** Typed text that may be a scheme code, so the tags are worth fetching. */
export const mightBeSchemeCode = (text: string) => /^(?:NP|A|GM|SP)\d/i.test(text.replace(/\s/g, ""));
export const SCHEME_STRAND = "School scheme";
/** A typed scheme code as the scheme writes it: "a7.3" gives "A7.03". */
export const normalizeSchemeCode = (text: string) => text.replace(/\s/g, "").toUpperCase().replace(/^((?:NP|A|GM|SP)\d{1,2})\.(\d)$/, "$1.0$2");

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
