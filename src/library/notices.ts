/**
 * The Noticeboard (docs/content/RESOURCE-LIBRARY.md, Tim 2 Dec 2026): what is for you, and how long it stays.
 *
 * A "For you" item (a lesson built from your request or rebuilt from your feedback, a reply to your comment, an answer
 * or reply on your idea) is New until you open it. Once opened it greys and drops off 7 school days later, counted with
 * the school's term dates so a teacher back from a holiday still sees what happened. A × dismisses it sooner. Nothing
 * needs clearing by hand. Marks live in this browser only; no Node or browser side effects here except the store.
 */
import { unitOf, yearShort, type Library, type Rebuilt, type Terms, type Thread } from "./model";
import type { AdaptAsked } from "./adapt";
import type { Idea } from "./ideas";

export const DROP_SCHOOL_DAYS = 7;
const MARKS_KEY = "mathsdock.noticeSeen";
const KEEP_MARKS_DAYS = 120;

/** "2 Dec" from an ISO date or time. */
export const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
/** This browser's calendar day, YYYY-MM-DD. */
export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * A weekday in a term and not a closure day. Without term dates, or outside the dates the list knows (before the first
 * term or after the last), every weekday counts, so an item still drops off when the list is out of date.
 */
export function isSchoolDay(date: string, terms?: Terms): boolean {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  if (!terms?.open.length) return true;
  const first = terms.open.reduce((a, [from]) => (from < a ? from : a), terms.open[0][0]);
  const last = terms.open.reduce((a, [, to]) => (to > a ? to : a), terms.open[0][1]);
  if (date < first || date > last) return true;
  const within = (ranges: [string, string][]) => ranges.some(([from, to]) => from <= date && date <= to);
  return within(terms.open) && !within(terms.closed);
}

/** School days after the day of `from`, up to and including today. */
export function schoolDaysSince(from: string, now: Date, terms?: Terms): number {
  const start = new Date(from);
  if (Number.isNaN(start.getTime())) return Infinity;
  const today = localDay(now);
  let n = 0;
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12);
  for (let i = 0; i < 400; i++) {
    d.setDate(d.getDate() + 1);
    const date = localDay(d);
    if (date > today) break;
    if (isSchoolDay(date, terms)) n++;
  }
  return n;
}

