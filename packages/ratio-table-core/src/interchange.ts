import { aboutOf, type About } from "../../envelope-core/src/about";
import { z } from "zod";
import { RENDERER_VERSION as GRAPH_RENDERER_VERSION } from "../../graph-core/src/version";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import {
  DEFAULT_HEADINGS,
  documentSchema,
  headingsSchema,
  headingPowers,
  letterHeading,
  spokenHeading,
  ratioEnvelopeSchema,
  ratioSpecSchema,
  rowSchema,
  cellSchema,
  transitionSchema,
  readSchema,
  normalizeDocument,
  RATIO_RENDERER_VERSION,
  RATIO_STYLE_PROFILE,
  RATIO_MAX_ENVELOPE_BYTES,
  RATIO_MAX_FILE_BYTES,
  RATIO_MAX_LINK_LENGTH,
  RATIO_MAX_REQUEST_BYTES,
} from "./schema";
import type { RatioDocument, RatioEnvelope, RatioTransition } from "./schema";
import {
  RatioError,
  parseRatioNumber as parseNumber,
  isMixedNumber,
  mixedString,
  scaleNumber,
  fractionString,
  sameNumber,
} from "./numbers";
import { ratioMetrics } from "./svg";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";

export * from "./schema";
export * from "./numbers";
export * from "./svg";

function bounded(value: unknown, maximum: number, name: string) {
  const bytes = new TextEncoder().encode(JSON.stringify(value)).length;
  if (bytes > maximum)
    throw new RatioError("size_limit", `${name} is too large.`);
}
/** The envelope for a document; a saved title and note (U34) ride along unchanged. */
export function ratioEnvelope(input: unknown, about: About = {}): RatioEnvelope {
  const document = normalizeDocument(input);
  ratioMetrics(document);
  const envelope: RatioEnvelope = {
    kind: "ratio-table",
    schemaVersion: 2,
    rendererVersion: RATIO_RENDERER_VERSION,
    styleProfile: RATIO_STYLE_PROFILE,
    document,
    ...about,
  };
  bounded(envelope, RATIO_MAX_ENVELOPE_BYTES, "The ratio table");
  return envelope;
}
export function validateRatioEnvelope(input: unknown): RatioEnvelope {
  bounded(input, RATIO_MAX_FILE_BYTES, "The editable file");
  if (
    input &&
    typeof input === "object" &&
    (("kind" in input && input.kind !== "ratio-table") ||
      ("rendererVersion" in input && input.rendererVersion === GRAPH_RENDERER_VERSION))
  )
    throw new RatioError(
      "wrong_tool",
      "This file is not a ratio table. Open graph files in the Graph builder.",
    );
  const envelope = readSchema(ratioEnvelopeSchema, input);
  return ratioEnvelope(envelope.document, aboutOf(envelope));
}
type RatioSpec = z.infer<typeof ratioSpecSchema>;
type SpecRow = NonNullable<RatioSpec["rows"]>[number];
const compactError = (message: string) =>
  new RatioError("invalid_ratio_table", message);
/**
 * A compact heading: "x →", "y ↑", "y ↓" or plain text; a single letter prints italic. In square
 * brackets ("[x →]") it is hidden: blank on the pupil copy, answer colour on the answers copy.
 */
export function compactHeading(value: string): RatioDocument["headings"][number] {
  const trimmed = value.trim(),
    hidden = /^\[.*\]$/.test(trimmed),
    v = hidden ? trimmed.slice(1, -1).trim() : trimmed,
    end = v.slice(-1),
    direction = end === "→" ? "right" : end === "↑" ? "up" : end === "↓" ? "down" : "none";
  const text = headingPowers((direction === "none" ? v : v.slice(0, -1)).trim());
  return readSchema(headingsSchema.element, {
    text,
    italic: letterHeading(text),
    direction,
    ...(hidden ? { hidden: true } : {}),
  });
}
/** A compact cell: "3", "-1/2", "2 1/2", "" (empty), "_" (answer line), "[3]" or "[3]_" (hidden answer). */
export function compactCell(value: string): SpecRow["cells"][number] {
  const v = value.trim();
  if (v === "") return { kind: "empty" };
  if (v === "_") return { kind: "answer-line" };
  const hidden = v.match(/^\[(.+)\](_?)$/);
  if (hidden)
    return hidden[2]
      ? { kind: "hidden", value: hidden[1].trim(), line: true }
      : { kind: "hidden", value: hidden[1].trim() };
  if (/[[\]_]/.test(v))
    throw compactError(`Cell "${v}": write a number, "" for empty, "_" for an answer line or [n] for a hidden answer.`);
  return { kind: "number", value: v };
}
/**
 * A compact step between two rows: "× 2", "÷ 2" (or x, *, /); "[÷ 2]" hides it in the pupil copy;
 * a "left:" or "right:" prefix prints it on that side only.
 */
