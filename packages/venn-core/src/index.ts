import { aboutShape } from "../../envelope-core/src/about";
import { z } from "zod";
import { MIN_TEXT_PT, LINE_WEIGHTS, boldLines } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";
import { parseNumber } from "../../ratio-table-core/src/numbers";
import { withFields } from "../../envelope-core/src/errors";
import { OBJECTS, OBJECT_MM, TONES, objectSvg } from "../../early-number-core/src/pictures";

/** The drawing rules version this core writes and reads: the one source for schemas, guides and the connector (M19). */
export const RENDERER_VERSION = "venn-2" as const;

/** "omit" (Leave out, 22 Nov 2026) keeps the content but prints it in neither copy. */
export const visibility = ["show", "hidden", "line", "omit"] as const;
export const kinds = [
  "empty",
  "members",
  "frequency",
  "number",
  "algebra",
  "text",
] as const;
export const labelSchema = z
  .object({ text: z.string().max(24), visibility: z.enum(visibility) })
  .strict();
export const regionSchema = z
  .object({
    kind: z.enum(kinds),
    text: z.string().max(660),
    visibility: z.enum(visibility),
    shade: z.enum(["none", "grey", "hatch"]),
  })
  .strict();
/**
 * Sorting with pictures (tooling map item 7, Tim's go 18 Dec 2026; ELC7.01, Entry 1 spec 17.1 and Entry 2 17.3):
 * the early number tool's objects in the loops instead of numbers. Each picture belongs to one region (`mask`).
 * "region" draws it there on both copies; "sort" leaves it in a row under the diagram for pupils to sort, and
 * the answers copy also draws it in its region, ringed in the answer colour. Nothing is ever sorted for the teacher.
 */
export const PICTURE_PLACES = ["region", "sort"] as const;
export const PICTURE_TONES = ["dark", "light"] as const;
export const MAX_PICTURES = 20;
export const pictureSchema = z
  .object({
    object: z.enum(OBJECTS),
    tone: z.enum(PICTURE_TONES),
    mask: z.number().int().min(0).max(7),
    place: z.enum(PICTURE_PLACES),
    /** A short word or number printed under the picture, such as 7 or red. */
    label: z.string().max(6).optional(),
  })
  .strict();
export type Picture = z.infer<typeof pictureSchema>;
export const arrangements = [
  "overlap",
  "separate",
  "b-inside-a",
  "a-inside-b",
] as const;
export type Arrangement = (typeof arrangements)[number];
/** Places for the region outside every set, inside the universal set's box. */
export const OUTSIDE_PLACES = ["bottom", "bottom-left", "bottom-right", "top-right", "left", "right"] as const;
export type OutsidePlace = (typeof OUTSIDE_PLACES)[number];
export const envelopeSchema = z
  .object({
    tool: z.literal("venn"),
    schemaVersion: z.literal(2),
    rendererVersion: z.literal(RENDERER_VERSION),
    document: z
      .object({
        sets: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        shape: z.enum(["circles", "ovals"]),
        labels: z.array(labelSchema).length(4),
        regions: z.array(regionSchema).length(8),
        definitions: z.array(z.string().max(120)).length(4),
        showDefinitions: z.boolean(),
        widthCm: z.number().min(8).max(16),
        fontPt: z.number().min(MIN_TEXT_PT).max(14),
        lines: z.enum(LINE_WEIGHTS).optional(),
        arrangement: z.enum(arrangements),
        caption: z.enum(["off", "relationship", "line"]),
        /** Optional, so files saved before pictures (18 Dec 2026) open unchanged. */
        pictures: z.array(pictureSchema).max(MAX_PICTURES).optional(),
        /** Grey (dark grey and white, for photocopying; the default) or colour (dark blue and amber). */
        pictureColours: z.enum(["grey", "colour"]).optional(),
        /** The universal set's box shape, width ÷ height (1 to 2.5). The loops keep their size and sit in the
         * middle; a box too short for them is made just tall enough. Absent means the standard box. */
        boxAspect: z.number().min(1).max(2.5).optional(),
        /** Where the number (or members) outside every set sits in the box. Absent means the standard place,
         * under the loops. */
        outsidePlace: z.enum(OUTSIDE_PLACES).optional(),
        /** Three sets only: "bottom" prints C's label centred under its loop. Absent means beside it. */
        thirdLabel: z.enum(["side", "bottom"]).optional(),
        /** Where each set's label (A, B, C) sits on its loop, in degrees anticlockwise from the right; null keeps
         * the standard place. Absent means every label in its standard place. */
        labelAngles: z.array(z.number().min(0).max(360).nullable()).length(3).optional(),
        /** "spread" prints a members region's items spaced out without commas, as some papers do. Absent means commas. */
        memberStyle: z.literal("spread").optional(),
      })
      .strict(),
    ...aboutShape,
  })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type Region = Envelope["document"]["regions"][number];
