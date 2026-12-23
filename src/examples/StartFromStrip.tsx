import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import type { GalleryExample } from "./galleryCatalogue";
import { previewUrl, svgThumb } from "./examplePreviews";
import "./start-from.css";

/**
 * "Start from" (campaign change 3, Dec 2026): a strip of four to six real example pictures under the toolbar. One
 * press opens the example ready to change, as one undoable step (no confirm: Undo puts the teacher's diagram back).
 * "All examples" opens the gallery. The strip folds away with ×, remembered on this device, and is never exported.
 */
/** A start that is not a gallery example (a tool's own starting diagram): its picture is drawn in the page. */
export interface StartFromLead<T> {
  id: string;
  title: string;
  make: () => T;
  /** The diagram's SVG, drawn once when the strip first shows. */
  picture: () => string;
}

export function StartFromStrip<T>({
  tool,
  examples,
  ids,
  lead = [],
  current,
  disabled = false,
  onUse,
}: {
  /** Starts shown before the gallery examples, such as the diagram a first visit opens on. */
  lead?: StartFromLead<T>[];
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
  const picked = ids.map((id) => examples.find((e) => e.id === id)).filter((e): e is GalleryExample<T> => !!e);
  const chosen = [
    ...lead.map((item) => ({ id: item.id, title: item.title, make: () => item.make(), picture: item.picture })),
    ...picked.map((example) => ({ id: example.id, title: example.title, make: () => example.make(false), picture: undefined })),
  ];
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
              onClick={() => onUse(example.make(), example.title, example.id)}
            >
              {current === example.id && (
                <em className="start-from-now">
                  <Check size={11} aria-hidden="true" /> Now
                </em>
              )}
              {example.picture ? <Drawn svg={example.picture} /> : <img src={previewUrl(example.id)} alt="" width={64} height={36} loading="lazy" />}
              <span>{example.title}</span>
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

/** A lead start's picture, drawn once when it first shows. */
function Drawn({ svg }: { svg: () => string }) {
  const [src] = useState(() => {
    try {
      return svgThumb(svg());
    } catch {
      return "";
    }
  });
  return src ? <img src={src} alt="" width={64} height={36} /> : <span className="start-from-blank" aria-hidden="true" />;
}
