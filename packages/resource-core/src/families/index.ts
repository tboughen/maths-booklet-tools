/**
 * Every question family the engine knows (docs/content/QUESTION-ENGINE.md), by id. A family is added here only once
 * its tests pass; it goes live for staff only after Tim checks its sample sheets.
 */
import type { QuestionFamily } from "../engine/family";
import { gradientGrid } from "./a7-03-gradient";
import { sectionRate } from "./a7-10-rate";

export const FAMILIES: Record<string, QuestionFamily<never>> = {
  [gradientGrid.id]: gradientGrid as unknown as QuestionFamily<never>,
  [sectionRate.id]: sectionRate as unknown as QuestionFamily<never>,
};

/** A family by id, or undefined. */
export const familyById = (id: string): QuestionFamily<unknown> | undefined => FAMILIES[id] as QuestionFamily<unknown> | undefined;

export { gradientGrid, sectionRate };
