import { z } from "zod";
import { FAMILIES, describeIssues, diagramKindSchema, type DiagramKind } from "../../diagram-core/src/registry";
import { withFields } from "../../envelope-core/src/errors";
import { tallyIssue } from "./tally";

/** The longest saved answer on an answer line (R27, Tim 14 Nov 2026). */
export const ANSWER_MAX = 160;

/**
 * A two-sided A3 worksheet, as Tim's finalised question sets describe it: each side has three
 * strand columns, each column holds titled question cards, and each card holds items.
 *
 * Text is plain Unicode with two marks only: **bold** and *italic*. Nothing is evaluated. The
 * signs < and > are ordinary text (inequalities need them); every renderer escapes them.
 * Answer states stay distinct: a table cell is supplied (printed), blank (an empty box for the
 * pupil) or hidden (an empty box whose saved answer prints only in the answers view). A tally cell
 * (tally: true) holds a count that prints as tally marks, with the same three states.
 */
export const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32), "Use ordinary text without control characters.");

/** Flowing text that may hold line breaks: a newline starts a new line at the paragraph's own spacing (as br{} does). */
export const flowingText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32 && c !== "\n"), "Use ordinary text without control characters; a line break starts a new line.");

/** align: "centre" centres an item across its card (a text item's every line, or a whole table). */
const align = z.literal("centre").optional();

export const cellSchema = z
  .object({
    text: text(40),
    state: z.enum(["supplied", "blank", "hidden"]),
    /**
     * Tally marks (SP1.07 frequency tables): text holds the count, a whole number from 0 to 40, and
     * prints as five-bar gates. supplied prints the marks; blank leaves the cell empty for the pupil
     * (text may be empty); hidden prints them in the answer colour on the answers copy only.
     */
    tally: z.literal(true).optional(),
  })
  .strict()
  .superRefine((c, ctx) => {
    const problem = c.tally ? tallyIssue(c.text, c.state) : null;
    if (problem) ctx.addIssue({ code: "custom", path: ["text"], message: problem });
  });

/**
 * A diagram from any registered family (packages/diagram-core). Supply the family's envelope (a
 * saved source.json or an envelope the connector returned) or a spec, which is built into an
 * envelope with that family's own create rules. Saved worksheets always hold the envelope.
 */
const diagramInput = z
  .object({
    tool: diagramKindSchema.describe("Diagram family, as diagram_capabilities lists them."),
    envelope: z.record(z.string(), z.unknown()).optional().describe("The family's complete envelope, unchanged."),
    spec: z.record(z.string(), z.unknown()).optional().describe("Or the family's create spec; it is built into an envelope. Give spec or envelope, not both."),
  })
  .strict();
/** The family's envelope for a diagram item, built from its spec when it has no envelope yet. */
export function diagramEnvelope(d: { tool: DiagramKind; envelope?: unknown; spec?: unknown }): unknown {
  const f = FAMILIES[d.tool];
  const envelope = d.envelope !== undefined ? f.validate(d.envelope, "pupil") : f.create({ spec: d.spec });
  // The answers copy must print too.
  if (f.answerView) f.validate(envelope, "answer");
  return envelope;
}
// A refinement, not a transform, so the schema still converts to JSON Schema for tool inputs.
export const diagramSchema = diagramInput.superRefine((d, ctx) => {
  if ((d.envelope === undefined) === (d.spec === undefined)) {
    ctx.addIssue({ code: "custom", message: "Give the diagram's envelope or its spec, not both." });
    return;
  }
  try {
    diagramEnvelope(d);
  } catch (error) {
    ctx.addIssue({ code: "custom", message: `${FAMILIES[d.tool].label}: ${describeIssues(error) ?? (error instanceof Error ? error.message : "invalid diagram")}` });
  }
});

/**
 * beside: true prints an item to the right of the item before it, in one row of the card (a small
 * graph with its ratio table beside it). Up to BESIDE_MAX items share a row (each after the first has beside). A diagram or grid paper keeps
 * its printed width; text and other flowing items take the rest of the row (Tim, 15 Nov 2026).
 */