export type NoticeMarks = Record<string, { at: string; gone?: true }>;
export function loadMarks(): NoticeMarks {
  try {
    const v = JSON.parse(localStorage.getItem(MARKS_KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
export function saveMarks(marks: NoticeMarks) {
  try { localStorage.setItem(MARKS_KEY, JSON.stringify(marks)); } catch { /* Only a convenience. */ }
}
/** Opening keeps the first time it was opened, so looking again does not restart the 7 days. */
export const markOpened = (marks: NoticeMarks, key: string, now: Date): NoticeMarks => (marks[key] ? marks : { ...marks, [key]: { at: now.toISOString() } });
export const dismiss = (marks: NoticeMarks, key: string, now: Date): NoticeMarks => ({ ...marks, [key]: { at: marks[key]?.at ?? now.toISOString(), gone: true } });
/** Marks for items long gone are forgotten; a mark for an item still listed is kept, however old. */
export function pruneMarks(marks: NoticeMarks, now: Date, listed: Set<string>): NoticeMarks {
  const keep = now.getTime() - KEEP_MARKS_DAYS * 86_400_000;
  return Object.fromEntries(Object.entries(marks).filter(([key, m]) => listed.has(key) || Date.parse(m.at) >= keep));
}
export function noticeState(key: string, marks: NoticeMarks, now: Date, terms?: Terms): "new" | "opened" | "gone" {
  const m = marks[key];
  if (!m) return "new";
  if (m.gone || schoolDaysSince(m.at, now, terms) >= DROP_SCHOOL_DAYS) return "gone";
  return "opened";
}

export type Notice = { key: string; when: string; words: string; year?: number; unit?: string; version?: string; /** The one-off it is about, so a starter run's notice opens the Silent starters shelf. */ booklet?: string | null; title: string; idea?: number };

/**
 * Everything for this person, newest first: lessons built or rebuilt for them (while the library still holds that
 * version), the newest word from someone else on an open thread they commented on, and answers and replies on their ideas.
 */
export function forYou(rebuilt: Rebuilt[], threads: Thread[], ideas: Idea[], name: (t: Named) => string): Notice[] {
  const out: Notice[] = [];
  for (const x of rebuilt) {
    out.push({ key: `rebuilt:${x.number}:${x.updated}`, when: x.closed || x.updated, year: x.year, unit: x.unit, version: x.version, booklet: x.booklet, title: name(x), words: `${x.built ? "Built from your request" : "Rebuilt from your feedback"} · ${day(x.updated)}` });
  }
  for (const t of threads) {
    const first = t.comments.find((c) => c.mine)?.when ?? (t.requests ?? []).find((r) => r.mine)?.when;
    if (!first) continue;
    const reply = t.comments.filter((c) => !c.mine && c.when > first).at(-1);
    if (!reply) continue;
    out.push({ key: `reply:${t.number}:${reply.when}`, when: reply.when, year: t.year, unit: t.unit, version: t.version, booklet: t.booklet, title: name(t), words: `${reply.who} replied: “${reply.text}”` });
  }
  for (const i of ideas.filter((x) => x.mine)) {
    if (i.answer) out.push({ key: `idea-answer:${i.number}`, when: i.answer.when, idea: i.number, title: i.text.split("\n")[0], words: `${i.answer.who}: “${i.answer.text}”` });
    const reply = i.replies.filter((r) => !r.mine).at(-1);
    if (reply) out.push({ key: `idea-reply:${i.number}:${reply.when}`, when: reply.when, idea: i.number, title: i.text.split("\n")[0], words: `${reply.who} replied: “${reply.text}”` });
  }
  return out.sort((a, b) => (a.when < b.when ? 1 : a.when > b.when ? -1 : 0));
}

/** "nothing queued yet", or "1 new lesson, 2 changes and 1 series queued". */
export function tonightWords(lessons: number, changes: number, series: number) {
  const parts = [lessons && `${lessons} new lesson${lessons === 1 ? "" : "s"}`, changes && `${changes} change${changes === 1 ? "" : "s"}`, series && `${series} series`].filter(Boolean) as string[];
  if (!parts.length) return "Tonight: nothing queued yet";
  return `Tonight: ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} queued`;
}

export type Named = { year: number; unit: string; version: string; lesson: string | null; booklet?: string | null };
/** "Y9 A7.03 Gradient", "Y9 A7 unit booklet · Part 1", with the series when it is not Main. */
export function itemName(list: Library, t: Named) {
  const u = unitOf(list, t.year, t.unit);
  const series = t.version === "Main" ? "" : ` · ${t.version}`;
  if (t.booklet) return `${yearShort(list, t.year)} ${t.unit} whole booklet${t.booklet === "Unit booklet" ? "" : ` · ${t.booklet}`}${series}`;
  const title = t.lesson ? u?.lessons?.find((l) => l.code === t.lesson)?.title ?? list.resources.find((r) => r.year === t.year && r.unit === t.unit && r.lesson === t.lesson)?.title ?? "" : u?.title ?? "";
  return `${yearShort(list, t.year)} ${t.lesson ?? t.unit} ${title}`.trim() + series;
}
export const seriesName = (a: AdaptAsked, list?: Library) => `${list ? yearShort(list, a.year) : `Y${a.year}`} ${a.lesson ?? a.unit} · ${a.name}`;

/** A lesson is made when the library holds it; a request for one not made is a new build. */
export const isMade = (list: Library, t: Thread) => t.kind === "booklet" || list.resources.some((r) => r.year === t.year && r.unit === t.unit && r.version === t.version && r.lesson === t.lesson);
export type BoardGroups = { asks: Thread[]; changes: Thread[]; units: Thread[]; series: AdaptAsked[] };
export function boardGroups(list: Library, threads: Thread[], series: AdaptAsked[]): BoardGroups {
  return {
    asks: threads.filter((t) => t.kind === "lesson" && !isMade(list, t)),
    changes: threads.filter((t) => t.kind !== "unit" && isMade(list, t)),
    units: threads.filter((t) => t.kind === "unit"),
    series,
  };
}
export const boardItems = (g: BoardGroups): (Thread | AdaptAsked)[] => [...g.asks, ...g.changes, ...g.units, ...g.series];
/** Came in since the Noticeboard was last opened: a series asked for, or a thread's newest word from someone else. */
export function isNew(x: Thread | AdaptAsked, seen: string) {
  if (!seen) return true;
  if (!("comments" in x)) return !x.mine && x.when > seen;
  const theirs = x.comments.filter((c) => !c.mine).map((c) => c.when);
  const asked = (x.requests ?? []).filter((r) => !r.mine).map((r) => r.when);
  return [...theirs, ...asked].some((when) => when > seen);
}
/** What this person asked for that is still to build. Built ones move to the Inbox. */
export const myWaiting = (threads: Thread[], series: AdaptAsked[]) => ({ lessons: threads.filter((t) => t.newLesson && t.requests?.some((r) => r.mine)), series: series.filter((a) => a.mine) });
/** An idea someone else shared since the Noticeboard was last opened, still open. */
export const isNewIdea = (i: Idea, seen: string) => !i.mine && !i.answer && (!seen || i.when > seen);

export type ShownNotice = Notice & { state: "new" | "opened" };