export function compactStep(value: string, from: string, to: string): RatioTransition | null {
  let v = value.trim();
  if (v === "") return null;
  const sided = v.match(/^(left|right)\s*:\s*/i);
  if (sided) v = v.slice(sided[0].length);
  const hidden = /^\[.*\]$/.test(v);
  if (hidden) v = v.slice(1, -1).trim();
  const m = v.match(/^([×x*÷/])\s*(.+)$/);
  if (!m)
    throw compactError(`Step "${value}": write "× 2" or "÷ 2" (optionally "left: × 2" or "right: × 2"), or "" for no step.`);
  return {
    from,
    to,
    operation: "×x*".includes(m[1]) ? "multiply" : "divide",
    factor: m[2].trim(),
    ...(hidden ? { hidden: true } : {}),
    ...(sided ? { side: sided[1].toLowerCase() as "left" | "right" } : {}),
  };
}
/** Expands the compact columns/table/steps form into the full spec fields. */
export function expandCompactSpec(spec: RatioSpec): RatioSpec {
  const { columns, table, steps, ...rest } = spec;
  if (columns && rest.headings)
    throw compactError("Give columns or headings, not both.");
  if (table && rest.rows) throw compactError("Give table or rows, not both.");
  if (steps && rest.transitions)
    throw compactError("Give steps or transitions, not both.");
  if (steps && !table) throw compactError("steps go with table.");
  const out: RatioSpec = { ...rest };
  if (columns) out.headings = columns.map(compactHeading);
  if (table) {
    out.rows = table.map((cells, i) => ({
      id: `row-${i + 1}`,
      cells: cells.map(compactCell),
    }));
    if (steps) {
      if (steps.length > table.length - 1)
        throw compactError("Give at most one step for each gap between rows.");
      out.transitions = steps.flatMap((step, i) => {
        const t = compactStep(step, `row-${i + 1}`, `row-${i + 2}`);
        return t ? [t] : [];
      });
      if (out.transitions.length && out.mode === undefined) out.mode = "annotated";
    }
  }
  return out;
}
export function createRatioTable(input: unknown): RatioEnvelope {
  bounded(input, RATIO_MAX_REQUEST_BYTES, "The ratio request");
  const given = expandCompactSpec(readSchema(ratioSpecSchema, input));
  // Omitting rows gives the blank starter: two columns, two empty rows.
  const rows = given.rows ?? [
    { cells: [{ kind: "empty" as const }, { kind: "empty" as const }] },
    { cells: [{ kind: "empty" as const }, { kind: "empty" as const }] },
  ];
  const spec = { ...given, rows },
    used = new Set(spec.rows.flatMap((r) => (r.id ? [r.id] : [])));
  return ratioEnvelope({
    headings:
      spec.headings ??
      (spec.rows[0].cells.length === 1
        ? structuredClone(DEFAULT_HEADINGS).slice(0, 1)
        : spec.rows[0].cells.length === 3
          ? [
              ...structuredClone(DEFAULT_HEADINGS),
              { text: "z", italic: true, direction: "none" },
            ]
          : structuredClone(DEFAULT_HEADINGS)),
    rows: spec.rows.map((row) => {
      if (row.id) return row;
      let index = 1;
      while (used.has(`row-${index}`)) index++;
      const id = `row-${index}`;
      used.add(id);
      return { ...row, id };
    }),
    transitions: spec.transitions ?? [],
    size: spec.size ?? "standard",
    mode: spec.mode ?? "simple",
    showArrows: spec.showArrows ?? true,
    showOperations: spec.showOperations ?? true,
    ...(spec.lines === "bold" ? { lines: "bold" as const } : {}),
    ...(spec.answerOnly ? { answerOnly: true as const } : {}),
    ...(spec.narrow ? { narrow: true as const } : {}),
  });
}
export function emptyRatioTable(): RatioEnvelope {
  return createRatioTable({});
}
// The opening scaffold for a new table (improvement list U18): 3 -> 12 is given and the pupil
// finds the value for 5. The answer cell is an answer line, never a calculated value.
export function starterRatioTable(): RatioEnvelope {
  return createRatioTable({
    rows: [
      {
        cells: [
          { kind: "number", value: "3" },
          { kind: "number", value: "12" },
        ],
      },
      { cells: [{ kind: "number", value: "5" }, { kind: "answer-line" }] },
    ],
  });
}
const id = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/);
export const ratioOperationSchema = z.discriminatedUnion("op", [
  z
    .object({ op: z.literal("add_column"), heading: headingsSchema.element })
    .strict(),
  z
    .object({
      op: z.literal("remove_column"),
      column: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    })
    .strict(),
  z
    .object({
      op: z.literal("set_cell"),
      rowId: id,
      column: z.union([z.literal(0), z.literal(1), z.literal(2)]),
      cell: cellSchema,
    })
    .strict(),
  z
    .object({ op: z.literal("add_row"), after: id.nullable(), row: rowSchema })
    .strict(),
  z.object({ op: z.literal("remove_row"), rowId: id }).strict(),
  z
    .object({ op: z.literal("set_transition"), transition: transitionSchema })
    .strict(),
  z.object({ op: z.literal("remove_transition"), from: id }).strict(),
  z
    .object({ op: z.literal("set_headings"), headings: headingsSchema })
    .strict(),
  z
    .object({ op: z.literal("set_size"), size: documentSchema.shape.size })
    .strict(),
  z
    .object({ op: z.literal("set_lines"), lines: z.enum(LINE_WEIGHTS) })
    .strict(),
  z
    .object({ op: z.literal("set_answer_only"), answerOnly: z.boolean() })
    .strict(),
  z.object({ op: z.literal("set_narrow"), narrow: z.boolean() }).strict(),
  z
    .object({
      op: z.literal("set_annotation_visibility"),
      mode: documentSchema.shape.mode.optional(),
      showArrows: z.boolean().optional(),
      showOperations: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("fill_next_row"),
      from: id,
      overwrite: z.boolean().optional(),
    })
    .strict(),
]);
export type RatioOperation = z.infer<typeof ratioOperationSchema>;
export const ratioRevisionSchema = z
  .object({
    envelope: ratioEnvelopeSchema,
    baseHash: z.string().regex(/^[a-f0-9]{64}$/),
    operations: z
      .array(ratioOperationSchema)
      .max(20)
      .describe(
        'Atomic operations with an op discriminator. set_transition requires a nested transition object, e.g. {"op":"set_transition","transition":{"from":"start","to":"target","operation":"multiply","factor":"4"}}. add_column requires heading:{text,italic,direction}; remove_column requires a zero-based column index. See the tool description for all operation payloads.',
      ),
  })
  .strict();

