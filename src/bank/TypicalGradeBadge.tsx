import type { BankListQuestion } from "./model";
import { gradeEvidence, gradeLabel, questionGradeText, type GradeMix } from "./typicalGrade";
import { questionAoText } from "./assessmentObjective";

const partName = (label: string) => label.replace(/^\d+/, "") || label;

/**
 * Typical grade: the lowest grade at which students got at least half the marks (typicalGrade.ts).
 * "chip" is one line for the results list; "box" sits beside Select question with each part's evidence and,
 * to keep the header on one line, the question's assessment objectives.
 */
export function TypicalGradeBadge({question, variant = "chip"}: {question: Pick<BankListQuestion, "typicalGrades" | "parts" | "aos">; variant?: "chip" | "box"}) {
  const parts = question.typicalGrades;
  const ao = variant === "box" ? questionAoText(question.aos) : "";
  const aoTag = ao ? <span className="qb-grade-ao" title="Assessment objective, from Pearson"> · {ao}</span> : null;
  if (!parts?.length) return variant === "box" ? <span className="qb-grade qb-grade-box qb-grade-none" title="No Pearson results by grade for this question">Typical grade: not measured{aoTag}</span> : null;
  const text = questionGradeText(parts);
  const several = question.parts.length > 1;
  const detail = parts.map(p => `${several ? `(${partName(p.label)}) ` : ""}Grade ${gradeLabel(p.typical)}: ${gradeEvidence(p)}`).join("\n");
  if (variant === "chip") return <span className="qb-grade" title={`Typical grade: the lowest grade at which students got at least half the marks.\n${detail}`}>{text}</span>;
  return <span className="qb-grade qb-grade-box" title={detail}>
    <span className="qb-grade-figure">Typical grade {several ? parts.map(p => <span key={p.label}><span className="qb-grade-part">({partName(p.label)})</span> <b>{gradeLabel(p.typical)}</b></span>) : <b>{gradeLabel(parts[0].typical)}</b>}{aoTag}</span>
    <span className="qb-grade-source">{several ? "Lowest grade at which students got half the marks" : gradeEvidence(parts[0])}</span>
  </span>;
}

/** Navy deepens with the grade; text stays readable on every shade. */
const shade = (grade: number) => {
  const steps = ["#dbe6f3", "#c7d8ec", "#a9c3e2", "#86a9d3", "#5f8bc0", "#3f6fa8", "#2c5a8e", "#1f4672", "#1f3a5f", "#142640"];
  const i = Math.max(0, Math.min(steps.length - 1, grade - 1));
  return { background: steps[i], color: i >= 4 ? "#fff" : "#10243d" };
};

/** Edge labels shortened to fit a bar segment. */
const SHORT: Record<string, string> = { "3 or below": "≤3", "Beyond 9": "9+" };

/** The paper's marks at each typical grade, as one bar with a key; nothing when no part is measured. */
export function GradeMixBar({mix}: {mix: GradeMix}) {
  if (!mix.total || !mix.grades.length) return null;
  const words = [...mix.grades.map(g => `grade ${g.label}: ${g.marks}`), ...(mix.unmeasured ? [`not measured: ${mix.unmeasured}`] : [])].join(", ");
  return <figure className="qb-grade-mix">
    <figcaption>Typical grade mix ({mix.total} marks)</figcaption>
    <div className="qb-grade-mix-bar" role="img" aria-label={`Marks by typical grade: ${words}.`}>
      {mix.grades.map(g => <span key={g.label} style={{flexGrow: g.marks, ...shade(g.grade)}} title={`Grade ${g.label}: ${g.marks} ${g.marks === 1 ? "mark" : "marks"}`}>{SHORT[g.label] ?? g.label}</span>)}
      {mix.unmeasured > 0 && <span className="qb-grade-mix-none" style={{flexGrow: mix.unmeasured}} title={`Not measured: ${mix.unmeasured} ${mix.unmeasured === 1 ? "mark" : "marks"}`}>?</span>}
    </div>
    <p className="qb-small" aria-hidden="true">{words.charAt(0).toUpperCase() + words.slice(1)}</p>
  </figure>;
}
