import { aboutShape } from "../../envelope-core/src/about";
import { z } from "zod";
import { canonicalNumber, fractionString, isMixedNumber, mixedString, parseNumber, parseRatioNumber, rational } from "../../ratio-table-core/src/numbers";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";
import { patchSchema } from "../../graph-core/src/patch-schema";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** The drawing rules version this core writes and reads: the one source for schemas, guides and the connector (M19). */
export const RENDERER_VERSION = "number-line-1" as const;
const textWidth = (text: string, size: number) => Array.from(text).reduce((sum, c) => sum + glyphAdvance(c), 0) * size;
/** Numeric fields where a typed mixed number ("1 1/2" or "1½") is read as its improper fraction ("3/2"). */
const NUMERIC_KEYS = new Set(["minimum", "maximum", "step", "value", "lower", "upper", "stop"]);
/** Reads mixed numbers in a create spec or revision operations before validation; saved files keep their schema. */
function unmix(raw: unknown, key = ""): unknown {
    if (typeof raw === "string")
        return NUMERIC_KEYS.has(key) && isMixedNumber(raw) ? (() => { try {
            return fractionString(parseRatioNumber(raw));
        }
        catch {
            return raw;
        } })() : raw;
    if (Array.isArray(raw))
        return raw.map(v => unmix(v));
    if (raw && typeof raw === "object")
        return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, unmix(v, k)]));
    return raw;
}
const num = z.string().max(32).superRefine((v, ctx) => { try {
    canonicalNumber(v);
}
catch (e) {
    ctx.addIssue({ code: "custom", message: String(e instanceof Error ? e.message : e) });
} });
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/);
export const pointSchema = z.object({ id, value: num, included: z.boolean().optional() }).strict();
/** An arrow that points down at a value on the line, for "what number is the arrow pointing to?" questions (U92). */
/** Narrowest and widest print widths (cm). Narrow lines rely on the label-collision checks below. */
export const MIN_WIDTH_CM = 4, MAX_WIDTH_CM = 18;
/** Most tick intervals on one line: 100 gives hundredths from 0 to 1. */
export const MAX_INTERVALS = 100;
/** Most arrow markers on one line. */
export const MAX_MARKERS = 10;
/** Most words printed under the line, such as Impossible, Even chance and Certain on a probability scale. */
export const MAX_WORDS = 7;
/**
 * An arrow label, up to 12 characters: a letter or words such as A, P1 or Even chance, a number such as 3.47,
 * −2.5 or 12 500, or a fraction such as 1/3, which prints stacked.
 */
export const MARKER_LABEL = /^(?=.{1,12}$)(?:[A-Za-z0-9]+|[A-Za-z][A-Za-z0-9]*(?: [A-Za-z][A-Za-z0-9]*)+|[−-]?[0-9]+(?: [0-9]{3})*(?:\.[0-9]+)?|[−-]?[0-9]+\/[1-9][0-9]*)$/;
export const MARKER_LABEL_HELP = "Use up to 12 characters for an arrow label: a letter or words such as A or Even chance, a number such as 3.47 or −2.5, or a fraction such as 1/3.";
const markerLabel = z.string().regex(MARKER_LABEL, MARKER_LABEL_HELP);
/** A word printed under the line at a value: letters, spaces, hyphens and apostrophes, up to 16 characters. */
export const WORD_TEXT = /^(?=.{1,16}$)[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
export const wordSchema = z.object({ value: num, text: z.string().regex(WORD_TEXT, "Use up to 16 letters and spaces for a word under the line, such as Even chance.") }).strict();
const widthCm = z.number().min(MIN_WIDTH_CM).max(MAX_WIDTH_CM);
/** style "cross": a × on the line at the value with its label above, as exam papers mark a point (mock 7 2F Q9).
 * Left out: an arrow pointing down at the value. */
export const markerSchema = z.object({ id, value: num, label: markerLabel.optional(), style: z.literal("cross").optional() }).strict();
/** A section of the line drawn as a bar with that section shaded, as a fuel gauge (Jun 2019 3F Q8). */
export const shadeSchema = z.object({ from: num, to: num }).strict();
/** Most jumps on one line. */
export const MAX_JUMPS = 12;
/** A jump label, up to 8 characters: +3, −1, +0.5, +10 or a short word such as "add 2". */
export const JUMP_LABEL = /^(?=.{1,8}$)[+−-]?[0-9A-Za-z.]+(?: [0-9A-Za-z.]+)*$/;
export const JUMP_LABEL_HELP = "Use up to 8 characters for a jump label, such as +3, −1, +0.5 or add 2.";
/**
 * A labelled hop above the line from one value to another (ELC Entry 1, 9 Dec 2026): counting on, counting back,
 * one more and one less. The label prints over the hop; "answer-line" leaves a dotted line for pupils (the answers
 * copy prints a saved label in red); "hidden" prints no label in either copy. Nothing is worked out.
 */
export const jumpSchema = z.object({ id, from: num, to: num, label: z.string().regex(JUMP_LABEL, JUMP_LABEL_HELP).optional(), state: z.enum(["answer-line", "hidden"]).optional() }).strict();
export type Jump = z.infer<typeof jumpSchema>;
export const connectionSchema = z.object({id, from: id, to: id}).strict();
/** A ray from one of the points to the end of the line, for "x < −1 or x ≥ 2". */
export const pointRaySchema = z.object({ id, from: id, direction: z.enum(["left", "right"]) }).strict();
export const setSchema = z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("interval"), id, lower: num, upper: num, lowerIncluded: z.boolean(), upperIncluded: z.boolean() }).strict(),
    z.object({ kind: z.literal("ray"), id, value: num, included: z.boolean(), direction: z.enum(["left", "right"]), intentional: z.boolean().default(false), stop: num.nullable().default(null) }).strict(),
    z.object({ kind: z.literal("points"), id, points: z.array(pointSchema).max(MAX_INTERVALS + 1), intervals: z.array(connectionSchema).max(MAX_INTERVALS).optional(), rays: z.array(pointRaySchema).max(2).optional() }).strict(),
]);
export const axisSchema = z.object({ minimum: num.default("-5"), maximum: num.default("5"), step: num.default("1"), labelEvery: z.number().int().min(1).max(MAX_INTERVALS).default(1), variable: z.string().regex(/^[a-zA-Z]?$/).default("x"), numberFormat: z.enum(["decimal", "fraction", "mixed"]).default("decimal"), variableBelow: z.boolean().default(false), minorTicks: z.boolean().optional(),
    /** plain: the line stops at the first and last ticks with no arrow, as a probability scale does. Left out: an arrow. */
    ends: z.enum(["arrow", "plain"]).optional(),
    /** Decimal tick labels keep at least this many decimal places (22 prints as 22.0 with 1, 24.3 as 24.30 with 2), so a
     * rounding point to a given accuracy is written to that accuracy. Left out or 0: trailing zeros are dropped. */
    labelDecimals: z.number().int().min(0).max(6).optional(),
    /** Decimal tick labels of five or more whole digits print a no-break space between thousands (40 000), as the
     * site's text does. Left out: no gap (40000). */
    groupThousands: z.boolean().optional(),
    /** Ticks rise above the line instead of hanging below it, so they never touch stacked fraction labels (Nov 2025
     * 1F Q7). Left out: ticks below, as before. */
    ticksAbove: z.boolean().optional() }).strict();
