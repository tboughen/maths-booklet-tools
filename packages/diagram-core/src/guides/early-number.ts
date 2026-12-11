import * as m from "../../../early-number-core/src/index";
import * as mi from "../../../early-number-core/src/interchange";
export const earlyNumberConfig = {
  kind: "early-number" as const,
  name: "early-number",
  schema: m.envelopeSchema,
  createInput: mi.createSchema,
  revision: mi.revisionSchema,
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    itemTypes: ["frame", "objects", "part-whole", "track", "card"],
    frameSizes: [5, 10, 20],
    cellCodes: { ".": "empty", a: "counter, first colour", b: "counter, second colour", "?": "hidden answer counter (empty for pupils)" },
    objects: m.OBJECTS,
    arrangements: ["row", "fives", "scatter"],
    maximumObjects: m.MAX_OBJECTS,
    trackRange: [0, m.MAX_TRACK],
    cardNumbers: [0, m.MAX_CARD],
    cardParts: ["show", "blank", "hidden", "omit"],
    maximumItems: m.MAX_ITEMS,
    print: ["grey", "colour"],
    textLength: m.MAX_TEXT,
    circleTextLength: m.MAX_CIRCLE_TEXT,
    examples: mi.exampleIds,
    itemStates: ["show", "hidden", "omit"],
    maximumRevisionOperations: 40,
    revisionOperations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep saved pupil visibility",
    fixedSize: "Ten frame cells 15 mm, objects 7.6 mm on an 8.6 mm pitch, track squares 12 mm, number cards 36 x 46 mm, part-whole circles 22 and 20 mm. Never scale the artwork.",
    hiddenAnswers: "Hidden counters, objects, squares, card parts, circles and labels are blank for pupils and print in red on the answers copy. A blank (empty text, blank square or blank card part) holds no answer and is blank on both copies. A left-out label prints nothing.",
    colour: "print grey (default, black and white: dark and white counters) or colour (dark blue and amber counters, colour-blind safe) for colour booklets such as ELC and the board.",
    creation: "spec or envelope; omit both for a ten frame with seven counters and a blank label",
  },
  createDescription:
    'Create early number pictures (counting to 20, bonds, one more/less, reading numbers). Supply exact envelope OR spec:{example?|items?, print?, letters?, perRow?, align?:left, lines?, worked?}. example: how-many, make-ten, bond-to-ten, teen-number, five-frame, count-the-stars, groups-of-five, one-more, two-groups, part-whole, missing-numbers, number-words. items (1-8, left to right, rows wrap at 180 mm or perRow 1-6): {type:"frame", size?:5|10|20, cells? (row by row: "." empty, "a" first colour, "b" second colour, "?" hidden answer counter) OR a?, b?, hidden? counts filled in reading order, label?} | {type:"objects", count 0-20, object?:counter|cube|star|ball|pencil, second? (last N in the second colour), answer? (hidden objects pupils draw; room is left), arrange?:row|fives|scatter, box?, ring? (ring the first N; not scatter), seed?, label?} | {type:"part-whole", whole?, parts? (2-3)} (circle: text, "" blank, or {text, hidden:true}) | {type:"track", start? 0-30, end?, perLine? 5-15, blank?:[numbers], hidden?:[numbers], ringed?:[numbers] (ringed in both copies, e.g. the start of one more)} | {type:"card", number 0-20, digit?, word?: show|blank|hidden|omit}. label: text ("" pupil blank) or {text, hidden:true}; leave out to print nothing. print: grey (default) | colour. letters (default false) prints A, B, C. align left starts every row at the same x (compare two rows of objects one-to-one with perRow 1). outputView pupil (default) or answer. Never count, add, fill or reveal.',
  reviseDescription:
    'Revise early number atomically using envelope, baseHash:contentHash and max 40 operations. set_label {itemId, slot?:label|whole|part0|part1|part2, text?, show?:show|hidden|omit}; set_cell {itemId, index 0-19, cell:"."|"a"|"b"|"?"}; fill_frame {itemId, a, b?, hidden?}; set_square {itemId, number, state:show|blank|hidden}; replace_item {itemId, item}; add_item {item, after?}; remove_item {itemId}; move_item {itemId, by:-1|1}; set_settings {settings:{print?, letters?, perRow?|null, align?:centre|left, lines?}}. Stable IDs (n1, n2) come from the returned envelope. outputView pupil|answer affects artwork only.',
};
