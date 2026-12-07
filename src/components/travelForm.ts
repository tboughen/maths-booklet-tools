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
export const DISTANCE_UNITS = ["km", "m", "miles"];
export const SPEED_UNITS = ["m/s", "km/h", "mph"];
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

export function readForm(): TravelForm {
  try {
    const kept = JSON.parse(localStorage.getItem(FORM_KEY) ?? "null") as Partial<TravelForm> | null;
    if (kept && Array.isArray(kept.stages)) return { ...DEFAULT_TRAVEL_FORM, ...kept };
  } catch {
    /* A form that cannot be read starts afresh. */
  }
  return DEFAULT_TRAVEL_FORM;
}

/** 12, 2.5, 1/2 or 1 1/2; NaN for anything else, so the problem list names the stage. */
export function parseAmount(text: string): number {
  const t = text.trim();
  if (/^\d+(\.\d+)?$/.test(t) || /^\.\d+$/.test(t)) return Number(t);
  const mixed = t.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (mixed && Number(mixed[3]) > 0) return Number(mixed[1] ?? 0) + Number(mixed[2]) / Number(mixed[3]);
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