export const BESIDE_MAX = 4;
const beside = z.literal(true).optional();
const answerLine = z
  .object({
    type: z.literal("answerLine"),
    beside,
    /** Printed before the line, e.g. "x =" or "Class A:". */
    prefix: text(40).default(""),
    /** Printed after the line, e.g. "cm". */
    suffix: text(20).default(""),
    /** Saved answer: printed only in the answers view. */
    answer: text(ANSWER_MAX).default(""),
    /**
     * true writes the saved answer (or each blank's) on the line in BOTH copies, in ink, not the
     * answer colour: the worked example's own writing, which pupils read. Leave it off for every
     * question pupils answer.
     */
    given: z.literal(true).optional(),
    /** Several short lines side by side on one row (e.g. three totals). */
    inline: z.boolean().default(false),
    /**
     * true prints Edexcel's right-hand answer line: the prefix, a short line and the suffix together at the card's
     * right margin ("Answer ............ cm³"), on a row of their own. The line is 40 mm unless widthMm says otherwise,
     * longer only if the saved answer needs it. Ignored when the line shares a row with other inline lines.
     */
    right: z.literal(true).optional(),
    /** With right: the length of the line itself in mm (18 to 120; default 40). */
    widthMm: z.number().min(18).max(120).optional(),
    /**
     * A column-vector answer: two short blanks stacked one above the other inside tall round brackets, as Edexcel prints
     * "( ...... ) over ( ...... )", after the prefix (e.g. "**a** =") and before the suffix. top and bottom are the saved
     * answers, printed in the brackets only in the answers view (or in ink with given). With right: true the frame sits at
     * the card's right margin. Not with blanks, answer or inline.
     */
    vector: z.object({ top: text(20).nullable().default(""), bottom: text(20).nullable().default("") }).strict().optional(),
    /**
     * The length of each blank in mm (10 to 80) in an answer frame (blanks) or a column-vector answer (vector), in place
     * of the 20 mm frame blank or 16 mm vector blank; a blank is still longer if its saved answer needs it. A blank's own
     * widthMm overrides it. Omitted, frames print exactly as before.
     */
    blankMm: z.number().min(10).max(80).optional(),
    /**
     * An answer frame: two or more short blanks (20 mm each) on one left-aligned line, with fixed
     * text before, between and after them, in place of one long line. The prefix comes before the
     * first blank, each blank's `before` text before it, and the suffix after the last blank:
     * "( ____ , ____ )" is prefix "(", blanks [{answer:"3"}, {before:",", answer:"-2"}], suffix ")".
     * Each blank's saved answer prints only in the answers view; leave answer empty.
     */
    blanks: z
      .array(
        z
          .object({
            before: text(20).default(""),
            answer: text(40).default(""),
            /** This blank's length in mm (10 to 80), in place of the frame's blankMm or 20 mm. */
            widthMm: z.number().min(10).max(80).optional(),
          })
          .strict(),
      )
      .min(2)
      .max(4)
      .optional(),
  })
  .strict()
  .superRefine((l, ctx) => {
    if (l.blanks && l.answer)
      ctx.addIssue({ code: "custom", path: ["answer"], message: "An answer frame keeps a saved answer in each of its blanks; leave answer empty." });
    if (l.blankMm !== undefined && !l.blanks && !l.vector)
      ctx.addIssue({ code: "custom", path: ["blankMm"], message: "blankMm sets the blanks of an answer frame (blanks) or a column-vector answer (vector); use widthMm for a right-hand line." });
    if (l.vector && (l.blanks || l.answer || l.inline))
      ctx.addIssue({ code: "custom", path: ["vector"], message: "A column-vector answer keeps its saved answers in vector.top and vector.bottom, on a row of its own: leave answer and blanks out and inline off." });
  });

