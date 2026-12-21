/**
 * Every question family the engine knows (docs/content/QUESTION-ENGINE.md), by id. A family is added here only once
 * its tests pass; it goes live once its automated sign-off is recorded in signoffs.json (signoff.ts).
 */
import type { QuestionFamily } from "../engine/family";
import { gradientGrid } from "./a7-03-gradient";
import { sectionRate } from "./a7-10-rate";
import { mapScale } from "./gm8-05-map-scale";
import { mapConstructions } from "./gm8-06-map-constructions";
import { backBearing, bearingDrawing, drawBearing, measureBearing } from "./gm8-bearings";
import { angleBisector, perpendicularBisector } from "./gm8-constructions";
import { locusDistance, lociRegions, perpendicular } from "./gm8-loci";
import { plansElevations } from "./gm8-elevations";
import { sketchFromViews } from "./gm8-09-sketch";
import { cubesFromViews } from "./gm8-09-cubes";
import { bearingAngles, locateByBearings, twoLegRoute } from "./gm8-routes";
import { compareRows, countObjects, oneMoreLess, orderNumbers, readNumber, writeNumber } from "./elc1-numbers";
import { listOutcomes, oneEventTable, systematicList } from "./sp3-03-outcomes";
import { notEvent, sumToOne } from "./sp3-06-sum-to-one";
import { frequencyTreeFamily, treeProbability } from "./sp3-07-frequency-tree";
import { pressure, speed } from "./np17-compound";
import { convertUnits, speedDistanceTime, density, pressure as reviewPressure, journeyTime, shapeMeasures } from "./np17-review-measures";
import { A4_NUMBER_TERMS } from "./a4-number-terms";
import { A4_INDEX_LAWS } from "./a4-index-laws";
import { A4_FORMULAE } from "./a4-formulae";
import { GM2_PLANE } from "./gm2-plane";
import { GM2_SOLIDS } from "./gm2-solids";
import { GM2_PROPERTIES } from "./gm2-properties";
import { NP3_ORDER } from "./np3-order";
import { NP3_DECIMALS } from "./np3-decimals";
import { NP3_ROUNDING } from "./np3-rounding";
import { NP14_STANDARD_FORM } from "./np14-standard-form";
import { NP14_CONVERT } from "./np14-convert";
import { NP14_CALCULATOR } from "./np14-calculator";
import { NP14_BOUNDS } from "./np14-bounds";
import { SP1_LISTS } from "./sp1-lists";
import { SP1_TABLES } from "./sp1-tables";
import { SP1_COMPARE } from "./sp1-compare";
import { A13_EXPAND } from "./a13-expand";
import { A13_FRACTIONS } from "./a13-fractions";
import { A13_FORMULAE } from "./a13-formulae";
import { A13_DOTS } from "./a13-dots";
import { A13_IDENTITIES } from "./a13-identities";
import { A13_PROOFS } from "./a13-proofs";
import { A13_SINGLE_BRACKET } from "./a13-single-bracket";
import { A2_EXPAND } from "./a2-expand";
import { NP12_RATES } from "./np12-rates";
import { NP12_UNITS } from "./np12-units";
import { NP12_PROBLEMS } from "./np12-problems";
import { NP5_SHARE } from "./np5-share-ratio";
import { NP5_RATIO } from "./np5-ratio";
import { NP5_BAR } from "./np5-bar";
import { NP5_PROPORTION } from "./np5-proportion";
import { NP2_METRIC } from "./np2-metric-units";
import { NP6_PERCENT } from "./np6-percent-change";
import { GM7_ANGLES } from "./gm7-polygon-angles";
import { A6_EQUATION } from "./a6-form-equation";
import { A7_CONVERSION } from "./a7-10-conversion";
import { A7_GRADIENT } from "./a7-10-gradient";
import { A7_TRAVEL } from "./a7-11-travel";
import { directGraph, inverseGraph, proportionTable, scaleRate, bestBuy, ratioTotal, similarSides } from "./np17-review-proportion";
import { NP17_PROPORTION_EQUATIONS } from "./np17-proportion-equations";
import { NP17_PROBLEMS } from "./np17-problems";
import { NP9_FRACTIONS } from "./np9-fractions";
import { NP9_PROBLEMS } from "./np9-problems";
import { NP4_PICTURES } from "./np4-pictures";
import { NP4_FRACTIONS } from "./np4-fractions";
import { NP4_DECIMALS } from "./np4-decimals";
import { NP4_ORDER } from "./np4-order";
import { GM13_MOVEMENT } from "./gm13-movement";
import { ELC2_FAMILIES } from "./elc2-add-subtract";
import { ELC3_FAMILIES } from "./elc3-halves-patterns";
import { NP15_PROPORTION } from "./np15-proportion";
import { NP15_MONEY } from "./np15-money";
import { NP15_RATIO } from "./np15-ratio";
import { A5_TERMS } from "./a5-terms";
import { A5_NTH } from "./a5-nth-term";
import { A5_SPECIAL } from "./a5-special";
import { A5_PATTERNS } from "./a5-patterns";
import { EXAM_NUMBER } from "./exam-number";
import { EXAM_ALGEBRA } from "./exam-algebra";
import { EXAM_STATS } from "./exam-stats";
import { EXAM2_NUMBER } from "./exam2-number";
import { EXAM2_ALGEBRA } from "./exam2-algebra";
import { EXAM2_GEOSTATS } from "./exam2-geostats";
import { reversePercent } from "./np13-reverse-percent";
import { cfBetween, cfIqr, groupedMeanFamily } from "./sp-grouped-cumulative";
import { EXAM3_NUMBER } from "./exam3-number";
import { EXAM4_NUMBER } from "./exam4-number";
import { EXAM4_GEOALG } from "./exam4-geoalg";
import { EXAM4_STATS } from "./exam4-stats";
import { EXAM5_NUMBER } from "./exam5-number";
import { EXAM5_GRAPHS } from "./exam5-graphs";
import { EXAM5_GEO } from "./exam5-geo";
import { EXAM5_STATS } from "./exam5-stats";
import { EXAM6_NUMBER } from "./exam6-number";
import { EXAM6_ALGEBRA } from "./exam6-algebra";
import { EXAM6_GEOSTATS } from "./exam6-geostats";
import { EXAM7_NUMBER } from "./exam7-number";
import { EXAM7_ALGEBRA } from "./exam7-algebra";
import { EXAM7_GEOSTATS } from "./exam7-geostats";
import { EXAM8_NUMALG } from "./exam8-numalg";
import { EXAM8_GEOSTATS } from "./exam8-geostats";
import { EXAM9_MIXED } from "./exam9-mixed";
import { EXAM3_GEOALG } from "./exam3-geoalg";
import { distancePoints } from "./gm10-distance";
import { volumeUnits } from "./gm6-volume-units";
import { calculate3sf } from "./np10-sig-figs";
import { densityTwo, formulaChange } from "./np17-multipliers-density";
import { reciprocal } from "./np9-reciprocal";
import { compareDiscounts, independentTree, isoscelesRatio, multiplyDividePowers, temperatureChange } from "./mock-3f-families";