export const teachingSchema = z.object({ solutionVisible: z.boolean().default(true), labels: z.record(z.string(), z.enum(["value", "hidden", "answer-line"])).default({}), prompt: z.string().max(160).default(""), answer: z.string().max(160).default(""), answerVisible: z.boolean().default(false), responseLines: z.number().int().min(0).max(3).default(0) }).strict();
/**
 * A second scale on the same ticks (U109): a double number line, or a percentage bar when style is
 * "bar". Its values run evenly from minimum to maximum, exactly, one per tick of the main scale; its
 * labels print above the line. Units print with each label, such as "£" before or "%" after.
 */
export const secondarySchema = z.object({ minimum: num, maximum: num, unit: z.string().max(4).regex(/^[^<>&"0-9/\s]*$/).default(""), unitPlace: z.enum(["before", "after"]).default("after"), style: z.enum(["line", "bar"]).default("line"), labels: z.record(z.string(), z.enum(["value", "hidden", "answer-line"])).default({}) }).strict();
export type Secondary = z.infer<typeof secondarySchema>;
export const documentSchema = z.object({ axis: axisSchema.default({ minimum: "-5", maximum: "5", step: "1", labelEvery: 1, variable: "x", numberFormat: "decimal", variableBelow: false }), solution: setSchema.nullable().default(null), teaching: teachingSchema.default({ solutionVisible: true, labels: {}, prompt: "", answer: "", answerVisible: false, responseLines: 0 }), widthCm: widthCm.default(14), markers: z.array(markerSchema).min(1).max(MAX_MARKERS).optional(), jumps: z.array(jumpSchema).min(1).max(MAX_JUMPS).optional(), words: z.array(wordSchema).min(1).max(MAX_WORDS).optional(), secondary: secondarySchema.optional(),
    /** The line drawn as a closed bar from the first tick to the last, shaded from one value to another (25% grey). */
    shade: shadeSchema.optional(),
    /** Bold lines (U111). Normal lines are the default and are never saved. */
    lines: z.enum(LINE_WEIGHTS).transform(v => v === "bold" ? v : undefined).optional() }).strict();
export const envelopeSchema = z.object({ schemaVersion: z.literal(1), rendererVersion: z.literal(RENDERER_VERSION), styleProfile: z.literal("examination-v1"), kind: z.literal("number-line"), document: documentSchema, ...aboutShape }).strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type LineDocument = z.infer<typeof documentSchema>;
export type Solution = z.infer<typeof setSchema>;
export const specSchema = z.object({ axis: patchSchema(axisSchema).optional(), solution: setSchema.nullable().optional(), teaching: patchSchema(teachingSchema).optional(), widthCm: widthCm.optional(), markers: z.array(markerSchema).min(1).max(MAX_MARKERS).optional(), jumps: z.array(jumpSchema).min(1).max(MAX_JUMPS).optional(), words: z.array(wordSchema).min(1).max(MAX_WORDS).optional(), secondary: secondarySchema.optional(), shade: shadeSchema.optional().describe("Draw the line as a closed bar shaded grey from one value to another (a gauge)."), lines: z.enum(LINE_WEIGHTS).optional() }).strict();
export const FONT = 11 * 25.4 / 72;
export const compare = (a: string, b: string) => { const x = parseNumber(a), y = parseNumber(b); const v = x.n * y.d - y.n * x.d; return v < 0n ? -1 : v > 0n ? 1 : 0; };
export function add(a: string, b: string, sign = 1) { const x = parseNumber(a), y = parseNumber(b); return fractionString(rational(x.n * y.d + BigInt(sign) * y.n * x.d, x.d * y.d)); }
export const valueOf = (s: string) => { const q = parseNumber(s); return Number(q.n) / Number(q.d); };
export const labelKey = (s: string) => fractionString(parseNumber(s));
export function ticks(d: LineDocument) { const a = parseNumber(d.axis.minimum), b = parseNumber(d.axis.maximum), s = parseNumber(d.axis.step); const numerator = (b.n * a.d - a.n * b.d) * s.d, denominator = b.d * a.d * s.n; if (denominator <= 0n || numerator % denominator || numerator / denominator < 2n || numerator / denominator > BigInt(MAX_INTERVALS))
    throw Error(`Use 2–${MAX_INTERVALS} whole tick intervals with a positive step.`); if ((a.n * s.d) % (a.d * s.n))
    throw Error("The first tick must align with the step from zero."); const n = Number(numerator / denominator); return Array.from({ length: n + 1 }, (_, i) => fractionString(rational(a.n * s.d + BigInt(i) * s.n * a.d, a.d * s.d))); }
export function labelled(d: LineDocument, v: string) { const x = parseNumber(v), s = parseNumber(d.axis.step); return (x.n * s.d) % (x.d * s.n * BigInt(d.axis.labelEvery)) === 0n; }
/** Axis height that leaves room above it for arrow markers and their letters when there is no prompt (mm).
 * A prompt line already leaves enough room, and markers never share a line with a solution row. */
const MARKER_AXIS_Y = 14.5;
/** The second scale's value at each main tick, exact: minimum + i × (maximum − minimum) ÷ intervals. */
export function secondaryTicks(d: LineDocument): string[] {
    const s = d.secondary;
    if (!s) return [];
    const main = ticks(d), n = BigInt(main.length - 1), a = parseNumber(s.minimum), b = parseNumber(s.maximum);
    return main.map((_, i) => fractionString(rational(a.n * b.d * n + BigInt(i) * (b.n * a.d - a.n * b.d), a.d * b.d * n)));
}
/** A second-scale label with its unit: "£12" or "25%". Values print as decimals where they terminate. */
export function secondaryText(d: LineDocument, v: string) {
    const s = d.secondary!;
    // The main scale's label options (fixed places, thousands gaps) are not the second scale's.
    let text = displayNumber({ ...d, axis: { ...d.axis, numberFormat: "decimal", labelDecimals: undefined, groupThousands: undefined } }, v);
    // Money keeps pence: £1.6 prints as £1.60.
    if (/^[£$€]$/.test(s.unit) && /^-?\d+\.\d$/.test(text)) text += "0";
    return s.unitPlace === "before" ? (text.startsWith("-") ? `-${s.unit}${text.slice(1)}` : s.unit + text) : text + s.unit;
}
/** Room above the line for the second scale's labels (and the bar). */
function secondaryRoom(d: LineDocument) {
    if (!d.secondary) return 0;
    const fraction = secondaryTicks(d).some(v => secondaryText(d, v).includes("/"));
    const bar = d.secondary.style === "bar";
    return (bar ? BAR_HEIGHT : 0) + (fraction ? (bar ? 10 : 12) : 7);
}
/** Height of a percentage bar (mm). */
export const BAR_HEIGHT = 8;
/** Room above the highest hop for its label (mm). */
const JUMP_LABEL_ROOM = 5.5;
/** How high a hop rises above the line (mm): with its length, between 4 and 9 mm. */
export const hopHeight = (span: number) => Math.min(9, Math.max(4, Math.abs(span) * 0.3));
/** The hop's horizontal extent at this width, from metrics that never depend on the hops themselves. */
function jumpSpan(d: LineDocument, j: Jump) { const plain = d.axis.ends === "plain", width = d.widthCm * 10, left = 7, right = width - (plain && !d.axis.variable ? 7 : 12), at = (v: string) => left + (valueOf(v) - valueOf(d.axis.minimum)) / (valueOf(d.axis.maximum) - valueOf(d.axis.minimum)) * (right - left); return { x1: at(j.from), x2: at(j.to) }; }
function jumpRise(d: LineDocument) { return Math.max(0, ...(d.jumps ?? []).map(j => { const s = jumpSpan(d, j); return hopHeight(s.x2 - s.x1); })); }
const jumpLabelText = (label: string) => label.replace(/^-/, "−");
/** Extra room above the line when an arrow label is a stacked fraction (mm). */
const FRACTION_MARKER_ROOM = 4;
/** Room under the tick labels for a row of words (mm). */
const WORD_ROOM = 5.5;
export const isFractionLabel = (label: string) => label.includes("/");
export function metrics(d: LineDocument) { const width = d.widthCm * 10, axisY = d.shade && !d.secondary ? (d.teaching.prompt ? 9 : 1.5) + BAR_HEIGHT : d.jumps ? (d.teaching.prompt ? 9 : 1) + JUMP_LABEL_ROOM + jumpRise(d) : d.secondary ? (d.teaching.prompt ? 9 : 3) + secondaryRoom(d) + 3 : d.teaching.prompt ? 22 + (d.markers?.some(k => k.label && isFractionLabel(k.label)) ? FRACTION_MARKER_ROOM : 0) : d.markers ? MARKER_AXIS_Y + (d.markers.some(k => k.label && isFractionLabel(k.label)) ? FRACTION_MARKER_ROOM : 0) : 12; const fraction = ticks(d).some(v => labelled(d, v) && displayNumber(d, v).includes("/") && d.teaching.labels[labelKey(v)] !== "hidden"); const numbersBottom = axisY + (fraction ? 10.5 : 7), wordY = numbersBottom + 3.6, labelBottom = numbersBottom + (d.words ? WORD_ROOM : 0), answerY = labelBottom + 9; const height = labelBottom + 4 + (d.teaching.answerVisible && d.teaching.answer ? 8 : 0) + d.teaching.responseLines * 8; const plain = d.axis.ends === "plain"; return { width, height, widthCm: d.widthCm, heightCm: height / 10, axisY, solutionY: axisY - 5, answerY, wordY, left: 7, right: width - (plain && !d.axis.variable ? 7 : 12), barTop: axisY - (d.secondary?.style === "bar" || d.shade ? BAR_HEIGHT : 0) }; }
export function position(d: LineDocument, v: string) { const m = metrics(d); return m.left + (valueOf(v) - valueOf(d.axis.minimum)) / (valueOf(d.axis.maximum) - valueOf(d.axis.minimum)) * (m.right - m.left); }
/**
 * Width (mm) of each tick label as printed. A value prints at its own width; an answer-line blank is long enough to
 * hand-write the value it hides (one and a half times its printed width, at least 5 mm, Tim's P3), but never so long
 * that it reaches a neighbouring label or the edge of the drawing: a blank between two others takes its fair share.
 */
export function tickLabelWidths(d: LineDocument): Map<string, number> {
    const shown = ticks(d).filter(v => labelled(d, v) && (d.teaching.labels[labelKey(v)] ?? "value") !== "hidden");
    const blank = (v: string) => d.teaching.labels[labelKey(v)] === "answer-line";
    const out = new Map<string, number>();
    for (const v of shown) if (!blank(v)) out.set(v, numberWidth(displayNumber(d, v)));
    const right = d.widthCm * 10 - 0.5 - (d.axis.variable && d.axis.variableBelow ? 6.5 : 0);
    shown.forEach((v, i) => {
        if (!blank(v)) return;
        const x = position(d, v);
        let w = Math.max(5, numberWidth(displayNumber(d, v)) * 1.5);
        // A hair (0.01 mm) inside each limit, so rounding never makes validate() see a touch as an overlap.
        w = Math.min(w, 2 * (x - 0.5) - 0.01, 2 * (right - x) - 0.01);
        for (const n of [shown[i - 1], shown[i + 1]]) {
            if (n === undefined) continue;
            const gap = Math.abs(position(d, n) - x) - 1.3 - 0.01;
            w = Math.min(w, blank(n) ? gap : 2 * gap - out.get(n)!);
        }
        out.set(v, Math.max(5, w));
    });
    return out;
}
export function validate(raw: unknown): Envelope {
    const e = envelopeSchema.parse(raw), d = e.document;
    if (compare(d.axis.minimum, d.axis.maximum) >= 0)
        throw Error("The first tick must be less than the last tick.");
    const values = ticks(d);
    for (const key of Object.keys(d.teaching.labels)) {
        if (labelKey(key) !== key)
            throw Error("Label states use exact canonical values.");
    }
    const s = d.solution;
    const required = s?.kind === "interval" ? [s.lower, s.upper] : s?.kind === "ray" ? [s.value, ...(s.stop === null ? [] : [s.stop])] : s?.kind === "points" ? s.points.map(p => p.value) : [];
    if (s?.kind === "interval" && compare(s.lower, s.upper) >= 0)
        throw Error("The lower endpoint must be less than the upper endpoint. Use a point for a single value.");
    if (s?.kind === "ray" && s.stop !== null) {
        if (!s.intentional)
            throw Error("A truncated ray must be explicitly marked as a deliberate error.");
        if (compare(s.stop, s.value) !== (s.direction === "left" ? -1 : 1))
            throw Error("The ray stop must lie in its direction.");
    }
    if (s?.kind === "points" && (new Set(s.points.map(p => p.id)).size !== s.points.length || new Set(s.points.map(p => labelKey(p.value))).size !== s.points.length))
        throw Error("Points need unique IDs and values.");
    if(s?.kind === "points") {
        const ids = new Set<string>(), pairs = new Set<string>();
        for(const line of s.intervals ?? []) {
            const a=s.points.find(p=>p.id===line.from), b=s.points.find(p=>p.id===line.to);
            const pair=[line.from,line.to].sort().join(":");
            if(!a || !b || a.id===b.id) throw Error("An interval must join two existing, different points.");
            if(ids.has(line.id)||pairs.has(pair)) throw Error("These points are already joined, or the interval ID is duplicated.");
            if(Math.abs(position(d,a.value)-position(d,b.value))<2.8) throw Error("The interval endpoints are too close at this print width.");
            ids.add(line.id);pairs.add(pair);
        }
        // At most one ray each way, from an existing point, and never through another point
        // or interval (that set would be one ray from a further point).
        const directions = new Set<string>();
        for (const ray of s.rays ?? []) {
            const from = s.points.find(p => p.id === ray.from);
            if (!from) throw Error("A ray must start at an existing point.");
            if (ids.has(ray.id) || directions.has(ray.direction)) throw Error("Use at most one ray each way, with a unique ID.");
            const beyond = (v: string) => compare(v, from.value) === (ray.direction === "left" ? -1 : 1);
            if (s.points.some(p => beyond(p.value))) throw Error(`The ray ${ray.direction} from ${from.value} would pass through another point. Start it from the last point that way.`);
            ids.add(ray.id); directions.add(ray.direction);
        }
    }
    if (d.markers) {
        if (d.solution)
            throw Error("Use arrow markers or a solution set on a line, not both.");
        if (d.secondary)
            throw Error("Use arrow markers or a second scale on a line, not both.");
        if (new Set(d.markers.map(k => k.id)).size !== d.markers.length)
            throw Error("Arrow markers need unique IDs.");
        const placed = d.markers.map(k => ({ k, x: markerLabelX(d, k), w: Math.max(2.6, k.label ? markerLabelWidth(k.label) : 0) })).sort((a, b) => a.x - b.x);
        for (let i = 1; i < placed.length; i++)
            if (placed[i].x - placed[i - 1].x < (placed[i].w + placed[i - 1].w) / 2 + 1.3)
                throw Error(`Arrow markers ${placed[i - 1].k.label ?? placed[i - 1].k.id} and ${placed[i].k.label ?? placed[i].k.id} are too close at this print width. Move one or widen the line.`);
        required.push(...d.markers.map(k => k.value));
    }
    if (d.jumps) {
        if (d.markers || d.secondary || d.solution)
            throw Error("Use jumps on their own line: not with arrow markers, a second scale or an inequality.");
        if (new Set(d.jumps.map(j => j.id)).size !== d.jumps.length)
            throw Error("Jumps need unique IDs.");
        const m = metrics(d);
        const placedJumps = d.jumps.map(j => {
            if (compare(j.from, j.to) === 0) throw Error("A jump goes from one value to a different value.");
            const s = jumpSpan(d, j), text = j.label ? textWidth(jumpLabelText(j.label), FONT) : 0,
              // The answers copy prints a hidden label too, and a pupil line is at least 8 mm wide.
              w = j.state === "answer-line" ? Math.max(8, text) : text;
            return { j, x: (s.x1 + s.x2) / 2, y: m.axisY - hopHeight(s.x2 - s.x1), w };
        }).filter(p => p.w > 0);
        for (let a = 0; a < placedJumps.length; a++)
            for (let b = a + 1; b < placedJumps.length; b++) {
                const p = placedJumps[a], q = placedJumps[b];
                if (Math.abs(p.x - q.x) < (p.w + q.w) / 2 + 1 && Math.abs(p.y - q.y) < 4.5)
                    throw Error(`The labels of jumps ${p.j.label ?? p.j.id} and ${q.j.label ?? q.j.id} overlap at this print width. Widen the line or make the jumps different lengths.`);
            }
        required.push(...d.jumps.flatMap(j => [j.from, j.to]));
    }
    if (d.shade) {
        if (d.markers || d.jumps || d.solution)
            throw Error("A shaded bar stands on its own: not with arrow markers, jumps or an inequality.");
        if (d.secondary && d.secondary.style !== "bar")
            throw Error("A shaded bar needs the second scale's style to be bar, or no second scale.");
        if (compare(d.shade.from, d.shade.to) >= 0)
            throw Error("Shade from a smaller value to a larger one.");
        required.push(d.shade.from, d.shade.to);
    }
    if (d.axis.ends === "plain" && (d.secondary?.style === "bar" || d.shade))
        throw Error("A percentage bar is closed already, so plain ends don't apply. Turn plain ends off.");
    if (d.axis.ends === "plain" && (s?.kind === "ray" || (s?.kind === "points" && s.rays?.length)))
        throw Error("A line with plain ends stops at its last tick, so it can't show a ray. Use arrow ends for an inequality that carries on.");
    if (d.words) {
        if (new Set(d.words.map(w => labelKey(w.value))).size !== d.words.length)
            throw Error("Put one word at each value.");
        const placedWords = d.words.map(w => ({ w, x: wordX(d, w), width: wordWidth(w.text) })).sort((a, b) => a.x - b.x);
        for (let i = 1; i < placedWords.length; i++)
            if (placedWords[i].x - placedWords[i - 1].x < (placedWords[i].width + placedWords[i - 1].width) / 2 + 1.5)
                throw Error(`The words ${placedWords[i - 1].w.text} and ${placedWords[i].w.text} overlap at this print width. Widen the line or shorten a word.`);
        required.push(...d.words.map(w => w.value));
    }
    for (const v of required)
        if (compare(v, d.axis.minimum) < 0 || compare(v, d.axis.maximum) > 0)
            throw Error(`Keep ${v} within the visible range; extend the axis first.`);
    let previous: {
        x: number;
        w: number;
    } | undefined;
    const labelWidths = tickLabelWidths(d);
    for (const v of values) {
        const state = d.teaching.labels[labelKey(v)] ?? "value";
        if (!labelled(d, v) || state === "hidden")
            continue;
        const w = labelWidths.get(v) ?? 5, x = position(d, v);
        if (previous && x - previous.x < (previous.w + w) / 2 + 1.3)
            throw Error("Tick labels overlap at this print width. Widen the line, label fewer ticks or use a coarser step.");
        if (x - w / 2 < 0.5 || x + w / 2 > d.widthCm * 10 - 0.5)
            throw Error(`The tick label ${displayNumber(d, v)} runs off the edge of the drawing. Widen the line or extend the axis so it is not an end label.`);
        if (d.axis.variable && d.axis.variableBelow && x + w / 2 > d.widthCm * 10 - 6 - 1)
            throw Error(`The tick label ${displayNumber(d, v)} touches the letter ${d.axis.variable}. Show the letter beside the arrow instead, or extend the axis.`);
        previous = { x, w };
    }
    if (d.secondary) {
        const sec = d.secondary;
        if (compare(sec.minimum, sec.maximum) === 0)
            throw Error("The second scale needs different first and last values.");
        if (d.solution)
            throw Error("A second scale can't be combined with an inequality or points on the line. Remove one of them.");
        const values = secondaryTicks(d);
        for (const key of Object.keys(sec.labels))
            if (labelKey(key) !== key || !values.includes(key))
                throw Error(`The second-scale label at ${key} no longer falls on a tick. Changing the number of ticks moves the second scale's values, so set that label back to Show first.`);
        if (sec.unit && values.some(v => secondaryText(d, v).includes("/")))
            throw Error("With a unit, second-scale values must be whole numbers or decimals. Change its first or last value, or remove the unit.");
        let before: { x: number; w: number } | undefined;
        values.forEach((v, i) => {
            const state = sec.labels[v] ?? "value";
            if (!labelled(d, ticks(d)[i]) || state === "hidden") return;
            const w = state === "answer-line" ? 5 : numberWidth(secondaryText(d, v)), x = position(d, ticks(d)[i]);
            if (before && x - before.x < (before.w + w) / 2 + 1.3)
                throw Error("Second-scale labels overlap at this print width. Widen the line, label fewer ticks or use a shorter unit.");
            before = { x, w };
        });
    }
    const m = metrics(d);
    for (const text of [d.teaching.prompt, d.teaching.answerVisible ? d.teaching.answer : ""])
        if (textWidth(text, FONT) > m.width - 12)
            throw Error("The prompt or answer is too long for this print width.");
    return e;
}
export function create(raw: unknown = {}): Envelope { const document = documentSchema.parse(unmix(raw)); if (document.axis.ends !== "plain") delete document.axis.ends; return validate({ schemaVersion: 1, rendererVersion: RENDERER_VERSION, styleProfile: "examination-v1", kind: "number-line", document }); }
export function canonical(e: Envelope) { return JSON.stringify(validate(e)); }
export function parseFile(text: string) { if (new TextEncoder().encode(text).length > 32768)
    throw Error("Use a number-line file smaller than 32 KiB."); return validate(JSON.parse(text)); }
export async function hash(e: Envelope): Promise<string> { return sha256Hex(canonical(e)); }
export function encode(e: Envelope): string { return toBase64Url(canonical(e)); }
export function decode(text: string) { if (text.length > 16000 || !/^[A-Za-z0-9_-]+$/.test(text))
    throw Error("Invalid number-line link."); return parseFile(new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0)))); }
export function editorLink(e: Envelope, base: string) { const u = new URL(base); u.pathname = u.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/number-line"; u.search = ""; u.hash = `number-line=${encode(e)}`; return u.href.length > 7500 ? null : u.href; }
const axisPatch = patchSchema(axisSchema), teachingPatch = patchSchema(teachingSchema);
export const operationSchema = z.discriminatedUnion("op", [
    z.object({ op: z.literal("set_axis"), axis: axisPatch }).strict(),
    z.object({ op: z.literal("set_solution"), solution: setSchema.nullable() }).strict(),
    z.object({ op: z.literal("set_endpoint"), id, endpoint: z.enum(["lower", "upper", "value"]), value: num.optional(), included: z.boolean().optional() }).strict(),
    z.object({ op: z.literal("add_point"), point: pointSchema }).strict(),
    z.object({ op: z.literal("set_point"), id, value: num.optional(), included: z.boolean().optional() }).strict(),
    z.object({ op: z.literal("connect_points"), interval: connectionSchema }).strict(),
    z.object({ op: z.literal("remove_interval"), id }).strict(),
    z.object({ op: z.literal("add_point_ray"), ray: pointRaySchema }).strict().describe("Draw a ray from a point to the end of the line, for two-part sets such as x < −1 or x ≥ 2."),
    z.object({ op: z.literal("remove_point_ray"), id }).strict(),
    z.object({ op: z.literal("remove_point"), id }).strict(),
    z.object({ op: z.literal("set_tick_label"), value: num, state: z.enum(["value", "hidden", "answer-line"]) }).strict(),
    z.object({ op: z.literal("set_presentation"), teaching: teachingPatch }).strict(),
    z.object({ op: z.literal("set_print"), widthCm: widthCm.optional(), lines: z.enum(LINE_WEIGHTS).optional() }).strict().refine(o => o.widthCm !== undefined || o.lines !== undefined, "set_print needs widthCm or lines."),
    z.object({ op: z.literal("add_marker"), marker: markerSchema }).strict(),
    z.object({ op: z.literal("set_marker"), id, value: num.optional(), label: z.union([z.literal(""), markerLabel]).optional(), style: z.enum(["arrow", "cross"]).optional() }).strict(),
    z.object({ op: z.literal("set_shade"), shade: shadeSchema.nullable() }).strict().describe("Draw the line as a bar shaded from one value to another; null removes it."),
    z.object({ op: z.literal("remove_marker"), id }).strict(),
    z.object({ op: z.literal("add_jump"), jump: jumpSchema }).strict().describe("A labelled hop above the line from one value to another, for counting on and back."),
    z.object({ op: z.literal("set_jump"), id, from: num.optional(), to: num.optional(), label: z.union([z.literal(""), z.string().regex(JUMP_LABEL, JUMP_LABEL_HELP)]).optional(), state: z.enum(["show", "answer-line", "hidden"]).optional() }).strict().describe('Change a jump; label "" removes it; state show prints the label, answer-line a pupil line (saved label on the answers copy), hidden no label.'),
    z.object({ op: z.literal("remove_jump"), id }).strict(),
    z.object({ op: z.literal("set_words"), words: z.array(wordSchema).max(MAX_WORDS).nullable() }).strict().describe("Words under the line; null removes them."),
    z.object({ op: z.literal("set_secondary"), secondary: secondarySchema.nullable() }).strict().describe("Add, change or remove (null) the second scale above the line: a double number line, or a percentage bar with style bar."),
    z.object({ op: z.literal("set_secondary_label"), value: num, state: z.enum(["value", "hidden", "answer-line"]) }).strict().describe("Show, hide or leave an answer line for one second-scale label, by its exact value."),
]);
export type Operation = z.infer<typeof operationSchema>;
export const revisionSchema = z.object({ envelope: envelopeSchema, baseHash: z.string().regex(/^[a-f0-9]{64}$/), operations: z.array(operationSchema).max(30) }).strict();
export function apply(e: Envelope, raw: unknown): Envelope {
    const ops = z.array(operationSchema).max(30).parse(unmix(raw)), next = structuredClone(validate(e)), d = next.document;
    for (const o of ops) {
        if (o.op === "set_axis") {
            d.axis = { ...d.axis, ...o.axis };
            if (!d.axis.minorTicks)
                delete d.axis.minorTicks;
            if (d.axis.ends !== "plain")
                delete d.axis.ends;
            if (!d.axis.labelDecimals)
                delete d.axis.labelDecimals;
            if (!d.axis.groupThousands)
                delete d.axis.groupThousands;
            if (!d.axis.ticksAbove)
                delete d.axis.ticksAbove;
        }
        if (o.op === "add_marker")
            d.markers = [...(d.markers ?? []), o.marker];
        if (o.op === "set_marker" || o.op === "remove_marker") {
            const marker = d.markers?.find(k => k.id === o.id);
            if (!marker)
                throw Error("Arrow marker not found.");
            if (o.op === "remove_marker") {
                d.markers = d.markers!.filter(k => k.id !== o.id);
                if (!d.markers.length)
                    delete d.markers;
            }
            else {
                if (o.value !== undefined)
                    marker.value = o.value;
                if (o.label === "")
                    delete marker.label;
                else if (o.label !== undefined)
                    marker.label = o.label;
                if (o.style === "arrow")
                    delete marker.style;
                else if (o.style === "cross")
                    marker.style = "cross";
            }
        }
        if (o.op === "add_jump")
            d.jumps = [...(d.jumps ?? []), o.jump];
        if (o.op === "set_jump" || o.op === "remove_jump") {
            const jump = d.jumps?.find(j => j.id === o.id);
            if (!jump)
                throw Error("Jump not found.");
            if (o.op === "remove_jump") {
                d.jumps = d.jumps!.filter(j => j.id !== o.id);
                if (!d.jumps.length)
                    delete d.jumps;
            }
            else {
                if (o.from !== undefined) jump.from = o.from;
                if (o.to !== undefined) jump.to = o.to;
                if (o.label === "") delete jump.label;
                else if (o.label !== undefined) jump.label = o.label;
                if (o.state === "show") delete jump.state;
                else if (o.state !== undefined) jump.state = o.state;
            }
        }
        if (o.op === "set_solution")
            d.solution = o.solution;
        if (o.op === "set_endpoint") {
            const s = d.solution;
            if (!s || s.id !== o.id || s.kind === "points")
                throw Error("Select an existing interval or ray.");
            if (s.kind === "interval") {
                if (o.endpoint === "value")
                    throw Error("Use lower or upper for an interval.");
                if (o.value !== undefined)
                    s[o.endpoint] = o.value;
                if (o.included !== undefined)
                    s[o.endpoint === "lower" ? "lowerIncluded" : "upperIncluded"] = o.included;
            }
            else {
                if (o.endpoint !== "value")
                    throw Error("Use value for a ray.");
                if (o.value !== undefined)
                    s.value = o.value;
                if (o.included !== undefined)
                    s.included = o.included;
            }
        }
        if (o.op === "add_point") {
            if (d.solution && d.solution.kind !== "points")
                throw Error("Remove the continuous set before adding points.");
            d.solution ??= { kind: "points", id: "points", points: [] };
            if (d.solution.kind === "points")
                d.solution.points.push(o.point);
        }
        if (o.op === "set_point" || o.op === "remove_point") {
            const s = d.solution;
            if (s?.kind !== "points" || !s.points.some(p => p.id === o.id))
                throw Error("Point not found.");
            if (o.op === "remove_point")
                { s.points = s.points.filter(p => p.id !== o.id); if(s.intervals) s.intervals=s.intervals.filter(line=>line.from!==o.id&&line.to!==o.id); if(s.rays) { s.rays=s.rays.filter(ray=>ray.from!==o.id); if(!s.rays.length) delete s.rays; } }
            else {
                const point=s.points.find(p => p.id === o.id)!;
                if(o.value!==undefined) point.value=o.value;
                if(o.included!==undefined) point.included=o.included;
            }
        }
        if(o.op==="connect_points") {
            if(d.solution?.kind!=="points") throw Error("Add points before joining them.");
            d.solution.intervals=[...(d.solution.intervals??[]),o.interval];
        }
        if(o.op==="add_point_ray") {
            if(d.solution?.kind!=="points") throw Error("Add points before drawing a ray from one.");
            d.solution.rays=[...(d.solution.rays??[]),o.ray];
        }
        if(o.op==="remove_point_ray") {
            if(d.solution?.kind!=="points" || !d.solution.rays?.some(ray=>ray.id===o.id)) throw Error("Ray not found.");
            d.solution.rays=d.solution.rays.filter(ray=>ray.id!==o.id);
            if(!d.solution.rays.length) delete d.solution.rays;
        }
        if(o.op==="remove_interval") {
            if(d.solution?.kind!=="points" || !d.solution.intervals?.some(line=>line.id===o.id)) throw Error("Interval not found.");
            d.solution.intervals=d.solution.intervals.filter(line=>line.id!==o.id);
        }
        if (o.op === "set_tick_label")
            d.teaching.labels[labelKey(o.value)] = o.state;
        if (o.op === "set_presentation")
            d.teaching = { ...d.teaching, ...o.teaching };
        if (o.op === "set_print") {
            if (o.widthCm !== undefined) d.widthCm = o.widthCm;
            if (o.lines === "bold") d.lines = "bold";
            else if (o.lines === "normal") delete d.lines;
        }
        if (o.op === "set_words") {
            if (o.words?.length) d.words = o.words;
            else delete d.words;
        }
        if (o.op === "set_shade") {
            if (o.shade) d.shade = o.shade;
            else delete d.shade;
        }
        if (o.op === "set_secondary") {
            if (o.secondary) d.secondary = o.secondary;
            else delete d.secondary;
        }
        if (o.op === "set_secondary_label") {
            if (!d.secondary) throw Error("Add a second scale first.");
            d.secondary.labels[labelKey(o.value)] = o.state;
        }
    }
    return validate(next);
}
export async function revise(raw: unknown) { const v = revisionSchema.parse(raw); if (await hash(v.envelope) !== v.baseHash)
    throw Error("stale_hash: The baseHash does not match this definition. Use the last returned envelope and hash."); return apply(v.envelope, v.operations); }
export const warnings = (e: Envelope) => e.document.solution?.kind === "ray" && e.document.solution.intentional ? ["This drawing intentionally disagrees with the completed ray for an error-spotting task."] : [];
export const describe = (e: Envelope) => `Number line from ${e.document.axis.minimum} to ${e.document.axis.maximum}; step ${e.document.axis.step}; ${e.document.teaching.solutionVisible ? (e.document.solution?.kind ?? "blank") : "solution hidden"}${e.document.markers ? `; ${e.document.markers.length} arrow marker${e.document.markers.length > 1 ? "s" : ""}` : ""}${e.document.jumps ? `; ${e.document.jumps.length} jump${e.document.jumps.length > 1 ? "s" : ""}` : ""}${e.document.axis.ends === "plain" ? "; plain ends" : ""}${e.document.shade ? `; bar shaded from ${e.document.shade.from} to ${e.document.shade.to}` : ""}${e.document.words ? `; words ${e.document.words.map(w => w.text).join(", ")}` : ""}.`;
export function printFacts(d: LineDocument) { return { recommendedScale: 1 as const, preserveAspectRatio: true as const, referenceFeatures: { textSizesPt: ticks(d).some(v => labelled(d, v) && d.teaching.labels[labelKey(v)] !== "hidden") || d.axis.variable || d.markers?.some(k => k.label) || d.jumps?.some(j => j.label && j.state !== "hidden") || d.words || d.teaching.prompt || d.teaching.answerVisible ? [11] : [], gridPitchMm: [], answerLineLengthsMm: [...(d.teaching.responseLines ? [d.widthCm * 10 - 14] : []), ...[...tickLabelWidths(d)].filter(([v]) => d.teaching.labels[labelKey(v)] === "answer-line").map(([, w]) => Math.round(w * 10) / 10), ...(d.jumps?.some(j => j.state === "answer-line") || Object.values(d.secondary?.labels ?? {}).includes("answer-line") ? [5] : [])], tableRowHeightsMm: [] } }; }
export function displayNumber(d: LineDocument, s: string) {
    if (d.axis.numberFormat === "fraction")
        return fractionString(parseNumber(s));
    // Mixed: 3/2 prints as 1 and a stacked half; whole numbers and proper fractions as "fraction".
    if (d.axis.numberFormat === "mixed")
        return mixedString(parseNumber(s));
    const q = parseNumber(s);
    let divisor = q.d;
    while (divisor % 2n === 0n)
        divisor /= 2n;
    while (divisor % 5n === 0n)
        divisor /= 5n;
    if (divisor !== 1n)
        return fractionString(q);
    let text = String(Number((Number(q.n) / Number(q.d)).toFixed(6)));
    const places = d.axis.labelDecimals ?? 0;
    if (places) {
        const [whole, part = ""] = text.split(".");
        if (part.length < places)
            text = `${whole}.${part.padEnd(places, "0")}`;
    }
    if (d.axis.groupThousands)
        text = groupThousands(text);
    return text;
}
/** A no-break space between thousands in a whole part of five or more digits: 40000 → 40 000, 12345.6 → 12 345.6. */
function groupThousands(text: string) {
    const [, sign, whole, rest] = /^(-?)(\d+)(.*)$/.exec(text) ?? [];
    if (whole === undefined || whole.length < 5)
        return text;
    return sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + rest;
}
function esc(s: string) { return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"); }
/** Fraction parts print at 11 pt, the same size as whole numbers (Tim, 23 Nov 2026: no type below 11 pt on a number line). */
const PART = FONT;
/** The gap between a mixed number's whole part and its stacked fraction (mm). */
const MIXED_GAP = .6;
/** Arrow labels print a typed hyphen as a true minus sign. */
const markerLabelText = (label: string) => label.replaceAll("-", "−");
// A negative fraction prints an 11 pt minus 0.3 mm left of its bar; count it on both sides so the label stays centred in the checks.
const markerLabelWidth = (label: string) => isFractionLabel(label) ? numberWidth(label.replace("−", "-").replace(/^-/, "")) + 1 + (/^[−-]/.test(label) ? 2 * (textWidth("−", FONT) + .3) : 0) : textWidth(markerLabelText(label), FONT);
const wordWidth = (text: string) => textWidth(text, FONT);
/** Centre of a word under the line: under its value, moved inwards only as far as needed to stay 1 mm inside the drawing. */
export function wordX(d: LineDocument, w: { value: string; text: string }) {
    const x = position(d, w.value), half = wordWidth(w.text) / 2, width = d.widthCm * 10;
    return Math.min(Math.max(x, half + 1), width - half - 1);
}
/** Centre of an arrow's label: over the arrow, moved inwards only as far as needed to stay 1 mm inside the drawing. */
export function markerLabelX(d: LineDocument, k: { value: string; label?: string }) {
    const x = position(d, k.value), half = k.label ? markerLabelWidth(k.label) / 2 : 0, width = d.widthCm * 10;
    return Math.min(Math.max(x, half + 1), width - half - 1);
}
function numberWidth(s: string): number { if (s.includes(" ")) {
    const [whole, frac] = s.split(" ");
    return textWidth(whole.replace("-", "−"), FONT) + MIXED_GAP + numberWidth(frac);
} return s.includes("/") ? Math.max(...s.split("/").map(v => textWidth(v.replace("-", "−"), PART))) : textWidth(s.replace("-", "−"), FONT); }
function numberSvg(s: string, x: number, y: number): string { if (s.includes(" ")) {
    // A mixed number: the whole number at full size beside a stacked fraction, centred as one.
    const [whole, frac] = s.split(" "), left = x - numberWidth(s) / 2, wholeW = textWidth(whole.replace("-", "−"), FONT);
    // The whole number sits level with the fraction bar, as a mixed number is printed.
    return `<text x="${left}" y="${y + 1.1}">${esc(whole.replace("-", "−"))}</text>` + numberSvg(frac, left + wholeW + MIXED_GAP + numberWidth(frac) / 2, y);
} if (!s.includes("/"))
    return `<text x="${x}" y="${y}" text-anchor="middle">${esc(s.replace("-", "−"))}</text>`; const [top, b] = s.split("/"), negative = top.startsWith("-"), n = negative ? top.slice(1) : top, w = numberWidth(n + "/" + b) + 1;
    // A negative fraction prints its minus sign before the bar, as exam papers do: −½, not a minus in the numerator.
    const sign = negative ? `<text x="${x - w / 2 - .3}" y="${y + .85}" text-anchor="end">−</text>` : "";
    return `${sign}<g font-size="${PART}"><text x="${x}" y="${y - 1.3}" text-anchor="middle">${n}</text><path d="M${x - w / 2} ${y - .2}h${w}"/><text x="${x}" y="${y + 3.8}" text-anchor="middle">${b}</text></g>`; }
/** Saved answers revealed on an answers copy print in the house answer colour. */
export const NUMBER_LINE_ANSWER_COLOUR = "#cc0000";
/** What an answers copy reveals: answer-line tick values, a hidden solution and a hidden saved answer. Hidden tick labels stay hidden. */
export function revealedAnswers(e: Envelope) {
    const t = e.document.teaching;
    return {
        ticks: ticks(e.document).filter(v => labelled(e.document, v) && t.labels[labelKey(v)] === "answer-line").map(labelKey),
        secondary: secondaryTicks(e.document).filter((v, i) => labelled(e.document, ticks(e.document)[i]) && e.document.secondary!.labels[v] === "answer-line"),
        solution: !t.solutionVisible && !!e.document.solution,
        answer: !t.answerVisible && !!t.answer.trim(),
        jumps: (e.document.jumps ?? []).filter(j => j.state === "answer-line" && !!j.label).map(j => j.id),
    };
}
/** The answers copy: answer-line ticks print their value, a hidden solution and saved answer show. Nothing is calculated. */
export function forView(e: Envelope, view: "pupil" | "answer"): Envelope {
    if (view === "pupil") return e;
    const n = structuredClone(validate(e)), t = n.document.teaching;
    const shown = revealedAnswers(e);
    for (const key of shown.ticks) t.labels[key] = "value";
    for (const key of shown.secondary) n.document.secondary!.labels[key] = "value";
    for (const j of n.document.jumps ?? []) if (shown.jumps.includes(j.id)) delete j.state;
    if (n.document.solution) t.solutionVisible = true;
    if (t.answer.trim()) t.answerVisible = true;
    return validate(n);
}
export function renderSvg(e: Envelope, showAnswers = false) {
    const revealed = showAnswers ? revealedAnswers(validate(e)) : { ticks: [] as string[], secondary: [] as string[], solution: false, answer: false, jumps: [] as string[] };
    const d = validate(showAnswers ? forView(e, "answer") : e).document, m = metrics(d), r = 1.3;
    const ink = (svg: string, on: boolean) => on ? `<g fill="${NUMBER_LINE_ANSWER_COLOUR}" stroke="${NUMBER_LINE_ANSWER_COLOUR}">${svg.replaceAll("#111", NUMBER_LINE_ANSWER_COLOUR)}</g>` : svg;
    let art = "";
    const circle = (v: string, filled: boolean) => `<circle data-value="${v}" cx="${position(d, v)}" cy="${m.solutionY}" r="${r}" fill="${filled ? "#111" : "white"}" stroke="#111"/>`;
    const arrow = (x: number, y: number, dir: number) => `<path d="M${x} ${y}l${-dir * 2.5} -1.1v2.2Z" fill="#111" stroke="none"/>`;
    if (d.teaching.prompt)
        art += `<text x="7" y="6">${esc(d.teaching.prompt)}</text>`;
    const bar = d.secondary?.style === "bar" || !!d.shade;
    if (d.shade)
        art += `<rect data-shade="" x="${position(d, d.shade.from)}" y="${m.barTop}" width="${position(d, d.shade.to) - position(d, d.shade.from)}" height="${BAR_HEIGHT}" fill="#bfbfbf" stroke="none"/>`;
    // A percentage bar is a closed rectangle from the first tick to the last; a line keeps its arrow.
    const plain = d.axis.ends === "plain";
    art += bar ? `<rect data-bar="" x="${m.left}" y="${m.barTop}" width="${m.right - m.left}" height="${BAR_HEIGHT}" fill="none"/>` : plain ? `<path data-ends="plain" d="M${m.left} ${m.axisY}H${m.right}"/>` : `<path d="M${m.left - 3} ${m.axisY}H${m.right + 4}"/>${arrow(m.right + 4, m.axisY, 1)}`;
    if (d.axis.variable)
        art += `<text x="${m.right + 6}" y="${m.axisY + (d.axis.variableBelow ? 6 : 1.2)}" font-style="italic">${d.axis.variable}</text>`;
    const tickWidths = tickLabelWidths(d);
    for (const v of ticks(d)) {
        const x = position(d, v), end = plain && (v === ticks(d)[0] || v === ticks(d).at(-1));
        // Minor ticks (U92): labelled ticks cross the axis, the others are short, as on exam scales.
        // A plain-ended scale closes each end with a tick that crosses the line, as exam probability scales do.
        const above = d.axis.ticksAbove && !bar && !d.secondary;
        art += above ? (end ? `<path d="M${x} ${m.axisY - 3.5}v3.5"/>` : !d.axis.minorTicks || labelled(d, v) ? `<path d="M${x} ${m.axisY - (d.axis.minorTicks ? 3.5 : 2)}V${m.axisY}"/>` : `<path d="M${x} ${m.axisY - 1.2}V${m.axisY}"/>`) : end && !bar && !d.secondary ? `<path d="M${x} ${m.axisY - 1.5}v3.5"/>` : bar ? `<path d="M${x} ${m.barTop}V${m.axisY + 2}"/>` : d.secondary ? `<path d="M${x} ${m.axisY - 2}V${m.axisY + 2}"/>` : !d.axis.minorTicks ? `<path d="M${x} ${m.axisY}v2"/>` : labelled(d, v) ? `<path d="M${x} ${m.axisY - 1.5}v3.5"/>` : `<path d="M${x} ${m.axisY}v1.2"/>`;
        if (!labelled(d, v))
            continue;
        const state = d.teaching.labels[labelKey(v)] ?? "value";
        if (state === "value")
            art += ink(numberSvg(displayNumber(d, v), x, m.axisY + 6), revealed.ticks.includes(labelKey(v)));
        if (state === "answer-line")
            { const w = tickWidths.get(v) ?? 5; art += `<path d="M${x - w / 2} ${m.axisY + 6}h${w}" stroke-dasharray=".4 .7"/>`; }
    }
    for (const k of d.markers ?? []) {
        const x = position(d, k.value);
        if (k.style === "cross") {
            // A × on the line, its label just above it.
            const c = 1.1, label = k.label ? isFractionLabel(k.label) ? numberSvg(k.label.replace("−", "-"), markerLabelX(d, k), m.axisY - 6.4) : `<text x="${markerLabelX(d, k)}" y="${m.axisY - 2.4}" text-anchor="middle">${esc(markerLabelText(k.label))}</text>` : "";
            art += `<g data-marker="${esc(k.id)}" data-style="cross"><path d="M${x - c} ${m.axisY - c}l${2 * c} ${2 * c}M${x - c} ${m.axisY + c}l${2 * c} ${-2 * c}" stroke-width=".3"/>${label}</g>`;
            continue;
        }
        art += `<g data-marker="${esc(k.id)}"><path d="M${x} ${m.axisY - 8.4}V${m.axisY - 2.6}"/><path d="M${x} ${m.axisY - .5}l-1.1 -2.5h2.2Z" fill="#111" stroke="none"/>${k.label ? isFractionLabel(k.label) ? numberSvg(k.label.replace("−", "-"), markerLabelX(d, k), m.axisY - 12.8) : `<text x="${markerLabelX(d, k)}" y="${m.axisY - 9.6}" text-anchor="middle">${esc(markerLabelText(k.label))}</text>` : ""}</g>`;
    }
    for (const j of d.jumps ?? []) {
        const s = jumpSpan(d, j), h = hopHeight(s.x2 - s.x1), mid = (s.x1 + s.x2) / 2, top = m.axisY - 2 * h, end = m.axisY - .4;
        // The tangent at the landing end points from the curve's control point; the arrowhead follows it.
        const dx = s.x2 - mid, dy = end - top, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, a = 1.9, b = .8;
        const head = `M${s.x2} ${end}L${s.x2 - ux * a - uy * b} ${end - uy * a + ux * b}L${s.x2 - ux * a + uy * b} ${end - uy * a - ux * b}Z`;
        let label = "";
        const y = m.axisY - h - 1.6;
        if (j.label && !j.state) label = ink(`<text x="${mid}" y="${y}" text-anchor="middle">${esc(jumpLabelText(j.label))}</text>`, revealed.jumps.includes(j.id));
        if (j.state === "answer-line") label = `<path d="M${mid - 4} ${y}h8" stroke-dasharray=".4 .7"/>`;
        art += `<g data-jump="${esc(j.id)}"><path d="M${s.x1} ${m.axisY - .4}Q${mid} ${top} ${s.x2} ${end}" fill="none"/><path d="${head}" fill="#111" stroke="none"/>${label}</g>`;
    }
    for (const w of d.words ?? []) {
        art += `<text data-word="" x="${wordX(d, w)}" y="${m.wordY}" text-anchor="middle">${esc(w.text)}</text>`;
    }
    if (d.secondary) {
        const sec = d.secondary, y = m.barTop - (secondaryTicks(d).some(v => secondaryText(d, v).includes("/")) ? (bar ? 4.6 : 6.5) : 3.2);
        secondaryTicks(d).forEach((v, i) => {
            if (!labelled(d, ticks(d)[i])) return;
            const x = position(d, ticks(d)[i]), state = sec.labels[v] ?? "value";
            if (state === "value") art += ink(numberSvg(secondaryText(d, v), x, y), revealed.secondary.includes(v));
            if (state === "answer-line") art += `<path d="M${x - 2.5} ${y}h5" stroke-dasharray=".4 .7"/>`;
        });
    }
    const s = d.solution, before = art;
    if (d.teaching.solutionVisible && s) {
        if (s.kind === "interval")
            art += `<path d="M${position(d, s.lower) + r} ${m.solutionY}H${position(d, s.upper) - r}"/>${circle(s.lower, s.lowerIncluded)}${circle(s.upper, s.upperIncluded)}`;
        if (s.kind === "ray") {
            const dir = s.direction === "left" ? -1 : 1, end = s.stop !== null ? position(d, s.stop) : s.direction === "left" ? m.left - 3 : m.right + 4;
            art += `<path d="M${position(d, s.value) + dir * r} ${m.solutionY}H${end}"/>${circle(s.value, s.included)}`;
            if (s.stop === null)
                art += arrow(end, m.solutionY, dir);
        }
        if (s.kind === "points") {
            for(const line of s.intervals??[]) {
                const a=position(d,s.points.find(p=>p.id===line.from)!.value),b=position(d,s.points.find(p=>p.id===line.to)!.value);
                art+=`<path data-interval="${line.id}" d="M${Math.min(a,b)+r} ${m.solutionY}H${Math.max(a,b)-r}"/>`;
            }
            for (const ray of s.rays ?? []) {
                const dir = ray.direction === "left" ? -1 : 1, end = dir < 0 ? m.left - 3 : m.right + 4;
                art += `<path data-ray="${ray.id}" d="M${position(d, s.points.find(p => p.id === ray.from)!.value) + dir * r} ${m.solutionY}H${end}"/>${arrow(end, m.solutionY, dir)}`;
            }
            art += s.points.map(p => circle(p.value, p.included!==false)).join("");
        }
    }
    if (revealed.solution) art = before + ink(art.slice(before.length), true);
    if (d.teaching.answerVisible && d.teaching.answer)
        art += ink(`<text x="7" y="${m.answerY}">${esc(d.teaching.answer)}</text>`, revealed.answer);
    for (let i = 0; i < d.teaching.responseLines; i++)
        art += `<path d="M7 ${m.answerY + (d.teaching.answerVisible && d.teaching.answer ? 8 : 0) + i * 8}H${m.width - 7}" stroke-dasharray=".4 .8"/>`;
    return boldLines(`<svg xmlns="http://www.w3.org/2000/svg" width="${m.widthCm}cm" height="${m.heightCm}cm" viewBox="0 0 ${m.width} ${m.height}" role="img" aria-label="${esc(describe(e))}"><style>text{stroke:none}</style><rect width="${m.width}" height="${m.height}" fill="white"/><g fill="#111" stroke="#111" stroke-width=".2" font-family="STIX Two Text" font-size="${FONT}">${art}</g></svg>`, d.lines);
}
