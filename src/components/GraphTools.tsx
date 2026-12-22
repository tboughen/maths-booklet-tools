import { Circle, CornerDownLeft, MousePointer2, Plus, Route, Slash, Spline, SquareDashed, Triangle, X } from "lucide-react";
import type { DrawingTool } from "../domain/types";

const tools: Array<{
  id: DrawingTool;
  label: string;
  help: string;
  icon: typeof MousePointer2;
}> = [
  {
    id: "select",
    label: "Select",
    help: "Select and edit an object",
    icon: MousePointer2,
  },
  { id: "point", label: "Point", help: "Click to add a cross", icon: X },
  {
    id: "segment",
    label: "Segment",
    help: "Drag between two positions",
    icon: Slash,
  },
];

export function GraphTools({
  tool,
  onToolChange,
  onEquation,
  onShape,
  onRegion,
  onCurve,
  onReading,
  onCircle,
  onFunction,
  onTravel,
  part = "all",
}: {
  /** "main": the everyday tools first (campaign change 3); "more": the rest, for the More options card. */
  part?: "all" | "main" | "more";
  tool: DrawingTool;
  onToolChange: (tool: DrawingTool) => void;
  onEquation: () => void;
  onShape?: () => void;
  onRegion?: () => void;
  onCurve?: () => void;
  onReading?: () => void;
  onCircle?: () => void;
  onFunction?: () => void;
  /** Opens the distance–time and speed–time journey form. */
  onTravel?: () => void;
}) {
  const others = (
    <>
      {onShape && (
        <button className="secondary-panel-button" onClick={onShape}>
          <Triangle size={16} aria-hidden="true" />
          <span>Add shape</span>
        </button>
      )}
      {onRegion && (
        <button className="secondary-panel-button" onClick={onRegion}>
          <SquareDashed size={16} aria-hidden="true" />
          <span>Shade a region</span>
        </button>
      )}
      {onCurve && (
        <button className="secondary-panel-button" onClick={onCurve}>
          <Spline size={16} aria-hidden="true" />
          <span>Graph through points</span>
        </button>
      )}
      {onFunction && (
        <button className="secondary-panel-button" onClick={onFunction}>
          <Spline size={16} aria-hidden="true" />
          <span>Equation curve</span>
        </button>
      )}
      {onCircle && (
        <button className="secondary-panel-button" onClick={onCircle}>
          <Circle size={16} aria-hidden="true" />
          <span>Add circle</span>
        </button>
      )}
      {onReading && (
        <button className="secondary-panel-button" onClick={onReading}>
          <CornerDownLeft size={16} aria-hidden="true" />
          <span>Reading lines</span>
        </button>
      )}
    </>
  );
  if (part === "more") return <div className="graph-tools graph-tools--more" role="group" aria-label="More drawing tools">{others}</div>;
  return (
    <section className="panel-card graph-tools">
      <h2>Drawing tools</h2>
      <div className="tool-group" role="group" aria-label="Drawing tool">
        {tools.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className="tool-button"
              aria-pressed={tool === item.id}
              title={item.help}
              onClick={() => onToolChange(item.id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      <button className="secondary-panel-button" onClick={onEquation}>
        <Plus size={16} aria-hidden="true" />
        <span>Line by equation</span>
      </button>
      {/* In place of a note that repeated the hint under the graph, so the column keeps its height
          (release check, 8 Dec 2026). */}
      {onTravel ? (
        <button className="secondary-panel-button" onClick={onTravel}>
          <Route size={16} aria-hidden="true" />
          <span>Distance–time or speed–time</span>
        </button>
      ) : (
        <p className="panel-note">
          Choose a tool, then click or drag on the grid. Adjust its size at the
          axis ends.
        </p>
      )}
      {part === "all" && others}
    </section>
  );
}