export function applyRatioOperations(
  input: RatioEnvelope,
  operations: RatioOperation[],
): RatioEnvelope {
  operations = readSchema(z.array(ratioOperationSchema).max(20), operations);
  let document = structuredClone(validateRatioEnvelope(input).document);
  for (const raw of operations) {
    const op = readSchema(ratioOperationSchema, raw);
    const requireRow = (rowId: string) => {
      const row = document.rows.find((r) => r.id === rowId);
      if (!row)
        throw new RatioError("invalid_ratio_table", `No row has ID ${rowId}.`);
      return row;
    };
    switch (op.op) {
      case "add_column":
        document.headings.push(op.heading);
        document.rows.forEach((row) => row.cells.push({ kind: "empty" }));
        // A wider table prints every step beside each column, so one-sided steps become two-sided
        // as part of this (undoable) change.
        for (const t of document.transitions) delete t.side;
        break;
      case "remove_column":
        if (op.column >= document.headings.length)
          throw new RatioError(
            "invalid_ratio_table",
            "Choose an existing column.",
          );
        document.headings.splice(op.column, 1);
        document.rows.forEach((row) => row.cells.splice(op.column, 1));
        break;
      case "set_cell":
        if (op.column >= document.headings.length)
          throw new RatioError(
            "invalid_ratio_table",
            "Choose an existing column.",
          );
        requireRow(op.rowId).cells[op.column] = op.cell;
        break;
      case "add_row": {
        if (document.rows.some((r) => r.id === op.row.id))
          throw new RatioError(
            "invalid_ratio_table",
            "The new row needs a unique ID.",
          );
        const index =
          op.after === null
            ? 0
            : document.rows.indexOf(requireRow(op.after)) + 1;
        const previous = document.rows[index - 1]?.id,
          next = document.rows[index]?.id;
        document.transitions = document.transitions.filter(
          (t) => !(t.from === previous && t.to === next),
        );
        document.rows.splice(index, 0, op.row);
        break;
      }
      case "remove_row": {
        document.rows.splice(document.rows.indexOf(requireRow(op.rowId)), 1);
        document.transitions = document.transitions.filter(
          (t) => t.from !== op.rowId && t.to !== op.rowId,
        );
        break;
      }
      case "set_transition": {
        requireRow(op.transition.from);
        requireRow(op.transition.to);
        document.transitions = document.transitions.filter(
          (t) => t.from !== op.transition.from,
        );
        document.transitions.push(op.transition);
        break;
      }
      case "remove_transition":
        requireRow(op.from);
        document.transitions = document.transitions.filter(
          (t) => t.from !== op.from,
        );
        break;
      case "set_headings":
        document.headings = op.headings;
        break;
      case "set_size":
        document.size = op.size;
        break;
      case "set_lines":
        if (op.lines === "bold") document.lines = "bold";
        else delete document.lines;
        break;
      case "set_answer_only":
        if (op.answerOnly) document.answerOnly = true;
        else delete document.answerOnly;
        break;
      case "set_narrow":
        if (op.narrow) document.narrow = true;
        else delete document.narrow;
        break;
      case "set_annotation_visibility": {
        if (op.mode !== undefined) document.mode = op.mode;
        if (op.showArrows !== undefined) document.showArrows = op.showArrows;
        if (op.showOperations !== undefined)
          document.showOperations = op.showOperations;
        break;
      }
      case "fill_next_row": {
        const step = document.transitions.find((t) => t.from === op.from);
        if (!step)
          throw new RatioError(
            "invalid_operation",
            "Choose a scaling operation and factor before filling the next row.",
          );
        const source = requireRow(step.from),
          target = requireRow(step.to);
        if (source.cells.some((c) => c.kind !== "number"))
          throw new RatioError(
            "incomplete_row",
            "Enter all source values before filling the next row.",
          );
        // A left-out cell keeps its value, so replacing it needs the same confirmation.
        if (!op.overwrite && target.cells.some((c) => known(c) || (c.kind === "empty" && c.value !== undefined)))
          throw new RatioError(
            "overwrite_required",
            "The next row contains values. Confirm before replacing them.",
          );
        if (!step.factor)
          throw new RatioError("invalid_operation", "Type the arrow's number first, then fill the next row.");
        // Mixed numbers in, mixed numbers out: the filled row keeps the table's own notation.
        const mixed =
          isMixedNumber(step.factor) ||
          source.cells.some((c) => c.kind === "number" && isMixedNumber(c.value));
        target.cells = source.cells.map((c) => ({
          kind: "number" as const,
          value: (mixed ? mixedString : fractionString)(
            scaleNumber(
              parseNumber(c.kind === "number" ? c.value : "0"),
              step.operation,
              parseNumber(step.factor),
            ),
          ),
        })) as RatioDocument["rows"][number]["cells"];
        break;
      }
    }
    // Enforce every operation's invariants, so temporary dangling references cannot hide in a batch.
    document = ratioEnvelope(document).document;
  }
  return ratioEnvelope(document, aboutOf(input));
}
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, stable(v)]),
    );
  return value;
}
export function canonicalRatio(input: RatioEnvelope): string {
  return JSON.stringify(stable(validateRatioEnvelope(input)));
}
export async function ratioHash(envelope: RatioEnvelope): Promise<string> {
  return sha256Hex(canonicalRatio(envelope));
}
export async function reviseRatioTable(input: unknown): Promise<RatioEnvelope> {
  bounded(input, RATIO_MAX_REQUEST_BYTES, "The revision");
  const revision = readSchema(ratioRevisionSchema, input),
    envelope = validateRatioEnvelope(revision.envelope);
  if ((await ratioHash(envelope)) !== revision.baseHash)
    throw new RatioError(
      "stale_hash",
      "Use the contentHash from the exact ratio table being revised.",
    );
  return applyRatioOperations(envelope, revision.operations);
}
/** Printed or hidden: a value the table states, in one copy or the other. */
const known = (
  cell: RatioDocument["rows"][number]["cells"][number],
): cell is { kind: "number" | "hidden"; value: string } =>
  cell.kind === "number" || cell.kind === "hidden";
