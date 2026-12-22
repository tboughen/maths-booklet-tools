/**
 * The build contract for a board tool (docs/tools/LIVE-TOOLS.md "Build contract"). Each tool's folder exports one
 * `BoardTool`, and the Live board (LiveBoard.tsx) works only through it, so the board never names a tool.
 */
import type { ComponentType, ReactNode } from "react";
import type { LiveFrame } from "./liveFrame";

export type BoardTool<S, V> = {
  /** The Set up button's words ("Choose net" for the nets). */
  setupLabel?: string;
  /** A wide Set up card (the nets' picture picker). */
  wideSetup?: boolean;
  /** What the class has seen, rebuilt from a saved view (anything odd starts again). */
  startView: (setup: S, saved: unknown) => V;
  /** What is saved with the class's ink, when part of the view is for this lesson only (the nets' build mode). */
  saveView?: (view: V) => unknown;
  /** What the class has seen after Set up changes the setup: keep what still makes sense. */
  keepView: (next: S, before: S, view: V) => V;
  /** The tool: it draws its stage and hands the board its frame (drawing, size and steps). */
  Tool: ComponentType<ToolProps<S, V>>;
  /** The Set up card's controls (the predict question is the board's own). */
  Setup: ComponentType<SetupProps<S, V>>;
};

export type ToolProps<S, V> = {
  setup: S;
  view: V;
  onView: (v: V) => void;
  /** For a tool that edits its setup on the board itself (adding squares to a net). */
  onSetup: (s: S) => void;
  children: (frame: LiveFrame) => ReactNode;
};

export type SetupProps<S, V> = {
  setup: S;
  view: V;
  onView: (v: V) => void;
  /** A new setup; `view` replaces what the class has seen instead of keeping it. */
  onSetup: (s: S, view?: V) => void;
  /** The setup the lesson's link opened, when the board was opened from a lesson's question. */
  lesson: S | null;
  /** Closes Set up, with focus back on its button so the clicker's keys still reach the board. */
  close: () => void;
};
