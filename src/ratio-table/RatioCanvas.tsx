import { speakRatio } from "./speakRatio";
import { spokenHeading, type RatioCell, type RatioTransition } from "../../packages/ratio-table-core/src/schema";
import { previewArt } from "../export/worked";
import { useEffect, useRef } from "react";
import { useResourceViewport, fitResource } from "../site/useResourceFit";
import type { CSSProperties } from "react";
import { StructureStepper } from "../site/StructureStepper";
import {
  ratioMetrics,
  renderRatioSvg,
} from "../../packages/ratio-table-core/src/interchange";
import type {
  RatioEnvelope,
  RatioOperation,
} from "../../packages/ratio-table-core/src/interchange";
import { NumberInput } from "./NumberInput";
import { HeadingInput } from "./HeadingInput";
import { headingText, headingFromText } from "./headingText";
import { cellValue, typedCell } from "./cellVisibility";
import { TARGET_TIP, TARGET_TIP_SPACE } from "../editor-kit/visibility";
import {
  labelSlot,
  labelStart,
  numberWidth,
  stepLanes,
  textWidth,
} from "../../packages/ratio-table-core/src/svg";

export type RatioSelection =
  | { kind: "cell"; rowId: string; column: number }
  | { kind: "heading"; column: number }
  | { kind: "step"; from: string }
  | { kind: "headings" }
  | null;

