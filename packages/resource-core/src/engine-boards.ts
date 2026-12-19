/**
 * Whiteboards on every engine question (Tim, 12 Dec 2026; docs/content/QUESTION-ENGINE.md "Whiteboards on every
 * engine question"). An engine-first lesson saves the ref of every question the engine made (`made`), but not where
 * each one printed. This finds each question on the page and gives every card that holds one a launch of its own
 * (`whiteboards: true`), so Present puts Whiteboards on it, with Another one at the question's level. Such a launch has
 * no Model button: the hand-chosen launch on the skill's first question (N51) keeps the Model.
 *
 * Finding a question: the ref is made again (same family version, level and seed) and matched to a card or a part
 * (a), b) ...) of the lesson by, in turn, the hidden answers it holds, its words with its answer, or its layout when the
 * card itself is the template. A question the lesson changed by hand past all three is left without a board and
 * reported. Cards that already have a launch (the hand-chosen first question of each skill, N51) keep it.
 *
 * Nothing printed changes: launches live beside the booklet in the lesson's source file.
 */
import type { Booklet } from "./booklet";
import type { Launch } from "./booklet-launch";
import { LAUNCH_YOU_DO } from "./booklet-launch";
import type { Card, Item } from "./schema";
import { resolveCard } from "./schema";
import { EngineError, makeSet, remakeQuestion, type MadeQuestion, type QuestionFamily } from "./engine/family";
import { familyById } from "./families";

/** One saved engine ref, as engine.py writes it into `source.made`. */
export type MadeRef = { lesson?: string; family: string; version: number; level: number; seed: string; key?: string; answer?: string; options?: TemplateOptions };
/**
 * A template's own options (everything but its title and items, such as `help: "aided"` or `map: "short"`), saved with
 * a ref so the question is remade, found on the page and given whiteboards in the form the booklet printed it.
 */
export type TemplateOptions = Record<string, string | boolean>;
/** The options on a card used as a template; a card without options is itself. */
export const withOptions = (card: { title?: string; items: unknown[] }, options?: TemplateOptions): Card =>
  ({ title: card.title ?? "", ...card, ...(options ?? {}) }) as unknown as Card;
const optionsTemplate = (options?: TemplateOptions) => (options && Object.keys(options).length ? withOptions({ title: "", items: [] }, options) : undefined);
/** Where a ref's question printed: lesson, section and card (0-based), and the part's item index when it is a part. */
export type Placement = { lesson: number; section: number; card: number; part?: number };

type Candidate = { at: Placement; items: unknown[]; texts: string[]; answers: string };

/** Every answer a card or part hides: answer fields and hidden table cells, as one sorted key. */
function answersOf(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => answersOf(n, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    // A choice's answer is the index of the right option: its option's words are the answer.
    if (o.type === "choice" && Array.isArray(o.options)) {
      if (typeof o.answer === "number" && o.options[o.answer] != null) out.push(String(o.options[o.answer]));
      return out;
    }
    for (const [k, v] of Object.entries(o)) {
      if ((k === "answer" || k === "answers") && (typeof v === "string" || typeof v === "number")) out.push(String(v));
      else if (k === "state" && v === "hidden" && o.text != null) out.push(`hidden:${String(o.text)}`);
      else answersOf(v, out);
    }
  }
  return out;
}
const answerKey = (node: unknown) => JSON.stringify(answersOf(node).sort());

/** Every text a made card holds, at any depth (question words, part words). */
function textsOf(node: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => textsOf(n, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.text === "string" && o.text.trim()) out.add(o.text.trim());
    Object.values(o).forEach((v) => textsOf(v, out));
  }
  return out;
}

/** Words as compared: letters, digits and maths signs only (spacing, italics and fraction braces vary). */
const plainWords = (t: string) => t.replace(/^\s*\((?:i{1,3}|iv|v|[a-h])\)\s*/i, "").replace(/[*{}\s]/g, "").toLowerCase();

/** A card's items with every drawing given as a spec built into its envelope, as a saved booklet holds them. */
const builtItems = (items: unknown[]): unknown[] => resolveCard({ title: "", items } as unknown as Card).items;