export function ratioWarnings(envelope: RatioEnvelope): string[] {
  const document = envelope.document,
    warnings: string[] = [];
  // Rows by their number on the page, never their internal ids (NUM-15, change 6).
  const rowName = (id: string) => `row ${document.rows.findIndex((r) => r.id === id) + 1}`;
  const Row = (id: string) => rowName(id).replace(/^r/, "R");
  const show = (v: string) => v.replace("-", "−");
  // A hidden answer is never quoted: warnings reach the pupil copy's description too.
  const say = (c: { kind: string; value: string }) => (c.kind === "hidden" ? "the hidden answer" : show(c.value));
  // Nor is a hidden operation or a hidden heading: a hidden column is named by its number.
  const columnName = (column: number) => {
    const heading = document.headings[column];
    return heading && !heading.hidden && heading.text ? heading.text : `column ${column + 1}`;
  };
  for (const step of document.transitions) {
    const source = document.rows.find((r) => r.id === step.from)!,
      target = document.rows.find((r) => r.id === step.to)!;
    source.cells.forEach((cell, column) => {
      const other = target.cells[column];
      if (!step.factor || !known(cell) || !known(other)) return;
      const a = parseNumber(cell.value),
        b = parseNumber(other.value),
        factor = parseNumber(step.factor);
      const matches =
        step.operation === "multiply"
          ? a.n * factor.n * b.d === b.n * a.d * factor.d
          : a.n * factor.d * b.d === b.n * a.d * factor.n;
      if (!matches)
        warnings.push(
          `${Row(step.from)} to ${rowName(step.to)} (${columnName(column)}): ${step.hidden ? "the hidden operation" : `${step.operation === "multiply" ? "×" : "÷"} ${show(step.factor)}`} does not take ${say(cell)} to ${say(other)}. The values are kept as typed.`,
        );
    });
  }
  if (document.headings.length !== 2) {
    const complete = document.rows
      .filter((row) => row.cells.every(known))
      .map((row) => ({
        id: row.id,
        values: row.cells.map((cell) =>
          parseNumber(known(cell) ? cell.value : "0"),
        ),
      }));
    const reference = complete.find((row) =>
      row.values.some((value) => value.n !== 0n),
    );
    if (reference) {
      const pivot = reference.values.findIndex((value) => value.n !== 0n);
      for (const row of complete) {
        if (
          row.values.some(
            (value, column) =>
              !sameNumber(
                {
                  n: value.n * reference.values[pivot].n,
                  d: value.d * reference.values[pivot].d,
                },
                {
                  n: row.values[pivot].n * reference.values[column].n,
                  d: row.values[pivot].d * reference.values[column].d,
                },
              ),
          )
        )
          warnings.push(
            `${Row(row.id)} has a different ratio from ${rowName(reference.id)}. The values are kept as typed.`,
          );
      }
    } else if (complete.length)
      warnings.push(
        "All complete rows contain zeros; they do not determine a unique ratio.",
      );
    return warnings;
  }
  const pairs = document.rows.flatMap((row) =>
    row.cells.every(known)
      ? [
          {
            id: row.id,
            x: parseNumber((row.cells[0] as { value: string }).value),
            y: parseNumber((row.cells[1] as { value: string }).value),
          },
        ]
      : [],
  );
  const reference = pairs.find((row) => row.x.n !== 0n);
  for (const row of pairs) {
    if (!row.x.n && row.y.n)
      warnings.push(
        `${Row(row.id)} has zero in the first column and not in the second, so it is not a direct-proportion pair. The values are kept as typed.`,
      );
    else if (
      reference &&
      !sameNumber(
        { n: row.x.n * reference.y.n, d: row.x.d * reference.y.d },
        { n: row.y.n * reference.x.n, d: row.y.d * reference.x.d },
      )
    )
      warnings.push(
        `${Row(row.id)} has a different ratio from ${rowName(reference.id)}. The values are kept as typed.`,
      );
  }
  if (pairs.length && !reference && pairs.every((row) => !row.y.n))
    warnings.push(
      "All complete rows contain zeros; they do not determine a unique ratio.",
    );
  return warnings;
}
/**
 * Plain-text description of one copy. The pupil copy (the default, also used as alt text) never
 * states a hidden answer or a hidden operation: it reads them as the blank or answer line pupils see.
 */
