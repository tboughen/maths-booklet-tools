/**
 * Launches (Tim, 5 December 2026; docs/tools/PRESENT-BOOKLETS.md "Launches"): the first question of each skill in a
 * lesson can open an I do / We do / You do board in Present. A launch is written when the lesson is built and kept in
 * the lesson's source file beside the booklet (`launches`), never in the booklet itself, so nothing printed changes.
 * Every launch card is an ordinary booklet card with the same form as the question it launches, new numbers and
 * hidden answers, so Present draws it with the booklet's own renderer, exactly as it would print.
 */
import { z } from "zod";
import { cardSchema, type Card } from "./schema";
import { lessonLabels, validateBooklet, type Booklet } from "./booklet";
import { renderBooklet, type BookletRenderOptions } from "./booklet-render";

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
  /** How many sides the lesson has: a PDF with another count (a unit booklet, say) is not the lesson's own, so its sides don't match. */ sides: number };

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
    if (spot && first) spots.push({ launch: i, side: spot.page - first + 1, x: spot.x, y: spot.y, w: spot.w, h: spot.h, label: number == null ? "the question" : `Q${number}`, sides });
  });
  return spots;
}

/** One launch card drawn as the booklet draws it, cropped to the card: an SVG in millimetres and its size. */
export type LaunchCardPicture = { svg: string; width: number; height: number };

/**
 * Draws one launch card at its printed width (the launched question's column), in the pupil copy (answers hidden) or
 * the answers copy (answers shown). The card goes through the real renderer in a one-card lesson, unnumbered, then
 * the page is cropped to the card.
 */
export function launchCardPicture(source: LaunchSource, launch: Launch, card: Card, view: "pupil" | "answers" = "pupil"): LaunchCardPicture | null {
  const lesson = source.booklet.document.lessons[launch.lesson];
  const section = lesson?.sections[launch.section];
  if (!lesson || !section) return null;
  const doc = source.booklet.document;
  const one: Booklet = validateBooklet({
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
  const rendered = renderBooklet(one, { view, style: "mathsdock", natural: true });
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

/** The launch cards in board order: the I do, the We do, then each You do. */
export const launchCards = (l: Launch): Card[] => [l.iDo, l.weDo, ...l.youDo];

/**
 * The SVG with every id, and every reference to one, prefixed: two launch cards share the board, and each must use its
 * own clip paths and arrowheads, never the other card's.
 */
export function prefixSvgIds(svg: string, prefix: string) {
  return svg
    .replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`)
    .replace(/aria-(labelledby|describedby)="([^"]+)"/g, (_, kind: string, ids: string) => `aria-${kind}="${ids.split(/\s+/).map((id) => prefix + id).join(" ")}"`);
}
