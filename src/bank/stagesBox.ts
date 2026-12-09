/** The question area (every stage in the frame together), as insets from the frame's edges in pixels. */
export function stagesBox(frame: HTMLElement) {
  const fr = frame.getBoundingClientRect(), stages = [...frame.querySelectorAll<HTMLElement>(".qb-stage")].map(s => s.getBoundingClientRect()).filter(r => r.width);
  if (!stages.length) return undefined;
  const left = Math.min(...stages.map(r => r.left)), top = Math.min(...stages.map(r => r.top)), right = Math.max(...stages.map(r => r.right)), bottom = Math.max(...stages.map(r => r.bottom));
  return { left: left - fr.left, top: top - fr.top, right: fr.right - right, bottom: fr.bottom - bottom };
}