/** Families built for escape rooms and mocks, registered with exam-first batch 3 (they keep their own test suites). */
const EXAM3_REGISTERED = [distancePoints, volumeUnits, temperatureChange, multiplyDividePowers, compareDiscounts, isoscelesRatio, calculate3sf, formulaChange, densityTwo, reciprocal, groupedMeanFamily, cfBetween];
export const FAMILIES: Record<string, QuestionFamily<never>> = {
  [gradientGrid.id]: gradientGrid as unknown as QuestionFamily<never>,
  [sectionRate.id]: sectionRate as unknown as QuestionFamily<never>,
  [perpendicularBisector.id]: perpendicularBisector as unknown as QuestionFamily<never>,
  [angleBisector.id]: angleBisector as unknown as QuestionFamily<never>,
  [mapScale.id]: mapScale as unknown as QuestionFamily<never>,
  [mapConstructions.id]: mapConstructions as unknown as QuestionFamily<never>,
  [measureBearing.id]: measureBearing as unknown as QuestionFamily<never>,
  [backBearing.id]: backBearing as unknown as QuestionFamily<never>,
  [bearingDrawing.id]: bearingDrawing as unknown as QuestionFamily<never>,
  [drawBearing.id]: drawBearing as unknown as QuestionFamily<never>,
  [perpendicular.id]: perpendicular as unknown as QuestionFamily<never>,
  [locusDistance.id]: locusDistance as unknown as QuestionFamily<never>,
  [lociRegions.id]: lociRegions as unknown as QuestionFamily<never>,
  [plansElevations.id]: plansElevations as unknown as QuestionFamily<never>,
  [sketchFromViews.id]: sketchFromViews as unknown as QuestionFamily<never>,
  [cubesFromViews.id]: cubesFromViews as unknown as QuestionFamily<never>,
  [twoLegRoute.id]: twoLegRoute as unknown as QuestionFamily<never>,
  [bearingAngles.id]: bearingAngles as unknown as QuestionFamily<never>,
  [locateByBearings.id]: locateByBearings as unknown as QuestionFamily<never>,
  [readNumber.id]: readNumber as unknown as QuestionFamily<never>,
  [writeNumber.id]: writeNumber as unknown as QuestionFamily<never>,
  [countObjects.id]: countObjects as unknown as QuestionFamily<never>,
  [orderNumbers.id]: orderNumbers as unknown as QuestionFamily<never>,
  [oneMoreLess.id]: oneMoreLess as unknown as QuestionFamily<never>,
  [compareRows.id]: compareRows as unknown as QuestionFamily<never>,
  [listOutcomes.id]: listOutcomes as unknown as QuestionFamily<never>,
  [oneEventTable.id]: oneEventTable as unknown as QuestionFamily<never>,
  [systematicList.id]: systematicList as unknown as QuestionFamily<never>,
  [notEvent.id]: notEvent as unknown as QuestionFamily<never>,
  [sumToOne.id]: sumToOne as unknown as QuestionFamily<never>,
  [frequencyTreeFamily.id]: frequencyTreeFamily as unknown as QuestionFamily<never>,
  [treeProbability.id]: treeProbability as unknown as QuestionFamily<never>,
  [pressure.id]: pressure as unknown as QuestionFamily<never>,
  [speed.id]: speed as unknown as QuestionFamily<never>,
  [convertUnits.id]: convertUnits as unknown as QuestionFamily<never>,
  [speedDistanceTime.id]: speedDistanceTime as unknown as QuestionFamily<never>,
  [density.id]: density as unknown as QuestionFamily<never>,
  [reviewPressure.id]: reviewPressure as unknown as QuestionFamily<never>,
  [journeyTime.id]: journeyTime as unknown as QuestionFamily<never>,
  [shapeMeasures.id]: shapeMeasures as unknown as QuestionFamily<never>,
  [directGraph.id]: directGraph as unknown as QuestionFamily<never>,
  [inverseGraph.id]: inverseGraph as unknown as QuestionFamily<never>,
  [proportionTable.id]: proportionTable as unknown as QuestionFamily<never>,
  [scaleRate.id]: scaleRate as unknown as QuestionFamily<never>,
  [bestBuy.id]: bestBuy as unknown as QuestionFamily<never>,
  [ratioTotal.id]: ratioTotal as unknown as QuestionFamily<never>,
  [similarSides.id]: similarSides as unknown as QuestionFamily<never>,
  ...Object.fromEntries([...A2_EXPAND, ...A4_NUMBER_TERMS, ...A4_INDEX_LAWS, ...A4_FORMULAE, ...GM2_PLANE, ...GM2_SOLIDS, ...GM2_PROPERTIES, ...NP3_ORDER, ...NP3_DECIMALS, ...NP3_ROUNDING, ...NP14_CONVERT, ...NP14_STANDARD_FORM, ...NP14_CALCULATOR, ...NP14_BOUNDS, ...NP12_RATES, ...NP12_UNITS, ...NP12_PROBLEMS, ...NP5_SHARE, ...NP5_RATIO, ...NP5_BAR, ...NP5_PROPORTION, ...NP2_METRIC, ...NP6_PERCENT, ...GM7_ANGLES, ...A6_EQUATION, ...A7_CONVERSION, ...A7_TRAVEL, ...A7_GRADIENT, ...NP17_PROPORTION_EQUATIONS, ...NP17_PROBLEMS, ...A13_DOTS, ...SP1_LISTS, ...SP1_TABLES, ...SP1_COMPARE, ...A13_EXPAND, ...A13_FRACTIONS, ...A13_FORMULAE, ...A13_IDENTITIES, ...A13_PROOFS, ...A13_SINGLE_BRACKET, ...NP9_FRACTIONS, ...NP9_PROBLEMS, ...GM13_MOVEMENT, ...NP4_PICTURES, ...NP4_FRACTIONS, ...NP4_DECIMALS, ...NP4_ORDER, ...ELC2_FAMILIES, ...ELC3_FAMILIES, ...NP15_PROPORTION, ...NP15_MONEY, ...NP15_RATIO, ...A5_TERMS, ...A5_NTH, ...A5_SPECIAL, ...A5_PATTERNS, ...(EXAM_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM_ALGEBRA as unknown as QuestionFamily<never>[]), ...(EXAM_STATS as unknown as QuestionFamily<never>[]), ...(EXAM2_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM2_ALGEBRA as unknown as QuestionFamily<never>[]), ...(EXAM2_GEOSTATS as unknown as QuestionFamily<never>[]), ...([reversePercent, independentTree, cfIqr] as unknown as QuestionFamily<never>[]), ...(EXAM3_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM3_GEOALG as unknown as QuestionFamily<never>[]), ...(EXAM3_REGISTERED as unknown as QuestionFamily<never>[]), ...(EXAM4_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM4_GEOALG as unknown as QuestionFamily<never>[]), ...(EXAM4_STATS as unknown as QuestionFamily<never>[]), ...(EXAM5_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM5_GRAPHS as unknown as QuestionFamily<never>[]), ...(EXAM5_GEO as unknown as QuestionFamily<never>[]), ...(EXAM5_STATS as unknown as QuestionFamily<never>[]), ...(EXAM6_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM6_ALGEBRA as unknown as QuestionFamily<never>[]), ...(EXAM6_GEOSTATS as unknown as QuestionFamily<never>[]), ...(EXAM7_NUMBER as unknown as QuestionFamily<never>[]), ...(EXAM7_ALGEBRA as unknown as QuestionFamily<never>[]), ...(EXAM7_GEOSTATS as unknown as QuestionFamily<never>[]), ...(EXAM8_NUMALG as unknown as QuestionFamily<never>[]), ...(EXAM8_GEOSTATS as unknown as QuestionFamily<never>[]), ...(EXAM9_MIXED as unknown as QuestionFamily<never>[])].map((f) => [f.id, f])),
};

/** A family by id, or undefined. */
export const familyById = (id: string): QuestionFamily<unknown> | undefined => FAMILIES[id] as QuestionFamily<unknown> | undefined;

export { gradientGrid, sectionRate, perpendicularBisector, angleBisector, mapScale, mapConstructions, measureBearing, backBearing, bearingDrawing, drawBearing, perpendicular, locusDistance, lociRegions, plansElevations, sketchFromViews, cubesFromViews, twoLegRoute, bearingAngles, locateByBearings, readNumber, writeNumber, countObjects, orderNumbers, oneMoreLess, compareRows, listOutcomes, oneEventTable, systematicList, notEvent, sumToOne, frequencyTreeFamily, treeProbability, pressure, speed, convertUnits, speedDistanceTime, density, reviewPressure, journeyTime, shapeMeasures, directGraph, inverseGraph, proportionTable, scaleRate, bestBuy, ratioTotal, similarSides };