/** Every drawing a card holds, at any depth, as JSON (envelopes; a spec is never equal to a saved envelope). */
function diagramsOf(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => diagramsOf(n, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (o.type === "diagram" && o.diagram && typeof o.diagram === "object" && (o.diagram as { envelope?: unknown }).envelope !== undefined)
      out.push(JSON.stringify((o.diagram as { envelope: unknown }).envelope));
    else Object.values(o).forEach((v) => diagramsOf(v, out));
  }
  return out;
}

/** A card's answer lines as one key (words before and after each blank, and its answer), or "" when no line has words. */
function lineKey(items: unknown[]): string {
  const lines: string[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const o = node as Record<string, unknown>;
      if (o.type === "answerLine") lines.push(JSON.stringify([plainWords(String(o.prefix ?? "")), plainWords(String(o.suffix ?? "")), String(o.answer ?? "")]));
      else Object.values(o).forEach(walk);
    }
  };
  walk(items);
  return lines.some((l) => { const [p, x] = JSON.parse(l) as string[]; return p.length + x.length > 0; }) ? JSON.stringify(lines.sort()) : "";
}

function candidates(booklet: Booklet, lesson: number): Candidate[] {
  const out: Candidate[] = [];
  // Questions only: a worked section's Worked example and Our turn are the Model, never a board's question.
  booklet.document.lessons[lesson]?.sections.forEach((s, section) => s.kind !== "worked" && (s.cards ?? []).forEach((c: Card, card) => {
    const own = c.items.filter((i) => i.type === "text" || i.type === "part").map((i) => (i as { text: string }).text.trim());
    out.push({ at: { lesson, section, card }, items: c.items, texts: own, answers: answerKey(c.items) });
    c.items.forEach((it: Item, part) => {
      if (it.type === "part") out.push({ at: { lesson, section, card, part }, items: [it], texts: [it.text.trim()], answers: answerKey(it) });
    });
  }));
  return out;
}

const sameAt = (a: Placement, b: Placement) => a.lesson === b.lesson && a.section === b.section && a.card === b.card && a.part === b.part;

/**
 * Where each ref's question printed in the booklet, in the refs' order (null when it cannot be found). `lessonOf` says
 * which lesson of the booklet a ref belongs to (default: the lesson whose code the ref names, else the first).
 */
