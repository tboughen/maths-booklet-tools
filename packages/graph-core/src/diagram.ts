import type {
  AxisConfig,
  Bounds,
  Coordinate,
  DiagramDocumentV1,
  GraphEditorDocument,
  GraphObject,
  GridSize,
  StraightObject,
  SvgLayout,
  UnitsPerSquare,
} from "./types";

export const DEFAULT_DOCUMENT: DiagramDocumentV1 = {
  version: 1,
  axes: {
    x: { negativeSquares: 5, positiveSquares: 5, unitsPerSquare: 1 },
    y: { negativeSquares: 5, positiveSquares: 5, unitsPerSquare: 1 },
  },
  objects: [],
};

export const AXIS_LIMITS = {
  x: { minTotal: 2, maxTotal: 18 },
  y: { minTotal: 2, maxTotal: 26 },
} as const;

export const STORAGE_KEY = "maths-booklet-tools:graph-1cm:v1";
export const HISTORY_LIMIT = 50;

export function cloneDefaultDocument(): DiagramDocumentV1 {
  return structuredClone(DEFAULT_DOCUMENT);
}

export function makeId(prefix: "point" | "straight" | "polygon" | "region" | "curve" | "reading" | "circle" | "function" = "straight"): string {
  const suffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${suffix}`;
}

export function getBounds(document: DiagramDocumentV1): Bounds {
  const { x, y } = document.axes;
  return {
    xMin: cleanNumber((x.origin ?? 0) - x.negativeSquares * x.unitsPerSquare),
    xMax: cleanNumber((x.origin ?? 0) + x.positiveSquares * x.unitsPerSquare),
    yMin: cleanNumber((y.origin ?? 0) - y.negativeSquares * y.unitsPerSquare),
    yMax: cleanNumber((y.origin ?? 0) + y.positiveSquares * y.unitsPerSquare),
  };
}

/** Where the axes cross, in graph coordinates. (0, 0) unless an axis sets its origin. */
export function axisOrigin(document: DiagramDocumentV1): Coordinate {
  return { x: document.axes.x.origin ?? 0, y: document.axes.y.origin ?? 0 };
}

/** True for a plain grid: the axes, their numbers, names, titles and origin mark do not print. */
export function axesHidden(document: Pick<DiagramDocumentV1, "axesHidden">): boolean {
  return document.axesHidden === true;
}

/** True for sketch axes: no grid lines and no axis numbers. */
export function isSketch(document: Pick<DiagramDocumentV1, "grid">): boolean {
  return document.grid === "none";
}

/** Fine squares per 1 cm square. */
export function gridDivisions(document: Pick<DiagramDocumentV1, "grid">): 1 | 2 | 5 {
  return document.grid === "5mm" ? 2 : document.grid === "2mm" ? 5 : 1;
}

/** Fine squares per grid square in print: the grid's own (gridDivisions), or squareMm / fineMm
 * when fineMm is set on a fine grid. */
export function fineDivisions(document: Pick<DiagramDocumentV1, "grid" | "squareMm" | "fineMm">): number {
  const own = gridDivisions(document);
  if (own === 1 || document.fineMm === undefined) return own;
  return Math.round((document.squareMm ?? 10) / document.fineMm);
}

/** The document with its grid changed. 1cm is saved as no grid field; fineMm and gridWeights belong to a
 * fine grid only, so they go when the grid becomes 1cm or none (keeping the file valid). */
export function withGrid<T extends Pick<DiagramDocumentV1, "grid" | "fineMm" | "gridWeights">>(document: T, grid: GridSize): T {
  const next = { ...document };
  if (grid === "1cm") delete next.grid;
  else next.grid = grid;
  if (grid !== "5mm" && grid !== "2mm") {
    delete next.fineMm;
    delete next.gridWeights;
  }
  return next;
}

/** True when fineMm divides the square into 2 to 10 equal parts (to 0.1 mm). */
export function isFineMm(fineMm: unknown, squareMm = 10): boolean {
  if (typeof fineMm !== "number" || !Number.isFinite(fineMm) || fineMm <= 0) return false;
  const parts = squareMm / fineMm;
  return Math.abs(parts - Math.round(parts)) < 1e-9 && Math.round(parts) >= 2 && Math.round(parts) <= 10;
}

export function createEditorLayout(document: DiagramDocumentV1): SvgLayout {
  const square = 60;
  const horizontalSquares =
    document.axes.x.negativeSquares + document.axes.x.positiveSquares;
  const verticalSquares =
    document.axes.y.negativeSquares + document.axes.y.positiveSquares;
  const plotLeft = 148;
  const plotTop = 120;
  const plotRight = plotLeft + horizontalSquares * square;
  const plotBottom = plotTop + verticalSquares * square;
  return {
    width: plotRight + 172,
    height: plotBottom + 112,
    plotLeft,
    plotTop,
    plotRight,
    plotBottom,
    square,
    bounds: getBounds(document),
  };
}

export function coordinateToSvg(
  point: Coordinate,
  layout: SvgLayout,
): Coordinate {
  const { bounds } = layout;
  return {
    x:
      layout.plotLeft +
      ((point.x - bounds.xMin) / (bounds.xMax - bounds.xMin)) *
        (layout.plotRight - layout.plotLeft),
    y:
      layout.plotTop +
      ((bounds.yMax - point.y) / (bounds.yMax - bounds.yMin)) *
        (layout.plotBottom - layout.plotTop),
  };
}

export function svgToCoordinate(
  point: Coordinate,
  layout: SvgLayout,
): Coordinate {
  const { bounds } = layout;
  return {
    x:
      bounds.xMin +
      ((point.x - layout.plotLeft) / (layout.plotRight - layout.plotLeft)) *
        (bounds.xMax - bounds.xMin),
    y:
      bounds.yMax -
      ((point.y - layout.plotTop) / (layout.plotBottom - layout.plotTop)) *
        (bounds.yMax - bounds.yMin),
  };
}

type SvgViewport = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/**
 * Maps a browser pointer into an SVG using the default xMidYMid meet behaviour.
 * The SVG can be wider or taller than its viewBox, so its visible artwork may
 * be centred inside letterboxed space rather than filling the full element.
 */
export function clientPointToSvg(
  point: Coordinate,
  viewport: SvgViewport,
  viewBox: Pick<SvgLayout, "width" | "height">,
): Coordinate {
  const scale = Math.min(
    viewport.width / viewBox.width,
    viewport.height / viewBox.height,
  );
  if (!Number.isFinite(scale) || scale <= 0) return { x: 0, y: 0 };

  const contentLeft =
    viewport.left + (viewport.width - viewBox.width * scale) / 2;
  const contentTop =
    viewport.top + (viewport.height - viewBox.height * scale) / 2;
  return {
    x: (point.x - contentLeft) / scale,
    y: (point.y - contentTop) / scale,
  };
}

export function clampToBounds(point: Coordinate, bounds: Bounds): Coordinate {
  return {
    x: Math.min(bounds.xMax, Math.max(bounds.xMin, point.x)),
    y: Math.min(bounds.yMax, Math.max(bounds.yMin, point.y)),
  };
}

/**
 * Snaps to half squares on a 1 cm grid, or to the fine grid's own lines. Steps are counted from
 * each axis origin, so a graph starting at 09 00 snaps to its own lines.
 */
export function snapCoordinate(
  point: Coordinate,
  xScale: UnitsPerSquare,
  yScale: UnitsPerSquare,
  divisions: 1 | 2 | 5 = 1,
  origin: Coordinate = { x: 0, y: 0 },
): Coordinate {
  const per = divisions === 1 ? 2 : divisions;
  const xStep = xScale / per;
  const yStep = yScale / per;
  return {
    x: cleanNumber(origin.x + Math.round((point.x - origin.x) / xStep) * xStep),
    y: cleanNumber(origin.y + Math.round((point.y - origin.y) / yStep) * yStep),
  };
}

export function cleanNumber(value: number): number {
  if (Math.abs(value) < 1e-10) return 0;
  return Number(value.toFixed(10));
}

export function adjustAxis<T extends DiagramDocumentV1>(
  document: T,
  axis: "x" | "y",
  end: "negative" | "positive",
  delta: -1 | 1,
): T {
  const current = document.axes[axis];
  const total = current.negativeSquares + current.positiveSquares;
  const limits = AXIS_LIMITS[axis];
  if (
    (delta < 0 && total <= limits.minTotal) ||
    (delta > 0 && total >= limits.maxTotal)
  ) {
    return document;
  }
  const key = end === "negative" ? "negativeSquares" : "positiveSquares";
  if (delta < 0 && current[key] === 0) return document;
  return {
    ...document,
    axes: {
      ...document.axes,
      [axis]: { ...current, [key]: current[key] + delta },
    },
  };
}

export function setAxisScale<T extends DiagramDocumentV1>(
  document: T,
  axis: "x" | "y",
  unitsPerSquare: UnitsPerSquare,
): T {
  // A new scale keeps the values the axis reaches and changes the number of squares, so "1 square = 2 units"
  // halves the graph rather than doubling its range (ALG-06). A range too long for the page at the new scale is
  // cut back within the axis limits, keeping each side's share.
  const current = document.axes[axis];
  const ratio = current.unitsPerSquare / unitsPerSquare;
  let negative = Math.ceil(current.negativeSquares * ratio - 1e-9),
    positive = Math.ceil(current.positiveSquares * ratio - 1e-9);
  const { minTotal, maxTotal } = AXIS_LIMITS[axis];
  if (negative + positive > maxTotal) {
    const share = maxTotal / (negative + positive);
    negative = Math.floor(negative * share);
    positive = maxTotal - negative;
  }
  if (negative + positive < minTotal) positive = minTotal - negative;
  return {
    ...document,
    axes: {
      ...document.axes,
      [axis]: { ...current, unitsPerSquare, negativeSquares: negative, positiveSquares: positive },
    },
  };
}

export function updateObject<T extends DiagramDocumentV1>(
  document: T,
  object: GraphObject,
): T {
  return {
    ...document,
    objects: document.objects.map((candidate) =>
      candidate.id === object.id ? object : candidate,
    ),
  };
}

export function deleteSelectedObject<T extends GraphEditorDocument>(document: T): T {
  if (!document.selectedObjectId) return document;
  return {
    ...document,
    objects: document.objects.filter(
      (object) => object.id !== document.selectedObjectId,
    ),
    selectedObjectId: null,
  };
}

export function getSelectedObject(
  document: GraphEditorDocument,
): GraphObject | undefined {
  return document.objects.find(
    (object) => object.id === document.selectedObjectId,
  );
}

export function getObjectById(
  document: DiagramDocumentV1,
  id: string,
): GraphObject | undefined {
  return document.objects.find((object) => object.id === id);
}

export function pointInBounds(point: Coordinate, bounds: Bounds): boolean {
  const epsilon = 1e-8;
  return (
    point.x >= bounds.xMin - epsilon &&
    point.x <= bounds.xMax + epsilon &&
    point.y >= bounds.yMin - epsilon &&
    point.y <= bounds.yMax + epsilon
  );
}

function deduplicatePoints(points: Coordinate[]): Coordinate[] {
  return points.filter(
    (point, index) =>
      points.findIndex(
        (candidate) =>
          Math.abs(candidate.x - point.x) < 1e-8 &&
          Math.abs(candidate.y - point.y) < 1e-8,
      ) === index,
  );
}

export function clipInfiniteLine(
  start: Coordinate,
  end: Coordinate,
  bounds: Bounds,
): [Coordinate, Coordinate] | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dx) < 1e-10 && Math.abs(dy) < 1e-10) return null;
  const candidates: Coordinate[] = [];

  if (Math.abs(dx) > 1e-10) {
    for (const x of [bounds.xMin, bounds.xMax]) {
      const t = (x - start.x) / dx;
      const y = start.y + t * dy;
      if (y >= bounds.yMin - 1e-8 && y <= bounds.yMax + 1e-8)
        candidates.push({ x, y: cleanNumber(y) });
    }
  }
  if (Math.abs(dy) > 1e-10) {
    for (const y of [bounds.yMin, bounds.yMax]) {
      const t = (y - start.y) / dy;
      const x = start.x + t * dx;
      if (x >= bounds.xMin - 1e-8 && x <= bounds.xMax + 1e-8)
        candidates.push({ x: cleanNumber(x), y });
    }
  }

  const unique = deduplicatePoints(candidates);
  if (unique.length < 2) return null;
  let pair: [Coordinate, Coordinate] = [unique[0], unique[1]];
  let maximum = -1;
  for (let first = 0; first < unique.length; first += 1) {
    for (let second = first + 1; second < unique.length; second += 1) {
      const distance = squaredDistance(unique[first], unique[second]);
      if (distance > maximum) {
        maximum = distance;
        pair = [unique[first], unique[second]];
      }
    }
  }
  return pair;
}

export function clipSegment(
  start: Coordinate,
  end: Coordinate,
  bounds: Bounds,
): [Coordinate, Coordinate] | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const p = [-dx, dx, -dy, dy];
  const q = [
    start.x - bounds.xMin,
    bounds.xMax - start.x,
    start.y - bounds.yMin,
    bounds.yMax - start.y,
  ];
  let lower = 0;
  let upper = 1;
  for (let index = 0; index < 4; index += 1) {
    if (Math.abs(p[index]) < 1e-10) {
      if (q[index] < 0) return null;
      continue;
    }
    const ratio = q[index] / p[index];
    if (p[index] < 0) lower = Math.max(lower, ratio);
    else upper = Math.min(upper, ratio);
    if (lower > upper) return null;
  }
  return [
    {
      x: cleanNumber(start.x + lower * dx),
      y: cleanNumber(start.y + lower * dy),
    },
    {
      x: cleanNumber(start.x + upper * dx),
      y: cleanNumber(start.y + upper * dy),
    },
  ];
}

export function visibleStraightPoints(
  object: StraightObject,
  bounds: Bounds,
): [Coordinate, Coordinate] | null {
  return object.display === "line"
    ? clipInfiniteLine(object.start, object.end, bounds)
    : clipSegment(object.start, object.end, bounds);
}

/**
 * The ends a vector's arrowhead is placed between: the part of the segment on the grid, in its own
 * direction, so a middle head sits in the middle of what prints. An end head needs the end point
 * itself on the grid; otherwise there is no head (and the connector warns).
 */
export function vectorArrowEnds(object: StraightObject, bounds: Bounds): [Coordinate, Coordinate] | null {
  if (!object.arrow || object.display !== "segment") return null;
  const visible = clipSegment(object.start, object.end, bounds);
  if (!visible) return null;
  if (object.arrow === "end" && !pointInBounds(object.end, bounds)) return null;
  return visible;
}

export function squaredDistance(first: Coordinate, second: Coordinate): number {
  return (first.x - second.x) ** 2 + (first.y - second.y) ** 2;
}

export function pointToSegmentDistance(
  point: Coordinate,
  start: Coordinate,
  end: Coordinate,
): number {
  const lengthSquared = squaredDistance(start, end);
  if (lengthSquared === 0) return Math.sqrt(squaredDistance(point, start));
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * (end.x - start.x) +
        (point.y - start.y) * (end.y - start.y)) /
        lengthSquared,
    ),
  );
  const projection = {
    x: start.x + t * (end.x - start.x),
    y: start.y + t * (end.y - start.y),
  };
  return Math.sqrt(squaredDistance(point, projection));
}

export function shouldLabelAxisSquare(
  squareOffset: number,
  scale: UnitsPerSquare,
  labelEvery?: number,
): boolean {
  if (labelEvery !== undefined) return squareOffset % labelEvery === 0;
  return scale !== 0.5 || squareOffset % 2 === 0;
}

/** The largest positive scale a saved file may use, in units per 1 cm square. */
export const MAX_UNITS_PER_SQUARE = 100_000;
export const MAX_AXIS_TITLE_LENGTH = 60;
export const MAX_AXIS_ORIGIN = 1_000_000;

export function isUnitsPerSquare(value: unknown): value is UnitsPerSquare {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= MAX_UNITS_PER_SQUARE &&
    Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6
  );
}

export function isAxisConfig(value: unknown): value is AxisConfig {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AxisConfig>;
  return (
    Number.isInteger(candidate.negativeSquares) &&
    Number.isInteger(candidate.positiveSquares) &&
    isUnitsPerSquare(candidate.unitsPerSquare) &&
    (candidate.origin === undefined ||
      (typeof candidate.origin === "number" &&
        Number.isFinite(candidate.origin) &&
        Math.abs(candidate.origin) <= MAX_AXIS_ORIGIN)) &&
    (candidate.labelEvery === undefined ||
      (Number.isInteger(candidate.labelEvery) &&
        candidate.labelEvery >= 1 &&
        candidate.labelEvery <= 26)) &&
    (candidate.numbersHidden === undefined || candidate.numbersHidden === true) &&
    (candidate.format === undefined ||
      candidate.format === "number" ||
      candidate.format === "time") &&
    (candidate.title === undefined ||
      (typeof candidate.title === "string" &&
        candidate.title.trim().length > 0 &&
        candidate.title.length <= MAX_AXIS_TITLE_LENGTH)) &&
    (candidate.titleAbove === undefined || candidate.titleAbove === true) &&
    (candidate.name === undefined || (typeof candidate.name === "string" && /^[a-zA-Z]$/.test(candidate.name))) &&
    (candidate.numbers === undefined ||
      (candidate.numbersHidden === undefined &&
        Array.isArray(candidate.numbers) &&
        candidate.numbers.length >= 1 &&
        candidate.numbers.length <= 30 &&
        candidate.numbers.every(
          (number) =>
            number &&
            typeof number === "object" &&
            Object.keys(number).every((key) => key === "at" || key === "text") &&
            typeof number.at === "number" &&
            Number.isFinite(number.at) &&
            (number.text === undefined || (typeof number.text === "string" && number.text.length > 0 && number.text.length <= 12)),
        )))
  );
}

/** Printed size limits of one grid square, in millimetres (squareMm). */
export const SQUARE_MM_LIMITS = { min: 4, max: 20 } as const;

/** True for a square size the renderer accepts: 4 to 20 mm, to 0.1 mm. */
export function isSquareMm(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= SQUARE_MM_LIMITS.min &&
    value <= SQUARE_MM_LIMITS.max &&
    Math.abs(value * 10 - Math.round(value * 10)) < 1e-9
  );
}

/** Export units (100 a centimetre) in one grid square: 100 unless squareMm says otherwise. */
export function squareUnits(document: Pick<DiagramDocumentV1, "squareMm">): number {
  return (document.squareMm ?? 10) * 10;
}
