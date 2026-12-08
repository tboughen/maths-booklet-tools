/**
 * The Graph tool's distance–time and speed–time mode (Tim, 7 Dec 2026): type the journey as
 * stages and draw it on Edexcel-style axes in one press. The form is a starting point, not a
 * live link: Draw graph replaces the graph (one undo step), and the teacher edits it as usual.
 */
import { useEffect, useRef, useState } from "react";
import { Plus, Route, Trash2, X } from "lucide-react";
import {
  buildTravelGraph,
  TRAVEL_MAX_STAGES,
  travelGraphProblems,
  travelValueTitle,
  type TravelTime,
} from "../../packages/graph-core/src/travel";
import {
  DISTANCE_UNITS,
  FORM_KEY,
  readForm,
  row,
  SPEED_UNITS,
  TIME_NAMES,
  travelSpec,
  type StageRow,
  type TravelForm,
} from "./travelForm";
import type { DiagramDocumentV1 } from "../domain/types";

/** The mode opens from the Graph tool's toolbar as a dialog, so the settings column keeps its
 * height (release check, 8 Dec 2026). */
export function TravelGraphDialog({
  disabled,
  onDraw,
  onClose,
}: {
  disabled: boolean;
  /** Called with the finished graph; the editor confirms before replacing a drawn graph. */
  onDraw: (graph: DiagramDocumentV1) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<TravelForm>(readForm);
  const [problems, setProblems] = useState<string[]>([]);
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.querySelector<HTMLButtonElement>(".segmented button")?.focus();
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onClose]);
  // Kept only once the teacher changes something, so opening the dialog writes nothing.
  const edit = (next: Partial<TravelForm>) => {
    setForm((f) => {
      const changed = { ...f, ...next };
      try {
        localStorage.setItem(FORM_KEY, JSON.stringify(changed));
      } catch {
        /* Keeping the form is a convenience only. */
      }
      return changed;
    });
    setProblems([]);
  };
  const editStage = (index: number, next: Partial<StageRow>) =>
    edit({ stages: form.stages.map((s, i) => (i === index ? { ...s, ...next } : s)) });
  const speed = form.kind === "speed";
  const timeUnit = form.time === "clock" ? "minutes" : form.time;
  const valueWord = speed ? "Speed" : "Distance";
  const unit = speed ? form.speedUnit : form.distanceUnit;

  function draw() {
    const spec = travelSpec(form);
    const found = travelGraphProblems(spec);
    setProblems(found);
    if (!found.length) onDraw(buildTravelGraph(spec));
  }

  return (
    <div className="word-help-backdrop">
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="travel-dialog-title" className="word-help-dialog travel-dialog md-kit">
        <header>
          <h2 id="travel-dialog-title">Distance–time and speed–time</h2>
          <button type="button" className="word-help-dismiss" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <p>
          Type each stage's time taken and where it ends. Draw graph sets the axes, titles, scale and
          2 mm grid, and draws one line for each stage. You can then change it like any graph, and undo it.
        </p>
        <div className="panel-card">
      <fieldset className="travel-graph" disabled={disabled}>
        <div className="segmented" role="group" aria-label="Kind of travel graph">
          {(["distance", "speed"] as const).map((kind) => (
            <button key={kind} type="button" className={form.kind === kind ? "active" : ""} aria-pressed={form.kind === kind} onClick={() => edit({ kind })}>
              {kind === "distance" ? "Distance–time" : "Speed–time"}
            </button>
          ))}
        </div>
        <label className="exam-axis-select">
          <span>Time in</span>
          <select aria-label="Time in" value={form.time} onChange={(e) => edit({ time: e.target.value as TravelTime })}>
            {(Object.keys(TIME_NAMES) as TravelTime[]).map((t) => (
              <option key={t} value={t}>
                {TIME_NAMES[t]}
              </option>
            ))}
          </select>
        </label>
        {form.time === "clock" && (
          <label className="exam-axis-select">
            <span>Start time</span>
            <input aria-label="Start time" value={form.startTime} placeholder="09:00" onChange={(e) => edit({ startTime: e.target.value })} />
          </label>
        )}
        <label className="exam-axis-select">
          <span>Units</span>
          <select
            aria-label={`${valueWord} units`}
            value={unit}
            onChange={(e) => edit(speed ? { speedUnit: e.target.value } : { distanceUnit: e.target.value })}
          >
            {(speed ? SPEED_UNITS : DISTANCE_UNITS).map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </label>
        {speed ? (
          <label className="exam-axis-select">
            <span>Axis word</span>
            <select aria-label="Axis word" value={form.quantity} onChange={(e) => edit({ quantity: e.target.value as TravelForm["quantity"] })}>
              <option>Speed</option>
              <option>Velocity</option>
            </select>
          </label>
        ) : (
          <label className="exam-axis-select">
            <span>Distance from</span>
            <input aria-label="Distance from" value={form.place} placeholder="home" onChange={(e) => edit({ place: e.target.value })} />
          </label>
        )}
        <p className="panel-note">
          Axis titles: {travelValueTitle({ kind: form.kind, unit, place: form.place, quantity: form.quantity })} and{" "}
          {form.time === "clock" ? "Time" : `Time (${form.time})`}.
        </p>
        <label className="exam-axis-select">
          <span>{speed ? "Starting speed" : "Starting distance"}</span>
          <input aria-label={speed ? "Starting speed" : "Starting distance"} inputMode="decimal" value={form.startValue} onChange={(e) => edit({ startValue: e.target.value })} />
        </label>
        <table className="travel-stages">
          <thead>
            <tr>
              <th scope="col">Stage</th>
              <th scope="col">Time taken ({timeUnit})</th>
              <th scope="col">
                {speed ? "Speed at end" : "Distance at end"} ({unit})
              </th>
              <th scope="col">Pupils draw</th>
              <th scope="col">{speed ? "Shade area" : "Speed triangle"}</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {form.stages.map((stage, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td>
                  <input aria-label={`Stage ${i + 1} time taken`} inputMode="decimal" value={stage.duration} onChange={(e) => editStage(i, { duration: e.target.value })} />
                </td>
                <td>
                  <input aria-label={`Stage ${i + 1} ${speed ? "speed" : "distance"} at end`} inputMode="decimal" value={stage.value} onChange={(e) => editStage(i, { value: e.target.value })} />
                </td>
                <td>
                  <input type="checkbox" aria-label={`Stage ${i + 1} pupils draw`} checked={stage.pupilDraws} onChange={(e) => editStage(i, { pupilDraws: e.target.checked })} />
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Stage ${i + 1} ${speed ? "shade area" : "speed triangle"}`}
                    checked={stage.working}
                    onChange={(e) => editStage(i, { working: e.target.checked })}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove stage ${i + 1}`}
                    disabled={form.stages.length < 2}
                    onClick={() => edit({ stages: form.stages.filter((_, j) => j !== i) })}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          type="button"
          className="secondary-panel-button"
          disabled={form.stages.length >= TRAVEL_MAX_STAGES}
          onClick={() => {
            const last = form.stages[form.stages.length - 1];
            edit({ stages: [...form.stages, row("", last?.value ?? "")] });
          }}
        >
          <Plus size={16} aria-hidden="true" />
          <span>Add stage</span>
        </button>
        <p className="panel-note">
          {speed
            ? "Speed changes steadily across a stage. Shade area greys the area under it, for finding the distance."
            : "A stop keeps the same distance. Speed triangle adds a gradient triangle with blank sides, for finding the speed."}{" "}
          Pupils draw leaves the stage off the pupil copy and draws it on the answers copy.
        </p>
        {problems.length > 0 && (
          <ul className="field-error" role="alert">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <button type="button" className="primary-panel-button" onClick={draw}>
          <Route size={16} aria-hidden="true" />
          <span>Draw graph</span>
        </button>
      </fieldset>
        </div>
      </section>
    </div>
  );
}