export function placeEngineQuestions(booklet: Booklet, made: readonly MadeRef[]): (Placement | null)[] {
  const lessonOf = (ref: MadeRef) => Math.max(0, booklet.document.lessons.findIndex((l) => l.code === ref.lesson));
  const pools = new Map<number, Candidate[]>();
  const used: Placement[] = [];
  return made.map((ref) => {
    const family = familyById(ref.family);
    if (!family || family.version !== ref.version) return null;
    let q: MadeQuestion<unknown>;
    try { q = remakeQuestion(family, ref, { template: optionsTemplate(ref.options) }); } catch { return null; }
    const li = lessonOf(ref);
    const pool = pools.get(li) ?? pools.set(li, candidates(booklet, li)).get(li)!;
    const free = pool.filter((c) => !used.some((u) => sameAt(u, c.at)));
    const key = answerKey(q.card.items), texts = [...textsOf(q.card.items)].map(plainWords);
    // Some of the card's own words are the question's (a bare answer like 1 or 50 is never enough on its own).
    const sameWords = (c: Candidate) => c.texts.some((t) => { const w = plainWords(t); return w.length > 2 && texts.some((x) => x.includes(w)); });
    // 1. The same hidden answers and words (a card printed as the engine made it, or a part made in part form).
    let hits = key === "[]" ? [] : free.filter((c) => c.answers === key && sameWords(c));
    // 2. Its words and its answer (a part with the instruction moved to the card, help that adds or drops steps).
    if (!hits.length && q.answer) hits = free.filter((c) => sameWords(c) && answersOf(c.items).includes(q.answer));
    // 2c. Its words, and only its answers (help lines such as "493 ≈ ..." cut to fit: the card keeps some of them).
    if (!hits.length) { const ours = answersOf(q.card.items); hits = free.filter((c) => { const theirs = answersOf(c.items); return theirs.length > 0 && sameWords(c) && theirs.every((a) => ours.includes(a)); }); }
    // 2b. The same, on a card already holding another question: a check-in card that prints two questions as (i) and
    // (ii), each with its own answer line. Both questions then share the card's board.
    if (!hits.length && q.answer) hits = pool.filter((c) => c.at.part == null && used.some((u) => sameAt(u, c.at)) && answersOf(c.items).length > 1 && sameWords(c) && answersOf(c.items).includes(q.answer));
    // 3. Its layout, the card being its own template (drawings, whose answers are in the picture). A saved booklet holds
    // its drawings as envelopes, so the remade card's specs are built into envelopes before comparing.
    if (!hits.length) hits = free.filter((c) => {
      if (c.at.part != null) return false;
      try { return JSON.stringify(builtItems(remakeQuestion(family, ref, { template: withOptions({ title: "", items: c.items }, ref.options) }).card.items)) === JSON.stringify(c.items); } catch { return false; }
    });
    // 4. The same drawing (a picture question whose words moved to the section or were cut to fit): one of the
    // question's drawings, built, is one of the card's, and the card hides at least one of the question's answers.
    const drawings = diagramsOf(builtItems(q.card.items));
    if (!hits.length && drawings.length) hits = free.filter((c) => {
      const theirs = diagramsOf(c.items);
      const ours = answersOf(q.card.items);
      return drawings.some((d) => theirs.includes(d)) && (!ours.length || answersOf(c.items).some((a) => ours.includes(a)));
    });
    // 5. The same answer lines (a compact card with no words: "−14 ...... −11"): every line's words beside the blank
    // and its answer match, and at least one line has words beside its blank.
    const lines = lineKey(q.card.items);
    if (!hits.length && lines) hits = free.filter((c) => lineKey(c.items) === lines);
    // 6. The same words, item for item (a drawing laid out for its place: its words stay the family's own).
    const words = q.card.items.filter((i) => i.type === "text").map((i) => (i as { text: string }).text.trim());
    if (!hits.length && words.some((w) => w.length > 20))
      hits = free.filter((c) => c.at.part == null && JSON.stringify((c.items as Item[]).filter((i) => i.type === "text").map((i) => (i as { text: string }).text.trim())) === JSON.stringify(words));
    const at = hits[0]?.at ?? null;
    if (at) used.push(at);
    return at;
  });
}

export type EngineBoardsReport = {
  /** The source's launches: its own, then one new launch for every card holding an engine question without one. */
  launches: Launch[];
  /** Where each ref printed (null: not found), in `made` order. */
  placed: (Placement | null)[];
  /** How many launches were added. */
  added: number;
  /** Refs that could not be found on the page, or whose family could not fill a board: no Whiteboards for them. */
  missing: { ref: MadeRef; reason: string }[];
};

/** Seeds are at most 40 characters (the engine's limit). */
const seedFor = (code: string, at: Placement) => `${code.slice(0, 24)}-W${at.lesson}.${at.section}.${at.card}`;

/**
 * Whiteboards for every engine question in a lesson source (`{ booklet, made, launches }`). The source is not changed:
 * the caller saves `launches` (and may keep `placed`). Running it again on its own output adds nothing.
 */
