/** A fraction stacked, as MathsDock always prints one (screen only, on the live boards). */
export const Frac = ({ top, bottom }: { top: number | string; bottom: number | string }) => (
  <span className="live-frac" aria-label={`${top} over ${bottom}`}><span>{top}</span><span>{bottom}</span></span>
);