/** The tallest working or drawing space (mm): the printable height of one exam-paper card. */
export const SPACE_MAX_MM = 263;
const leafItems = [
  /** A newline (or br{}) in the text starts a new line; align: "centre" centres every line. */
  z.object({ type: z.literal("text"), beside, text: flowingText(600), align }).strict(),
  z.object({ type: z.literal("info"), beside, text: text(400) }).strict(),
  /**
   * A plain bordered box (an exam's word box, recipe, scale or offer box): unshaded, a thin black border, centred on the
   * card. widthMm sets the box's outside width (the card's width when left out); align: "centre" centres every line of
   * its text. A newline (or br{}) starts a new line.
   */
  z.object({ type: z.literal("box"), beside, text: flowingText(600), align, widthMm: z.number().min(20).max(400).optional() }).strict(),
  z.object({ type: z.literal("claim"), beside, text: text(300) }).strict(),
  z.object({ type: z.literal("bullets"), beside, items: z.array(text(200)).min(1).max(8) }).strict(),
  z
    .object({
      type: z.literal("table"),
      beside,
      /**
       * The shaded heading row, printed. Omit it to shade the first of the rows instead, with the
       * same cell states as any row: a table of values along the page (P11) whose x row holds
       * blanks or hidden answers.
       */
      columns: z.array(text(40)).min(1).max(10).optional(),
      rows: z.array(z.array(cellSchema).min(1).max(10)).min(1).max(12),
      /**
       * Each column's width in mm (6 to 160), one a column, in place of the natural widths. The table must fit its card:
       * a table wider than the card, or a column narrower than its text, is reported (type is never shrunk).
       */
      columnWidthsMm: z.array(z.number().min(6).max(160)).min(1).max(10).optional(),
      /** "centre" centres the table across the card (a table keeps its natural width). */
      align,
      /** true prints the first row as an ordinary row: no shading and no bold, as a plain exam-paper table. */
      plainHeader: z.literal(true).optional(),
    })
    .strict()
    .superRefine((t, ctx) => {
      // A short row prints its missing cells empty (as saved sheets always have); a long one has
      // no column to print in.
      const want = t.columns?.length ?? t.rows[0]?.length ?? 0;
      t.rows.forEach((r, i) => {
        if (r.length > want)
          ctx.addIssue({ code: "custom", path: ["rows", i], message: `This row has ${r.length} cells but the table has ${want} columns.` });
      });
      if (t.columnWidthsMm && t.columnWidthsMm.length !== want)
        ctx.addIssue({ code: "custom", path: ["columnWidthsMm"], message: `columnWidthsMm gives ${t.columnWidthsMm.length} widths but the table has ${want} columns: give one width a column.` });
    }),
  z
    .object({
      type: z.literal("choice"),
      beside,
      /**
       * circle: options on one row, pupil circles one. tick: one box per option, stacked.
       * letters: lettered options A, B, C… for multiple choice hinge questions.
       */
      mode: z.enum(["circle", "tick", "letters"]),
      options: z.array(text(120)).min(2).max(5),
      /** Index of the saved answer: marked only in the answers view. */
      answer: z.number().int().min(0).max(4).nullable().default(null),
    })
    .strict(),
  answerLine,
  z
    .object({
      type: z.literal("space"),
      beside,
      /** working: blank room for calculations. drawing: open area for a sketch or chart. */
      kind: z.enum(["working", "drawing"]),
      /** Up to SPACE_MAX_MM: a whole printable exam page (the card height check still applies). */
      heightMm: z.number().min(8).max(SPACE_MAX_MM),
      /**
       * Model working written in the space on the answers copy only, in the answer colour, from
       * the top. A line break starts a new line. The pupil copy keeps the space empty.
       */
      answer: z
        .string()
        .max(600)
        .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32 && c !== "\n"), "Use ordinary text without control characters; a line break starts a new line.")
        .optional(),
    })
    .strict(),
  z.object({ type: z.literal("diagram"), beside, diagram: diagramSchema }).strict(),
  z
    .object({
      type: z.literal("steps"),
      beside,
      /** A worked method, one step a line: "Step 1: Mark two perfect points." An empty label prints "Step n". */
      steps: z
        .array(z.object({ label: text(24).default(""), text: text(300), /** The one new step of a New step worked example (N38): bold, with a NEW tag. */ isNew: z.literal(true).optional() }).strict())
        .min(1)
        .max(8),
    })
    .strict(),
  z
    .object({
      type: z.literal("paper"),
      beside,
      /**
       * Blank grid for pupils to draw on. squared: 5 mm squares. dotted: 5 mm dot grid.
       * graph: exam graph paper, 2 mm squares with a bold line every 10 mm.
       */
      style: z.enum(["squared", "dotted", "graph"]),
      widthMm: z.number().min(20).max(400),
      heightMm: z.number().min(10).max(250),
      /**
       * Blank axes with no numbers, so pupils choose their own scale: the origin sits this many
       * millimetres from the grid's left and bottom edges (snapped to the grid). Omit for no axes.
       */
      axes: z
        .object({
          originMm: z.object({ x: z.number().min(0).max(400), y: z.number().min(0).max(250) }).strict(),
          xLabel: text(8).default("x"),
          yLabel: text(8).default("y"),
        })
        .strict()
        .optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("checklist"),
      beside,
      /** Self-check boxes the pupil ticks as they work ("Mark two perfect points"). Nothing is saved as an answer. */
      items: z.array(text(120)).min(1).max(6),
    })
    .strict(),
] as const;