export type Label = Envelope["document"]["labels"][number];
export const emptyRegion = (): Region => ({
  kind: "empty",
  text: "",
  visibility: "show",
  shade: "none",
});
export function create(sets: 1 | 2 | 3 = 2): Envelope {
  return {
    tool: "venn",
    schemaVersion: 2,
    rendererVersion: RENDERER_VERSION,
    document: {
      sets,
      shape: "circles",
      labels: ["ξ", "A", "B", "C"].map((text) => ({
        text,
        visibility: "show",
      })),
      regions: Array.from({ length: 8 }, emptyRegion),
      definitions: ["", "", "", ""],
      showDefinitions: false,
      widthCm: 12,
      fontPt: 11,
      arrangement: "overlap",
      caption: "off",
    },
  };
}
export function arrangement(e: Envelope): Arrangement {
  return e.document.arrangement;
}
export function activeMasks(e: Envelope): number[] {
  if (e.document.sets === 1) return [0, 1];
  if (e.document.sets === 3) return [0, 1, 2, 3, 4, 5, 6, 7];
  if (arrangement(e) === "separate") return [0, 1, 2];
  if (arrangement(e) === "b-inside-a") return [0, 1, 3];
  if (arrangement(e) === "a-inside-b") return [0, 2, 3];
  return [0, 1, 2, 3];
}
export function hasRegionData(r: Region) {
  return (
    !!r.text ||
    r.kind !== "empty" ||
    r.visibility !== "show" ||
    r.shade !== "none"
  );
}
export function changeArrangement(e: Envelope, value: Arrangement) {
  const n = structuredClone(e);
  n.document.arrangement = value;
  if (value === "overlap") n.document.caption = "off";
  const active = activeMasks(n);
  n.document.regions = n.document.regions.map((r, i) =>
    active.includes(i) ? r : emptyRegion(),
  );
  keepPictures(n, (p) => active.includes(p.mask));
  return validate(n);
}
/** Keeps the pictures `keep` allows; an empty list is dropped, so the saved file reads as before pictures. */
function keepPictures(e: Envelope, keep: (p: Picture) => boolean) {
  const kept = (e.document.pictures ?? []).filter(keep);
  if (kept.length) e.document.pictures = kept;
  else {
    delete e.document.pictures;
    delete e.document.pictureColours;
  }
}
/** Pictures a layout change would remove: the editor and the connector ask before losing them. */
export function lostPictures(before: Envelope, after: Envelope) {
  return (before.document.pictures?.length ?? 0) - (after.document.pictures?.length ?? 0);
}
/** A view is temporary presentation; never save this copy over the pupil document. */
/**
 * The answer view shows every saved region and label. With `mark`, the ones shown only because they
 * were saved hidden print in the house answer colour (worksheet answers copies and outputView answer).
 */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = structuredClone(e);
  n.document.regions.forEach((r) => {
    if (r.kind !== "empty" && r.text.trim() && r.visibility !== "omit") {
      if (mark && r.visibility !== "show") REVEALED.add(r);
      r.visibility = "show";
    }
  });
  n.document.pictures?.forEach((p) => {
    if (p.place === "sort") SORTED.add(p);
  });
  n.document.labels.forEach((l) => {
    if (l.text.trim() && l.visibility !== "omit") {
      if (mark && l.visibility !== "show") REVEALED.add(l);
      l.visibility = "show";
    }
  });
  return n;
}
/** Regions and labels an answer view shows only because they were saved hidden or as answer lines. */
const REVEALED = new WeakSet<object>();
/** Pictures for pupils to sort that an answer view also draws in their regions. */
const SORTED = new WeakSet<Picture>();
/** The house answer colour, as on graphs, ratio tables, trees and worksheet answer lines. */
export const VENN_ANSWER_COLOUR = "#cc0000";
const inkAnswer = (svg: string, item: object) =>
  REVEALED.has(item) ? svg.replace(/(fill|stroke)="black"/g, `$1="${VENN_ANSWER_COLOUR}"`) : svg;
