/**
 * Fit checks for family cards: a card is drawn at its printed size in a one-card booklet section, with nothing
 * shrunk, and must raise no issue from the booklet renderer.
 */
import type { Card } from "../schema";
import { validateBooklet, type Booklet } from "../booklet";
import { renderBooklet } from "../booklet-render";
import { a7Booklet } from "../booklet-fixtures";

/** A booklet holding only this card, in a two-column Your turn section like the A7.03 booklet's. */
export function oneCardBooklet(card: Card, columns: 1 | 2 = 2): Booklet {
  const lesson = a7Booklet.document.lessons[0];
  return validateBooklet({
    ...a7Booklet,
    document: {
      ...a7Booklet.document,
      intro: undefined,
      retrieval: undefined,
      revision: undefined,
      lessons: [{ ...lesson, cover: undefined, sections: [{ kind: "practice", title: "Your turn", instruction: "", columns, cards: [card] }] }],
    },
  });
}

/** The renderer's issues for one card at printed size, and the card's height in millimetres. */
export function cardFit(card: Card, columns: 1 | 2 = 2): { issues: string[]; height: number } {
  const rendered = renderBooklet(oneCardBooklet(card, columns), { view: "answers", style: "mathsdock" });
  const spot = rendered.cards.find((c) => c.section === 0 && c.card === 0);
  return { issues: rendered.issues.map((i) => i.message), height: spot?.h ?? Infinity };
}