export const leafSchema = z.discriminatedUnion("type", leafItems);

type Listed = { type: string; beside?: true; inline?: boolean };
/** Why the item at `i` cannot have beside where it is, or null. */
export function besideIssueAt(list: readonly Listed[], i: number): string | null {
  const it = list[i];
  if (!it?.beside) return null;
  const prev = list[i - 1];
  const inline = (x: Listed) => x.type === "answerLine" && !!x.inline;
  if (!prev) return "The first item has beside, but there is no item before it to sit beside.";
  if (prev.type === "part") return "An item cannot sit beside a lettered part. Put both items inside the part instead.";
  // Up to BESIDE_MAX items share a row: the first, then each with beside.
  let start = i - 1;
  while (start > 0 && list[start]?.beside) start--;
  if (list[start]?.type === "part") return "An item cannot sit beside a lettered part. Put both items inside the part instead.";
  if (i - start + 1 > BESIDE_MAX) return `Only ${BESIDE_MAX} items share a row: this item would be number ${i - start + 1} in its row.`;
  if (inline(it) || inline(prev)) return "Inline answer lines share a row already; they cannot also use beside.";
  return null;
}
/** The first item in a list of card or part items that breaks the beside rule, or null. */
export function besideProblem(list: readonly Listed[]): { index: number; message: string } | null {
  for (let i = 0; i < list.length; i++) {
    const message = besideIssueAt(list, i);
    if (message) return { index: i, message };
  }
  return null;
}
const itemList = <T extends z.ZodType<Listed>>(item: T, max: number, min = 0) =>
  z
    .array(item)
    .min(min)
    .max(max)
    .superRefine((list, ctx) => {
      const problem = besideProblem(list);
      if (problem) ctx.addIssue({ code: "custom", path: [problem.index, "beside"], message: problem.message });
    });
/**
 * A worked solution kept with the question: never printed (pupil or answers copy). It lets a
 * reviewer or teacher check the saved answers. Several lines are allowed.
 */
export const workingSchema = z
  .string()
  .max(3000)
  // Never printed or read as markup, so < and > are allowed for inequalities; control characters are not.
  .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32 && c !== "\n"), "Use ordinary text: line breaks are the only control characters allowed.")
  .describe("Hidden worked solution: stored with the question, never printed.");

/**
 * marks prints the part's marks as "(n)", bold at the card's right edge on a line of its own after the part's last
 * item, as exam papers print them. Left out, nothing prints.
 */
const partMarks = z.number().int().min(1).max(30).optional();
/**
 * A roman sub-part inside a lettered part: (i), (ii)… printed at the part's text indent, its text indented again, as
 * exam papers print "(a) (i)". Its items are leaf items only (no deeper parts).
 */
export const subPartSchema = z
  .object({
    type: z.literal("part"),
    text: text(400),
    items: itemList(leafSchema, 8).default([]),
    marks: partMarks,
    working: workingSchema.optional(),
  })
  .strict();
