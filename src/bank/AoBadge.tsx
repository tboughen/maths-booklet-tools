import type { BankListQuestion } from "./model";
import { AO_NAMES, AO_TARGETS, AOS, questionAoText, type AoMix } from "./assessmentObjective";

const partName = (label: string) => label.replace(/^\d+/, "") || label;

/** The question's assessment objectives from Pearson, e.g. "AO1 and AO3"; nothing when none is given. */
export function AoBadge({question}: {question: Pick<BankListQuestion, "aos" | "parts">}) {
  const parts = question.aos;
  if (!parts?.length) return null;
  const several = question.parts.length > 1;
  const detail = parts.map(p => `${several ? `(${partName(p.label)}) ` : ""}AO${p.ao}: ${AO_NAMES[p.ao]}${p.borrowed ? " (from the other tier's paper)" : ""}`).join("\n");
  return <span className="qb-grade qb-ao" title={`Assessment objective, from Pearson.\n${detail}`}>{questionAoText(parts)}</span>;
}

const percent = (part: number, whole: number) => whole ? Math.round(100 * part / whole) : 0;

/** The paper's marks on AO1 to AO3 against Edexcel's target for the tier; nothing when no part has an AO. */
export function AoMixLine({mix}: {mix: AoMix}) {
  const given = AOS.reduce((n, a) => n + mix.marks[a], 0);
  if (!given) return null;
  const target = (tier: "F" | "H") => `${tier === "F" ? "Foundation" : "Higher"} ${AOS.map(a => `${AO_TARGETS[tier][a]}%`).join(" / ")}`;
  return <p className="qb-small qb-ao-mix">
    <strong>Assessment objectives:</strong> {AOS.map(a => `AO${a} ${mix.marks[a]} ${mix.marks[a] === 1 ? "mark" : "marks"} (${percent(mix.marks[a], given)}%)`).join(", ")}
    {mix.unknown > 0 ? `; ${mix.unknown} ${mix.unknown === 1 ? "mark" : "marks"} not given` : ""}. Edexcel's target: {mix.tier ? target(mix.tier) : `${target("F")}, ${target("H")}`}.
  </p>;
}
