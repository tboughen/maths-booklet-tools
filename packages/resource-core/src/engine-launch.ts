/**
 * Whiteboards from the question engine (docs/content/QUESTION-ENGINE.md, docs/tools/PRESENT-BOOKLETS.md "Model
 * board"). A launch that says which family made it (`made`) can make another whiteboard on the spot, at the level the
 * teacher picks, in the same layout as its own whiteboards: the launch's first whiteboard is the template, so the card
 * prints exactly as the booklet's question does, only with new numbers. Nothing is saved: a whiteboard made here lives
 * only on the board, and its seed is shown so it can be made again or reported.
 */
import type { Card } from "./schema";
import type { Launch } from "./booklet-launch";
import { EngineError, familyLevels, makeQuestion, makeQuestionAvoiding, remakeQuestion, type FamilyLevel, type QuestionFamily, type QuestionRef } from "./engine/family";
import { newSeed } from "./engine/random";
import { familyById } from "./families";
import { withOptions } from "./engine-boards";

/** How much help a whiteboard prints, most first: the A4-style families' `help` option (families/a4-helpers.ts). */
export const HELPS = ["full", "frame", "none"] as const;
export type WhiteboardHelp = (typeof HELPS)[number];

/**
 * The launch's layout: its first whiteboard, with the template options the question was made with, and another help
 * level when the teacher has taken help away on the board.
 */
const layoutOf = (launch: Launch, help?: WhiteboardHelp): Card =>
  withOptions(launch.youDo[0], help ? { ...(launch.made?.options ?? {}), help } : launch.made?.options);

/** The family a launch was made from, its levels and the launch's own level; null if it has none the app knows. */
export type LaunchFamily = { family: QuestionFamily<unknown>; levels: readonly FamilyLevel[]; level: number };

export function launchFamily(launch: Launch): LaunchFamily | null {
  const made = launch.made;
  if (!made) return null;
  const family = familyById(made.family);
  // A launch made by an older version keeps its own whiteboards; new ones come from this version (their refs say so).
  if (!family) return null;
  const levels = familyLevels(family);
  if (!levels.some((l) => l.level === made.level)) return null;
  return { family, levels, level: made.level };
}

/**
 * The level of one of the launch's own whiteboards (1-based), as the engine saved it, or the launch's level. Null when
 * an older version of the family made it: its level numbers may not be this version's.
 */
export function whiteboardLevel(launch: Launch, n: number): number | null {
  const made = launch.made;
  if (!made || familyById(made.family)?.version !== made.version) return null;
  return made.youDo?.[n - 1]?.level ?? made.level;
}

/** The keys of the launch's own whiteboards, remade from their saved seeds (none if another version made them). */
export function savedWhiteboardKeys(launch: Launch): string[] {
  const found = launchFamily(launch), made = launch.made;
  if (!found || !made?.youDo || made.version !== found.family.version) return [];
  return made.youDo.flatMap((w) => {
    if (!w.seed) return [];
    try {
      const q = remakeQuestion(found.family, { family: made.family, version: made.version, level: w.level, seed: w.seed }, { template: layoutOf(launch) });
      return [found.family.key(q.values)];
    } catch { return []; }
  });
}

/** A whiteboard made on the spot. */
export type MadeWhiteboard = { card: Card; ref: QuestionRef; key: string };

/**
 * Another whiteboard like the launch's, at a level: never one of the launch's own whiteboards, nor one in `avoid` (the
 * family's keys of those already made on the board).
 * Null if the family cannot fill this launch's layout at that level (its numbers would not fit the card).
 */
export function anotherWhiteboard(launch: Launch, level: number, avoid: Iterable<string> = [], seed: string = newSeed(), help?: WhiteboardHelp): MadeWhiteboard | null {
  const found = launchFamily(launch);
  if (!found) return null;
  try {
    const q = makeQuestionAvoiding(found.family, level, seed, { template: layoutOf(launch, help), avoid: [...savedWhiteboardKeys(launch), ...avoid] });
    return { card: q.card, ref: q.ref, key: found.family.key(q.values) };
  } catch (e) {
    if (e instanceof EngineError) return null;
    throw e;
  }
}

/**
 * The levels this board offers: those its layout can hold (a level whose numbers never fit the card is left out), up to
 * the highest level taught by this point in the lesson (`made.maxLevel`, Tim, 9 Dec 2026: only levels taught so far).
 */
export function launchLevels(launch: Launch): FamilyLevel[] {
  const found = launchFamily(launch);
  if (!found) return [];
  const most = launch.made?.maxLevel ?? Infinity;
  return found.levels.filter((l) => l.level <= most && anotherWhiteboard(launch, l.level, [], `fit-${l.level}`) != null);
}

/**
 * Less help (Tim, 17 Dec 2026): the help levels a board can step down to, from the help its whiteboards print. A
 * whiteboard opens as the booklet printed its question; Less help makes the same question again with headings only
 * ("frame"), then with no help ("none"). Offered only when the family takes `help` "full", "frame" and "none" and they
 * print differently on this layout; otherwise empty, and the board shows no Less help.
 */
export function launchHelps(launch: Launch): { own: WhiteboardHelp; less: WhiteboardHelp[] } | null {
  const found = launchFamily(launch);
  if (!found) return null;
  const own = launch.made?.options?.help ?? "full";
  if (!HELPS.includes(own as WhiteboardHelp)) return null;
  const level = launch.made!.level;
  const cards: string[] = [];
  for (const help of HELPS) {
    try {
      // A layout-copying family carries the option through onto its card unread: compare what prints, not the option.
      const card: Record<string, unknown> = { ...makeQuestion(found.family, level, `help-${level}`, { template: layoutOf(launch, help) }).card };
      delete card.help;
      cards.push(JSON.stringify(card));
    } catch {
      return null;
    }
  }
  if (new Set(cards).size < HELPS.length) return null;
  // A question printed with no help has none to take away.
  const less = HELPS.slice(HELPS.indexOf(own as WhiteboardHelp) + 1);
  return less.length ? { own: own as WhiteboardHelp, less } : null;
}

/**
 * One of the launch's own whiteboards (1-based) made again with another help level: the same numbers, so the class
 * does the same question with less on the page. Null when the engine did not save its seed (a hand-written
 * whiteboard) or another version of the family made it: the board then makes a new question at that help instead.
 */
export function sameWhiteboard(launch: Launch, n: number, help: WhiteboardHelp): MadeWhiteboard | null {
  const found = launchFamily(launch), made = launch.made, saved = made?.youDo?.[n - 1];
  if (!found || !made || !saved?.seed || made.version !== found.family.version) return null;
  return remadeWhiteboard(launch, { family: made.family, version: made.version, level: saved.level, seed: saved.seed }, help);
}

/** A whiteboard from a ref (one made on the board) made again with another help level; null if it cannot be. */
export function remadeWhiteboard(launch: Launch, ref: QuestionRef, help: WhiteboardHelp): MadeWhiteboard | null {
  const found = launchFamily(launch);
  if (!found) return null;
  try {
    const q = remakeQuestion(found.family, ref, { template: layoutOf(launch, help) });
    return { card: q.card, ref: q.ref, key: found.family.key(q.values) };
  } catch {
    // Another version, or this help cannot fill the layout: no such whiteboard.
    return null;
  }
}