export function describeRatio(envelope: RatioEnvelope, view: "pupil" | "answer" = "pupil"): string {
  const d = envelope.document;
  const rows = d.rows
    .map(
      (row) =>
        `${row.id}: (${row.cells.map((c) => (c.kind === "number" ? c.value : c.kind === "hidden" ? (view === "answer" ? `hidden answer ${c.value}` : c.line ? "answer line" : "empty") : c.kind === "empty" ? "empty" : "answer line")).join(", ")})`,
    )
    .join("; ");
  // An answers-only table is blank paper on the pupil copy, so that copy says only that.
  if (d.answerOnly && view === "pupil") return "Blank space for a ratio table that prints on the answers copy only.";
  const heading = (h: RatioDocument["headings"][number]) =>
    h.hidden && view === "pupil"
      ? "blank"
      : `${h.hidden ? "hidden heading " : ""}${spokenHeading(h.text)}${h.direction === "none" ? "" : h.direction === "up" ? " ↑" : h.direction === "down" ? " ↓" : " →"}`;
  return `${d.answerOnly ? "Answers copy only. " : ""}Ratio table, headings ${d.headings.map(heading).join(" and ")}. ${rows}. ${d.mode === "simple" ? "Scaling annotations hidden." : `Scaling arrows ${d.showArrows ? "shown" : "hidden"}; operation labels ${d.showOperations ? "shown" : "hidden"}.${view === "answer" && d.transitions.some((t) => t.hidden) ? " Hidden operations print only in the answers copy." : ""}`}`;
}
export function encodeRatio(envelope: RatioEnvelope): string {
  return toBase64Url(canonicalRatio(envelope));
}
export function decodeRatio(payload: string): RatioEnvelope {
  if (
    payload.length > RATIO_MAX_LINK_LENGTH ||
    !/^[A-Za-z0-9_-]+$/.test(payload)
  )
    throw new RatioError(
      "size_limit",
      "Invalid or oversized ratio link. Open the editable file instead.",
    );
  try {
    const bytes = Uint8Array.from(
      atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    );
    return validateRatioEnvelope(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
    );
  } catch (error) {
    if (error instanceof RatioError) throw error;
    throw new RatioError(
      "invalid_ratio_table",
      "The ratio-table link cannot be read.",
    );
  }
}
export function ratioEditorLink(envelope: RatioEnvelope, base: string): string {
  const url = new URL(base);
  // The editor's own page path, such as /tools/ratio-table (old ?tool= links still redirect).
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/ratio-table";
  url.search = "";
  url.hash = `ratio-table=${encodeRatio(envelope)}`;
  if (url.href.length > RATIO_MAX_LINK_LENGTH)
    throw new RatioError(
      "size_limit",
      "This table is too large for a link. Save its editable JSON instead.",
    );
  return url.href;
}
export function parseRatioFile(text: string): RatioEnvelope {
  if (new TextEncoder().encode(text).length > RATIO_MAX_FILE_BYTES)
    throw new RatioError(
      "size_limit",
      "Choose a ratio-table JSON smaller than 64 KiB.",
    );
  try {
    return validateRatioEnvelope(JSON.parse(text));
  } catch (error) {
    if (error instanceof RatioError) throw error;
    throw new RatioError(
      "invalid_ratio_table",
      "Choose a valid editable ratio-table JSON file.",
    );
  }
}
