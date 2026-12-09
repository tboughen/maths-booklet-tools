import * as m from "../../../map-core/src/index";
import * as mi from "../../../map-core/src/interchange";
import { constructionConfig } from "./construction";
export const mapConfig = {
  capabilities: {
    editor: "The returned editor link opens the map at /tools/map, where teachers drag places and coastline points, add features, constructions and regions, and save or print.",
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    units: "centimetres, y upwards, origin at the bottom-left corner of the map area; printed at true size (1 cm prints as 1 cm)",
    widthCm: { minimum: 2, maximum: 26 },
    heightCm: { minimum: 2, maximum: 30 },
    featureTypes: m.FEATURE_TYPES,
    maximumFeatures: m.MAX_FEATURES,
    roughness: "0 smooth, 1 gentle, 2 exam wobble (default for coast, island, lake, river), 3 very wobbly; the seed fixes the wobble",
    scaleStyles: ["represents (Scale: 1 cm represents 150 metres)", "ratio (Scale 1:30)", "to (Scale: 1 to 25 000)"],
    accuracy: ["none", "accurate", "not-accurate"],
    crosses: ["plain", "bold"],
    constructions: constructionConfig.capabilities.constructions,
    objectTypes: constructionConfig.capabilities.objectTypes,
    examples: mi.exampleIds,
    roles: "given (both copies) or answer (answers copy only, in red); names, labels and the scale value also have their own hidden state",
    maximumRevisionOperations: 30,
    operations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep the saved roles",
  },
  createDescription:
    "Exam-style MAPS for map scales, loci and bearings (GM8), drawn at TRUE SIZE in centimetres (y up, origin bottom-left of the map area): coastlines, islands, lakes, rivers, roads and paths round places marked with crosses, north lines and a scale written the Edexcel way. " +
    "spec: {example?|features?,points?,objects?,constructions?, widthCm (default 14), heightCm (default 10), frame? (a box round the map), grid?: none|cm, scale?: {value (what 1 cm stands for, e.g. \"150 metres\", or \"25 000\" for a ratio), style?: represents|ratio|to, valueHidden? (dotted gap for pupils), prefix? (\"Scale:\", default true), box?, inside?: [x,y] (place it inside the map, default under it), bar?: {per, unit, count} (scale bar of count cm)} or null, accuracy?: none|accurate (\"Diagram accurately drawn\")|not-accurate, crosses?: plain|bold, worked?}. " +
    "features: [{type: coast (open line, edge to edge)|island|lake|building (closed)|river|road|main-road (double line)|path (dashed), points: [[x,y],...] control points in cm (a curve passes through them; coast, island, lake and river get a fixed hand-drawn wobble), rough? 0-3, seed?, smooth? (roads: false for straight lines), name? printed upright (\"Sea\", \"Lake Arden\", \"A46\"), nameAt? [x,y], nameHidden?, answer?}]. Features are clipped to the map area. " +
    "points, objects and constructions are exactly the Constructions tool's: points [{id,x,y,label? (single letters print italic, place names upright),labelAt?,mark?,labelHidden?,answer?}], objects segment|arc|angle|north|bearing|polygon|text|region, constructions perpendicular-bisector|angle-bisector|perpendicular-from-point|perpendicular-at-point|locus-point|locus-segment|locus-polygon|point-by-bearing (answer defaults to true; distances in drawing cm). " +
    "Answers print only on the answers copy, in red. Measurements are written only by measure. outputView pupil (default) or answer.",
  reviseDescription:
    "Revise atomically with envelope, baseHash:contentHash and at most 30 operations: the Constructions operations add_point, set_point, add_object, set_object, add_construction, remove, remove_group, set_answer and measure work on the map's places unchanged; set_map {widthCm?,heightCm?,grid?,frame?,accuracy?,crosses?}; set_scale {scale|null} (fields left out keep their old values; a hidden value stays hidden); add_feature {feature}; set_feature {id, fields:{points?,smooth?,rough?,seed? (a new seed redraws the wobble),name?,nameHidden?,nameAt?,answer?}}; remove_feature {ids}; show_all {} makes every answer given. Keep IDs from the returned envelope and keep unchanged items.",
};
