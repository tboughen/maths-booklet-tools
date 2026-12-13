import * as m from "../../../measure-core/src/index";
import * as mi from "../../../measure-core/src/interchange";
export const measuresConfig = {
  kind: "measures" as const,
  name: "measures",
  schema: m.envelopeSchema,
  createInput: mi.createSchema,
  revision: mi.revisionSchema,
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    pictures: m.PICTURES,
    objects: m.OBJECTS,
    loads: m.LOADS,
    units: m.UNITS,
    dialMinorDivisions: m.MINORS,
    rulerCm: m.RULER_CM,
    sizesMm: { dial: m.DIAL_MM, cube: m.CUBE_MM },
    trueSize: "The ruler and every length print true size: 1 cm on the ruler is 10 mm on paper. Never scale the artwork.",
    readingStates: ["show", "hidden", "omit"],
    textLength: m.MAX_TEXT,
    examples: mi.exampleIds,
    maximumRevisionOperations: 40,
    revisionOperations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep saved pupil visibility",
    hiddenAnswers: "A hidden reading prints as a dotted line and its unit for pupils and in red on the answers copy. answer letters are ringed only on the answers copy.",
    creation: "spec or envelope; omit both for a 7 cm pencil on a 10 cm ruler with a blank for its length",
  },
  createDescription:
    'Create a measures picture (Entry Level measuring and reading scales). Supply exact envelope OR spec:{example?|picture?, lines?, worked?}. example: ruler-pencil, ruler-not-at-zero, measure-the-line, worm-ruler, ribbon-half-cm, longest-pencil, shortest-ribbon, tallest-tower, kitchen-scale-kg, scale-grams, balance-heavier, balance-lighter. picture: {type:"ruler", objectCm (whole or half cm), startCm?, object?: line|pencil|crayon|worm|ribbon, lengthCm? 3-20, mm?, ruler? (false: a true-size line pupils measure with their own ruler), reading?} | {type:"compare", sizes:[2-3 lengths in cm or tower heights in cubes], style?: objects|towers, object?, offsetsCm?, cubeMm?, ringed?, answer?} | {type:"dial", max, major (numbered step), value (on a tick), unit?: kg|g, minor?: 1|2|4|5|10, sizeMm?, reading?} | {type:"balance", heavier: left|right|level, loads?: [ball|box|tin|cube, same]}. reading: "" is a pupil blank, {text, hidden:true} a hidden answer; leave it out to print nothing. answer: letters (0 = A) ringed only on the answers copy. Prints true size. Never measure, read or ring for pupils.',
  reviseDescription:
    'Revise a measures picture atomically using envelope, baseHash:contentHash and max 40 operations. set_picture {picture} (same shapes as create); set_reading {text?, show?: show|hidden|omit}; set_ring {letter: 0-2, state: none|ringed|answer}; set_settings {settings:{lines}}. outputView pupil|answer affects artwork only.',
};
