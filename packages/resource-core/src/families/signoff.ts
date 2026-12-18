/**
 * Automated sign-off for a question family (docs/content/QUESTION-ENGINE.md, "Sign-off"). Replaces Tim's manual
 * check of a 40-a-level sample sheet (Tim, 12 Dec 2026: "don't actually think it's sustainable for me to check a
 * sample sheet").
 *
 * Three stages, cheapest first:
 *  1. `signOffChecks`: free, deterministic. Samples every level, renders the 40-a-level sheet at printed size, runs
 *     the booklet script checks that apply to single cards, and scans every printed string. Hard failures stop the
 *     sign-off; soft flags go to the reviewer.
 *  2. A blind solver (one cheap model run) answers `blindSheet`'s pupil copy; `compareSolver` matches its answers
 *     with the engine's. A mismatch is a flag for the reviewer, who decides which side is wrong.
 *  3. One independent reviewer reads a short answers sheet, the flags and the mismatches, and judges exam style and
 *     level fit. Only what the reviewer cannot settle goes to Tim (`forTim`).
 */
import type { Card } from "../schema";
import { validateBooklet, type Booklet } from "../booklet";
import { a7Booklet } from "../booklet-fixtures";
import { renderBooklet } from "../booklet-render";
import { scriptChecks } from "../booklet-checks";
import { makeQuestion, sampleFamily, type QuestionFamily } from "../engine/family";
import { create as createConstruction } from "../../../construction-core/src/interchange";
import { sampleSheet, sheetSectionSize } from "./sample-sheet";

export type SignoffFinding = {
  /** "fail" stops the sign-off; "flag" goes to the reviewer. */
  kind: "fail" | "flag";
  /** Which check: samples, determinism, variety, answers, fit, text, arcs, or a booklet rule such as N43. */
  check: string;
  level?: number;
  seed?: string;
  message: string;
};

export type LevelSummary = {
  level: number;
  name: string;
  samples: number;
  failed: number;
  distinct: number;
  distinctAnswers: number;
  topAnswer: { answer: string; share: number };
  features: Record<string, Record<string, number>>;
};

export type SignoffReport = {
  family: string;
  version: number;
  objective: string;
  title: string;
  samplesPerLevel: number;
  sheetPerLevel: number;
  levels: LevelSummary[];
  /** The family's other card forms (QuestionFamily.forms), each level checked the same way. Absent when it has none. */
  forms?: { name: string; levels: LevelSummary[] }[];
  findings: SignoffFinding[];
  /** True when no finding is a "fail". */
  passed: boolean;
};

export type SignoffOptions = {
  /** Samples a level for the value, variety and answer checks; 3,000 by default (the engine guide's count). */
  samples?: number;
  /** Cards a level on the rendered sheet; 40 by default. */
  sheetPerLevel?: number;
  /** The card each level copies, as the sample sheet takes them. */
  templates?: Record<number, Card>;
  /** The year the family is taught in, for N43 line lengths (7 to 11). Unknown: Exam level, with a flag. */
  year?: number;
};

/** Booklet script checks that judge a single card, so they mean something on a sample sheet. Lesson-shape rules
 * (stages, mistake cards, retrieval headings, Model boards) do not, nor N18: a sheet sets unlike cards side by side, so a
 * short card stretches to its row-mate's height. */
export const CARD_RULES = new Set(["N43", "P9", "N47", "M9", "P10"]);

/** Every string anywhere in a card (question, answers, diagram labels), with the path it sits at. */
export function cardStrings(card: unknown, path = "card", out: { path: string; text: string }[] = []): { path: string; text: string }[] {
  if (typeof card === "string") out.push({ path, text: card });
  else if (Array.isArray(card)) card.forEach((v, i) => cardStrings(v, `${path}[${i}]`, out));
  else if (card && typeof card === "object") for (const [k, v] of Object.entries(card)) cardStrings(v, `${path}.${k}`, out);
  return out;
}

