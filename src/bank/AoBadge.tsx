import type { BankListQuestion } from "./model";
import { AO_TARGETS, AOS, aoDetail, questionAoText, type AoMix } from "./assessmentObjective";

/** The question's assessment objectives from Pearson, e.g. "AO1 and AO3"; nothing when none is given. */
export function AoBadge({question}: {question: Pick<BankListQuestion, "aos" | "parts">}) {
  const parts = question.aos;
  if (!parts?.length) return null;
  return <span className="qb-grade qb-ao" title={aoDetail(question)}>{questionAoText(parts)}</span>;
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
