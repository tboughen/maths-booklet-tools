import {
  documentOf,
  envelopeOf,
  newCard,
  newFrame,
  newObjects,
  newPartWhole,
  newScene,
  newTrack,
  value,
  workedVersion,
  type EarlyDocument,
  type Envelope,
  type Item,
  type Value,
} from "./index";

/** "?7" is a hidden answer; "" is a pupil blank; "-" prints nothing. */
export const v = (t: string): Value => (t === "-" ? value("", "omit") : t.startsWith("?") ? value(t.slice(1), "hidden") : value(t));
const doc = (items: Item[], extra: Partial<EarlyDocument> = {}): Envelope => envelopeOf(documentOf(items, extra));
const finish = (e: Envelope, worked: boolean) => (worked ? workedVersion(e) : e);

/**
 * Editable starting points for Entry Level 1 number work: counting to 20, one more and one less, bonds to
 * 5 and 10, and reading and writing numbers. Hidden answers stay blank for pupils.
 */
export const examples: { id: string; title: string; note: string; make: (worked: boolean) => Envelope }[] = [
  {
    id: "how-many",
    title: "How many counters?",
    note: "A ten frame with seven counters and a blank to write how many. The answers copy writes 7.",
    make: (worked) => finish(doc([{ ...newFrame("n1", 10, 7), label: v("?7") }]), worked),
  },
  {
    id: "make-ten",
    title: "Make 10",
    note: "Six counters and four empty cells. Pupils draw the counters that make 10; the answers copy rings them in red.",
    make: (worked) => finish(doc([{ ...newFrame("n1"), cells: "aaaaaa????", label: v("?4") }]), worked),
  },
  {
    id: "bond-to-ten",
    title: "Number bond to 10",
    note: "Seven blue and three amber counters beside a part-whole model with one part to fill in.",
    make: (worked) =>
      finish(doc([{ ...newFrame("n1"), cells: "aaaaaaabbb" }, { ...newPartWhole("n2"), whole: v("10"), parts: [v("7"), v("?3")] }]), worked),
  },
  {
    id: "teen-number",
    title: "Thirteen on a double ten frame",
    note: "Ten and three more. Pupils write the number; the answers copy writes 13.",
    make: (worked) => finish(doc([{ ...newFrame("n1", 20, 13), label: v("?13") }]), worked),
  },
  {
    id: "five-frame",
    title: "Five frame",
    note: "Three counters on a five frame, with a part-whole model for the bond to 5.",
    make: (worked) => finish(doc([{ ...newFrame("n1", 5, 3), cells: "aaabb" }, { ...newPartWhole("n2"), whole: v("5"), parts: [v("3"), v("?2")] }]), worked),
  },
  {
    id: "count-the-stars",
    title: "Count the stars",
    note: "Eight stars scattered in a box. Pupils count them; the answers copy writes 8.",
    make: (worked) => finish(doc([{ ...newObjects("n1", 8, "star"), arrange: "scatter", box: true, seed: 7, label: v("?8") }]), worked),
  },
  {
    id: "groups-of-five",
    title: "Counting in fives",
    note: "Seventeen counters in rows of ten, in groups of five, so they can be counted in fives and ones.",
    make: (worked) => finish(doc([{ ...newObjects("n1", 17), arrange: "fives", label: v("?17") }]), worked),
  },
  {
    id: "one-more",
    title: "One more",
    note: "Five cubes and room to draw one more. The answers copy draws the sixth cube and writes 6.",
    make: (worked) => finish(doc([{ ...newObjects("n1", 5, "cube"), answer: 1, box: true, label: v("?6") }]), worked),
  },
  {
    id: "two-groups",
    title: "Add two groups",
    note: "Four blue and three amber balls, with the first four ringed. Pupils write the total.",
    make: (worked) => finish(doc([{ ...newObjects("n1", 7, "ball"), second: 3, ring: 4, label: v("?7") }]), worked),
  },
  {
    id: "part-whole",
    title: "Part-whole model",
    note: "The whole is 9 and one part is 5. The other part is a hidden answer.",
    make: (worked) => finish(doc([{ ...newPartWhole("n1"), whole: v("9"), parts: [v("5"), v("?4")] }]), worked),
  },
  {
    id: "missing-numbers",
    title: "Missing numbers to 20",
    note: "A number track from 0 to 20 with four numbers missing. The answers copy fills them in.",
    make: (worked) => finish(doc([{ ...newTrack("n1", 0, 20), perLine: 11, hidden: [4, 9, 13, 17] }]), worked),
  },
  {
    id: "number-words",
    title: "Write the word",
    note: "Number cards for 11, 12 and 15 with a line for the word. The answers copy writes the words.",
    make: (worked) => finish(doc([11, 12, 15].map((n, k) => ({ ...newCard(`n${k + 1}`, n), word: "hidden" as const }))), worked),
  },
  {
    id: "where-is-the-teddy",
    title: "Where is the teddy?",
    note: "A teddy under a table, with a line for the position word. The answers copy writes under.",
    make: (worked) => finish(doc([{ ...newScene("n1", "under", "table", "teddy"), label: v("?under") }]), worked),
  },
  {
    id: "behind-in-front",
    title: "Behind and in front of",
    note: "A ball behind a box and a ball in front of a box. Pupils write the position words; the answers copy writes them.",
    make: (worked) =>
      finish(doc([{ ...newScene("n1", "behind"), label: v("?behind") }, { ...newScene("n2", "in-front"), label: v("?in front of") }], { letters: true }), worked),
  },
  {
    id: "position-words",
    title: "Position words",
    note: "A cat on a chair, a cup in a box, an apple above a shelf and a book between two boxes, each with a hidden position word.",
    make: (worked) =>
      finish(
        doc(
          [
            { ...newScene("n1", "on", "chair", "cat"), label: v("?on") },
            { ...newScene("n2", "in", "box", "cup"), label: v("?in") },
            { ...newScene("n3", "above", "shelf", "apple"), label: v("?above") },
            { ...newScene("n4", "between", "box", "book"), label: v("?between") },
          ],
          { perRow: 2, letters: true },
        ),
        worked,
      ),
  },
];

/** Plain starting sets (no answers) for the editor's Add menu and the connector's defaults. */
export const plainSets: { id: string; title: string; note: string; make: () => Envelope }[] = [
  { id: "empty-ten-frame", title: "Empty ten frame", note: "A ten frame with every cell empty. Click a cell to add a counter.", make: () => doc([newFrame("n1")]) },
  { id: "number-track", title: "Number track 0 to 20", note: "Every number shown, eleven to a line. Click a square to make it blank or hidden.", make: () => doc([{ ...newTrack("n1", 0, 20), perLine: 11 }]) },
  { id: "position-scene", title: "Position scene", note: "A ball on a box with a blank for the position word. Change the object, place and position in the Items card.", make: () => doc([newScene("n1")]) },
  { id: "number-cards", title: "Number cards 1 to 4", note: "Digit and word on each card.", make: () => doc([1, 2, 3, 4].map((n, k) => newCard(`n${k + 1}`, n))) },
];