/** Numbers in a card that are NaN, Infinity or not finite: a broken draw prints them as text. */
function badNumbers(card: unknown, path = "card", out: string[] = []): string[] {
  if (typeof card === "number" && !Number.isFinite(card)) out.push(`${path} = ${card}`);
  else if (Array.isArray(card)) card.forEach((v, i) => badNumbers(v, `${path}[${i}]`, out));
  else if (card && typeof card === "object") for (const [k, v] of Object.entries(card)) badNumbers(v, `${path}.${k}`, out);
  return out;
}

/** Text a pupil should never see. Hard: a broken value. Soft: maths a teacher would not write (the reviewer decides). */
const TEXT_RULES: { kind: "fail" | "flag"; re: RegExp; why: string }[] = [
  { kind: "fail", re: /\bNaN\b|\bInfinity\b|\[object |^(undefined|null)$|\b(undefined|null)\s*[,;:)]|[=(]\s*(undefined|null)\b/, why: "a broken value prints" },
  { kind: "fail", re: /\d\.\d*(?:0{6,}[1-9]|9{6,})\d*|(^|[^\w#])\d(?:\.\d+)?e[+-]\d+/, why: "a floating-point leftover prints (round or use exact fractions)" },
  { kind: "flag", re: /(^|[^\d.,\w])1\*?[a-z]\*?(?![a-z\d])/, why: "a coefficient of 1 is written (1x rather than x)" },
  { kind: "flag", re: /(^|[^\d.,\w])0\*?[a-z]\*?(?![a-z\d])/, why: "a coefficient of 0 is written" },
  { kind: "flag", re: /[a-z]\*?(\^1(?!\d)|¹)/, why: "a power of 1 is written" },
  { kind: "flag", re: /(^|[^\d.])[-−]0(?:\.0+)?(?![.\d])/, why: "minus zero prints" },
  { kind: "flag", re: /[-−]\s*[-−]\s*\d/, why: "two minus signs in a row" },
  { kind: "flag", re: /\d\.\d{4,}/, why: "a long decimal prints (is it meant to be exact?)" },
  { kind: "flag", re: /\b(undefined|null)\b/, why: "the word undefined or null prints (a broken value, or meant?)" },
];

/** A layout that renders nothing but this one family's samples is not a booklet: these renderer messages are about
 * booklet length and the sheet's own headings, not the cards. */
const SHEET_ONLY = /photocopier|multiple of 4|folded A3/;

/** Stage 1: the free, deterministic checks. */
export function signOffChecks<V>(family: QuestionFamily<V>, options: SignoffOptions = {}): SignoffReport {
  const samples = options.samples ?? 3000;
  const sheetPerLevel = options.sheetPerLevel ?? 40;
  const findings: SignoffFinding[] = [];
  const add = (f: SignoffFinding) => {
    // One line per kind of finding a level: the first seed and how many more.
    // P10 (a short word alone on a line) differs card by card: one line for the family.
    const sameKind = (x: SignoffFinding) => (f.check === "P10" ? true : x.message.split(" (")[0] === f.message.split(" (")[0]);
    const same = findings.find((x) => x.kind === f.kind && x.check === f.check && x.level === f.level && sameKind(x));
    if (same) {
      const m = same.message.match(/ \(and (\d+) more\)$/);
      same.message = m ? same.message.replace(/ \(and \d+ more\)$/, ` (and ${Number(m[1]) + 1} more)`) : `${same.message} (and 1 more)`;
    } else findings.push(f);
  };

  /** The hard checks on one card: broken numbers and text, short arcs. Run on every sample. */
  const hardChecks = (level: number, seed: string, card: Card, answer: string, arcs: boolean) => {
    if (!answer.trim()) add({ kind: "fail", check: "answers", level, seed, message: "The answer is empty." });
    for (const b of badNumbers(card)) add({ kind: "fail", check: "text", level, seed, message: `A number is not finite (${b})` });
    for (const s of [...cardStrings(card), { path: "answer", text: answer }])
      for (const rule of TEXT_RULES) if (rule.kind === "fail" && rule.re.test(s.text)) add({ kind: "fail", check: "text", level, seed, message: `${rule.why} (e.g. "${s.text.trim().slice(0, 60)}" at ${s.path})` });
    if (arcs) for (const a of arcProblems(card)) add({ kind: "fail", check: "arcs", level, seed, message: a });
  };

  // One level of one card form: samples, hard checks, variety. The family's own card uses seeds signoff-N; a form
  // (QuestionFamily.forms) uses signoff-<form>-N and names itself in each finding.
  const summarise = (l: { level: number; name: string }, template: Card | undefined, prefix: string, tag: string): LevelSummary => {
    const r = sampleFamily(family, l.level, samples, { template, seedPrefix: prefix });
    for (const f of r.failed.slice(0, 3)) add({ kind: "fail", check: "samples", level: l.level, seed: f.seed, message: `${tag}No question made: ${f.reason}` });
    if (r.failed.length > 3) add({ kind: "fail", check: "samples", level: l.level, message: `${tag}${r.failed.length} of ${samples} seeds made no question.` });
    // Every sample again (same seeds as sampleFamily): hard checks, and distinct answers for the clustering flag.
    // Arcs need the construction drawn, so they are checked on the first 600 samples a level.
    const answers = new Set<string>();
    for (let i = 0; i < samples; i++) {
      const seed = `${prefix}-${i}`;
      let q;
      try { q = makeQuestion(family, l.level, seed, { template }); } catch { continue; /* counted above */ }
      answers.add(q.answer);
      hardChecks(l.level, seed, q.card, q.answer, i < 600);
    }
    if (r.distinct < 20)
      add({ kind: "flag", check: "variety", level: l.level, message: `${tag}Only ${r.distinct} different questions in ${samples} seeds: a board's "Another one" repeats soon. Fine for a small skill (numbers to 5); otherwise widen the values.` });
    const fair = Math.max(0.15, 2.5 / Math.max(1, answers.size));
    if (r.topAnswer.share > fair)
      add({ kind: "flag", check: "variety", level: l.level, message: `${tag}The answer "${r.topAnswer.answer}" is ${Math.round(r.topAnswer.share * 100)}% of answers (${answers.size} different answers): pupils could guess it.` });
    for (const [name, counts] of Object.entries(r.features)) {
      const made = Object.values(counts).reduce((a, b) => a + b, 0);
      for (const [value, n] of Object.entries(counts))
        if (n / made < 0.005 && Object.keys(counts).length > 1)
          add({ kind: "flag", check: "variety", level: l.level, message: `${tag}Feature ${name} = ${value} comes up in only ${n} of ${made} questions: a case the level hardly ever makes.` });
    }
    return { level: l.level, name: l.name, samples, failed: r.failed.length, distinct: r.distinct, distinctAnswers: answers.size, topAnswer: r.topAnswer, features: r.features };
  };
  const levels: LevelSummary[] = family.levels.map((l) => summarise(l, options.templates?.[l.level], "signoff", ""));
  const forms = family.forms?.map((f) => ({ name: f.name, levels: family.levels.filter((l) => f.levels.includes(l.level)).map((l) => summarise(l, f.template, `signoff-${f.name}`, `${f.name} card: `)) }));

  // Determinism and the soft text flags over the sheet's cards (the same seeds the sheet prints).
  let sheetFails = false;
  const sheetChecks = (level: number, template: Card | undefined, prefix: string, tag: string) => {
    for (let i = 1; i <= sheetPerLevel; i++) {
      const seed = `${prefix}-${level}-${i}`;
      let q, again;
      try {
        q = makeQuestion(family, level, seed, { template });
      } catch (e) {
        sheetFails = true;
        add({ kind: "fail", check: "samples", level, seed, message: `${tag}No question made: ${String(e).slice(0, 160)}` });
        continue;
      }
      try {
        again = makeQuestion(family, level, seed, { template });
      } catch {
        again = undefined;
      }
      if (!again || JSON.stringify(again.card) !== JSON.stringify(q.card) || again.answer !== q.answer)
        add({ kind: "fail", check: "determinism", level, seed, message: `${tag}The same seed made a different question the second time (Math.random or shared state?).` });
      hardChecks(level, seed, q.card, q.answer, true);
      for (const s of [...cardStrings(q.card), { path: "answer", text: q.answer }])
        for (const rule of TEXT_RULES)
          if (rule.kind === "flag" && rule.re.test(s.text)) add({ kind: "flag", check: "text", level, seed, message: `${tag}${rule.why} (e.g. "${s.text.trim().slice(0, 60)}" at ${s.path})` });
    }
  };
  for (const l of family.levels) sheetChecks(l.level, options.templates?.[l.level], "sheet", "");
  for (const f of family.forms ?? []) for (const level of f.levels) sheetChecks(level, f.template, `sheet-${f.name}`, `${f.name} card: `);
  // A sheet seed that makes no question cannot be drawn: the failures above say why.
  if (sheetFails) return { family: family.id, version: family.version, objective: family.objective, title: family.title, samplesPerLevel: samples, sheetPerLevel, levels, ...(forms ? { forms } : {}), findings, passed: false };

  // The rendered sheet: renderer issues (overflow, clipping, shrinking) and the card-level booklet script checks.
  let sheet: Booklet;
  try {
    sheet = sampleSheet(family, { perLevel: sheetPerLevel, templates: options.templates, seedPrefix: "sheet" });
  } catch (e) {
    add({ kind: "fail", check: "fit", message: `The sample sheet cannot be built: ${String(e).slice(0, 200)}` });
    return { family: family.id, version: family.version, objective: family.objective, title: family.title, samplesPerLevel: samples, sheetPerLevel, levels, ...(forms ? { forms } : {}), findings, passed: false };
  }
  for (const view of ["pupil", "answers"] as const) {
    const rendered = renderBooklet(sheet, { view, style: "mathsdock" });
    for (const i of rendered.issues) {
      if (SHEET_ONLY.test(i.message)) continue;
      add({ kind: "fail", check: "fit", level: levelOfSection(family, sheetPerLevel, i.section), message: `${view} copy, page ${i.page ?? "?"}: ${i.message}` });
    }
    if (view !== "pupil") continue;
    const lesson = sheet.document.lessons[0];
    const res = scriptChecks({ source: { working: [], ...(options.year ? { year: options.year } : {}) }, lesson, lessonNumber: 1, pages: { pupil: rendered.pages } });
    for (const f of res.findings) if (CARD_RULES.has(f.check)) add({ kind: "fail", check: f.check, message: `${f.where}: ${f.message}` });
    for (const w of res.warnings) if (CARD_RULES.has(w.check)) add({ kind: "flag", check: w.check, message: `${w.where}: ${w.message}` });
  }

  return {
    family: family.id,
    version: family.version,
    objective: family.objective,
    title: family.title,
    samplesPerLevel: samples,
    sheetPerLevel,
    levels,
    ...(forms ? { forms } : {}),
    findings,
    passed: !findings.some((f) => f.kind === "fail"),
  };
}

/** The level a sheet section belongs to (sections of 10 cards a level, or 16 for many levels; 1-based numbers). */
function levelOfSection(family: QuestionFamily<unknown>, perLevel: number, section?: number): number | undefined {
  if (!section) return undefined;
  const formLevels = (family.forms ?? []).reduce((t, f) => t + f.levels.length, 0);
  const per = Math.ceil(perLevel / sheetSectionSize(family.levels.length + formLevels, perLevel));
  return family.levels[Math.floor((section - 1) / per)]?.level;
}

/** Compass arcs under 2.5 cm, Edexcel's smallest (Tim, 10 Dec 2026), in any construction the card draws. */
export const MIN_ARC_CM = 2.5;
function arcProblems(card: Card): string[] {
  const out: string[] = [];
  const walk = (items: unknown[] | undefined) => {
    for (const it of (items ?? []) as { type?: string; diagram?: { tool?: string; spec?: { constructions?: { type: string; distance?: number }[] } }; items?: unknown[] }[]) {
      if (it.items) walk(it.items);
      const d = it.diagram;
      if (it.type !== "diagram" || d?.tool !== "construction" || !d.spec) continue;
      let doc: { objects: { type: string; radius?: number }[] };
      try {
        doc = createConstruction({ spec: d.spec } as never).document as unknown as typeof doc;
      } catch (e) {
        out.push(`The construction does not draw: ${String(e).slice(0, 120)}`);
        continue;
      }
      for (const o of doc.objects) if (o.type === "arc" && (o.radius ?? 0) < MIN_ARC_CM) out.push(`A compass arc has radius ${o.radius} cm, under ${MIN_ARC_CM} cm.`);
      for (const c of d.spec.constructions ?? []) if (c.type.startsWith("locus-") && (c.distance ?? 0) < MIN_ARC_CM) out.push(`A locus distance is ${c.distance} cm, under ${MIN_ARC_CM} cm.`);
    }
  };
  walk(card.items as unknown[]);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 2: the blind solver.

export type SolverKey = Record<string, { level: number; seed: string; answer: string }>;

/** The pupil copy a blind solver answers: `perLevel` cards a level, numbered Q1, Q2 ..., with nothing that names the
 * level, the seed or the answer. The key stays with the sign-off, never with the solver. */
export function blindSheet<V>(family: QuestionFamily<V>, options: { perLevel?: number; templates?: Record<number, Card>; year?: number; /** Seeds start with this ("blind" by default): a new round's solver gets new questions. */ seedPrefix?: string } = {}): { booklet: Booklet; key: SolverKey } {
  const per = options.perLevel ?? 5;
  const key: SolverKey = {};
  let n = 0;
  // The family's own cards, then each other card form's (QuestionFamily.forms) in sections of its own columns.
  // A form's seeds name it (blind-compact-1-1), so its key entry makes the same question again with that template.
  const groups: { columns: 1 | 2; cards: Card[] }[] = [];
  const run = (levels: readonly number[], template: (level: number) => Card | undefined, prefix: string, columns: 1 | 2) => {
    const cards: Card[] = [];
    for (const level of levels)
      for (let i = 1; i <= per; i++) {
        const seed = `${prefix}-${level}-${i}`;
        let q;
        try { q = makeQuestion(family, level, seed, { template: template(level) }); } catch { continue; }
        n++;
        key[`Q${n}`] = { level, seed, answer: q.answer };
        cards.push({ ...q.card, title: `Q${n}` });
      }
    groups.push({ columns, cards });
  };
  const base = options.seedPrefix ?? "blind";
  run(family.levels.map((l) => l.level), (level) => options.templates?.[level], base, family.columns ?? 2);
  for (const f of family.forms ?? []) run(f.levels, () => f.template, `${base}-${f.name}`, f.columns);
  const lesson = a7Booklet.document.lessons[0];
  let first = 0;
  const sections = groups.flatMap((g) => {
    const out = Array.from({ length: Math.ceil(g.cards.length / 10) }, (_, k) => ({
      kind: "practice" as const,
      title: `Questions ${first + k * 10 + 1} to ${first + Math.min(g.cards.length, k * 10 + 10)}`,
      instruction: "",
      columns: g.columns,
      cards: g.cards.slice(k * 10, k * 10 + 10),
    }));
    first += g.cards.length;
    return out;
  });
  const booklet = validateBooklet({
    ...a7Booklet,
    document: {
      ...a7Booklet.document,
      ...(options.year ? { group: `Year ${options.year}` } : {}),
      group: options.year ? `Year ${options.year}` : a7Booklet.document.group,
      title: "Questions",
      code: family.objective.split(".")[0],
      intro: undefined,
      retrieval: undefined,
      revision: undefined,
      coverNote: "Samples from the question engine.",
      lessons: [{ ...lesson, code: family.objective, objective: family.title, title: "Questions", keyIdea: "", didYouKnow: "", cover: undefined, sections }],
    },
  });
  return { booklet, key };
}

/** An answer in a form two writers would agree on: no spaces or maths marks, one minus sign, fractions as a/b. */
export function normaliseAnswer(a: string): string {
  return a
    .toLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/[×]/g, "x")
    .replace(/\*([a-z])\*/g, "$1")
    .replace(/[{}$\\]/g, "")
    .replace(/\bfrac\b/g, "")
    .replace(/\s+/g, "")
    .replace(/(^|[^\d])\.(\d)/g, "$10.$2")
    .replace(/(^|[^\d.])0+(?=\d)/g, "$1")
    .replace(/^(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?)(?=\D*$)/, (m) => m.replace(/,/g, ""))
    .replace(/[.]$/, "");
}

/** Units a solver may leave off (or the engine may): forgiven only when the rest is the same plain number and the
 * other side has the same unit or none. Never letters in general, so 3x and 3, or 5 km and 5 m, still differ. */
const UNITS = ["°", "%", "mm", "cm", "m", "km", "g", "kg", "ml", "l", "s", "min", "minutes", "h", "hours", "km/h", "m/s", "m/min", "mph", "n/m²", "n/cm²", "g/cm³", "kg/m³", "cm²", "m²", "cm³", "m³", "£", "p"];
function splitUnit(a: string): { n: string; u: string } {
  const m = a.match(/^£?(-?\d+(?:\.\d+)?(?:\/\d+)?)(.*)$/);
  if (!m) return { n: "", u: a };
  return { n: m[1], u: a.startsWith("£") ? "£" : m[2] };
}
function sameNumberUnitsForgiven(a: string, b: string): boolean {
  const x = splitUnit(a), y = splitUnit(b);
  if (!x.n || x.n !== y.n) return false;
  const known = (u: string) => u === "" || UNITS.includes(u);
  return known(x.u) && known(y.u) && (x.u === y.u || x.u === "" || y.u === "");
}

export type SolverResult = {
  /** The family version the key was made for, when known. */
  version?: number; agreed: number; compared: number; mismatches: { q: string; level: number; seed: string; engine: string; solver: string }[] };

/** Matches the solver's answers ({ "Q1": "3/4", ... }) with the key. A missing answer counts as a mismatch. */
export function compareSolver(key: SolverKey, answers: Record<string, string>): SolverResult {
  const mismatches: SolverResult["mismatches"] = [];
  let agreed = 0;
  for (const [q, k] of Object.entries(key)) {
    const s = String(answers[q] ?? "");
    const a = normaliseAnswer(k.answer), b = normaliseAnswer(s);
    if (a === b || sameNumberUnitsForgiven(a, b)) agreed++;
    else mismatches.push({ q, level: k.level, seed: k.seed, engine: k.answer, solver: s });
  }
  return { agreed, compared: Object.keys(key).length, mismatches };
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 3: the record.

export type ReviewVerdict = {
  /** "pass": nothing to fix. "fix": the family needs changing first. "tim": only Tim can settle the forTim items. */
  verdict: "pass" | "fix" | "tim";
  /** Who reviewed (model and date). */
  reviewer: string;
  items: { level?: number; seed?: string; problem: string; forTim?: boolean }[];
};

export type SignoffRecord = {
  version: number;
  date: string;
  checks: { passed: true; flags: number };
  solver: { agreed: number; compared: number } | null;
  review: { verdict: "pass" | "tim"; reviewer: string } | null;
  /** What the reviewer left for Tim; empty when nothing. A family is live while these wait, unless the reviewer chose "tim" for a teaching question. */
  forTim: string[];
  /** Families signed off before this process (12 Dec 2026) record only the checks. */
  note?: string;
};

/** The record for a sign-off that passed, or the reasons it cannot be recorded yet. */
export function signoffRecord(report: SignoffReport, solver: SolverResult | null, review: ReviewVerdict | null, date: string): { record?: SignoffRecord; blocked: string[] } {
  const blocked: string[] = [];
  if (!report.passed) blocked.push(`${report.findings.filter((f) => f.kind === "fail").length} check(s) failed: fix the family and run the sign-off again.`);
  if (review && (!["pass", "fix", "tim"].includes(review.verdict) || !Array.isArray(review.items)))
    blocked.push(`review.json needs "verdict" of "pass", "fix" or "tim" and an "items" list (got verdict ${JSON.stringify(review.verdict)}).`);
  else if (review?.verdict === "fix") blocked.push(`The reviewer asked for fixes: ${review.items.map((i) => i.problem).join("; ")}`);
  if (solver && solver.version !== undefined && solver.version !== report.version) blocked.push(`The solver result is for v${solver.version}, the report for v${report.version}: run the solver again.`);
  if (!solver) blocked.push("No blind solver result: run the solver on the blind sheet and compare.");
  if (!review) blocked.push("No review: run the one reviewer and save review.json.");
  if (solver && review) {
    // Every mismatch is settled by the reviewer: an item naming its seed (the engine is right and why, or a fix).
    const unexplained = solver.mismatches.filter((m) => !(Array.isArray(review.items) ? review.items : []).some((i) => i.seed === m.seed));
    if (unexplained.length) blocked.push(`${unexplained.length} solver mismatch(es) the review does not settle: ${unexplained.map((m) => m.q).join(", ")}.`);
  }
  if (blocked.length) return { blocked };
  return {
    blocked,
    record: {
      version: report.version,
      date,
      checks: { passed: true, flags: report.findings.length },
      solver: solver ? { agreed: solver.agreed, compared: solver.compared } : null,
      review: review ? { verdict: review.verdict as "pass" | "tim", reviewer: review.reviewer } : null,
      forTim: (review?.items ?? []).filter((i) => i.forTim).map((i) => `${i.level ? `Level ${i.level}` : ""}${i.seed ? ` (${i.seed})` : ""}: ${i.problem}`.replace(/^: /, "")),
    },
  };
}

/** The report as short Markdown for the reviewer and the thread. */
export function reportMarkdown(r: SignoffReport, solver?: SolverResult | null): string {
  const row = (l: LevelSummary, form = "") => `| ${l.level}${form} | ${l.name} | ${l.samples} | ${l.failed} | ${l.distinct} | ${l.distinctAnswers}${l.distinctAnswers >= 600 ? "+" : ""} | ${l.topAnswer.answer.slice(0, 20)} (${Math.round(l.topAnswer.share * 100)}%) |`;
  const lines = [
    `# Sign-off checks: ${r.family} v${r.version} (${r.objective}, ${r.title})`,
    "",
    r.passed ? "**Checks passed.**" : "**Checks FAILED: fix before any review.**",
    "",
    "| Level | Name | Samples | No question | Different questions | Different answers | Commonest answer |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...r.levels.map((l) => row(l)),
    ...(r.forms ?? []).flatMap((f) => f.levels.map((l) => row(l, ` (${f.name} card)`))),
    "",
  ];
  const fails = r.findings.filter((f) => f.kind === "fail"), flags = r.findings.filter((f) => f.kind === "flag");
  const fmt = (f: SignoffFinding) => `- [${f.check}]${f.level ? ` Level ${f.level}` : ""}${f.seed ? ` ${f.seed}` : ""}: ${f.message}`;
  if (fails.length) lines.push("## Failures", ...fails.map(fmt), "");
  if (flags.length) lines.push("## Flags for the reviewer", ...flags.map(fmt), "");
  if (solver) {
    lines.push(`## Blind solver: ${solver.agreed} of ${solver.compared} agree`);
    for (const m of solver.mismatches) lines.push(`- ${m.q} (Level ${m.level}, ${m.seed}): engine "${m.engine}", solver "${m.solver}"`);
    lines.push("");
  }
  return lines.join("\n");
}
