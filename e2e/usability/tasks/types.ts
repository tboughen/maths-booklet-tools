import type { Novice } from "../kit";

/**
 * One scripted novice task per tool, taken from the audit's task cards (audit/<strand>/tasks.md, 22 Dec 2026).
 * Scripts use only what a person can see: roles, accessible names, labels and visible text.
 *
 * When a tool gains a quicker route (a "Type the maths" box, a Start from strip), add it as the first
 * branch with `if (await n.has(...))`, keep today's route as the fallback, and leave `budget` alone:
 * the budget is the target, not today's count.
 */
export type ToolTask = {
  /** The task card, as a teacher would be given it. */
  card: string;
  /** Where the card comes from, e.g. "audit/number/tasks.md NL-T1". */
  source: string;
  /** Actions the audit counted on its own run (null if not counted). */
  auditActions: number | null;
  /**
   * The most actions this task should need, counted the benchmark way (click, double-click, select, tick, key
   * and each typed value are one action each). For tools the audit rated R1 ≥ 4 it is the cleanest route
   * known today (a regression guard); for tools rated R1 ≤ 3 it is the campaign target (the shortcut or
   * typed route the audit found or the report proposes).
   */
  budget: number;
  /** A value the task saves as a hidden answer: it must not print on the pupil copy and must print on the answers copy. */
  hiddenAnswer?: string;
  /** The task hides something whose value is not printable as one string (a bar, a stacked fraction): the answers copy must exist and differ. */
  hasHidden?: boolean;
  /** Values that must print on the pupil copy once the task is done. */
  pupilHas?: string[];
  /** Values that must not print on the pupil copy (besides hiddenAnswer). */
  pupilLacks?: string[];
  run(n: Novice): Promise<void>;
  /** Optional check of the finished state on screen (not counted as actions): return a problem, or null if right. */
  verify?(n: Novice): Promise<string | null>;
};
