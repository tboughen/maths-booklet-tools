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
import { matchPrior } from "../editor-kit/matchPrior";

/**
 * Type the maths (campaign change 4) for spinners, dice and bags: one line lists the labels in order, as a teacher
 * would write them on the board. "A, B, B, C, A" is a five-sector spinner; "3 R, 2 B" is a bag of three R counters
 * and two B counters. Labels are kept exactly as typed and nothing is worked out. Each label keeps what pupils see
 * of it, except that an emptied pupil space becomes a plain blank, as everywhere else.
 */

const split = (text: string) => text.split(",").map((t) => t.trim());

/** A label typed over the label it continues (or a new one): it keeps what pupils see, unless emptied from a pupil space. */
function relabelled(prior: Value | undefined, t: string): Value {
  if (t.length > MAX_TEXT) throw Error(`"${t}" is longer than ${MAX_TEXT} characters. Use a shorter label.`);
  const v = { ...(prior ?? value()), text: t };
  if (!t && v.show === "hidden") v.show = "show";
  return v;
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
    // Labels, with their fills and what pupils see, follow their text first and then their place (matchPrior),
    // so typing a sector in front of a pupil space does not move the pupil space onto another label.
    const resized = o.sectors.length !== texts.length;
    const priors = matchPrior(o.sectors, texts, (s) => s.label.text);
    // Fixed angles no longer add to 360° once the count changes: the sectors share equally. Otherwise each sector
    // keeps its angle, and a new label takes an angle left over, so they still add to 360°.
    const spare = o.sectors.filter((s) => !priors.includes(s)).map((s) => s.angle);
    o.sectors = texts.map((t, i) => {
      const prior = priors[i];
      return { label: relabelled(prior?.label, t), fill: prior?.fill ?? "none", angle: resized ? null : prior ? prior.angle : (spare.shift() ?? null) };
    });
  });
}

/** "1, 2, 3": the faces of a dice, front, top and right for a cube, or left to right in a row. */
export function setFaces(e: Envelope, objectId: string, text: string): Envelope {
  const texts = split(text);
  return updateObject(e, objectId, (o) => {
    if (o.type !== "dice") throw Error("Only a dice has faces.");
    if (o.view === "cube" && texts.length !== 3) throw Error("A cube shows three faces: front, top and right, such as 3, 1, 2.");
    if (texts.length < 1 || texts.length > MAX_FACES) throw Error(`A row shows 1 to ${MAX_FACES} faces, such as 1, 2, 3, 4, 5, 6.`);
    const priors = matchPrior(o.faces, texts, (f) => f.text);
    o.faces = texts.map((t, i) => relabelled(priors[i], t));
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
    const priors = matchPrior(o.groups, groups.map((g) => g.label), (x) => x.label.text);
    o.groups = groups.map((g, i) => {
      const old = priors[i];
      return { label: relabelled(old?.label, g.label), fill: old?.fill ?? FILLS[i % FILLS.length], count: g.count };
    });
  });
}
