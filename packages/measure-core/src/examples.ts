import { envelopeOf, forView, newBalance, newCompare, newDial, newRuler, value, type Envelope, type Picture, type Value } from "./index";

/** "?7" is a hidden answer; "" is a pupil blank; "-" prints nothing. */
const v = (t: string): Value => (t === "-" ? value("", "omit") : t.startsWith("?") ? value(t.slice(1), "hidden") : value(t));
const finish = (e: Envelope, worked: boolean) => (worked ? forView(e, "answer") : e);
const make = (p: Picture) => (worked: boolean) => finish(envelopeOf(p), worked);

/**
 * Editable starting points in the forms of the Entry Level Certificate Entry 1 measures components (spec 15.1
 * measure a line to the whole centimetre, 16.1 read simple scales; compare lengths and heights, heavier and
 * lighter) and the Foundation "measure the length of the line" question. Readings and rings stay hidden for pupils.
 */
export const examples: { id: string; title: string; note: string; make: (worked: boolean) => Envelope }[] = [
  {
    id: "ruler-pencil",
    title: "How long is the pencil?",
    note: "A 7 cm pencil from 0 on a true-size 10 cm ruler (ELC 15.1). The length is a hidden answer: pupils see ... cm.",
    make: make({ ...newRuler("pencil", 7), reading: v("?7") }),
  },
  {
    id: "ruler-not-at-zero",
    title: "Not starting at 0",
    note: "A crayon from 2 cm to 8 cm, so pupils count on or subtract. The length, 6 cm, is hidden.",
    make: make({ ...newRuler("crayon", 6), startCm: 2, reading: v("?6") }),
  },
  {
    id: "measure-the-line",
    title: "Measure the line",
    note: "A true-size 8 cm line with no ruler: pupils measure it with their own ruler (ELC 15.1; Foundation papers). 8 cm is hidden.",
    make: make({ ...newRuler("line", 8), ruler: false, reading: v("?8") }),
  },
  {
    id: "worm-ruler",
    title: "How long is the worm?",
    note: "A 5 cm worm on a 6 cm ruler with millimetre ticks. The length is hidden.",
    make: make({ ...newRuler("worm", 5, 6), mm: true, reading: v("?5") }),
  },
  {
    id: "ribbon-half-cm",
    title: "Half centimetres",
    note: "A 4.5 cm ribbon on a ruler with millimetre ticks, the next step after whole centimetres. 4.5 cm is hidden.",
    make: make({ ...newRuler("ribbon", 4.5, 8), mm: true, reading: v("?4.5") }),
  },
  {
    id: "longest-pencil",
    title: "Which is the longest?",
    note: "Three pencils, A, B and C, lined up at the left. The answers copy rings B, the longest.",
    make: make({ ...newCompare("objects", [6, 9, 4]), answer: [1] }),
  },
  {
    id: "shortest-ribbon",
    title: "Which is the shortest?",
    note: "Two ribbons that do not start in the same place, so pupils compare ends carefully. The answers copy rings A.",
    make: make({ ...newCompare("objects", [5, 7]), object: "ribbon", items: [{ size: 5, offsetCm: 2 }, { size: 7, offsetCm: 0 }], answer: [0] }),
  },
  {
    id: "tallest-tower",
    title: "Which tower is the tallest?",
    note: "Three towers of unit cubes (5, 3 and 7 cubes). The answers copy rings C.",
    make: make({ ...newCompare("towers", [5, 3, 7]), answer: [2] }),
  },
  {
    id: "kitchen-scale-kg",
    title: "Read the scale (kg)",
    note: "A dial from 0 to 10 kg, numbered every kilogram with half-kilogram ticks, the pointer at 6 kg (ELC 16.1). 6 is hidden.",
    make: make({ ...newDial("kg", 10, 1, 2, 6), reading: v("?6") }),
  },
  {
    id: "scale-grams",
    title: "Read the scale (g)",
    note: "A kitchen dial from 0 to 1000 g, numbered every 100 g with 50 g ticks, the pointer at 400 g. 400 is hidden.",
    make: make({ ...newDial("g", 1000, 100, 2, 400), sizeMm: 80, reading: v("?400") }),
  },
  {
    id: "balance-heavier",
    title: "Which is heavier?",
    note: "A balance with a ball (A) and a box (B); the ball's pan is lower. The answers copy rings A.",
    make: make({ ...newBalance(["ball", "box"], "left"), answer: [0] }),
  },
  {
    id: "balance-lighter",
    title: "Which is lighter?",
    note: "A tin (A) and a cube (B); the cube's pan is lower, so the tin is lighter. The answers copy rings A.",
    make: make({ ...newBalance(["tin", "cube"], "right"), answer: [0] }),
  },
];
/** Plain starting points for the gallery: one of each picture. */
export const plainSets: { id: string; title: string; note: string; make: () => Envelope }[] = [
  { id: "plain-ruler", title: "Ruler and pencil", note: "A pencil on a true-size 10 cm ruler, with a blank for its length.", make: () => envelopeOf(newRuler()) },
  { id: "plain-compare", title: "Compare lengths", note: "Three pencils lettered A, B and C.", make: () => envelopeOf(newCompare()) },
  { id: "plain-dial", title: "Scale dial", note: "A 0 to 10 kg dial with a blank for the reading.", make: () => envelopeOf(newDial()) },
  { id: "plain-balance", title: "Balance", note: "A ball and a box on a balance, the ball lower.", make: () => envelopeOf(newBalance()) },
];
