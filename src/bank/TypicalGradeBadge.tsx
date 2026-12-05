import type { BankListQuestion } from "./model";
import { gradeEvidence, gradeLabel, questionGradeText } from "./typicalGrade";

const partName = (label: string) => label.replace(/^\d+/, "") || label;

/**
 * Typical grade: the lowest grade at which students got at least half the marks (typicalGrade.ts).
 * "chip" is one line for the results list; "box" sits beside Select question with each part's evidence.
 */
export function TypicalGradeBadge({question, variant = "chip"}: {question: Pick<BankListQuestion, "typicalGrades" | "parts">; variant?: "chip" | "box"}) {
  const parts = question.typicalGrades;
  if (!parts?.length) return variant === "box" ? <span className="qb-grade qb-grade-box qb-grade-none" title="No Pearson results by grade for this question">Typical grade: not measured</span> : null;
  const text = questionGradeText(parts);
  const several = question.parts.length > 1;
  const detail = parts.map(p => `${several ? `(${partName(p.label)}) ` : ""}Grade ${gradeLabel(p.typical)}: ${gradeEvidence(p)}`).join("\n");
  if (variant === "chip") return <span className="qb-grade" title={`Typical grade: the lowest grade at which students got at least half the marks.\n${detail}`}>{text}</span>;
  return <span className="qb-grade qb-grade-box" title={detail}>
    <span className="qb-grade-figure">Typical grade {several ? parts.map(p => <span key={p.label}><span className="qb-grade-part">({partName(p.label)})</span> <b>{gradeLabel(p.typical)}</b></span>) : <b>{gradeLabel(parts[0].typical)}</b>}</span>
    <span className="qb-grade-source">{several ? "Lowest grade at which students got half the marks" : gradeEvidence(parts[0])}</span>
  </span>;
}