export function engineBoards(source: { booklet: Booklet; made?: readonly MadeRef[]; launches?: readonly Launch[] }): EngineBoardsReport {
  const made = (source.made ?? []).filter((m) => m && typeof m.family === "string");
  const own = [...(source.launches ?? [])];
  const placed = placeEngineQuestions(source.booklet, made);
  const missing: EngineBoardsReport["missing"] = [];
  placed.forEach((at, i) => { if (!at) missing.push({ ref: made[i], reason: "not found on the page" }); });
  // Every question's key, so whiteboards never repeat a booklet question, nor one another (same family).
  const keys = new Map<string, Set<string>>();
  const keysOf = (id: string) => keys.get(id) ?? keys.set(id, new Set()).get(id)!;
  made.forEach((m) => { if (m.key) keysOf(m.family).add(m.key); });
  // Cards in page order, each with the refs printed on it.
  const order = (a: Placement, b: Placement) => a.lesson - b.lesson || a.section - b.section || a.card - b.card || (a.part ?? -1) - (b.part ?? -1);
  const onCards = new Map<string, { at: Placement; refs: { ref: MadeRef; at: Placement }[] }>();
  placed.map((at, i) => (at ? { ref: made[i], at } : null)).filter((x): x is { ref: MadeRef; at: Placement } => !!x).sort((a, b) => order(a.at, b.at)).forEach((x) => {
    const id = `${x.at.lesson}.${x.at.section}.${x.at.card}`;
    const entry = onCards.get(id) ?? onCards.set(id, { at: { lesson: x.at.lesson, section: x.at.section, card: x.at.card }, refs: [] }).get(id)!;
    entry.refs.push(x);
  });
  // The highest level of each family taught so far, walking the lesson in page order (Tim, 9 Dec 2026).
  const taught = new Map<string, number>();
  const launches = [...own];
  let added = 0;
  for (const { at, refs } of onCards.values()) {
    const first = refs[0].ref;
    const sameFamily = refs.filter((r) => r.ref.family === first.family);
    const tKey = `${at.lesson}|${first.family}`;
    for (const r of refs) { const k = `${at.lesson}|${r.ref.family}`; taught.set(k, Math.max(taught.get(k) ?? 0, r.ref.level)); }
    if (own.some((l) => l.lesson === at.lesson && l.section === at.section && l.card === at.card)) continue;
    const family = familyById(first.family) as QuestionFamily<unknown> | undefined;
    if (!family) continue;
    const level = Math.min(...sameFamily.map((r) => r.ref.level));
    const card = source.booklet.document.lessons[at.lesson].sections[at.section].cards[at.card];
    // The card itself is the board's layout when the question is the whole card; a part's board uses the family's card.
    const options = first.options && Object.keys(first.options).length ? first.options : undefined;
    const template = refs.length === 1 && refs[0].at.part == null ? withOptions(card, options) : optionsTemplate(options);
    const code = source.booklet.document.lessons[at.lesson].code ?? first.lesson ?? "L";
    const seed = seedFor(code, at);
    let qs: MadeQuestion<unknown>[] | null = null, why = "";
    // Fewest compromises first: all twelve cards, the card's own layout, nothing repeated from the lesson or another
    // board; then fewer cards; then the family's own card; then only the lesson's own questions avoided (a level with
    // few questions, such as numbers to 5, soon runs out).
    const bookletKeys = new Set(made.filter((m) => m.family === family.id && m.key).map((m) => m.key!));
    for (const avoid of [keysOf(family.id), bookletKeys, new Set<string>()])
      for (const t of template ? [template, undefined] : [undefined])
        for (const size of [LAUNCH_YOU_DO + 2, 6, 3]) {
          if (qs) break;
          try { qs = makeSet(family, { levels: Array(size).fill(level), seed, template: t, avoid }); }
          catch (e) { why = e instanceof EngineError ? e.message : String(e); }
        }
    if (!qs) { refs.forEach((r) => missing.push({ ref: r.ref, reason: `no whiteboards: ${why}` })); continue; }
    qs.forEach((q) => keysOf(family.id).add(family.key(q.values)));
    const levelName = family.levels.find((l) => l.level === level)?.name ?? "";
    launches.push({
      lesson: at.lesson, section: at.section, card: at.card, skill: levelName.slice(0, 60), instruction: "", whiteboards: true,
      iDo: qs[0].card, weDo: qs[1].card, youDo: qs.slice(2).map((q) => q.card),
      made: { family: family.id, version: family.version, level, maxLevel: Math.max(level, taught.get(tKey) ?? level), ...(options ? { options } : {}),
        youDo: qs.slice(2).map((q) => ({ level: q.ref.level, seed: q.ref.seed })) },
    });
    added++;
  }
  return { launches, placed, added, missing };
}
