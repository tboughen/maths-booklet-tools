import * as m from "../../../calculator-core/src/index";
import * as mi from "../../../calculator-core/src/interchange";
export const calculatorDisplayConfig = {
  kind: "calculator-display" as const,
  name: "calculator display",
  schema: m.envelopeSchema,
  createInput: mi.createSchema,
  revision: mi.revisionSchema,
  capabilities: {
    schemaVersions: [1],
    rendererVersions: [m.RENDERER_VERSION],
    resultFormats: m.FORMATS,
    states: m.STATES,
    keys: m.KEYS,
    maximumKeys: m.MAX_KEYS,
    keyMm: m.KEY_MM,
    displayWidthMm: m.WIDTH_MM,
    textPt: { input: m.INPUT_PT, result: m.RESULT_PT, small: m.SMALL_PT },
    examples: mi.exampleIds,
    maximumRevisionOperations: 40,
    revisionOperations: mi.operationSchema.options.map((o) => o.shape.op.value),
    outputView: "pupil (default) or explicitly requested answer; source JSON and hash keep saved pupil visibility",
    hiddenAnswers: 'A part or key with state "hidden" prints as a dashed blank box for pupils and its saved text only on the answers copy (red). "blank" is a box with nothing saved. A shown 0 is a value.',
    creation: "spec or envelope; omit both for a display of 3.2×10^5×4.1×10^6 with the result 1.312 × 10^12",
  },
  createDescription:
    'Create a generic scientific calculator display panel (input line and result line, about 60 mm × 18 mm) and/or a key strip of true-size keys (9 × 6.5 mm) for teaching standard form on a calculator (NP14.04). Supply exact envelope OR spec:{example?|display?, keys?|sequence?, keysPerRow? 1-16 (default 16, the most that fit a 180 mm row), lines?, worked?}. example: standard-form-display, fraction-display, e-notation, e-notation-padded, ordinary-number-display, round-the-display, power-to-fill, key-sequence, type-a-number. display: {input?: part|null, result?: {format:"standard", mantissa: part, exponent: part} | {format:"e", mantissa, exponent, pad?} | {format:"decimal", value: part} | null, indicators?: false, widthMm?: 40-120}. A part is a string (shown) or {text, state: shown|hidden|blank}; blank has text "". input markup: × or *, ÷ or /, - (printed −), ^5 / ^-3 / ^{2n} powers, {top/bottom} stacked fraction, brackets. mantissa a decimal (−? up to 10 digits), exponent −99..99, decimal value up to 12 digits. keys: [{key, state?}] with key one of 0-9 . × ÷ + - ( ) ×10^x x^2 x^y ^ (-) = S<>D Ans DEL AC, or "" for a blank; or sequence:"6.3 ×10^x 8 ÷ 1.4 ×10^x (-) 3 =" (numbers split into digit keys). outputView pupil (default) or answer. Never calculate, round or fill a display for pupils: type what the calculator shows.',
  reviseDescription:
    'Revise a calculator display atomically using envelope, baseHash:contentHash and max 40 operations. set_display {display|null} (as in create); set_keys {keys}; set_sequence {sequence}; set_state {part: input|mantissa|exponent|value|key0.., state: shown|hidden|blank} (blank drops the saved text); set_settings {settings:{lines?, keysPerRow? (null for a full row)}}. outputView pupil|answer affects artwork only.',
};
