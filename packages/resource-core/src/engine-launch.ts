/**
 * Whiteboards from the question engine (docs/content/QUESTION-ENGINE.md, docs/tools/PRESENT-BOOKLETS.md "Model
 * board"). A launch that says which family made it (`made`) can make another whiteboard on the spot, at the level the
 * teacher picks, in the same layout as its own whiteboards: the launch's first whiteboard is the template, so the card
 * prints exactly as the booklet's question does, only with new numbers. Nothing is saved: a whiteboard made here lives
 * only on the board, and its seed is shown so it can be made again or reported.
 */
import type { Card } from "./schema";
import type { Launch } from "./booklet-launch";
import { EngineError, familyLevels, makeQuestionAvoiding, type FamilyLevel, type QuestionFamily, type QuestionRef } from "./engine/family";
import { newSeed } from "./engine/random";
import { familyById } from "./families";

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

/** The level of one of the launch's own whiteboards (1-based), as the engine saved it, or the launch's level. */
export function whiteboardLevel(launch: Launch, n: number): number | null {
  return launch.made?.youDo?.[n - 1]?.level ?? launch.made?.level ?? null;
}

/** A whiteboard made on the spot. */
export type MadeWhiteboard = { card: Card; ref: QuestionRef; key: string };

/**
 * Another whiteboard like the launch's, at a level: never one already on the board (`avoid`, by the family's key).
 * Null if the family cannot fill this launch's layout at that level (its numbers would not fit the card).
 */
export function anotherWhiteboard(launch: Launch, level: number, avoid: Iterable<string> = [], seed: string = newSeed()): MadeWhiteboard | null {
  const found = launchFamily(launch);
  if (!found) return null;
  try {
    const q = makeQuestionAvoiding(found.family, level, seed, { template: launch.youDo[0], avoid });
    return { card: q.card, ref: q.ref, key: found.family.key(q.values) };
  } catch (e) {
    if (e instanceof EngineError) return null;
    throw e;
  }
}

/** The levels this launch's layout can hold (a level whose numbers never fit the card is left out). */
export function launchLevels(launch: Launch): FamilyLevel[] {
  const found = launchFamily(launch);
  if (!found) return [];
  return found.levels.filter((l) => anotherWhiteboard(launch, l.level, [], `fit-${l.level}`) != null);
}
