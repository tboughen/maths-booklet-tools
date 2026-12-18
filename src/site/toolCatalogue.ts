/**
 * How the Diagram builder page groups, describes and searches the diagram tools. Every tool in
 * the registry needs a strand, its GCSE topics and search words; this fails to compile otherwise.
 */
import type { ToolId } from "./routes";

/** The four strands of the school's scheme of learning. Graphs are algebra. */
export const strands = [
  { id: "number", name: "Number and proportion" },
  { id: "algebra", name: "Algebra" },
  { id: "geometry", name: "Geometry and measure" },
  { id: "statistics", name: "Statistics and probability" },
] as const;
export type StrandId = (typeof strands)[number]["id"];

/**
 * Small families inside each strand (Tim chose option A, 18 Dec 2026), so a strand of ten tools still
 * scans by heading. In strand order; every family names its strand, and every tool sits in a family of
 * its own strand (toolCatalogue.test.ts). A new tool joins a family before a new family is made.
 */
export const families = [
  { id: "fractions-ratio", strand: "number", name: "Fractions, ratio and proportion" },
  { id: "calculating", strand: "number", name: "Calculating" },
  { id: "number-lines", strand: "number", name: "Number lines and early number" },
  { id: "expressions-equations", strand: "algebra", name: "Expressions and equations" },
  { id: "graphs-sequences", strand: "algebra", name: "Graphs and sequences" },
  { id: "angles-shapes", strand: "geometry", name: "Angles and shapes" },
  { id: "3d-shapes", strand: "geometry", name: "3D shapes" },
  { id: "measuring-drawing", strand: "geometry", name: "Measuring and drawing" },
  { id: "charts-tables", strand: "statistics", name: "Charts and tables" },
  { id: "probability", strand: "statistics", name: "Probability" },
] as const satisfies readonly { id: string; strand: StrandId; name: string }[];
export type FamilyId = (typeof families)[number]["id"];

type Entry = {
  strand: StrandId;
  /** The family the tool sits in, inside its strand. */
  family: FamilyId;
  /** GCSE topics the tool covers, shown in the Topics view; clicking one searches for it. */
  topics: readonly string[];
  /** Extra teaching words that should find the tool. */
  keywords: string;
  /** The day the tool first went on the site; it shows a New badge for 30 days. */
  added?: string;
};