export const partSchema = z
  .object({
    type: z.literal("part"),
    text: text(400),
    /** Leaf items, or roman sub-parts (a part inside a part prints (i), (ii)…). */
    items: itemList(z.discriminatedUnion("type", [...leafItems, subPartSchema]), 8).default([]),
    marks: partMarks,
    working: workingSchema.optional(),
  })
  .strict();
export const itemSchema = z.discriminatedUnion("type", [...leafItems, partSchema]);

export const cardSchema = z
  .object({
    title: text(60),
    items: itemList(itemSchema, 16, 1),
    /**
     * Lettered parts already used before this card: a question printed over two cards (an exam record's second page)
     * carries on, so 2 starts this card's parts at c) instead of a). Unset starts at a).
     */
    firstPart: z.number().int().min(1).max(7).optional(),
    /** Starts a new labelled stage band (the next letter) above this card: stages on wider layouts. */
    stage: text(40).optional(),
    working: workingSchema.optional(),
    /** Booklets, two-column sections: the card takes the whole width, across both columns. */
    wide: z.literal(true).optional(),
    /** Booklets (N38, Tim 29 November 2026): this worked example teaches a New step inside a long stage 2: a navy header strip with the steps icon and "New step", and a navy border. Only on a worked section's first card. */
    newStep: z.literal(true).optional(),
    /**
     * Booklets, two-column sections: the card stands tall in one column beside the next 2 to 6
     * cards, which stack in the other column (a tall diagram beside several short questions).
     */
    tall: z.number().int().min(2).max(6).optional(),
    /** The column a tall card stands in; left unless set. */
    tallSide: z.enum(["left", "right"]).optional(),
    /**
     * Where the question engine made this card (docs/content/QUESTION-ENGINE.md, "Questions in the builders"): its
     * family, family version, level and seed. Never printed. The builders offer New numbers, Easier and Harder on a card
     * that has it; opening a saved card never makes it again.
     */
    made: z
      .object({
        family: z.string().min(1).max(80),
        version: z.number().int().min(1).max(999),
        level: z.number().int().min(1).max(20),
        seed: z.string().min(1).max(40),
        /** What makes two questions the same (the family's key), so New numbers never repeats it. */
        key: z.string().max(300).optional(),
        /** The help the card was asked for (silent starters ask for the least), asked for again by New numbers. */
        help: z.enum(["none", "frame", "starter", "starter-beside"]).optional(),
        /**
         * A double starter slot's part (b) (Tim, 14 Dec 2026): the seed of a second question from the same family and
         * level. The card is then parts (a) and (b); New numbers makes both again.
         */
        b: z.string().min(1).max(40).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const columnSchema = z
  .object({
    heading: text(40),
    cards: z.array(cardSchema).max(6),
  })
  .strict();

/**
 * Column layouts for a side, as widths in thirds of the page: three columns; two wide columns;
 * one wide and one narrow (either way round); or one full-width column of cards.
 */
export const LAYOUTS = {
  three: [1, 1, 1],
  two: [1.5, 1.5],
  "wide-narrow": [2, 1],
  "narrow-wide": [1, 2],
  one: [3],
} as const;
export type Layout = keyof typeof LAYOUTS;

export const sideSchema = z
  .object({
    /** One line under the title on this side, e.g. "Use a ruler when drawing charts." */
    instruction: text(160).default(""),
    layout: z.enum(Object.keys(LAYOUTS) as [Layout, ...Layout[]]).default("three"),
    /** One mark per answer: prints "Score ____ / n" in the header. Leave null for no score box. */
    score: z.number().int().min(1).max(200).nullable().default(null),
    columns: z.array(columnSchema).min(1).max(3),
  })
  .strict()
  .superRefine((side, ctx) => {
    const want = LAYOUTS[side.layout].length;
    if (side.columns.length !== want) ctx.addIssue({ code: "custom", path: ["columns"], message: `The ${side.layout} layout has ${want} column${want === 1 ? "" : "s"}; this side has ${side.columns.length}.` });
  });

export const resourceSchema = z
  .object({
    tool: z.literal("resource"),
    schemaVersion: z.literal(1),
    document: z
      .object({
        kind: z.literal("worksheet-a3"),
        title: text(80),
        /** Objective code such as SP2.08; may be empty. */
        code: text(16),
        objective: text(200),
        /** Year group or tier shown top right, e.g. "Year 8". */
        group: text(40).default(""),
        nameLine: z.boolean().default(true),
        /**
         * plain (saved files from before, and the default): text prints as typed. maths: {3/4} in
         * question text prints as a stacked fraction, and as a native equation in Word, and typed
         * maths prints as a paper prints it (typeset.ts).
         */
        notation: z
          .enum(["plain", "maths"])
          .default("plain")
          .describe("maths (every new worksheet): {3/4} prints as a stacked fraction, and typed maths prints as on a paper: x^2 as x², -3 and x - 2 with a true minus, <= >= != as ≤ ≥ ≠, sqrt 16 as √16, pi as π, 3 x 4 as 3 × 4, and letters used as maths (x, 2n + 1) in italic. plain: text prints as typed."),
        /**
         * How a column without working spaces uses its spare height. share: every card gets an
         * equal share at its foot as working room. Left out (saved files from before): the last
         * card reaches the foot, as those files printed. New worksheets are made with share.
         */
        spareSpace: z.enum(["share", "last"]).optional().describe("share: a column's spare height is shared as working room at the foot of every card (new worksheets). last, or left out: the last card takes it all (older saved sheets)."),
        sides: z.array(sideSchema).length(2),
      })
      .strict()
      .describe("The worksheet: header fields and exactly two sides, each with strand columns of question cards (three by default)."),
  })
  .strict();

export type Resource = z.infer<typeof resourceSchema>;
export type ResourceDocument = Resource["document"];
export type Side = z.infer<typeof sideSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Item = z.infer<typeof itemSchema>;
export type Leaf = z.infer<typeof leafSchema>;
export type SubPart = z.infer<typeof subPartSchema>;
export type Cell = z.infer<typeof cellSchema>;
/**
 * A table's shaded heading row and the rows under it. With columns, the heading row is those
 * printed headings; without, it is the first row, whose cells keep their states.
 */
export function tableRows(item: Extract<Leaf, { type: "table" }>): { head: Cell[]; body: Cell[][] } {
  return item.columns
    ? { head: item.columns.map((text) => ({ text, state: "supplied" as const })), body: item.rows }
    : { head: item.rows[0], body: item.rows.slice(1) };
}
export type Diagram = z.infer<typeof diagramSchema>;

export function validate(input: unknown): Resource {
  const r = resourceSchema.safeParse(input);
  if (!r.success) {
    const issue = r.error.issues[0];
    throw withFields(Error(`${issue.path.join(".") || "document"}: ${issue.message}`), r.error);
  }
  return resolveDiagrams(r.data);
}

/** A card with every diagram given as a spec built into its envelope. */
/** Builds every diagram spec in a list of leaf items into its envelope, as saved worksheets hold them. */
export function resolveLeaves<T extends { type: string }>(items: T[]): T[] {
  return resolveCard({ items } as unknown as Card).items as unknown as T[];
}

export function resolveCard(card: Card): Card {
  const fix = <T extends { type: string }>(item: T): T => {
    if (item.type === "diagram") {
      const d = (item as unknown as { diagram: Diagram }).diagram;
      if (d.envelope === undefined) return { ...item, diagram: { tool: d.tool, envelope: diagramEnvelope(d) } };
    }
    if (item.type === "part") {
      const p = item as unknown as { items: { type: string }[] };
      return { ...item, items: p.items.map(fix) };
    }
    return item;
  };
  return { ...card, items: card.items.map(fix) };
}

/** Builds every diagram given as a spec into its envelope, so a saved worksheet holds envelopes only. */
export function resolveDiagrams(resource: Resource): Resource {
  return {
    ...resource,
    document: {
      ...resource.document,
      sides: resource.document.sides.map((side) => ({
        ...side,
        columns: side.columns.map((column) => ({ ...column, cards: column.cards.map(resolveCard) })),
      })),
    },
  };
}
