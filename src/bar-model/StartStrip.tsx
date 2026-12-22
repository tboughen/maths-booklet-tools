import { useState } from "react";
import { X } from "lucide-react";
import { plainShapes } from "../../packages/bar-model-core/src/plain";
import { previewUrl } from "../examples/examplePreviews";
import type { Envelope } from "../../packages/bar-model-core/src/v3";

const HIDE_KEY = "maths-booklet-tools:bar-model:start-strip-hidden";
const SHORT: Record<string, string> = {
  sharing: "Sharing in a ratio",
  "equal-parts": "Equal parts",
  compare: "Two bars compared",
  "part-whole": "Part–whole",
  percentage: "Percentage bar",
};

/**
 * "Start from" (campaign change 3): the plain examples as real pictures under the toolbar. One click
 * opens one as an undoable step (no confirm); "All examples" opens the gallery.
 */
export function StartStrip({
  current,
  disabled,
  onUse,
}: {
  /** The sourceId of the model on screen, to tick the example it started from. */
  current?: string;
  disabled: boolean;
  onUse: (envelope: Envelope, title: string) => void;
}) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(HIDE_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  return (
    <div className="bm-start" role="region" aria-label="Start from">
      <div className="bm-start-words">
        <strong>Start from</strong>
        <span>Each opens ready to change. Undo puts yours back.</span>
      </div>
      <div className="bm-start-list">
        {plainShapes.map((s) => {
          const now = current === `plain-${s.id}`;
          return (
            <button
              key={s.id}
              type="button"
              className={`bm-start-item${now ? " bm-start-item--now" : ""}`}
              aria-pressed={now}
              disabled={disabled}
              title={s.note}
              onClick={() => onUse(s.make(), s.title)}
            >
              <img src={previewUrl(`bar-plain-${s.id}`)} alt="" />
              <span>
                {now && <b>✓ Now · </b>}
                {SHORT[s.id] ?? s.title}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          className="bm-start-item bm-start-all"
          disabled={disabled}
          onClick={(ev) => ev.currentTarget.closest(".editor-card")?.querySelector<HTMLButtonElement>(".example-launch-button")?.click()}
        >
          All examples →
        </button>
      </div>
      <button
        type="button"
        className="bm-start-close"
        aria-label="Hide Start from"
        title="Hide Start from (Examples stays in the toolbar)"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem(HIDE_KEY, "1");
          } catch {
            /* the strip simply comes back next time */
          }
        }}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
