import { SHORTCUTS_EVENT } from "../editor-kit/shortcuts";
import { LINK_DESCRIPTION, SAVE_DESCRIPTION, SAVE_EDITABLE_LABEL, type DownloadAction } from "./EditorDownloadMenu";

export type FileMenuItem = Omit<DownloadAction, "label" | "separator" | "description" | "menu">;
/**
 * The Download and File menus for diagram editors (improvement item U4): the same items, order, notes and
 * separators in every tool. Pages give only what each item does; the labels, the hidden-answer notes and
 * which menu lists each item are defined here. Download holds what leaves as a picture; File holds the
 * editable file, its link and its notes.
 */
export function diagramFileMenu(items: {
  /** The pupil copy (or, in a tool that has no answers copy yet, the copy on screen). */
  svg: FileMenuItem;
  png: FileMenuItem;
  /** The diagram on an A4 or A3 PDF page at actual size (U32). */
  pdf?: FileMenuItem;
  /**
   * The answers copy: every pupil space filled with its saved answer in red #cc0000 (campaign change 1, USE-16/17).
   * With it the menu asks "Which copy?": Pupil copy, Answers copy and Both, and the items above are the pupil copy
   * whatever the screen shows. `note` says when it would match the pupil copy (`answersCopyNote`).
   */
  answers?: { svg: FileMenuItem; png: FileMenuItem; pdf?: FileMenuItem; note?: string };
  /** Pupil and answers SVG and PNG in one ZIP (U28), whatever the editor is showing. */
  both?: FileMenuItem;
  /** "Title and note…" (U34): from `useTitleNote`. */
  about: FileMenuItem;
  /** "Worked notes…" (U116): from `useWorkedNotes`, for tools with an answers copy. */
  worked?: FileMenuItem;
  save: FileMenuItem;
  open: FileMenuItem;
  link: FileMenuItem;
}): DownloadAction[] {
  const copies = !!items.answers;
  const download: DownloadAction[] = copies
    ? [
        { ...items.svg, label: "Download SVG", short: "SVG", group: "pupil" },
        { ...items.png, label: "Download PNG (600 ppi)", short: "PNG", group: "pupil" },
        ...(items.pdf ? [{ ...items.pdf, label: "Download PDF (actual size)", short: "PDF", group: "pupil" as const }] : []),
        { ...items.answers!.svg, label: "Download answers SVG", short: "SVG", group: "answers", description: items.answers!.note },
        { ...items.answers!.png, label: "Download answers PNG (600 ppi)", short: "PNG", group: "answers" },
        ...(items.answers!.pdf ? [{ ...items.answers!.pdf, label: "Download answers PDF (actual size)", short: "PDF", group: "answers" as const }] : []),
        ...(items.both
          ? [{ ...items.both, label: "Download pupil and answers (ZIP)", short: "Both (ZIP)", group: "both" as const, description: "Pupil and answers copies, each as SVG and PNG." }]
          : []),
      ]
    : [
        { ...items.svg, label: "Download SVG" },
        { ...items.png, label: "Download PNG (600 ppi)" },
        ...(items.pdf ? [{ ...items.pdf, label: "Download PDF (actual size)" }] : []),
        ...(items.both
          ? [{ ...items.both, label: "Download pupil and answers (ZIP)", description: "SVG and PNG of both copies. The view on screen does not change." }]
          : []),
      ];
  return [
    ...download.map((item) => ({ ...item, menu: "download" as const })),
    { ...items.about, label: "Title and note…", description: "Saved in the file, never printed.", separator: true },
    ...(items.worked ? [{ ...items.worked, label: "Worked notes…", description: "Dark-pink guidance on the answers copy only." }] : []),
    { ...items.save, label: SAVE_EDITABLE_LABEL, description: SAVE_DESCRIPTION },
    { picker: true, ...items.open, label: "Open editable file" },
    { ...items.link, label: "Copy editable link", description: LINK_DESCRIPTION },
    {
      label: "Keyboard shortcuts",
      description: "Or press ? on the page.",
      action: () => void window.dispatchEvent(new Event(SHORTCUTS_EVENT)),
      separator: true,
    },
  ];
}

