/** Opened folds, per viewer and tool: a convenience only, so storage that fails is ignored. */
export const foldKey = (tool: string, title: string) => `mathsdock:fold:${tool}:${title}`;

/** Opens a fold before its card first renders, as a link to a tool's mode does. */
export function openFold(tool: string, title: string) {
  try {
    localStorage.setItem(foldKey(tool, title), "open");
  } catch {
    /* Nothing to keep. */
  }
}
