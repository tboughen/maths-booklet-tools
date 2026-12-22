import type { Envelope } from "../../packages/construction-core/src";
import { recipeOf } from "../../packages/construction-core/src/follow";

const GROUP_NAMES: Record<string, string> = {
  pb: "Perpendicular bisector",
  ab: "Angle bisector",
  pf: "Perpendicular from a point",
  pa: "Perpendicular at a point",
  lp: "Locus round a point",
  ls: "Locus round a line",
  lg: "Locus round a shape",
};
/**
 * A construction named the way a teacher would say it, from what it was drawn from: "Perpendicular bisector of AB",
 * "Locus 3 cm from C". Never the internal group id (audit GEO-20, GEO-24).
 */
export function constructionName(e: Envelope, g: string, capital = true): string {
  const kind = g.replace(/\d+$/, "");
  const fallback = GROUP_NAMES[kind] ?? "Construction";
  const r = recipeOf(e, g);
  const n = (r?.uses ?? []).map((id) => e.document.points.find((p) => p.id === id)?.label.text.trim() || "");
  const circle = e.document.objects.find((o) => o.group === g && o.type === "arc");
  const k = circle?.type === "arc" ? `${Math.round(circle.radius * 100) / 100} cm` : "";
  let text = fallback;
  if (r && n.every(Boolean))
    text =
      kind === "pb" ? `Perpendicular bisector of ${n[0]}${n[1]}`
      : kind === "ab" ? `Bisector of angle ${n[1]}${n[0]}${n[2]}`
      : kind === "pf" ? `Perpendicular from ${n[0]} to ${n[1]}${n[2]}`
      : kind === "pa" ? `Perpendicular to ${n[1]}${n[2]} at ${n[0]}`
      : kind === "lp" ? `Locus ${k} from ${n[0]}`
      : kind === "ls" ? `Locus ${k} from ${n[0]}${n[1]}`
      : kind === "lg" ? `Locus round shape ${n.join("")}`
      : fallback;
  return capital ? text : text[0].toLowerCase() + text.slice(1);
}