export function RatioCanvas({
  envelope,
  zoom,
  guides,
  view = "pupil",
  inputVersion,
  disabled,
  structureDisabled,
  pendingInputs,
  selection,
  tool,
  arrowFrom,
  onSelect,
  onArrowRow,
  onPending,
  onOperations,
  onAddRow,
  onAddColumn,
  onRemoveRow,
  onRemoveColumn,
  removalRowIndex,
  removalColumnIndex,
  onScale,
  onOpen,
  onToggleCell,
}: {
  envelope: RatioEnvelope;
  zoom: number;
  guides: boolean;
  /** The copy the preview draws: pupil by default, answer for the teacher preview. */
  view?: "pupil" | "answer";
  inputVersion: number;
  disabled: boolean;
  structureDisabled: boolean;
  pendingInputs: ReadonlySet<string>;
  selection: RatioSelection;
  tool: "edit" | "arrow";
  arrowFrom: string | null;
  onSelect: (selection: RatioSelection) => void;
  onArrowRow: (rowId: string) => void;
  onPending: (key: string, pending: boolean) => void;
  onOperations: (operations: RatioOperation[]) => void;
  onAddRow: () => void;
  onAddColumn: () => void;
  onRemoveRow: () => void;
  onRemoveColumn: () => void;
  removalRowIndex: number;
  removalColumnIndex: number;
  /** Told the scale the table is drawn at, so the page can show it beside the zoom. */
  onScale?: (scale: number) => void;
  /** A click on a cell, heading or arrow opens its options box beside it. */
  onOpen?: (anchor: HTMLElement) => void;
  /** A double-click on a cell: a pupil space, and again back to the value. */
  onToggleCell?: (rowId: string, column: number) => void;
}) {
  const document = envelope.document,
    m = ratioMetrics(document);
  const stage = useRef<HTMLDivElement>(null);
  // What each field's cell or arrow held when the teacher came into it: typing is read from this, not from the
  // live table, so clearing a hidden answer on the way to retyping it never prints it on the pupil copy.
  const visitStart = useRef(new Map<string, RatioCell | RatioTransition>());
  const available = useResourceViewport(stage);
  const availableWidth = available.width;
  const edgeControlsWidth = availableWidth < 560 ? 0 : 170;
  const physicalWidth = (m.widthCm * 96) / 2.54;
  const displayZoom =
    zoom ||
    fitResource(
      physicalWidth,
      (m.heightCm * 96) / 2.54,
      available.width,
      available.height,
      edgeControlsWidth + 16,
      availableWidth < 560 ? 150 : 80,
    );
  useEffect(() => onScale?.(displayZoom), [onScale, displayZoom]);
  const position = (
    x: number,
    y: number,
    width: number,
    height: number,
  ): CSSProperties => ({
    left: `${(x / m.width) * 100}%`,
    top: `${(y / m.height) * 100}%`,
    width: `${(width / m.width) * 100}%`,
    height: `${(height / m.height) * 100}%`,
  });
  return (
    <div
      className="ratio-stage editor-stage"
      ref={stage}
      role="region"
      aria-label="Ratio table workspace"
      tabIndex={0}
    >
      {physicalWidth * displayZoom > availableWidth && (
        <p className="ratio-scroll-hint">
          Scroll sideways to see every column.
        </p>
      )}
      <div
        className="ratio-canvas-layout"
        role="group"
        aria-label="Table structure"
      >
        <div
          className="ratio-paper"
          style={
            {
              width: `${physicalWidth * displayZoom}px`,
              "--ratio-edit-font": `${16 * m.scale * displayZoom}px`,
            } as CSSProperties
          }
        >
          <div
            className="ratio-preview"
            data-testid="ratio-preview"
            role="img"
            aria-label={speakRatio(envelope, view)}
            dangerouslySetInnerHTML={{ __html: previewArt(renderRatioSvg(document, view), envelope, view === "answer") }}
          />
          {guides && (
            <svg
              className="ratio-guides"
              viewBox={`0 0 ${m.width} ${m.height}`}
              aria-hidden="true"
            >
              <g stroke="#a3a9b0" strokeDasharray="3 5" fill="none">
                {Array.from({ length: document.rows.length + 2 }, (_, i) => (
                  <path
                    key={i}
                    d={`M${m.tableLeft} ${i === 0 ? m.tableTop : m.bodyTop + (i - 1) * 100}h${m.tableWidth}`}
                  />
                ))}
              </g>
            </svg>
          )}
          <fieldset
            className="ratio-edit-layer"
            disabled={disabled}
            aria-label="Edit ratio table"
          >
            {selection?.kind === "step" &&
              document.rows.flatMap((row, index) => {
                const from = document.rows.findIndex(
                  (row) => row.id === selection.from,
                );
                return index === from || index === from + 1
                  ? [
                      <div
                        key={`highlight-${row.id}`}
                        className="ratio-step-highlight"
                        style={position(
                          m.tableLeft,
                          m.bodyTop + index * 100 + 4,
                          m.tableWidth,
                          92,
                        )}
                      />,
                    ]
                  : [];
              })}
            {document.headings.map((heading, column) => (
              <div
                key={`heading-${column}-${inputVersion}`}
                className={`ratio-inline-heading${selection?.kind === "heading" && selection.column === column ? " is-selected" : ""}`}
                data-options-anchor=""
                onClick={(ev) => onOpen?.(ev.currentTarget)}
                style={position(
                  m.tableLeft + column * m.columnWidth + 8,
                  m.tableTop + 10,
                  m.cellWidth - 16,
                  m.headHeight - 20,
                )}
              >
                <HeadingInput
                  value={headingText(heading)}
                  label={`Edit column ${column + 1} heading`}
                  inputKey={`inline-heading-${column}`}
                  onPending={onPending}
                  onFocus={() => onSelect({ kind: "heading", column })}
                  onCommit={(text) => {
                    const headings = structuredClone(document.headings);
                    headings[column] = headingFromText(headings[column], text);
                    onOperations([{ op: "set_headings", headings }]);
                  }}
                />
              </div>
            ))}
            {document.rows.map((row, index) => (
              <div key={row.id}>
                {tool === "arrow" ? (
                  <button
                    type="button"
                    className={`ratio-row-target${arrowFrom === row.id ? " is-selected" : ""}`}
                    data-options-anchor=""
                    style={position(
                      m.tableLeft,
                      m.bodyTop + index * 100 + 5,
                      m.tableWidth,
                      90,
                    )}
                    aria-label={`Choose row ${index + 1} for arrow`}
                    aria-pressed={arrowFrom === row.id}
                    disabled={
                      structureDisabled ||
                      (!arrowFrom && index === document.rows.length - 1)
                    }
                    onClick={() => onArrowRow(row.id)}
                  >
                    <span>Row {index + 1}</span>
                  </button>
                ) : (
                  row.cells.map((cell, column) => (
                    <div
                      key={`${column}-${inputVersion}`}
                      className={`ratio-inline-cell${selection?.kind === "cell" && selection.rowId === row.id && selection.column === column ? " is-selected" : ""}`}
                      data-cell-kind={cell.kind}
                      data-left-out={cell.kind === "empty" && cell.value ? "" : undefined}
                      data-options-anchor=""
                      title={cell.kind === "hidden" || cell.kind === "answer-line" ? TARGET_TIP_SPACE : TARGET_TIP}
                      onClick={(ev) => onOpen?.(ev.currentTarget)}
                      onDoubleClick={() => onToggleCell?.(row.id, column)}
                      style={position(
                        m.tableLeft + column * m.columnWidth + 8,
                        m.bodyTop + index * 100 + 10,
                        m.cellWidth - 16,
                        80,
                      )}
                    >
                      <NumberInput
                        value={cellValue(cell)}
                        label={`Row ${index + 1} ${spokenHeading(document.headings[column].text)} value`}
                        inputKey={`inline-cell-${row.id}-${column}`}
                        allowEmpty
                        onPending={onPending}
                        // "?" typed over a cell is a pupil space with no answer saved (NUM-13): the text it
                        // replaces is not kept as an answer. Double-click keeps a value as the hidden answer.
                        onPupilSpace={() =>
                          onOperations([
                            {
                              op: "set_cell",
                              rowId: row.id,
                              column: column as 0 | 1 | 2,
                              cell: { kind: "answer-line" },
                            },
                          ])
                        }
                        onFocus={() =>
                          onSelect({ kind: "cell", rowId: row.id, column })
                        }
                        onEnter={() => {
                          // Like a spreadsheet: Enter moves down the column. The last row keeps
                          // focus; rows are never added implicitly. Focus after the commit has
                          // re-rendered the cells.
                          const next = `Row ${index + 2} ${spokenHeading(document.headings[column].text)} value`;
                          requestAnimationFrame(() =>
                            stage.current
                              ?.querySelector<HTMLInputElement>(
                                `input[aria-label="${CSS.escape(next)}"]`,
                              )
                              ?.focus(),
                          );
                        }}
                        onVisitStart={() => visitStart.current.set(`inline-cell-${row.id}-${column}`, cell)}
                        onCommit={(value) =>
                          onOperations([
                            {
                              op: "set_cell",
                              rowId: row.id,
                              column: column as 0 | 1 | 2,
                              // A hidden answer stays hidden when its value is retyped, and a left-out value stays left out.
                              cell: typedCell((visitStart.current.get(`inline-cell-${row.id}-${column}`) as RatioCell | undefined) ?? cell, value),
                            },
                          ])
                        }
                      />
                    </div>
                  ))
                )}
              </div>
            ))}
            {document.mode === "annotated" &&
              (document.showArrows || document.showOperations) &&
              document.transitions.flatMap((step) => {
                const row = document.rows.findIndex(
                  (row) => row.id === step.from,
                );
                const lanes = stepLanes(document, m, step);
                return lanes.flatMap(({ edge, side, name: laneName }, index) => {
                  // Match the printed label's geometry without changing the SVG or saved format.
                  const font = (10 / 72) * 2.54 * 100, // operation labels print at 10 pt (U111)
                    factorWidth = numberWidth(step.factor, font),
                    total =
                      textWidth(
                        step.operation === "multiply" ? "×" : "÷",
                        font,
                      ) +
                      6 +
                      factorWidth,
                    // A hidden step centres on its longer answer line, as printed.
                    centre = edge + side * (labelStart(document) + labelSlot(step) / 2),
                    factorCentre = centre + total / 2 - factorWidth / 2,
                    inputKey = `inline-factor-${step.from}-${index}`;
                  return [
                    <button
                      key={`${step.from}-${index}`}
                      type="button"
                      className={`ratio-arrow-target${selection?.kind === "step" && selection.from === step.from ? " is-selected" : ""}`}
                      style={position(
                        document.showArrows
                          ? edge + (side < 0 ? -48 : 4)
                          : centre - total / 2 - 3,
                        m.bodyTop +
                          50 +
                          row * 100 +
                          (document.showArrows ? 5 : 24),
                        document.showArrows
                          ? 44
                          : textWidth(
                              step.operation === "multiply" ? "×" : "÷",
                              font,
                            ) + 6,
                        document.showArrows ? 90 : 52,
                      )}
                      aria-label={`Edit scaling arrow ${row + 1} to ${row + 2}, ${laneName}, ${step.operation === "multiply" ? "multiply" : "divide"} by ${step.factor || "a number not set yet"}`}
                      aria-haspopup="dialog"
                      data-options-anchor=""
                      disabled={structureDisabled}
                      onClick={(ev) => {
                        // The box beside the arrow opens with the cursor in its factor field.
                        onSelect({ kind: "step", from: step.from });
                        onOpen?.(ev.currentTarget);
                      }}
                    />,
                    ...(document.showOperations && tool === "edit"
                      ? [
                          <div
                            key={`${inputKey}-${inputVersion}`}
                            className={`ratio-inline-factor${side < 0 ? " is-left" : ""}`}
                            data-options-anchor=""
                            // An arrow whose number is not set yet is typed on its answer line (NUM-15).
                            style={position(
                              step.factor ? factorCentre - factorWidth / 2 - 3 : centre - labelSlot(step) / 2,
                              m.bodyTop + 50 + row * 100 + 24,
                              step.factor ? Math.max(factorWidth + 6, 28) : labelSlot(step),
                              52,
                            )}
                          >
                            {side < 0 && (
                              <span
                                className="ratio-factor-operation"
                                aria-hidden="true"
                              >
                                {step.operation === "multiply" ? "×" : "÷"}
                              </span>
                            )}
                            <NumberInput
                              value={step.factor}
                              allowEmpty
                              // A hidden operation is already a pupil space: "?" keeps its saved factor, as a cell keeps its value.
                              onVisitStart={() => visitStart.current.set(inputKey, step)}
                              onPupilSpace={() => {
                                const start = (visitStart.current.get(inputKey) as RatioTransition | undefined) ?? step;
                                onOperations([{ op: "set_transition", transition: { ...step, factor: start.hidden ? start.factor : "" } }]);
                              }}
                              label={`Row ${row + 1} ${laneName} arrow factor`}
                              inputKey={inputKey}
                              disabled={
                                structureDisabled &&
                                !pendingInputs.has(inputKey)
                              }
                              onPending={onPending}
                              onFocus={() =>
                                onSelect({ kind: "step", from: step.from })
                              }
                              onCommit={(factor) =>
                                onOperations([
                                  {
                                    op: "set_transition",
                                    transition: { ...step, factor },
                                  },
                                ])
                              }
                            />
                          </div>,
                        ]
                      : []),
                  ];
                });
              })}
          </fieldset>
        </div>
        <StructureStepper
          className="ratio-action-pair ratio-column-actions"
          vertical
          name="Columns"
          add={{
            label: "Add column",
            title:
              document.headings.length >= 3
                ? "Maximum of three columns"
                : "Extend the table to the right",
            disabled: structureDisabled || document.headings.length >= 3,
            onClick: onAddColumn,
          }}
          remove={{
            label: "Remove column",
            title: `Remove column ${removalColumnIndex + 1}`,
            disabled: structureDisabled || document.headings.length <= 1,
            onClick: onRemoveColumn,
          }}
        />
        <StructureStepper
          className="ratio-action-pair ratio-row-actions"
          name="Rows"
          add={{
            label: "Add row",
            title:
              document.rows.length >= 6
                ? "Maximum of six rows"
                : "Extend the table downwards",
            disabled: structureDisabled || document.rows.length >= 6,
            onClick: onAddRow,
          }}
          remove={{
            label: "Remove row",
            title: `Remove row ${removalRowIndex + 1}`,
            disabled: structureDisabled || document.rows.length <= 1,
            onClick: onRemoveRow,
          }}
        />
      </div>
    </div>
  );
}
