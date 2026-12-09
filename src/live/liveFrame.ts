/** What a live tool gives the board around it (LiveBoard.tsx): its drawing at a fixed size, and its steps. */
import type { ReactNode } from "react";

export type LiveSteps = {
  /** Steps taken, and how many there are. */
  at: number;
  count: number;
  /** The Next button's words. */
  nextName: string;
  next: () => void;
  back: () => void;
  /** Anything else for the foot, beside the dots (the nets' fold slider). */
  extra?: ReactNode;
};
export type LiveFrame = {
  /** The tool's drawing, laid out at `size` and scaled to the card. */
  stage: ReactNode;
  size: { w: number; h: number };
  /** Beside the card's title (a question's nets A, B, C…). */
  head?: ReactNode;
  steps: LiveSteps;
};
