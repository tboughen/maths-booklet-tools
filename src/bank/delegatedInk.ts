/**
 * Delegated Ink Trail (Tim, 17 Dec 2026; docs/tools/PEN-LATENCY.md): after each pen event is drawn on the wet ink
 * canvas, the page tells the browser where its ink ends, and the operating system draws the last few millimetres from
 * there to where the pen is now, on its own fast path, the way Windows Ink does for OneNote. Edge and Chrome on Windows
 * and ChromeOS draw it; elsewhere `navigator.ink` is missing or the call does nothing, and the wet ink is drawn as before.
 *
 * Plain pens only, written freehand: the trail is one flat, opaque colour of one width, so a highlighter (see-through,
 * chisel nib), a sparkle pen (patterned) or a ruled or snapped line (it doesn't follow the pen) would look wrong under
 * it. Screen only, like all ink tools: nothing here reaches a saved stroke or an export.
 */

/** The parts of the Ink API (https://developer.mozilla.org/en-US/docs/Web/API/Ink_API) used here. */
interface InkPresenter { updateInkTrailStartPoint(event: PointerEvent, style: { color: string; diameter: number }): void }
interface Ink { requestPresenter(options?: { presentationArea?: Element | null }): Promise<InkPresenter> }

export interface DelegatedInk {
  /** True once the browser has a presenter, so the browser's own guesses ahead are not needed on the wet stroke. */
  readonly ready: boolean;
  /** The pen event just drawn: the trail starts at it, in this colour and width (CSS pixels across). */
  trail(event: PointerEvent, colour: string, diameter: number): void;
}

/**
 * A pen colour the trail can draw: an opaque `#rgb` or `#rrggbb` (a sparkle pen's colour is its name). Not white: the
 * page's ink multiplies with the page, so white ink only covers earlier ink, but the trail would paint white over the
 * printed page.
 */
export const trailColour = (colour: string) => /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(colour) && !/^#(?:fff|ffffff)$/i.test(colour);

/**
 * Chromium offers `navigator.ink` on every desktop and on Android, but only Windows and ChromeOS draw the trail; elsewhere
 * the browser's guesses ahead must stay, or the change would only add lag.
 */
const drawsTrail = () => {
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform;
  return platform ? /^(?:Windows|Chrome OS)$/i.test(platform) : /Windows|CrOS/.test(navigator.userAgent);
};

/**
 * Asks for a presenter whose trail is clipped to `area` (the wet ink canvas, which covers the part of the page in
 * view). `off` turns it off, for the pen lab's comparison.
 */
export function delegatedInk(area: Element | null, off = false): DelegatedInk {
  let presenter: InkPresenter | undefined;
  const ink = (navigator as Navigator & { ink?: Ink }).ink;
  if (!off && area && ink?.requestPresenter && drawsTrail()) {
    ink.requestPresenter({ presentationArea: area }).then(p => { presenter = p; }, () => { /* No trail: wet ink alone. */ });
  }
  return {
    get ready() { return !!presenter; },
    trail(event, colour, diameter) {
      if (!presenter || !event.isTrusted || !trailColour(colour) || !(diameter > 0)) return;
      try { presenter.updateInkTrailStartPoint(event, { color: colour, diameter }); } catch { /* A refused event draws no trail. */ }
    },
  };
}
