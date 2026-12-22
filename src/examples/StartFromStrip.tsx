import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import type { GalleryExample } from "./galleryCatalogue";
import { previewUrl } from "./examplePreviews";
import "./start-from.css";

/**
 * "Start from" (campaign change 3, Dec 2026): a strip of four to six real example pictures under the toolbar. One
 * press opens the example ready to change, as one undoable step (no confirm: Undo puts the teacher's diagram back).
 * "All examples" opens the gallery. The strip folds away with ×, remembered on this device, and is never exported.
 */
export function StartFromStrip<T>({
  tool,
  examples,
  ids,
  current,
  disabled = false,
  onUse,
}: {
  /** The tool id, for remembering that the strip was folded away. */
  tool: string;
  examples: GalleryExample<T>[];
  /** The gallery ids to show, in order. */
  ids: string[];
  /** The example now showing, ticked "Now", or null once the teacher has changed it. */
  current?: string | null;
  disabled?: boolean;
  onUse: (resource: T, title: string, id: string) => void;
}) {
  const key = `mathsdock:start-from-folded:${tool}`;
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  const fold = (value: boolean) => {
    setFolded(value);
    try {
      if (value) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {
      /* Folding still works for this visit. */
    }
  };
  const chosen = ids.map((id) => examples.find((e) => e.id === id)).filter((e): e is GalleryExample<T> => !!e);
  if (folded)
    return (
      <div className="start-from start-from--folded">
        <button type="button" className="start-from-unfold" onClick={() => fold(false)}>
          Start from an example…
        </button>
      </div>
    );
  return (
    <section className="start-from" aria-label="Start from an example">
      <div className="start-from-lead">
        <strong>Start from</strong>
        <span>Each opens ready to change. Undo puts yours back.</span>
      </div>
      <ul className="start-from-list">
        {chosen.map((example) => (
          <li key={example.id}>
            <button
              type="button"
              className="start-from-card"
              data-example-id={example.id}
              aria-current={current === example.id ? "true" : undefined}
              disabled={disabled}
              onClick={() => onUse(example.make(false), example.title, example.id)}
            >
              <img src={previewUrl(example.id)} alt="" width={120} height={60} loading="lazy" />
              <span>
                {current === example.id && (
                  <>
                    <Check size={12} aria-hidden="true" /> Now ·{" "}
                  </>
                )}
                {example.title}
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="start-from-card start-from-all"
            disabled={disabled}
            onClick={(event) =>
              event.currentTarget
                .closest(".editor-card")
                ?.querySelector<HTMLButtonElement>(".example-launch-button")
                ?.click()
            }
          >
            <span>All examples</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </li>
      </ul>
      <button type="button" className="start-from-close" aria-label="Hide Start from" title="Hide Start from" onClick={() => fold(true)}>
        <X size={16} aria-hidden="true" />
      </button>
    </section>
  );
}