export const catalogue: Record<ToolId, Entry> = {
  "bar-model": { strand: "number", family: "fractions-ratio", topics: ["Sharing in a ratio", "Fractions of amounts", "Percentages", "Part-whole", "Comparison", "Forming equations"], keywords: "ratio sharing fractions amount comparison part whole" },
  "expanding-factorising": { strand: "algebra", family: "expressions-equations", topics: ["Expanding single brackets", "Expanding double brackets", "Factorising", "Factorising quadratics", "Grid method"], keywords: "algebra brackets multiplication factorise factorize" },
  "ratio-table": { strand: "number", family: "fractions-ratio", topics: ["Ratio", "Direct proportion", "Unitary method", "Recipes", "Scaling", "Best buys"], keywords: "proportion scaling unitary fractions" },
  "number-line": { strand: "number", family: "number-lines", topics: ["Inequalities", "Integer solutions", "Negative numbers", "Ordering numbers", "Error intervals"], keywords: "inequality inequalities interval ray" },
  graph: { strand: "algebra", family: "graphs-sequences", topics: ["Plotting coordinates", "Straight-line graphs", "Gradient", "y = mx + c", "Simultaneous equations", "Distance–time graphs", "Speed–time graphs"], keywords: "coordinate straight line points axes grid distance-time distance time speed-time speed time velocity-time velocity travel journey real-life graph" },
  "value-table-graph": { strand: "algebra", family: "graphs-sequences", topics: ["Tables of values", "Quadratic graphs", "Roots and turning points", "Graph paper"], keywords: "table values quadratic parabola plotting" },
  triangle: { strand: "geometry", family: "angles-shapes", topics: ["Pythagoras", "SOHCAHTOA", "Sine rule", "Cosine rule", "Area ½ab sin C"], keywords: "pythagoras trigonometry sine cosine area angles hypotenuse" },
  angles: { strand: "geometry", family: "angles-shapes", topics: ["Angles on a straight line", "Angles round a point", "Vertically opposite angles", "Parallel lines", "Interior and exterior angles"], keywords: "angles straight line point vertically opposite parallel transversal alternate corresponding co-interior polygon interior exterior geometry G3", added: "2026-11-15" },
  area: { strand: "geometry", family: "angles-shapes", topics: ["Area of rectangles", "Triangles and trapeziums", "Compound shapes", "Circles", "Sectors and arcs", "Perimeter"], keywords: "area perimeter compound shape rectilinear rectangle triangle parallelogram trapezium circle circumference semicircle quarter sector arc radius diameter pi shaded frame counting squares G16 G17 G18", added: "2026-11-15" },
  figures: { strand: "geometry", family: "angles-shapes", topics: ["Circle theorems", "Tangents and chords", "Similar shapes", "Congruent triangles", "Geometric proof", "Parallel lines in shapes"], keywords: "circle theorem tangent chord cyclic quadrilateral alternate segment subtended centre semicircle similar similarity enlargement congruent congruence proof prove parallel isosceles kite rhombus G5 G6 G10 G19", added: "2026-11-16" },
  solids: { strand: "geometry", family: "3d-shapes", topics: ["Prisms and cylinders", "Pyramids and cones", "Spheres and hemispheres", "Frustums", "Compound solids", "Lengths and angles inside solids"], keywords: "3D solid prism triangular prism cuboid cylinder cone pyramid frustum sphere hemisphere volume surface area compound solid slant height 3D trigonometry angle between line and plane G16 G17 G20", added: "2026-11-16" },
  "factor-tree": { strand: "number", family: "calculating", topics: ["Prime factors", "Product of primes", "Index form", "HCF and LCM"], keywords: "factor tree prime factors product of primes index form HCF LCM decomposition number", added: "2026-11-15" },
  "written-method": { strand: "number", family: "calculating", topics: ["Column addition", "Column subtraction", "Long multiplication", "Short division", "Long division"], keywords: "written method column addition subtraction long multiplication short division bus stop long division decimals non-calculator carry exchange", added: "2026-11-16" },
  "function-machine": { strand: "algebra", family: "expressions-equations", topics: ["Function machines", "Inputs and outputs", "Inverse operations", "Expressions"], keywords: "function machine number machine input output inverse operation expression", added: "2026-11-16" },
  "bubble-method": { strand: "algebra", family: "expressions-equations", topics: ["Solving equations", "Inequalities", "Changing the subject", "Balancing"], keywords: "bubble method balancing balance solve solving linear equation inequality change the subject rearrange formula inverse operation", added: "2026-11-16" },
  nets: { strand: "geometry", family: "3d-shapes", topics: ["Nets of cubes", "Nets of cuboids", "Prisms and pyramids", "Where does the dot end up", "Opposite faces"], keywords: "nets net cube cuboid prism pyramid tetrahedron fold folded 3D shapes faces opposite dot GM2", added: "2026-11-16" },
  "early-number": { strand: "number", family: "number-lines", topics: ["Ten frames", "Counting to 20", "Number bonds", "Part-whole models", "Number tracks", "Number words", "Position words"], keywords: "ten frame five frame double counters counting count objects cubes stars part whole bonds number track cards words digits one more less position words on in under behind in front next to between above below box table chair shelf ELC entry level early number", added: "2026-12-12" },
  "fraction-shapes": { strand: "number", family: "fractions-ratio", topics: ["Fractions of shapes", "What fraction is shaded", "Halves and quarters", "Fractions of a set", "Equivalent fractions", "Percentages of a hundred square"], keywords: "fraction fractions shade shaded shading half halves quarter quarters third circle polygon decagon hexagon grid hundred square percentage percent objects set equivalent simplest form ratio NP4 NP5 NP6 ELC entry level", added: "2026-12-13" },
  "calculator-display": { strand: "number", family: "calculating", topics: ["Standard form on a calculator", "Reading the display", "E notation", "Key sequences", "Significant figures"], keywords: "calculator display screen keys key sequence scientific standard form E notation ×10x times ten power exponent significant figures sf answer NP14 NP14.04", added: "2026-12-13" },
  patterns: { strand: "algebra", family: "graphs-sequences", topics: ["Growing patterns", "Draw the next pattern", "Sequences", "nth term", "Quadratic sequences", "Repeating patterns"], keywords: "pattern patterns sequence sequences pattern number next term nth term tiles squares dots counters hexagons matchsticks sticks growing repeating what comes next quadratic A5 A15 ELC entry level", added: "2026-12-13" },
  measures: { strand: "geometry", family: "measuring-drawing", topics: ["Measuring lines", "Reading a ruler", "Comparing lengths", "Reading scales", "Heavier and lighter"], keywords: "measure measuring ruler cm centimetre centimetres millimetre mm length long longest shortest taller tallest height tower cubes scale scales dial weigh weight kg kilogram g gram grams balance heavier lighter pointer read reading ELC entry level", added: "2026-12-13" },
  money: { strand: "number", family: "number-lines", topics: ["Coins and notes", "Money", "Pounds and pence", "Making amounts", "Giving change"], keywords: "money coin coins note notes pence penny pound pounds £ p purse change pay shop cash ELC entry level", added: "2026-12-05" },
  "probability-objects": { strand: "statistics", family: "probability", topics: ["Spinners", "Dice", "Bags of counters", "Single-event probability", "Expected outcomes"], keywords: "spinner dice die counters bag beads balls marbles sectors fair biased equally likely probability SP3 SP5 SP7", added: "2026-11-16" },
  "algebra-tiles": { strand: "algebra", family: "expressions-equations", topics: ["Algebra tiles", "Collecting like terms", "Simplifying expressions", "Zero pairs"], keywords: "algebra tiles collect like terms simplify expressions zero pairs a²b ab² negative tiles A4", added: "2026-11-16" },
  cuboids: { strand: "geometry", family: "3d-shapes", topics: ["Volume", "Surface area", "Counting cubes", "Layers"], keywords: "volume surface area cubes layers" },
  construction: { strand: "geometry", family: "measuring-drawing", topics: ["Perpendicular bisector", "Angle bisector", "Loci", "Scale drawings", "Bearings"], keywords: "constructions loci locus perpendicular bisector angle bisector compasses ruler scale drawing map bearings north GM8", added: "2026-11-14" },
  map: { strand: "geometry", family: "measuring-drawing", topics: ["Map scales", "Bearings on maps", "Loci on maps", "Coastlines and islands", "Scale drawings"], keywords: "map maps scale coast coastline island sea lake river road roads path village town treasure bearings north loci locus km kilometres GM8", added: "2026-12-09" },
  elevations: { strand: "geometry", family: "3d-shapes", topics: ["Plans", "Front elevation", "Side elevation", "Isometric drawing", "3D solids"], keywords: "plans elevations plan front side isometric cubes 3D solids views GM8", added: "2026-11-14" },
  charts: { strand: "statistics", family: "charts-tables", topics: ["Bar charts", "Dual bar charts", "Pie charts", "Pictograms", "Line charts", "Scatter graphs"], keywords: "statistics bar chart dual comparative composite stacked vertical line chart frequency data pie pictogram scatter correlation" },
  venn: { strand: "statistics", family: "probability", topics: ["Sets", "Intersection and union", "Shading regions", "Venn probability"], keywords: "sets probability shading intersection union" },
  "probability-tree": { strand: "statistics", family: "probability", topics: ["Tree diagrams", "Independent events", "With and without replacement", "Conditional probability"], keywords: "probability tree diagram branches replacement independent dependent conditional given that" },
  "frequency-tree": { strand: "statistics", family: "probability", topics: ["Frequency trees", "Counts to probability"], keywords: "frequency tree probability counts groups statistics" },
  "two-way-table": { strand: "statistics", family: "charts-tables", topics: ["Two-way tables", "Totals", "Probability from tables"], keywords: "two-way two way table totals frequency probability statistics fractions" },
  "sample-space": { strand: "statistics", family: "probability", topics: ["Sample space diagrams", "Listing outcomes", "Two dice", "Probability of combined events"], keywords: "sample space diagram two dice spinner coin outcomes sum product difference probability listing", added: "2026-11-15" },
};

