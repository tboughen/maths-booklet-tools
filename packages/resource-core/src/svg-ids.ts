/**
 * The SVG with every id, and every reference to one, prefixed: two launch cards share the board, and each must use its
 * own clip paths and arrowheads, never the other card's.
 */
export function prefixSvgIds(svg: string, prefix: string) {
  return svg
    .replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`)
    .replace(/aria-(labelledby|describedby)="([^"]+)"/g, (_, kind: string, ids: string) => `aria-${kind}="${ids.split(/\s+/).map((id) => prefix + id).join(" ")}"`);
}
