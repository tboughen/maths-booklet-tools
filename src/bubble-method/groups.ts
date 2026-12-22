import type { BubbleDocument, Value } from "../../packages/bubble-method-core/src/index";

export type Kind = "sides" | "bubbles";
/**
 * The items one "What pupils see" switch sets at once. "Sides of the lines" is the working lines
 * only: the question line (the first line) always stays as typed, so the switch never blanks the
 * question (ALG-12). Its sides can still be made pupil spaces one at a time.
 */
export const itemsOf = (n: BubbleDocument, kind: Kind): Value[] =>
  kind === "sides" ? n.steps.flatMap((s) => [s.line.lhs, s.line.rhs]) : n.steps.flatMap((s) => [s.left.op, s.right.op]);
