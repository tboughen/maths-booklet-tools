import { matchPrior } from "../editor-kit/matchPrior";
import { COIN_NAMES, NOTE_NAMES, type CoinName, type NoteName } from "../../packages/money-core/src";

export type TypedItem = { type: "coin"; coin: CoinName } | { type: "note"; note: NoteName } | { type: "space" };

/**
 * Read a typed list of coins and notes (campaign change 4): "20p 10p 5p", "£1, £2, £5 note" or "50p ? ?", where ? or _
 * is a space for pupils to draw a coin. It reads only what the teacher typed: it never chooses coins to make an
 * amount and never adds anything up. Returns a teacher-worded reason when a word is not a UK coin or note.
 */
export function parseCoins(typed: string, max: number): TypedItem[] | string {
  const words = typed
    .replace(/\b(coins?|notes?)\b/gi, " ")
    .split(/[\s,;+]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  if (!words.length) return "Type the coins and notes, such as 20p 10p 5p or £5 £1.";
  const out: TypedItem[] = [];
  for (const raw of words) {
    const w = raw.toLowerCase().replace(/^£(\d+)\.00$/, "£$1");
    if (w === "?" || w === "_" || w === "□") out.push({ type: "space" });
    else if ((COIN_NAMES as readonly string[]).includes(w)) out.push({ type: "coin", coin: w as CoinName });
    else if ((NOTE_NAMES as readonly string[]).includes(w)) out.push({ type: "note", note: w as NoteName });
    else if (w === "100p") out.push({ type: "coin", coin: "£1" });
    else if (w === "200p") out.push({ type: "coin", coin: "£2" });
    else return `"${raw}" is not a UK coin or note. Use ${COIN_NAMES.join(" ")} or ${NOTE_NAMES.join(" ")}, and ? for a space.`;
  }
  if (out.length > max) return `Use at most ${max} coins, notes and spaces.`;
  return out;
}

type ItemLike = { type: "coin"; coin: string } | { type: "note"; note: string } | { type: "space" };
const keyOf = (t: ItemLike) => (t.type === "coin" ? `c${t.coin}` : t.type === "note" ? `n${t.note}` : "?");
/**
 * Which item on the diagram each typed item continues: the same coin or note first (so typing a coin in front of
 * 20p keeps 20p's label and its pupil space), then the same place. Undefined for a new item.
 */
export function priorItems<T extends ItemLike>(old: readonly T[], typed: readonly TypedItem[]): (T | undefined)[] {
  return matchPrior(old, typed.map(keyOf), keyOf);
}
