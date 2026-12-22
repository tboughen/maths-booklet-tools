/**
 * Exam records (docs/content/EXAM-RECORDS.md): every Question Bank question rebuilt as one record holding
 *   - a faithful copy: the question's own card with its values pinned to the exam's values, and
 *   - a variant maker: the same card with new values that keep the question's task, form, steps, help and answer type,
 *     so every variant has the exam question's difficulty (its Pearson facility data still applies).
 *
 * The maker is code here (public): how values are drawn, the rules they keep, every part's answer worked out two
 * separate ways, and the named slots the card and mark scheme print. The wording, the card layout, the exam's own
 * values and the mark scheme lines are the record (private bank, `exam-records/<paper>/<Qnn>.json`), never this code.
 */
import type { Features } from "../engine/family";
import type { Random } from "../engine/random";

/** What a record's card and mark scheme print for one set of values: "{{name}}" in text, "{{#name}}" for a number. */
export type Slots = Record<string, string | number>;

export interface ExamMaker<V> {
  /** The bank question this maker rebuilds, e.g. "1MA1_JUN_2024_1H_Q5". One maker per question. */
  question: string;
  /** Goes up whenever a change could alter the values a seed makes. */
  version: number;
  /** The question in a few words (no exam wording). */
  title: string;
  /**
   * The question keeps no variants: changing its values changes nothing or breaks its point (sketch y = sin x, draw a
   * kite). The record is the faithful copy only; draw() returns the pinned values.
   */
  fixed?: true;
  /**
   * Fewer than 20 different variants keep the exam's difficulty (a small pool of values that work): the number the
   * check asks for instead. A class set then repeats some numbers; the report says so.
   */
  minVariants?: number;
  /** The largest share of variants one answer may have (0.2 unless set): a question with only five possible answers needs more. */
  maxAnswerShare?: number;
  /** New values, or null to draw again. Never Math.random. */
  draw(random: Random): V | null;
  /** Every rule the values break, in plain words (empty when they keep them all). The exam's own values keep them all. */
  problems(values: V): string[];
  /** Each part's answer, keyed by the bank's part label ("a", "b(i)", or "" for a one-part question). */
  answers(values: V): Record<string, string>;
  /** The same answers worked out a second, separate way. Must agree with answers(). */
  checks(values: V): Record<string, string>;
  /** What makes two variants the same question. */
  key(values: V): string;
  /**
   * What sets the question's difficulty: the form, the number of steps, the answer type, the size and kind of the
   * numbers. Every variant must give exactly the features the exam's own values give (tested on thousands of seeds).
   */
  features(values: V): Features;
  /** Everything the card and mark scheme print: the given values, answers, method marks' working. */
  slots(values: V): Slots;
}
