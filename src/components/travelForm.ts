/** The distance–time and speed–time form: what the teacher types, kept on this device. */
import { parseTimeOfDay } from "../../packages/graph-core/src/axes";
import type { TravelGraphSpec, TravelKind, TravelTime } from "../../packages/graph-core/src/travel";

export interface StageRow {
  duration: string;
  value: string;
  pupilDraws: boolean;
  working: boolean;
}

export interface TravelForm {
  kind: TravelKind;
  time: TravelTime;
  startTime: string;
  distanceUnit: string;
  speedUnit: string;
  place: string;
  quantity: "Speed" | "Velocity";
  startValue: string;
  stages: StageRow[];
}

export const TRAVEL_CARD_TITLE = "Distance–time and speed–time";
export const FORM_KEY = "maths-booklet-tools:travel-form:v1";
export const DISTANCE_UNITS = ["km", "m", "miles"] as const;
export const SPEED_UNITS = ["m/s", "km/h", "mph"] as const;
export const TIME_NAMES: Record<TravelTime, string> = { seconds: "Seconds", minutes: "Minutes", hours: "Hours", clock: "Clock times" };

export const row = (duration: string, value: string): StageRow => ({ duration, value, pupilDraws: false, working: false });
export const DEFAULT_TRAVEL_FORM: TravelForm = {
  kind: "distance",
  time: "clock",
  startTime: "09:00",
  distanceUnit: "km",
  speedUnit: "m/s",
  place: "home",
  quantity: "Speed",
  startValue: "0",
  stages: [row("30", "12"), row("20", "12"), row("40", "0")],
};

const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** The form kept on this device, field by field: anything unreadable falls back to the example. */
export function readForm(): TravelForm {
  const d = DEFAULT_TRAVEL_FORM;
  try {
    const kept = JSON.parse(localStorage.getItem(FORM_KEY) ?? "null") as Record<string, unknown> | null;
    if (!kept || typeof kept !== "object") return d;
    const stages = Array.isArray(kept.stages)
      ? kept.stages
          .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
          .slice(0, 10)
          .map((s) => ({ duration: text(s.duration, ""), value: text(s.value, ""), pupilDraws: s.pupilDraws === true, working: s.working === true }))
      : [];
    return {
      kind: oneOf(kept.kind, ["distance", "speed"] as const, d.kind),
      time: oneOf(kept.time, ["seconds", "minutes", "hours", "clock"] as const, d.time),
      startTime: text(kept.startTime, d.startTime),
      distanceUnit: oneOf<string>(kept.distanceUnit, DISTANCE_UNITS, d.distanceUnit),
      speedUnit: oneOf<string>(kept.speedUnit, SPEED_UNITS, d.speedUnit),
      place: text(kept.place, d.place),
      quantity: oneOf(kept.quantity, ["Speed", "Velocity"] as const, d.quantity),
      startValue: text(kept.startValue, d.startValue),
      stages: stages.length ? stages : d.stages,
    };
  } catch {
    return d;
  }
}

/** 12, 2.5, 1/2 or 1 1/2, with an optional minus sign (refused later with its own message);
 * NaN for anything else, so the problem list names the stage. */
export function parseAmount(text: string): number {
  const raw = text.trim().replace(/^[−-]\s*/, "");
  const sign = raw === text.trim() ? 1 : -1;
  if (/^\d+(\.\d+)?$/.test(raw) || /^\.\d+$/.test(raw)) return sign * Number(raw);
  const mixed = raw.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (mixed && Number(mixed[3]) > 0) return sign * (Number(mixed[1] ?? 0) + Number(mixed[2]) / Number(mixed[3]));
  return Number.NaN;
}

export function travelSpec(form: TravelForm): TravelGraphSpec {
  const start = form.time === "clock" ? parseTimeOfDay(form.startTime) : null;
  return {
    kind: form.kind,
    time: form.time,
    ...(form.time === "clock" ? { startTime: start ?? Number.NaN } : {}),
    unit: form.kind === "speed" ? form.speedUnit : form.distanceUnit,
    place: form.place,
    quantity: form.quantity,
    startValue: parseAmount(form.startValue),
    stages: form.stages.map((s) => ({
      duration: parseAmount(s.duration),
      value: parseAmount(s.value),
      pupilDraws: s.pupilDraws,
      working: s.working,
    })),
  };
}

