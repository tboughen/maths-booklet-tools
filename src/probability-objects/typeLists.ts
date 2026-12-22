import {
  FILLS,
  MAX_COUNTERS,
  MAX_FACES,
  MAX_GROUPS,
  MAX_SECTORS,
  MAX_TEXT,
  MIN_SECTORS,
  updateObject,
  value,
  type Envelope,
  type ProbabilityObject,
  type Value,
} from "../../packages/probability-objects-core/src";

/**
 * Type the maths (campaign change 4) for spinners, dice and bags: one line lists the labels in order, as a teacher
 * would write them on the board. "A, B, B, C, A" is a five-sector spinner; "3 R, 2 B" is a bag of three R counters
 * and two B counters. Labels are kept exactly as typed and nothing is worked out. Each label keeps what pupils see
 * of it, except that an emptied pupil space becomes a plain blank, as everywhere else.
 */

const split = (text: string) => text.split(",").map((t) => t.trim());

function relabel(list: Value[], texts: string[]) {
  texts.forEach((t, i) => {
    if (t.length > MAX_TEXT) throw Error(`"${t}" is longer than ${MAX_TEXT} characters. Use a shorter label.`);
    const v = list[i] ?? value();
    v.text = t;
    if (!t && v.show === "hidden") v.show = "show";
    list[i] = v;
  });
}

/** What the list field shows for an object. */
export function listOf(o: ProbabilityObject): string {
  if (o.type === "spinner") return o.sectors.map((s) => s.label.text).join(", ");
  if (o.type === "dice") return o.faces.map((f) => f.text).join(", ");
  return o.groups.map((g) => (g.label.text ? `${g.count} ${g.label.text}` : `${g.count}`)).join(", ");
}

/** "A, B, B, C, A": the sectors of a spinner, in order clockwise. Sectors that stay keep their fill and angle. */
export function setSectors(e: Envelope, objectId: string, text: string): Envelope {
  const texts = split(text);
  if (texts.length < MIN_SECTORS || texts.length > MAX_SECTORS)
    throw Error(`A spinner has ${MIN_SECTORS} to ${MAX_SECTORS} sectors. Separate the labels with commas, such as A, B, B, C.`);
  return updateObject(e, objectId, (o) => {
    if (o.type !== "spinner") throw Error("Only a spinner has sectors.");
    const resized = o.sectors.length !== texts.length;
    while (o.sectors.length > texts.length) o.sectors.pop();
    while (o.sectors.length < texts.length) o.sectors.push({ label: value(), fill: "none", angle: null });
    // Fixed angles no longer add to 360° once the count changes: the sectors share equally.
    if (resized) for (const s of o.sectors) s.angle = null;
    const labels = o.sectors.map((s) => s.label);
    relabel(labels, texts);
    o.sectors.forEach((s, i) => (s.label = labels[i]));
  });
}

/** "1, 2, 3": the faces of a dice, front, top and right for a cube, or left to right in a row. */
export function setFaces(e: Envelope, objectId: string, text: string): Envelope {
  const texts = split(text);
  return updateObject(e, objectId, (o) => {
    if (o.type !== "dice") throw Error("Only a dice has faces.");
    if (o.view === "cube" && texts.length !== 3) throw Error("A cube shows three faces: front, top and right, such as 3, 1, 2.");
    if (texts.length < 1 || texts.length > MAX_FACES) throw Error(`A row shows 1 to ${MAX_FACES} faces, such as 1, 2, 3, 4, 5, 6.`);
    o.faces = o.faces.slice(0, texts.length);
    relabel(o.faces, texts);
  });
}

/** Reads one group of counters: "3 R", "R 3", "3 × R", "3" (plain counters). */
function readGroup(t: string): { count: number; label: string } {
  const m = /^(\d+)\s*(?:(?:[×*]|x(?=\s))\s*)?(.*)$/i.exec(t) ?? /^(.*?)\s*(?:(?:[×*]|x(?=\s))\s*)?(\d+)$/i.exec(t);
  if (!m) throw Error(`Write each group as a number of counters and its label, such as 3 R, 2 B. "${t}" has no number.`);
  const [count, label] = /^\d+$/.test(m[1]) ? [Number(m[1]), m[2]] : [Number(m[2]), m[1]];
  if (count < 1) throw Error("Each group needs at least one counter.");
  return { count, label: label.trim() };
}

/** "3 R, 2 B": the groups of counters in a bag. Groups that stay keep their fill. */
export function setCounters(e: Envelope, objectId: string, text: string): Envelope {
  const groups = split(text).filter(Boolean).map(readGroup);
  if (groups.length < 1 || groups.length > MAX_GROUPS) throw Error(`A bag has 1 to ${MAX_GROUPS} groups of counters, such as 3 R, 2 B.`);
  const total = groups.reduce((a, g) => a + g.count, 0);
  if (total > MAX_COUNTERS) throw Error(`A bag holds at most ${MAX_COUNTERS} counters; these make ${total}.`);
  return updateObject(e, objectId, (o) => {
    if (o.type !== "bag") throw Error("Only a bag has counters.");
    o.groups = groups.map((g, i) => {
      const old = o.groups[i];
      const labels = [old?.label ?? value()];
      relabel(labels, [g.label]);
      return { label: labels[0], fill: old?.fill ?? FILLS[i % FILLS.length], count: g.count };
    });
  });
}
