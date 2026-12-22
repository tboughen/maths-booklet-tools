/**
 * Shadow questions for the Question Bank (docs/content/QUESTION-ENGINE.md, "Shadow questions"): a MathsDock question
 * with new numbers, made by the question engine from the family the bank links to an exam part, drawn as a booklet card
 * at print size. Never the exam item: the family's own wording and drawing.
 */
import { validateBooklet } from "./booklet";
import { a7Booklet } from "./booklet-fixtures";
import { BOOKEND, renderBooklet } from "./booklet-render";
import { EngineError, familyLevels, makeQuestion, type QuestionFamily } from "./engine/family";
import { newSeed } from "./engine/random";
import { familyById } from "./families";
import type { Card } from "./schema";

/** A card drawn at print size: an SVG string, its width and height in millimetres. */
export type ShadowPicture = { svg: string; width: number; height: number };

export type Shadow = {
  family: string;
  version: number;
  level: number;
  seed: string;
  /** Every level of the family, easiest first. */
  levels: { level: number; name: string }[];
  /** The card as pupils see it. */
  question: ShadowPicture;
  /** The same card with its answers showing (in red, as the booklet's answers copy prints them). */
  answers: ShadowPicture;
  /** The answer as the booklet writes it, e.g. "{3/4}" or "20 km". */
  answer: string;
};

/** A booklet holding only this card, drawn without a number, title or banners. */
function oneCard(card: Card, columns: 1 | 2) {
  const lesson = a7Booklet.document.lessons[0];
  return validateBooklet({
    ...a7Booklet,
    document: {
      ...a7Booklet.document,
      intro: undefined,
      retrieval: undefined,
      revision: undefined,
      lessons: [{
        ...lesson, keyIdea: "", didYouKnow: "", cover: undefined,
        sections: [{ kind: "worked", title: "", instruction: "", columns, numbering: "continue", cards: [{ ...card, title: "" }] }],
      }],
    },
  });
}

/** A card's empty title row, in millimetres (the card is drawn untitled). */
const TITLE_ROW = 8;

/** The card as it prints, cropped to the card. Null if the renderer cannot place it. */
export function cardPicture(card: Card, columns: 1 | 2, view: "pupil" | "answers"): ShadowPicture | null {
  const rendered = renderBooklet(oneCard(card, columns), { view, style: "mathsdock", natural: true });
  const spot = rendered.cards.find((c) => c.section === 0 && c.card === 0);
  const page = spot ? rendered.pages[spot.page - 1] : undefined;
  if (!spot || !page) return null;
  // As on a Model board: no card frame (the pane is the frame) and no empty title row.
  const pad = 1, width = spot.w + 2 * pad, height = spot.h + 2 * pad - TITLE_ROW;
  const svg = page
    .replace(/width="[\d.]+mm" height="[\d.]+mm" viewBox="[^"]*"/, `width="${width}mm" height="${height}mm" viewBox="${spot.x - pad} ${spot.y - pad + TITLE_ROW} ${width} ${height}"`)
    .replace(/<rect width="210" height="297" fill="white"\/>/, "")
    .replace(/(<rect [^>]*rx="2" fill="white") stroke="[^"]*" stroke-width="[^"]*"/, "$1")
    // A tall card reaches the footer, where the one-lesson booklet prints its "End of lesson 1 ... STOP" band: not the card's.
    .replace(new RegExp(`<rect x="[\\d.]+" y="${BOOKEND.endTop}" width="[\\d.]+" height="${BOOKEND.endH}" rx="1.6"[\\s\\S]*?>${BOOKEND.stop}</tspan></text>`), "");
  // A page the crop did not catch would show the whole A4 sheet: better no card.
  if (!svg.includes(`width="${width}mm"`)) return null;
  return { svg, width, height };
}

/**
 * A shadow question from a family at a level. The same family version, level and seed always give the same question.
 * Null when the family is unknown or cannot make a question at that level.
 */
export function makeShadow(familyId: string, level: number, seed: string = newSeed()): Shadow | null {
  const family = familyById(familyId) as QuestionFamily<unknown> | undefined;
  if (!family) return null;
  const levels = familyLevels(family);
  if (!levels.some((l) => l.level === level)) return null;
  try {
    const q = makeQuestion(family, level, seed);
    const columns = family.columns ?? 2;
    const question = cardPicture(q.card, columns, "pupil"), answers = cardPicture(q.card, columns, "answers");
    if (!question || !answers) return null;
    return { family: family.id, version: family.version, level, seed, levels: levels.map((l) => ({ level: l.level, name: l.name })), question, answers, answer: q.answer };
  } catch (e) {
    if (e instanceof EngineError) return null;
    throw e;
  }
}