export function relationship(e: Envelope) {
  // A label that is a pupil space or left out never prints its name here either: the set's letter stands in.
  const name = (i: 1 | 2) => {
    const l = e.document.labels[i];
    return l.visibility === "show" && l.text ? l.text : "AB"[i - 1];
  };
  const a = name(1),
    b = name(2);
  if (e.document.sets !== 2) return "";
  if (arrangement(e) === "separate") return `${a} ∩ ${b} = ∅`;
  if (arrangement(e) === "b-inside-a") return `${b} ⊆ ${a}`;
  if (arrangement(e) === "a-inside-b") return `${a} ⊆ ${b}`;
  return "";
}
export function members(text: string) {
  return text
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path ?? [];
    if (path.includes("labels"))
      throw withFields(Error(
        "Use set labels of at most 24 characters and a supported pupil display choice.",
      ), parsed.error);
    if (path.includes("definitions"))
      throw withFields(Error("Use definition lines of at most 120 characters."), parsed.error);
    if (path.includes("widthCm"))
      throw withFields(Error("Choose a print width from 8 to 16 cm."), parsed.error);
    if (path.includes("fontPt"))
      throw withFields(Error("Choose a text size from 10 to 14 pt."), parsed.error);
    if (path.includes("pictures"))
      throw withFields(Error(
        `Use at most ${MAX_PICTURES} pictures, each an early number object (a counter, cube, star, ball, pencil, apple, cup, tree, car or person), dark or light, with a label of at most 6 characters.`,
      ), parsed.error);
    if (path.includes("regions"))
      throw withFields(Error(
        "A region has unsupported content or display settings. Keep member lists within 660 characters.",
      ), parsed.error);
    throw withFields(Error(
      "This is not a supported Venn diagram file (versions 1 and 2 are supported).",
    ), parsed.error);
  }
  const e = parsed.data;
  for (const value of [
    ...e.document.labels.map((l) => l.text),
    ...e.document.definitions,
  ]) {
    if ([...value].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127))
      throw Error("Use one ordinary text line for each label or definition.");
  }
  let count = 0;
  for (const r of e.document.regions) {
    if (!["members", "empty"].includes(r.kind) && r.text.length > 32)
      throw Error("Use at most 32 characters per region label.");
    if (
      [...r.text].some(
        (c) =>
          (c.charCodeAt(0) < 32 && ![9, 10, 13].includes(c.charCodeAt(0))) ||
          c === "<" ||
          c === ">",
      )
    )
      throw Error(
        "Use ordinary text and mathematical symbols, without markup.",
      );
    if (r.kind === "members") {
      const tokens = members(r.text);
      count += tokens.length;
      if (tokens.length > 20 || tokens.some((x) => x.length > 32))
        throw Error(
          "Use at most 20 members per region and 32 characters per member.",
        );
      for (const token of tokens) if (token.includes("/")) parseNumber(token);
    }
    if (["frequency", "number"].includes(r.kind) && r.text.trim())
      parseNumber(r.text);
    if (
      r.kind === "algebra" &&
      r.text.trim() &&
      !/^[\d a-zA-Z+−\-().×²³]+$/.test(r.text)
    )
      throw Error("Use a simple algebraic label such as 3x + 2 or x - 1.");
  }
  if (count > 40) throw Error("Use at most 40 members across the diagram.");
  for (const p of e.document.pictures ?? []) {
    if (!activeMasks(e).includes(p.mask))
      throw Error("A picture belongs to a region this layout does not have. Choose one of the diagram's regions.");
    if (e.document.regions[p.mask].text.trim())
      throw Error(`${regionName(p.mask, e)} has pictures, so it cannot also hold text. Clear its text or move the pictures.`);
    if (p.label !== undefined && [...p.label].some((c) => c.charCodeAt(0) < 32 || c === "<" || c === ">"))
      throw Error("Use ordinary text for a picture label, without markup.");
  }
  if (e.document.thirdLabel && e.document.sets !== 3)
    throw Error("Place the third set's label only on a three-set diagram.");
  if (e.document.labelAngles?.some((a, i) => a !== null && i >= e.document.sets))
    throw Error("Give a label angle only for the diagram's own sets (null for the others).");
  if (e.document.sets === 2 && e.document.regions.slice(4).some(hasRegionData))
    throw Error("A two-set document cannot contain third-set region data.");
  {
    if (e.document.sets !== 2 && e.document.arrangement !== "overlap")
      throw Error("Choose an arrangement only for two sets.");
    if (
      e.document.regions.some(
        (r, i) => !activeMasks(e).includes(i) && hasRegionData(r),
      )
    )
      throw Error("This layout cannot contain data in an impossible region.");
    if (e.document.caption !== "off" && !relationship(e))
      throw Error("Relationship captions need separate or nested sets.");
  }
  return e;
}
export const canonical = (e: Envelope) => JSON.stringify(validate(e));
export function parseFile(text: string) {
  if (text.length > 40000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}
export function regionName(mask: number, e: Envelope) {
  const names = e.document.labels
    .slice(1, e.document.sets + 1)
    .map((x, i) => x.text || ["A", "B", "C"][i]);
  const inside = names.filter((_, i) => mask & (1 << i)),
    outside = names.filter((_, i) => !(mask & (1 << i)));
  return mask === 0
    ? "Outside all sets"
    : `${inside.join(" and ")}${outside.length ? `, outside ${outside.join(" and ")}` : ""}`;
}
export function changeSets(e: Envelope, sets: 1 | 2 | 3) {
  const n = structuredClone(e);
  n.document.sets = sets;
  if (sets !== 3) delete n.document.thirdLabel;
  if (n.document.labelAngles) {
    const kept = n.document.labelAngles.map((a, i) => (i < sets ? a : null));
    if (kept.some((a) => a !== null)) n.document.labelAngles = kept;
    else delete n.document.labelAngles;
  }
  n.document.arrangement = "overlap";
  n.document.caption = "off";
  if (e.document.sets === 1 || sets === 1)
    n.document.regions = Array.from({ length: 8 }, emptyRegion);
  else if (sets === 2)
    n.document.regions.splice(4, 4, ...Array.from({ length: 4 }, emptyRegion));
  // One set and two or three sets number their regions differently: no picture keeps its meaning.
  keepPictures(n, (p) => e.document.sets !== 1 && sets !== 1 && p.mask < 1 << sets);
  return validate(n);
}
export function hasThirdData(e: Envelope) {
  return e.document.regions
    .slice(4)
    .some(
      (r) =>
        r.kind !== "empty" ||
        r.text ||
        r.visibility !== "show" ||
        r.shade !== "none",
    );
}

/** A bounded set-algebra parser; identifiers are stable A/B/C IDs, never labels. */
export function expressionMasks(
  input: string,
  sets: 1 | 2 | 3,
  allowed?: number[],
): number[] {
  if (input.length > 120)
    throw Error("Keep the shading expression within 120 characters.");
  const source = input
    .replaceAll("∪", "|")
    .replaceAll("∩", "&")
    .replaceAll("′", "'")
    .replaceAll("’", "'")
    .replace(/\s/g, "")
    .toUpperCase();
  let at = 0;
  type Predicate = (mask: number) => boolean;
  const atom = (): Predicate => {
    let result: Predicate;
    if (source[at] === "(") {
      at++;
      result = union();
      if (source[at++] !== ")")
        throw Error("Close each bracket in the shading expression.");
    } else {
      const id = source[at++];
      const index = "ABC".indexOf(id ?? "");
      if (!id || index < 0 || index >= sets)
        throw Error(
          `Choose a set ID from ${sets === 1 ? "A" : sets === 2 ? "A or B" : "A, B or C"}.`,
        );
      result = (mask) => !!(mask & (1 << index));
    }
    while (source[at] === "'") {
      at++;
      const prev = result;
      result = (mask) => !prev(mask);
    }
    return result;
  };
  const intersection = (): Predicate => {
    let result = atom();
    while (source[at] === "&") {
      at++;
      const left = result,
        right = atom();
      result = (m) => left(m) && right(m);
    }
    return result;
  };
  const union = (): Predicate => {
    let result = intersection();
    while (source[at] === "|") {
      at++;
      const left = result,
        right = intersection();
      result = (m) => left(m) || right(m);
    }
    return result;
  };
  const predicate = union();
  if (at !== source.length)
    throw Error(
      "Use set IDs, ∪, ∩, complement ' and brackets, for example (A ∪ B)'.",
    );
  return (allowed ?? Array.from({ length: 1 << sets }, (_, i) => i)).filter(
    predicate,
  );
}
/**
 * A printed definition line as on an exam paper: "ξ = {1, 2, 3, ..., 20}", "A = {multiples of 3}" (STA-03, 22 Dec 2026).
 * The set's name is its printed label (its letter when the label is blank, a pupil space or left out). A definition
 * that already has its own "=" (such as "A = {2, 4}" or "n(ξ) = 50") prints as typed, so nothing is doubled; braces
 * are added unless the teacher typed them.
 */
export function definitionLine(e: Envelope, index: number): string {
  const text = e.document.definitions[index]?.trim() ?? "";
  if (!text || text.includes("=")) return text;
  const label = e.document.labels[index];
  const name = label?.visibility === "show" && label.text.trim() ? label.text.trim() : ["ξ", "A", "B", "C"][index];
  return `${name} = ${text.startsWith("{") ? text : `{${text}}`}`;
}
export function warnings(e: Envelope) {
  const result: string[] = [],
    seen = new Set<string>();
  for (const r of activeMasks(e).map((mask) => e.document.regions[mask])) {
    if (r.kind === "frequency" && r.text.trim()) {
      const value = parseNumber(r.text);
      if (value.n < 0 || value.d !== 1n)
        result.push(
          "A frequency is negative or not a whole number. Retained for your teaching example.",
        );
    }
    if (r.kind === "members")
      for (const token of members(r.text)) {
        if (seen.has(token))
          result.push(
            `Repeated member ${token}. Retained for your teaching example.`,
          );
        seen.add(token);
      }
  }
  return [...new Set(result)];
}

type Ellipse = { x: number; y: number; rx: number; ry: number };
type Point = { x: number; y: number };
export function geometry(e: Envelope) {
  const d = e.document,
    scale = d.widthCm / 12;
  const definitions = d.showDefinitions
    ? d.definitions.slice(0, d.sets + 1).flatMap((text, i) => (text.trim() ? [definitionLine(e, i)] : []))
    : [];
  const font = (d.fontPt * 25.4) / 72;
  const head = definitions.length ? definitions.length * (font + 2) + 4 : 0;
  const caption = e.document.caption;
  const footer = caption === "off" ? 0 : 12;
  const tray = trayLayout(e, font);
  let height = (d.sets === 3 ? 105 : 85) * scale + head + footer + tray.height;
  const points =
    d.sets === 2
      ? [
          [44, 43],
          [76, 43],
        ]
      : [
          [43, 40],
          [76, 40],
          [59.5, 65],
        ];
  let circles: Ellipse[] = points.map(([x, y]) => ({
    x: x * scale,
    y: y * scale + head,
    rx: (d.shape === "ovals" && d.sets === 2 ? 28 : 25) * scale,
    ry: (d.shape === "ovals" && d.sets === 2 ? 22 : 25) * scale,
  }));
  let anchors = (
    d.sets === 2
      ? [
          [60, 76],
          [33, 43],
          [87, 43],
          [60, 43],
        ]
      : [
          [60, 96],
          [30, 36],
          [89, 36],
          [59.5, 29],
          [59.5, 79],
          [43, 58],
          [76, 58],
          [59.5, 50],
        ]
  ).map(([x, y]) => ({ x: x * scale, y: y * scale + head }));
  let labelPoints = [
    { x: Math.max(7, 7 * scale), y: 9 * scale + head },
    ...circles.map((c, i) => {
      const angle = ((i === 0 ? -140 : i === 1 ? -40 : 65) * Math.PI) / 180;
      return {
        x: c.x + c.rx * Math.cos(angle),
        y: c.y + c.ry * Math.sin(angle),
      };
    }),
  ];
  if (d.sets === 1 || arrangement(e) !== "overlap") {
    const oval = d.shape === "ovals";
    const ellipse = (
      x: number,
      y: number,
      rx: number,
      ry: number,
    ): Ellipse => ({
      x: x * scale,
      y: y * scale + head,
      rx: rx * scale,
      ry: ry * scale,
    });
    const point = (x: number, y: number) => ({
      x: x * scale,
      y: y * scale + head,
    });
    anchors = [point(60, 77), point(42, 40), point(88, 43), point(72, 40)];
    if (d.sets === 1) {
      circles = [ellipse(60, 43, oval ? 34 : 27, oval ? 25 : 27)];
      anchors = [point(60, 77), point(60, 43)];
      labelPoints = [labelPoints[0], point(42, 24)];
    } else if (arrangement(e) === "separate") {
      circles = [
        ellipse(32, 43, oval ? 25 : 23, oval ? 21 : 23),
        ellipse(88, 43, oval ? 25 : 23, oval ? 21 : 23),
      ];
      anchors[1] = point(32, 43);
      labelPoints = [labelPoints[0], point(19, 25), point(101, 25)];
    } else {
      const outer = ellipse(60, 40, oval ? 34 : 29, oval ? 26 : 29);
      const inner = ellipse(72, 40, oval ? 15 : 14, oval ? 13 : 14);
      const outerLabel = point(40, 20),
        innerLabel = point(64, 29);
      circles =
        arrangement(e) === "b-inside-a" ? [outer, inner] : [inner, outer];
      labelPoints = [
        labelPoints[0],
        ...(arrangement(e) === "b-inside-a"
          ? [outerLabel, innerLabel]
          : [innerLabel, outerLabel]),
      ];
      if (arrangement(e) === "a-inside-b") anchors[2] = point(42, 40);
    }
  }
  // Optional placements (exam parity): the third label under its loop, a box of another shape,
  // and a chosen place for the region outside every set. Absent, nothing here changes the layout.
  let boxHeight = height - head - footer - tray.height - 4,
    squat = false;
  if (d.sets === 3 && d.thirdLabel === "bottom") {
    const c = circles[2];
    labelPoints[3] = { x: c.x, y: c.y + c.ry + font * 0.95 };
  }
  d.labelAngles?.forEach((deg, i) => {
    const c = circles[i];
    if (deg === null || !c) return;
    // On the loop at that angle (y runs down on the page, so anticlockwise is a negative angle here).
    const t = (-deg * Math.PI) / 180;
    labelPoints[i + 1] = { x: c.x + c.rx * Math.cos(t), y: c.y + c.ry * Math.sin(t) };
  });
  if (d.boxAspect) {
    const boxTop = head + 2,
      top = Math.min(...circles.map((c) => c.y - c.ry), ...labelPoints.slice(1).map((p) => p.y - font * 0.8)),
      bottom = Math.max(...circles.map((c) => c.y + c.ry), ...labelPoints.slice(1).map((p) => p.y + font * 0.7)),
      wanted = Math.max((d.widthCm * 10 - 4) / d.boxAspect, bottom - top + 8 * scale),
      shift = boxTop + (wanted - (bottom - top)) / 2 - top;
    circles = circles.map((c) => ({ ...c, y: c.y + shift }));
    anchors = anchors.map((p, i) => (i ? { x: p.x, y: p.y + shift } : { x: p.x, y: boxTop + wanted - 7 * scale }));
    labelPoints = labelPoints.map((p, i) => (i ? { x: p.x, y: p.y + shift } : p));
    height += wanted - boxHeight;
    boxHeight = wanted;
    // A wide box leaves no room under the loops: the outside number goes to the bottom right corner.
    if (wanted - (bottom - top) < 24 * scale) squat = true;
  }
  const place: OutsidePlace | undefined = d.outsidePlace ?? ((d.sets === 3 && d.thirdLabel === "bottom") || squat ? "bottom-right" : undefined);
  if (place) {
    const left = 2 + 9 * scale,
      right = d.widthCm * 10 - 2 - 9 * scale,
      top = head + 2 + 7 * scale,
      bottom = head + 2 + boxHeight - 7 * scale;
    anchors[0] = {
      bottom: { x: (d.widthCm * 10) / 2, y: bottom },
      "bottom-left": { x: left, y: bottom },
      "bottom-right": { x: right, y: bottom },
      "top-right": { x: right, y: top },
      left: { x: left, y: head + 2 + boxHeight / 2 },
      right: { x: right, y: head + 2 + boxHeight / 2 },
    }[place];
  }
  return {
    width: d.widthCm * 10,
    height,
    head,
    font,
    circles,
    anchors,
    labelPoints,
    definitions,
    labelBoxes: labelPoints.flatMap((p, i) => {
      const l = d.labels[i];
      if (
        l.visibility === "hidden" ||
        l.visibility === "omit" ||
        (!l.text && l.visibility !== "line")
      )
        return [];
      const f = font * 1.1,
        w = l.visibility === "line" ? 9 : textWidth(l.text, f) + 2;
      return [
        { x: p.x - w / 2, y: p.y - f * 0.7, width: w, height: f * 1.3 },
      ];
    }),
    footer,
    caption,
    tray,
    box: {
      x: 2,
      y: head + 2,
      width: d.widthCm * 10 - 4,
      height: boxHeight,
    },
  };
}
/** Room round each picture: its answer ring fits inside, so ringed pictures never touch. */
const PICTURE_CELL = OBJECT_MM + 2;
const PICTURE_GAP = 1.6;
const pictureLabelHeight = (pictures: Picture[], font: number) =>
  pictures.some((p) => p.label) ? font * 1.2 : 0;
const pictureWidth = (p: Picture, font: number) =>
  Math.max(PICTURE_CELL, p.label ? textWidth(p.label, font) + 1 : 0);
/**
 * The pictures for pupils to sort sit in rows under the universal set, centred, at full size. The row
 * prints on both copies, so the pupil and answer copies are the same size.
 */
function trayLayout(e: Envelope, font: number) {
  const pictures = (e.document.pictures ?? []).filter((p) => p.place === "sort");
  if (!pictures.length) return { height: 0, places: [] as { picture: Picture; x: number; y: number }[] };
  const width = e.document.widthCm * 10 - 8,
    rowHeight = PICTURE_CELL + pictureLabelHeight(pictures, font) + PICTURE_GAP,
    rows: Picture[][] = [[]];
  let used = 0;
  for (const p of pictures) {
    const w = pictureWidth(p, font) + (rows[rows.length - 1].length ? PICTURE_GAP : 0);
    if (used + w > width && rows[rows.length - 1].length) {
      rows.push([]);
      used = 0;
    }
    used += rows[rows.length - 1].length ? w : pictureWidth(p, font);
    rows[rows.length - 1].push(p);
  }
  const places: { picture: Picture; x: number; y: number }[] = [];
  rows.forEach((row, r) => {
    const total = row.reduce((n, p, i) => n + pictureWidth(p, font) + (i ? PICTURE_GAP : 0), 0);
    let x = (width + 8 - total) / 2;
    for (const p of row) {
      const w = pictureWidth(p, font);
      places.push({ picture: p, x: x + w / 2, y: 3 + r * rowHeight + PICTURE_CELL / 2 });
      x += w + PICTURE_GAP;
    }
  });
  return { height: 5 + rows.length * rowHeight, places };
}
function pictureSvg(e: Envelope, p: Picture, x: number, y: number, font: number) {
  const T = TONES[e.document.pictureColours ?? "grey"];
  let svg = objectSvg(p.object, x, y, p.tone === "dark" ? T.a : T.b, T.edge);
  if (p.label) svg += textSvg(p.label, x, y + PICTURE_CELL / 2 + font * 0.85, font);
  return svg;
}
export type Geometry = ReturnType<typeof geometry>;
function ellipseInside(p: Point, c: Ellipse, margin = 0) {
  return (
    ((p.x - c.x) / (c.rx + margin)) ** 2 +
      ((p.y - c.y) / (c.ry + margin)) ** 2 <=
    1
  );
}
export function membership(g: Geometry, x: number, y: number) {
  return g.circles.reduce(
    (mask, c, i) => mask | (ellipseInside({ x, y }, c) ? 1 << i : 0),
    0,
  );
}
function safe(g: Geometry, mask: number, x: number, y: number) {
  const b = g.box;
  if (
    g.labelBoxes.some(
      (l) =>
        x >= l.x - 0.5 &&
        x <= l.x + l.width + 0.5 &&
        y >= l.y - 0.5 &&
        y <= l.y + l.height + 0.5,
    )
  )
    return false;
  if (
    x < b.x + 1.5 ||
    x > b.x + b.width - 1.5 ||
    y < b.y + 1.5 ||
    y > b.y + b.height - 1.5
  )
    return false;
  return g.circles.every((c, i) =>
    mask & (1 << i)
      ? ellipseInside({ x, y }, c, -1.3)
      : !ellipseInside({ x, y }, c, 1.3),
  );
}
export const textWidth = (text: string, font: number) =>
  [...text].reduce((n, c) => n + glyphAdvance(c), 0) * font;
function numberParts(text: string) {
  return /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(text.trim());
}
function tokenWidth(text: string, font: number) {
  const f = numberParts(text);
  return f
    ? Math.max(textWidth(f[1], font * 0.8), textWidth(f[2], font * 0.8)) + 1.5
    : textWidth(text, font);
}
const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const textSvg = (
  text: string,
  x: number,
  y: number,
  font: number,
  italic = false,
  anchor = "middle",
) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="STIX Two Text,STIX Two Math,serif" font-size="${font}"${italic ? ' font-style="italic"' : ""} fill="black">${esc(text)}</text>`;
function tokenSvg(
  text: string,
  x: number,
  y: number,
  font: number,
  algebra: boolean,
) {
  const f = numberParts(text);
  if (!f) {
    if (!algebra) return textSvg(text, x, y + font * 0.3, font);
    const parts = [...text]
      .map((c) =>
        /[a-zA-Z]/.test(c)
          ? `<tspan font-style="italic">${esc(c)}</tspan>`
          : esc(c),
      )
      .join("");
    return textSvg("", x, y + font * 0.3, font).replace(
      "</text>",
      `${parts}</text>`,
    );
  }
  const w = tokenWidth(text, font);
  return (
    textSvg(f[1], x, y - 0.9, font * 0.8) +
    `<path d="M${x - w / 2},${y}h${w}" stroke="black" stroke-width=".2"/>` +
    textSvg(f[2], x, y + font * 0.85, font * 0.8)
  );
}
function content(
  e: Envelope,
  g: Geometry,
  mask: number,
): { svg: string; issue?: string } {
  const r = e.document.regions[mask],
    a = g.anchors[mask],
    f = g.font;
  // A region with pictures holds no text. Its pictures are fitted on both copies, so a pupil copy never
  // exports when its answers copy could not.
  if ((e.document.pictures ?? []).some((p) => p.mask === mask)) return pictureContent(e, g, mask);
  if (
    r.visibility === "hidden" ||
    r.visibility === "omit" ||
    (r.visibility === "show" && (r.kind === "empty" || !r.text.trim()))
  )
    return { svg: "" };
  const line = r.visibility === "line";
  const tokens = line
    ? ["____"]
    : r.kind === "members"
      ? members(r.text)
      : [r.text];
  if (!tokens.length) return { svg: "" };
  const tall = tokens.some((t) => !!numberParts(t)),
    rowHeight = tall ? f * 2.15 : f * 1.45,
    half = tall ? f : f * 0.65,
    // Spread members: no commas, and a wider gap between items.
    spread = e.document.memberStyle === "spread" && r.kind === "members",
    gap = spread ? f * 1.4 : f * 0.6;
  for (let rows = 1; rows <= 9; rows++) {
    let used = 0;
    const chunks: string[] = [];
    for (let row = 0; row < rows && used < tokens.length; row++) {
      const y = a.y + (row - (rows - 1) / 2) * rowHeight;
      let left = a.x,
        right = a.x;
      const fits = (x: number) =>
        safe(g, mask, x, y - half) &&
        safe(g, mask, x, y) &&
        safe(g, mask, x, y + half);
      if (!fits(a.x)) break;
      while (left > 0 && fits(left - 0.25)) left -= 0.25;
      while (right < g.width && fits(right + 0.25)) right += 0.25;
      const start = used;
      let width = 0;
      while (used < tokens.length) {
        const next = tokenWidth(tokens[used], f) + (used > start ? gap : 0);
        if (width + next > right - left) break;
        width += next;
        used++;
      }
      if (start === used) break;
      let x = Math.max(left, Math.min(a.x - width / 2, right - width));
      for (let i = start; i < used; i++) {
        const w = tokenWidth(tokens[i], f);
        chunks.push(
          line
            ? `<path d="M${x},${y + f * 0.3}h${w}" stroke="black" stroke-width=".22"/>`
            : tokenSvg(tokens[i], x + w / 2, y, f, r.kind === "algebra"),
        );
        if (!line && r.kind === "members" && !spread && i < used - 1)
          chunks.push(
            textSvg(",", x + w + 0.25, y + f * 0.3, f, false, "start"),
          );
        x += w + gap;
      }
    }
    if (used === tokens.length) return { svg: inkAnswer(chunks.join(""), r) };
  }
  return {
    svg: "",
    issue: `${regionName(mask, e)} does not fit. Increase print width, reduce font size or shorten the contents.`,
  };
}
/**
 * Pictures in a region: cells on a grid through the region's anchor, every cell clear of the loops, the
 * universal set's edge and the labels; the cells nearest the anchor are used, read row by row. A grid, not
 * rows round the anchor, so the outside region also uses its corners.
 */
function pictureContent(e: Envelope, g: Geometry, mask: number): { svg: string; issue?: string } {
  // Cells are sized and found for every picture of the region, given or to sort, and the given ones take
  // the nearest: so the pupil and answer copies draw the given pictures in the same places.
  const all = (e.document.pictures ?? []).filter((p) => p.mask === mask),
    given = all.filter((p) => p.place === "region"),
    pictures = [...given, ...all.filter((p) => p.place === "sort" && SORTED.has(p))],
    a = g.anchors[mask],
    f = g.font,
    labelHeight = pictureLabelHeight(all, f),
    w = Math.max(...all.map((p) => pictureWidth(p, f))),
    h = PICTURE_CELL + labelHeight,
    px = w + PICTURE_GAP,
    py = h + PICTURE_GAP;
  const clear = (x: number, y: number) =>
    [-0.5, 0, 0.5].every((i) => [-0.5, 0, 0.5].every((j) => safe(g, mask, x + i * w, y + j * h)));
  for (const [ox, oy] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) {
    const cells: { x: number; y: number; d: number }[] = [];
    for (let i = -Math.ceil(g.width / px); i <= Math.ceil(g.width / px); i++)
      for (let j = -Math.ceil(g.height / py); j <= Math.ceil(g.height / py); j++) {
        const x = a.x + (i + ox) * px,
          y = a.y + (j + oy) * py;
        if (clear(x, y)) cells.push({ x, y, d: Math.abs(x - a.x) + 1.6 * Math.abs(y - a.y) });
      }
    if (cells.length < all.length) continue;
    const near = cells.sort((p, q) => p.d - q.d),
      reading = (p: { x: number; y: number }, q: { x: number; y: number }) => p.y - q.y || p.x - q.x,
      used = [
        ...near.slice(0, given.length).sort(reading),
        ...near.slice(given.length, pictures.length).sort(reading),
      ];
    return {
      svg: used
        .map((c, i) => {
          const p = pictures[i],
            cy = c.y - h / 2 + PICTURE_CELL / 2;
          return (
            pictureSvg(e, p, c.x, cy, f) +
            (SORTED.has(p)
              ? `<circle cx="${c.x}" cy="${cy}" r="${PICTURE_CELL / 2 - 0.15}" fill="none" stroke="${VENN_ANSWER_COLOUR}" stroke-width=".3" stroke-dasharray="1 .6"/>`
              : "")
          );
        })
        .join(""),
    };
  }
  return {
    svg: "",
    issue: `The pictures in ${regionName(mask, e)} do not fit. Increase print width or use fewer pictures there.`,
  };
}
export function layout(e: Envelope) {
  validate(e);
  const g = geometry(e),
    issues: string[] = [],
    chunks: string[] = [];
  for (const mask of activeMasks(e)) {
    const c = content(e, g, mask);
    if (c.issue) issues.push(c.issue);
    chunks.push(`<g data-region="${mask}">${c.svg}</g>`);
  }
  for (let i = 0; i < g.labelPoints.length; i++) {
    const l = e.document.labels[i],
      p = g.labelPoints[i],
      w = l.visibility === "line" ? 9 : textWidth(l.text, g.font * 1.1) + 2;
    if (
      l.visibility !== "hidden" &&
      l.visibility !== "omit" &&
      (p.x - w / 2 < 2 ||
        p.x + w / 2 > g.width - 2 ||
        p.y + g.font > g.height - 2)
    )
      issues.push(
        `Set label ${i === 0 ? "universe" : "ABC"[i - 1]} is too long for this layout. Shorten it or increase print width.`,
      );
    if (
      e.document.sets === 2 &&
      arrangement(e).includes("inside")
    ) {
      const innerIndex = arrangement(e) === "b-inside-a" ? 2 : 1;
      const outer = g.circles[innerIndex === 2 ? 0 : 1];
      if (
        i === innerIndex &&
        l.visibility !== "hidden" &&
        l.visibility !== "omit" &&
        (l.text || l.visibility === "line")
      ) {
        const font = g.font * 1.1;
        if (
          [p.x - w / 2, p.x + w / 2].some((x) =>
            [p.y - font * 0.7, p.y + font * 0.6].some(
              (y) => !ellipseInside({ x, y }, outer, -0.8),
            ),
          )
        )
          issues.push(
            "The inner set label is too long for the surrounding set. Shorten it or increase print width.",
          );
      }
    }
  }
  for (const definition of g.definitions)
    if (textWidth(definition, g.font) > g.width - 8)
      issues.push(
        "A definition line is too long. Shorten it or increase print width.",
      );
  if (
    g.caption === "relationship" &&
    textWidth(relationship(e), g.font) > g.width - 8
  )
    issues.push(
      "The relationship caption is too long. Shorten set labels or increase print width.",
    );
  return { ...g, contents: chunks.join(""), issues };
}
export function exportIssue(e: Envelope) {
  return layout(e).issues.join(" ");
}
export function renderSvg(e: Envelope) {
  return boldLines(renderDocument(e), e.document.lines);
}
function renderDocument(e: Envelope) {
  const d = e.document,
    g = layout(e),
    b = g.box;
  const ellipse = (c: Ellipse, fill: string, stroke = "none") =>
    `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}" fill="${fill}" stroke="${stroke}" stroke-width=".3"/>`;
  const rect = `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}"`;
  let defs =
      '<pattern id="vn-hatch" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M-1,1L1,-1M0,2L2,0M1,3L3,1" stroke="#555" stroke-width=".18"/></pattern>',
    shading = "";
  for (const mask of activeMasks(e)) {
    const r = d.regions[mask];
    if (r.shade === "none") continue;
    // Intersect inside clips, then remove every outside set. Masks use physical
    // bounds, so the outside region and triple overlap share the same truth table.
    let art = `${rect} fill="white"/>`;
    g.circles.forEach((c, i) => {
      if (mask & (1 << i)) {
        const id = `vn-clip-${mask}-${i}`;
        defs += `<clipPath id="${id}">${ellipse(c, "white")}</clipPath>`;
        art = `<g clip-path="url(#${id})">${art}</g>`;
      }
    });
    art += g.circles
      .filter((_, i) => !(mask & (1 << i)))
      .map((c) => ellipse(c, "black"))
      .join("");
    defs += `<mask id="vn-mask-${mask}" maskUnits="userSpaceOnUse" x="0" y="0" width="${g.width}" height="${g.height}">${art}</mask>`;
    shading += `${rect} fill="${r.shade === "grey" ? "#d8d8d8" : "url(#vn-hatch)"}" mask="url(#vn-mask-${mask})"/>`;
  }
  const labels = g.labelPoints
    .map((p, i) => {
      const l = d.labels[i];
      if (l.visibility === "hidden" || l.visibility === "omit" || (!l.text && l.visibility !== "line"))
        return "";
      const font = g.font * 1.1,
        w = l.visibility === "line" ? 9 : textWidth(l.text, font) + 2;
      return (
        `<rect x="${p.x - w / 2}" y="${p.y - font * 0.7}" width="${w}" height="${font * 1.3}" fill="white"/>` +
        (l.visibility === "line"
          ? `<path d="M${p.x - 4.5},${p.y + font * 0.3}h9" stroke="black" stroke-width=".22"/>`
          : inkAnswer(textSvg(l.text, p.x, p.y + font * 0.3, font, i > 0), l))
      );
    })
    .join("");
  const definitions = g.definitions
    .map((s, i) =>
      textSvg(s, 4, 4 + g.font + i * (g.font + 2), g.font, false, "start"),
    )
    .join("");
  const caption =
    g.caption === "off"
      ? ""
      : g.caption === "line"
        ? `<path d="M${g.width * 0.25},${g.height - 5}h${g.width * 0.5}" stroke="black" stroke-width=".22"/>`
        : textSvg(relationship(e), g.width / 2, g.height - 5, g.font);
  const trayTop = b.y + b.height + 2,
    tray = g.tray.places.length
      ? `<g data-sort-pictures="">${g.tray.places.map((p) => pictureSvg(e, p.picture, p.x, trayTop + p.y, g.font)).join("")}</g>`
      : "";
  const sorting = g.tray.places.length
    ? `, and ${g.tray.places.length} ${g.tray.places.length === 1 ? "picture" : "pictures"} to sort`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width / 10}cm" height="${g.height / 10}cm" viewBox="0 0 ${g.width} ${g.height}" role="img" aria-label="Venn diagram with ${d.sets} ${d.sets === 1 ? "set" : "sets"}${sorting}"><defs>${defs}</defs><rect width="${g.width}" height="${g.height}" fill="white"/>${definitions}${shading}${rect} fill="none" stroke="black" stroke-width=".3"/>${g.circles.map((c) => ellipse(c, "none", "black")).join("")}${g.contents}${tray}${labels}${caption}</svg>`;
}
