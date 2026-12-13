import * as m from "../../../fraction-core/src/index";
import * as mi from "../../../fraction-core/src/interchange";
export const fractionShapesConfig = {
  kind: "fraction-shapes" as const,
  name: "fraction-shapes",
  schema: m.envelopeSchema,
  createInput: mi.createSchema,
  revision: mi.revisionSchema,
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    itemTypes: ["circle", "polygon", "rectangle", "objects"],
    circleParts: [2, 24],
    polygonSides: [3, 12],
    rectangleCells: "columns and rows 1-12 (a 10 by 10 hundred square)",
    objects: m.OBJECTS,
    maximumItems: m.MAX_ITEMS,
    maximumParts: m.MAX_PARTS,
    sizesMm: { round: m.ROUND_MM, cell: m.CELL_MM, object: m.OBJECT_MM },
    partStates: ["white", "shaded", "answer (hidden shading: only on the answers copy)"],
    labelStates: ["show", "hidden", "omit"],
    textLength: m.MAX_TEXT,
    examples: mi.exampleIds,
    maximumRevisionOperations: 40,
    revisionOperations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep saved pupil visibility",
    parts: "Parts are numbered from 0: circle sectors clockwise from the top, polygon triangles from the centre clockwise, grid cells row by row from the top left, objects left to right.",
    hiddenAnswers: "answer parts are shaded only on the answers copy (red); pupils see them white. A hidden label prints as a dotted blank for pupils; a label like 3/10 prints as a stacked fraction.",
    creation: "spec or envelope; omit both for a circle in quarters with one quarter shaded and a blank label",
  },
  createDescription:
    'Create shaded fraction shapes, as Edexcel draws them (June 2023 1F Q2 decagon, shade a fraction of a grid, hundred squares) and Entry Level halves and quarters. Supply exact envelope OR spec:{example?|items?, letters?, perRow?, lines?, worked?}. example: decagon-shaded, shade-a-fifth, shade-three-quarters, grid-simplest-form, hundred-square, halves-and-quarters, equal-or-not, half-of-a-set, ratio-shaded. items (1-8, left to right, rows wrap at 180 mm): {type:"circle", parts 2-24, sizeMm?} | {type:"polygon", sides 3-12, sizeMm?} (a regular polygon cut into equal triangles from the centre) | {type:"rectangle", columns 1-12, rows? 1-12, cellMm?:{w,h}} | {type:"objects", count 1-30, object?: circle|square|triangle|star, perRow?, sizeMm?}; each with shaded?:[part numbers], answer?:[part numbers shaded only on the answers copy], label?: text ("" is a pupil blank) or {text, hidden:true}; leave label out to print nothing. letters true prints A, B, C. outputView pupil (default) or answer. Never count, simplify or shade for pupils.',
  reviseDescription:
    'Revise fraction shapes atomically using envelope, baseHash:contentHash and max 40 operations. set_label {itemId, text?, show?:show|hidden|omit}; set_parts {itemId, parts:[numbers], state:white|shaded|answer}; replace_item {itemId, item}; add_item {item, after?}; remove_item {itemId}; move_item {itemId, by:-1|1}; set_settings {settings:{letters?, perRow?|null, lines?}}. Stable IDs (f1, f2) come from the returned envelope. outputView pupil|answer affects artwork only.',
};