/** A strand's families, each with the tools given that sit in it, in the order given; empty families are left out. */
export function byFamily<T extends { id: ToolId }>(strand: StrandId, tools: readonly T[]) {
  return families.filter((f) => f.strand === strand).map((f) => ({ ...f, list: tools.filter((t) => catalogue[t.id].family === f.id) })).filter((f) => f.list.length);
}

export type ToolText = { id: ToolId; name: string; description: string };

/** Whether a tool matches every search word, and which topic or word to name when the match
 * is not in the tool's own name. */
export function searchTool(tool: ToolText, query: string): { found: boolean; matched: string } {
  const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { found: true, matched: "" };
  const entry = catalogue[tool.id];
  // The strand's own name finds its tools too: "algebra" finds the graph tools.
  const strand = strands.find((s) => s.id === entry.strand)!.name;
  // So does its family's: "3D shapes" finds nets, cuboids and plans.
  const family = families.find((f) => f.id === entry.family)!.name;
  const text = `${tool.name} ${tool.description} ${entry.keywords} ${entry.topics.join(" ")} ${strand} ${family}`.toLocaleLowerCase();
  if (!words.every((word) => text.includes(word))) return { found: false, matched: "" };
  const name = tool.name.toLocaleLowerCase();
  if (words.every((word) => name.includes(word))) return { found: true, matched: "" };
  const topic = entry.topics.find((t) => words.some((word) => t.toLocaleLowerCase().includes(word)));
  const keyword = entry.keywords.split(" ").find((k) => words.some((word) => k.toLocaleLowerCase().includes(word)));
  return { found: true, matched: topic ?? keyword ?? "" };
}

export function isNew(id: ToolId, today = new Date()): boolean {
  const added = catalogue[id].added;
  return !!added && today.getTime() - Date.parse(added) < 30 * 86_400_000;
}
