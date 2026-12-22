/** "10 cm" with unit cm is "10"; text without the unit is unchanged. Shared by the triangle labels and the cuboid
 * edges (audit GEO-15), so a teacher may type the unit the diagram already uses. */
export function stripUnit(text: string, unit: string) {
  const trimmed = text.trimEnd();
  // The unit must stand on its own: "5 cm" never loses an "m" to a label in metres.
  const before = trimmed.slice(0, -unit.length);
  return unit && trimmed.endsWith(unit) && before.trim() && !/[A-Za-z]$/.test(before) ? before.trimEnd() : text;
}
