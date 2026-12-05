// School scheme codes as teachers type them (no imports, so the bank model can use them too).

/** A school scheme unit or objective code: NP1, A7, GM13, SP3.04. */
export const SCHEME_CODE = /^(?:NP|A|GM|SP)\d{1,2}(?:\.\d{1,2})?$/;
/** A school scheme unit code: NP1, A7, GM13. */
export const SCHEME_UNIT = /^(?:NP|A|GM|SP)\d{1,2}$/;
/** Typed text that may be a scheme code, so the tags are worth fetching. */
export const mightBeSchemeCode = (text: string) => /^(?:NP|A|GM|SP)\d/i.test(text.replace(/\s/g, ""));
/** A typed scheme code as the scheme writes it: "a7.3" gives "A7.03". */
export const normalizeSchemeCode = (text: string) => text.replace(/\s/g, "").toUpperCase().replace(/^((?:NP|A|GM|SP)\d{1,2})\.(\d)$/, "$1.0$2");
