/**
 * Launches (Tim, 5 December 2026; docs/tools/PRESENT-BOOKLETS.md "Launches"): the first question of each skill in a
 * lesson can open an I do / We do / You do board in Present. A launch is written when the lesson is built and kept in
 * the lesson's source file beside the booklet (`launches`), never in the booklet itself, so nothing printed changes.
 * Every launch card is an ordinary booklet card with the same form as the question it launches, new numbers and
 * hidden answers, so Present draws it with the booklet's own renderer, exactly as it would print.
 */
import { z } from "zod";
import { cardSchema, type Card } from "./schema";
import { lessonLabels, sectionTitle, validateBooklet, type Booklet } from "./booklet";
import { renderBooklet, type BookletRenderOptions } from "./booklet-render";
import { modelCard, modelSection, quietScaling, type ModelFrame, type ModelStage, type ModelStep } from "./booklet-model";

/** Most You do questions a launch holds (Tim, 5 December 2026: ten). */
export const LAUNCH_YOU_DO = 10;

export const launchSchema = z
  .object({
    /** Which lesson of the booklet (0-based), which section and which card the launch belongs to. */
    lesson: z.number().int().min(0).max(19).default(0),
    section: z.number().int().min(0).max(19),
    card: z.number().int().min(0).max(15),
    /** The skill in a few words, shown on the board, e.g. "Whole-number gradients". */
    skill: z.string().max(60).default(""),
    /** The question's words, shown above each card on the board, e.g. "Find the gradient of the line." */
    instruction: z.string().max(160).default(""),
    iDo: cardSchema,
    weDo: cardSchema,
    youDo: z.array(cardSchema).min(1).max(LAUNCH_YOU_DO),
    /**
     * Whiteboards only (Tim, 12 Dec 2026; docs/content/QUESTION-ENGINE.md "Whiteboards on every engine question"): the
     * build gave this engine question a board of its own (engine-boards.ts). It shows Whiteboards and Another one, with
     * no Model button: the hand-chosen launch on the skill's first question keeps the Model. An app from before this
     * flag drops such a launch, as it drops any launch it cannot read.
     */
    whiteboards: z.literal(true).optional(),
    /**
     * The question family the whiteboards come from (docs/content/QUESTION-ENGINE.md), when the engine made them: the
     * family's id and version, the level the launch's question is at, and each whiteboard's level and seed, in order.
     * With it the Model board says "Level n of N" and can make another whiteboard on the spot.
     */
    made: z
      .object({
        family: z.string().min(1).max(80),
        version: z.number().int().min(1),
        level: z.number().int().min(1).max(20),
        /** The highest level taught by this point in the lesson (Tim, 9 Dec 2026): the board never offers more. */
        maxLevel: z.number().int().min(1).max(20).optional(),
        /** The template options the question was made with (`help: "aided"`, `map: "short"`): new whiteboards keep them. */
        options: z.record(z.string().max(40), z.union([z.string().max(40), z.boolean()])).optional(),
        // A whiteboard written before the engine, then given its level, has no seed.
        youDo: z.array(z.object({ level: z.number().int().min(1).max(20), seed: z.string().min(1).max(40).optional() }).strict()).max(LAUNCH_YOU_DO).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type Launch = z.infer<typeof launchSchema>;

/** A lesson source file as the library keeps it: `{ booklet, launches?, ... }`. */
export type LaunchSource = { booklet: Booklet; launches: Launch[] };

/**
 * Reads a lesson source file: its booklet and the launches that point at a real card. A launch that does not parse, or
 * names a card the booklet does not have, is left out, so a broken launch never stops the booklet being presented.
 */
export function readLaunchSource(input: unknown): LaunchSource | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as { booklet?: unknown; launches?: unknown };
  let booklet: Booklet;
  try {
    booklet = validateBooklet(raw.booklet ?? input);
  } catch {
    return null;
  }
  const launches: Launch[] = [];
  for (const item of Array.isArray(raw.launches) ? raw.launches : []) {
    const parsed = launchSchema.safeParse(item);
    if (!parsed.success) continue;
    const l = parsed.data;
    if (booklet.document.lessons[l.lesson]?.sections[l.section]?.cards[l.card]) launches.push(l);
  }
  return { booklet, launches };
}

/** Where a launch's question prints: the side of the lesson's own PDF (1-based) and the card's box in millimetres. */
export type LaunchSpot = { launch: number; side: number; x: number; y: number; w: number; h: number; /** The question's printed number, e.g. "Q1". */ label: string;
  /** How many sides the lesson has: a PDF with another count (a unit booklet, say) is not the lesson's own, so its sides don't match. */ sides: number;
  /** The Model board's worked section (just before the question) and where its Worked example and Our turn print. */
  model?: { section: number; title: string; cards: ModelSpot[] } };
/** A Worked example or Our turn card on a lesson side, with its title. */
export type ModelSpot = { card: number; title: string; side: number; x: number; y: number; w: number; h: number };

/**
 * Where each launch's question is on the lesson's sides, from the same plan that drew the PDF. A lesson PDF holds
 * only its lesson's sides, so the side counts from that lesson's first page.
 */
export function launchSpots(source: LaunchSource, options: Pick<BookletRenderOptions, "view"> = {}): LaunchSpot[] {
  if (!source.launches.length) return [];
  const rendered = renderBooklet(source.booklet, { view: options.view ?? "pupil", style: "mathsdock" });
  const spots: LaunchSpot[] = [];
  source.launches.forEach((l, i) => {
    const spot = rendered.cards.find((c) => c.lesson === l.lesson && c.section === l.section && c.card === l.card);
    const first = rendered.lessonPages[l.lesson];
    const number = lessonLabels(source.booklet.document.lessons[l.lesson])[l.section]?.[l.card];
    const sides = (rendered.lessonPages[l.lesson + 1] ?? rendered.retrievalPage ?? rendered.revisionPage ?? rendered.pages.length + 1) - first;
    const lesson = source.booklet.document.lessons[l.lesson];
    const ms = l.whiteboards ? null : modelSection(lesson.sections, l.section);
    const model = ms == null ? undefined : {
      section: ms, title: lesson.sections[ms].title,
      cards: lesson.sections[ms].cards.slice(0, 2).flatMap((c, ci) => {
        const at = rendered.cards.find((r) => r.lesson === l.lesson && r.section === ms && r.card === ci);
        return at ? [{ card: ci, title: c.title || (ci === 0 ? "Worked example" : "Our turn"), side: at.page - first + 1, x: at.x, y: at.y, w: at.w, h: at.h }] : [];
      }),
    };
    if (spot && first) spots.push({ launch: i, side: spot.page - first + 1, x: spot.x, y: spot.y, w: spot.w, h: spot.h, label: number == null ? "the question" : `Q${number}`, sides, ...(model?.cards.length ? { model } : {}) });
  });
  return spots;
}

/** A section with a live tool (docs/tools/LIVE-TOOLS.md): where its questions print, for the board's question card. */
export type LiveToolSpot = { url: string; title: string; /** The section's first question, e.g. "Q4", when it is numbered. */ label?: string;
  /** The lesson's own side (1-based) and the section's cards there, in millimetres. */ side: number; x: number; y: number; w: number; h: number };

/** Every live tool's section in a lesson booklet, on the side where its heading prints (the pupil copy). */
export function liveToolSpots(booklet: Booklet): LiveToolSpot[] {
  const lessons = booklet.document.lessons;
  if (!lessons.some((l) => l.sections.some((s) => s.liveTool))) return [];
  const rendered = renderBooklet(booklet, { view: "pupil", style: "mathsdock" });
  const out: LiveToolSpot[] = [];
  lessons.forEach((lesson, li) => {
    const labels = lessonLabels(lesson), first = rendered.lessonPages[li];
    lesson.sections.forEach((section, si) => {
      if (!section.liveTool || !first) return;
      const cards = rendered.cards.filter((c) => c.lesson === li && c.section === si);
      if (!cards.length) return;
      const page = Math.min(...cards.map((c) => c.page)), here = cards.filter((c) => c.page === page);
      const x0 = Math.min(...here.map((c) => c.x)), y0 = Math.min(...here.map((c) => c.y));
      const x1 = Math.max(...here.map((c) => c.x + c.w)), y1 = Math.max(...here.map((c) => c.y + c.h));
      const n = labels[si]?.find((l) => l != null);
      out.push({ url: section.liveTool.url, title: sectionTitle(section), ...(n != null ? { label: `Q${n}` } : {}), side: page - first + 1, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    });
  });
  return out;
}

/** One launch card drawn as the booklet draws it, cropped to the card: an SVG in millimetres and its size. */
export type LaunchCardPicture = { svg: string; width: number; height: number };

/**
 * Draws one launch card at its printed width (the launched question's column), in the pupil copy (answers hidden) or
 * the answers copy (answers shown). The card goes through the real renderer in a one-card lesson, unnumbered, then
 * the page is cropped to the card.
 */
export function launchCardPicture(source: LaunchSource, launch: Launch, card: Card, view: "pupil" | "answers" = "pupil"): LaunchCardPicture | null {
  return cardPicture(source, launch.lesson, launch.section, card, view);
}

/** One card drawn as it would print in the given section (its column width), cropped to the card. */
export function cardPicture(source: LaunchSource, lessonIndex: number, sectionIndex: number, card: Card, view: "pupil" | "answers" = "pupil", marks = false): LaunchCardPicture | null {
  let one: Booklet | null;
  try { one = oneCardBooklet(source, lessonIndex, sectionIndex, card); } catch { return null; }
  if (!one) return null;
  const rendered = renderBooklet(one, { view, style: "mathsdock", natural: true, ...(marks ? { marks } : {}) });
  const spot = rendered.cards.find((c) => c.section === 0 && c.card === 0);
  const page = spot ? rendered.pages[spot.page - 1] : undefined;
  if (!spot || !page) return null;
  const pad = 1;
  const width = spot.w + 2 * pad, height = spot.h + 2 * pad;
  const svg = page
    .replace(/width="[\d.]+mm" height="[\d.]+mm" viewBox="[^"]*"/, `width="${width}mm" height="${height}mm" viewBox="${spot.x - pad} ${spot.y - pad} ${width} ${height}"`)
    .replace(/<rect width="210" height="297" fill="white"\/>/, "");
  return { svg, width, height };
}

/** A card as the booklet keeps it once checked (diagrams as saved envelopes), as it would print in that section. */
export function normalCard(source: LaunchSource, lessonIndex: number, sectionIndex: number, card: Card): Card | null {
  try { return oneCardBooklet(source, lessonIndex, sectionIndex, card)?.document.lessons[0].sections[0].cards[0] ?? null; } catch { return null; }
}

/** A booklet holding only this card, in a copy of its section (unnumbered, no title or banners). */
function oneCardBooklet(source: LaunchSource, lessonIndex: number, sectionIndex: number, card: Card): Booklet | null {
  const lesson = source.booklet.document.lessons[lessonIndex];
  const section = lesson?.sections[sectionIndex];
  if (!lesson || !section) return null;
  const doc = source.booklet.document;
  return validateBooklet({
    ...source.booklet,
    document: {
      ...doc,
      intro: undefined,
      retrieval: undefined,
      revision: undefined,
      lessons: [
        {
          ...lesson,
          keyIdea: "",
          didYouKnow: "",
          cover: undefined,
          // A worked section prints its cards without numbers; title and banners are left off, so only the card prints.
          sections: [{ ...section, kind: "worked", title: "", instruction: "", startBanner: "", endBanner: "", ncetm: undefined, misconception: undefined, ourTurnsReason: undefined, numbering: "continue", cards: [card] }],
        },
      ],
    },
  });
}

/** One frame of a Model board card, drawn: every frame of a card has the same size, so ink never moves. */
export type ModelPicture = LaunchCardPicture & { stage: ModelStage; step: number; moves?: ModelFrame["moves"] };
export type ModelPictures = { steps: ModelStep[]; frames: ModelPicture[] };

/**
 * A card's Model board frames, drawn as the booklet draws it in that section (docs/tools/PRESENT-BOOKLETS.md "Model
 * board"). `blank` opens it blank (a worked example); otherwise it opens as pupils see it. Null if it cannot be drawn.
 */
export function modelPictures(source: LaunchSource, lessonIndex: number, sectionIndex: number, card: Card, blank: boolean): ModelPictures | null {
  const normal = normalCard(source, lessonIndex, sectionIndex, card);
  if (!normal) return null;
  const model = modelCard(normal, blank);
  const frames: ModelPicture[] = [];
  // A construction built up part by part is marked in every frame, so the board finds its parts and centimetres.
  const built = model.frames.some((f) => f.moves);
  for (const f of model.frames) {
    const marks = built || !!(f.hide?.length || f.show?.length);
    const p = cardPicture(source, lessonIndex, sectionIndex, f.card, "pupil", marks);
    if (!p) return null;
    let svg = p.svg;
    if (f.show?.length) {
      const answers = cardPicture(source, lessonIndex, sectionIndex, f.card, "answers", true);
      if (!answers) return null;
      for (const k of f.show) { const from = itemGroup(answers.svg, k); if (from) svg = swapItem(svg, k, answers.svg.slice(from[0], from[1])); }
    }
    for (const k of f.hide ?? []) svg = k.includes("#") ? withoutPart(svg, k) : swapItem(svg, k, `<g data-item="${k}"></g>`);
    frames.push({ ...boardCard(f.quiet ? quietScaling(svg) : svg, p), stage: f.stage, step: f.step, ...(f.moves ? { moves: f.moves } : {}) });
  }
  return { steps: model.steps, frames };
}

/** Where an item's marked group (`<g data-item="3">…</g>`, as the renderer marks it) starts and ends in a drawing. */
export function itemGroup(svg: string, path: string): [number, number] | null {
  const start = svg.indexOf(`<g data-item="${path}">`);
  if (start < 0) return null;
  const tag = /<g[\s>]|<\/g>/g;
  tag.lastIndex = start + 2;
  let depth = 1;
  for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
    depth += m[0] === "</g>" ? -1 : 1;
    if (!depth) return [start, m.index + 4];
  }
  return null;
}
/** A drawing with one part of an item's construction ("3#pb1-arc1") left off: its marks, as the construction marks them. */
function withoutPart(svg: string, key: string): string {
  const [item, part] = key.split("#");
  const at = itemGroup(svg, item);
  if (!at) return svg;
  const id = part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const marks = new RegExp(`<(path|circle)[^>]* data-part="${id}"[^>]*/>|<text data-part="${id}"[^>]*>[\\s\\S]*?</text>`, "g");
  return svg.slice(0, at[0]) + svg.slice(at[0], at[1]).replace(marks, "") + svg.slice(at[1]);
}
/** A drawing with one item's group replaced. */
function swapItem(svg: string, path: string, group: string): string {
  const at = itemGroup(svg, path);
  return at ? svg.slice(0, at[0]) + group + svg.slice(at[1]) : svg;
}

/** The card's empty title row, in millimetres: the board shows the title in the card's own heading instead. */
const TITLE_ROW = 8;
/** A drawn card for the board: no frame (the board's card is the frame) and no empty title row. */
function boardCard(svg: string, p: LaunchCardPicture): LaunchCardPicture {
  const height = p.height - TITLE_ROW;
  const out = svg
    .replace(/(<rect [^>]*rx="2" fill="white") stroke="[^"]*" stroke-width="[^"]*"/, "$1")
    .replace(/width="([\d.]+)mm" height="[\d.]+mm" viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) [\d.]+"/, (_m, w: string, x: string, y: string, vw: string) => `width="${w}mm" height="${height}mm" viewBox="${x} ${Number(y) + TITLE_ROW} ${vw} ${height}"`);
  return { svg: out, width: p.width, height };
}

/** The launch cards in board order: the I do, the We do, then each You do. */
export const launchCards = (l: Launch): Card[] => [l.iDo, l.weDo, ...l.youDo];

export { prefixSvgIds } from "./svg-ids";
