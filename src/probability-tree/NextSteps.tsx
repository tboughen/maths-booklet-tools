import { ArrowRight } from "lucide-react";
import "./probability-quick.css";

/**
 * Next-step chips (campaign change 5): a short row under the drawing offering the step that usually comes next,
 * such as "Complete the 7 empty totals". A chip only offers: nothing happens until it is pressed, and its step is
 * one undo step like any other. Editor only, never exported.
 */
export function NextSteps({ steps, disabled }: { steps: { key: string; label: string; title?: string; run: () => void }[]; disabled?: boolean }) {
  if (!steps.length) return null;
  return (
    <div className="ns-chips" role="group" aria-label="Next steps">
      <span>Next:</span>
      {steps.map((s) => (
        <button key={s.key} type="button" className="ns-chip" disabled={disabled} title={s.title ?? "One undo step"} onClick={s.run}>
          {s.label}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
