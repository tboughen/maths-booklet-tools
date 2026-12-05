import { RENDERER_VERSION, documentOf, forView, newCoin, newNote, newSpace, validate, value, type CoinName, type Envelope, type Item, type MoneyDocument, type NoteName, type Value } from "./index";

/** "?10p" is a hidden answer; "" is a pupil blank; "-" prints nothing. */
const v = (t: string): Value => (t === "-" ? value("", "omit") : t.startsWith("?") ? value(t.slice(1), "hidden") : value(t));
const coin = (k: number, c: CoinName, label: string, face: "value" | "heads" = "value"): Item => ({ ...newCoin(`m${k}`, c, face), label: v(label) });
const note = (k: number, n: NoteName, label: string): Item => ({ ...newNote(`m${k}`, n), label: v(label) });
function doc(items: Item[], extra: Partial<MoneyDocument> = {}): Envelope {
  return validate({ kind: "money", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: documentOf(items, extra) });
}
const finish = (e: Envelope, worked: boolean) => (worked ? forView(e, "answer") : e);

/**
 * Editable starting points for money questions at Entry Level and KS3: recognising coins and notes,
 * totals and making amounts. Coins are actual size. Hidden answers stay blank for pupils.
 */
export const examples: { id: string; title: string; note: string; make: (worked: boolean) => Envelope }[] = [
  {
    id: "name-the-coins",
    title: "Name the coins",
    note: "1p, 2p, 5p and 10p at actual size, value side up. Pupils write each value; the answers copy shows them.",
    make: (worked) => finish(doc((["1p", "2p", "5p", "10p"] as CoinName[]).map((c, k) => coin(k + 1, c, `?${c}`))), worked),
  },
  {
    id: "silver-and-gold",
    title: "20p, 50p, £1 and £2",
    note: "The seven-sided 20p and 50p, the twelve-sided £1 and the £2 with its gold ring. Pupils write each value.",
    make: (worked) => finish(doc((["20p", "50p", "£1", "£2"] as CoinName[]).map((c, k) => coin(k + 1, c, `?${c}`))), worked),
  },
  {
    id: "how-much",
    title: "How much money?",
    note: "Four coins and a total line. Pupils add up the coins; the total is the teacher's hidden answer.",
    make: (worked) => finish(doc([coin(1, "10p", "-"), coin(2, "5p", "-"), coin(3, "2p", "-"), coin(4, "1p", "-")], { total: { word: "Total", value: v("?18p") } }), worked),
  },
  {
    id: "make-an-amount",
    title: "Make 15p",
    note: "A 10p and a space to draw the coin that makes 15p. The answers copy writes 5p in the space.",
    make: (worked) => finish(doc([coin(1, "10p", "-"), { ...newSpace("m2"), answer: v("?5p") }], { letters: false }), worked),
  },
  {
    id: "heads-or-tails",
    title: "Heads and tails",
    note: "The same coin heads up and value side up. Heads shows no value, so pupils use size, shape and colour.",
    make: (worked) => finish(doc([coin(1, "10p", "-", "heads"), coin(2, "10p", "-")]), worked),
  },
  {
    id: "mixed-purse",
    title: "A purse of mixed coins",
    note: "Five coins, some heads up. Pupils name each coin and find the total; values and total are hidden answers.",
    make: (worked) =>
      finish(
        doc([coin(1, "£1", "?£1", "heads"), coin(2, "20p", "?20p"), coin(3, "2p", "?2p", "heads"), coin(4, "50p", "?50p", "heads"), coin(5, "5p", "?5p")], {
          total: { word: "Total", value: v("?£1.77") },
        }),
        worked,
      ),
  },
  {
    id: "which-note",
    title: "Which note?",
    note: "A £10 and a £20 note in our own plain design at actual size. Pupils write each value.",
    make: (worked) => finish(doc([note(1, "£10", "?£10"), note(2, "£20", "?£20")]), worked),
  },
  {
    id: "all-notes-small",
    title: "All four notes, smaller",
    note: "£5, £10, £20 and £50 at 60% of actual size, marked Not actual size, values printed.",
    make: (worked) => finish(doc([note(1, "£5", "£5"), note(2, "£10", "£10"), note(3, "£20", "£20"), note(4, "£50", "£50")], { notes: "small", perRow: 2 }), worked),
  },
];

/** Plain sets, every value printed, shown before the question examples. */
export const plainSets: { id: string; title: string; note: string; make: () => Envelope }[] = [
  {
    id: "all-coins",
    title: "All eight coins",
    note: "1p to £2 at actual size, value side up, each value printed underneath.",
    make: () => doc((["1p", "2p", "5p", "10p", "20p", "50p", "£1", "£2"] as CoinName[]).map((c, k) => coin(k + 1, c, c)), { letters: false, perRow: 4 }),
  },
  {
    id: "all-coins-heads",
    title: "All eight coins, heads up",
    note: "The same eight coins heads up, for sorting by size, shape and colour.",
    make: () => doc((["1p", "2p", "5p", "10p", "20p", "50p", "£1", "£2"] as CoinName[]).map((c, k) => coin(k + 1, c, "", "heads")), { perRow: 4 }),
  },
  { id: "one-note", title: "A £5 note", note: "One £5 note at actual size.", make: () => doc([note(1, "£5", "-")], { letters: false }) },
];
