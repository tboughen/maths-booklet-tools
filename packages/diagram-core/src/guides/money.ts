import * as m from "../../../money-core/src/index";
import * as mi from "../../../money-core/src/interchange";
export const moneyConfig = {
  kind: "money" as const,
  name: "money",
  schema: m.envelopeSchema,
  createInput: mi.createSchema,
  revision: mi.revisionSchema,
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    itemTypes: ["coin", "note", "space"],
    coins: m.COIN_NAMES,
    coinDiametersMm: Object.fromEntries(m.COIN_NAMES.map((c) => [c, m.COINS[c].mm])),
    notes: m.NOTE_NAMES,
    noteSizesMm: Object.fromEntries(m.NOTE_NAMES.map((n) => [n, `${m.NOTES[n].w} x ${m.NOTES[n].h}`])),
    faces: ["value", "heads"],
    maximumItems: m.MAX_ITEMS,
    spaceSizeMm: m.SPACE_MM,
    print: ["grey", "colour"],
    noteSizes: ["actual", "small"],
    textLength: m.MAX_TEXT,
    examples: mi.exampleIds,
    itemStates: ["show", "hidden", "omit"],
    maximumRevisionOperations: 40,
    revisionOperations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep saved pupil visibility",
    trueSize: "Coins always print at their real diameters so pupils can lay real coins on them; never scale the artwork. Notes print at actual size or 60% (notes:\"small\", marked Not actual size).",
    hiddenAnswers: "A hidden label is saved and prints as a dotted blank for pupils; an empty shown label is a blank with no answer; a left-out label prints nothing.",
    notesDesign: "Notes are our own plain design (no portrait, window, foil or Bank of England wording).",
    creation: "spec or envelope; omit both for 1p, 2p, 5p and 10p with blanks underneath",
  },
  createDescription:
    'Create UK coins and notes for money questions: coins at true size (1p 20.3, 2p 25.9, 5p 18, 10p 24.5, 20p 21.4 and 50p 27.3 seven-sided, £1 23.43 twelve-sided, £2 28.4 mm), notes £5-£50 in a plain design. Supply exact envelope OR spec:{example?|items?, print?, notes?, letters?, perRow?, total?, lines?, worked?}. example: name-the-coins, silver-and-gold, how-much, make-an-amount, heads-or-tails, mixed-purse, which-note, all-notes-small. items (1-12, left to right, rows wrap at 180 mm or perRow 1-8): {type:"coin", coin:"1p"|"2p"|"5p"|"10p"|"20p"|"50p"|"£1"|"£2", face?:value|heads (heads shows no value), label?} | {type:"note", note:"£5"|"£10"|"£20"|"£50", label?} | {type:"space", sizeMm? 16-32, answer?} (a dashed circle for pupils to draw a coin in). label/answer: text ("" is a pupil blank) or {text, hidden:true} (saved answer, blank for pupils); leave label out to print nothing. print: grey (default, black and white) | colour (board). notes: actual (default) | small (60%, "Not actual size"). letters (default true) prints A, B, C. total:{word? (default Total), value?} adds a line; its value is typed, never added up. outputView pupil (default) or answer. Never add up, fill or reveal.',
  reviseDescription:
    'Revise coins and notes atomically using envelope, baseHash:contentHash and max 40 operations. set_label {itemId, text?, show?:show|hidden|omit} (a space\'s answer too); set_total {text?, show?}; replace_item {itemId, item}; add_item {item, after?}; remove_item {itemId}; move_item {itemId, by:-1|1}; set_faces {faces:"value"|"heads"|[one per coin in order]}; set_settings {settings:{print?, notes?, letters?, perRow?|null, total?|null, lines?}}. Stable IDs (m1, m2) come from the returned envelope. outputView pupil|answer affects artwork only.',
};
