import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import type { Card } from "../../packages/resource-core/src/index";
import { useEngineCards, type EngineCards } from "./useEngineCards";
import "./engine-question.css";

type Props = {
  /** The card being edited. */
  card: Card;
  /** "question 2", for button names. */
  name: string;
  disabled?: boolean;
  /** Puts the engine's card in this card's place (one undo step). */
  onCard: (next: Card, label: string) => void;
  /** A message for the page's status line (why the engine could not make a card). */
  onMessage: (message: string) => void;
  /** False when a card is too big for where it goes (a starter slot); the engine then tries other seeds. */
  fits?: (card: Card) => boolean;
  /** Ask families for their least help first (silent starters' small slots). */
  compact?: boolean;
  /** Questions not to repeat (keys), e.g. the rest of the starter run. */
  avoid?: (core: EngineCards) => string[];
  /** A double starter slot: add a part (b), a second question from the family, where it fits (Tim, 14 Dec 2026). */
  partB?: boolean;
  /** Starters: the same family in this slot of every starter, numbers moving on. Label, e.g. "in every starter". */
  every?: { label: string; onPick: (core: EngineCards, family: string, level: number) => void; onNew: (core: EngineCards) => void };
};

/**
 * Question engine controls for one card (docs/content/QUESTION-ENGINE.md, "Questions in the builders"). On a card the
 * engine made: its level, Easier, New numbers and Harder. On any card: Question from the engine, which picks a family
 * (search by objective or words) and a level and puts the family's card here. Every change is one undo step.
 */
export function EngineQuestion({ card, name, disabled, onCard, onMessage, fits, compact, avoid, every, partB }: Props) {
  const [picking, setPicking] = useState(false);
  const { core, error, retry } = useEngineCards(picking || !!card.made);
  const [search, setSearch] = useState("");
  const [family, setFamily] = useState("");
  const [level, setLevel] = useState(1);
  const catalogue = useMemo(() => (core ? core.familyCatalogue() : []), [core]);
  const found = useMemo(() => (core ? core.searchFamilies(catalogue, search) : []), [core, catalogue, search]);
  const chosen = found.find((f) => f.id === family) ?? found[0];
  const info = core && card.made ? core.cardFamily(card) : null;

  const apply = (got: Card | string, label: string) => {
    if (typeof got === "string") onMessage(got);
    else onCard(partB && core ? core.withPartB(got, fits, avoid?.(core)) : got, label);
  };
  const reroll = (by: -1 | 0 | 1) => {
    if (!core) return;
    apply(core.rerollCard(card, by, { fits, compact, avoid: avoid?.(core) }), by === 0 ? "new numbers" : by < 0 ? "easier question" : "harder question");
  };

  return (
    <div className="eng-question" role="group" aria-label={`Question engine, ${name}`}>
      {error && (
        <p className="ws-hint">
          {error}{" "}
          <button type="button" className="tool-button ws-small" onClick={retry}>Try again</button>
        </p>
      )}
      {card.made && !info && core && <p className="ws-hint">Made by the question engine ({card.made.family}), a family this version of MathsDock does not have.</p>}
      {info && (
        <>
          <span className="eng-level" title={`${info.family.title} (${info.family.objective}), seed ${card.made!.seed}`}>
            {core!.levelText(info.levels, info.level)}
          </span>
          <div className="eng-row">
          <button type="button" className="icon-button" aria-label={`Easier: ${name} one level down`} title="Easier" disabled={disabled || info.level <= 1} onClick={() => reroll(-1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" className="tool-button ws-small" disabled={disabled} title="New numbers at this level" onClick={() => reroll(0)}>
            <RefreshCw size={15} aria-hidden="true" /> New numbers
          </button>
          <button type="button" className="icon-button" aria-label={`Harder: ${name} one level up`} title="Harder" disabled={disabled || info.level >= info.levels.length} onClick={() => reroll(1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {every && (
            <button type="button" className="tool-button ws-small" disabled={disabled} title={`New numbers for this question ${every.label}, a planned set with no repeats`} onClick={() => every.onNew(core!)}>
              <RefreshCw size={15} aria-hidden="true" /> New numbers {every.label}
            </button>
          )}
          </div>
        </>
      )}
      {!picking ? (
        <button type="button" className="tool-button ws-small" disabled={disabled} onClick={() => setPicking(true)}>
          <Sparkles size={15} aria-hidden="true" /> {card.made ? "Another family…" : "Question from the engine…"}
        </button>
      ) : !core ? (
        <p className="ws-hint">{error ? "" : "Loading the question engine…"}</p>
      ) : (
        <div className="eng-pick">
          <label className="ws-field">
            <span>Find a question family</span>
            <input type="search" value={search} placeholder="Objective or words, e.g. A4.05 or bearings" onChange={(e) => { setSearch(e.target.value); setLevel(1); }} />
          </label>
          <label className="ws-field">
            <span>Family ({found.length})</span>
            <select aria-label="Question family" value={chosen?.id ?? ""} disabled={!found.length} onChange={(e) => { setFamily(e.target.value); setLevel(1); }}>
              {found.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.objective} {f.title}
                </option>
              ))}
            </select>
          </label>
          {chosen && (
            <label className="ws-field">
              <span>Level</span>
              <select aria-label="Level" value={Math.min(level, chosen.levels.length)} onChange={(e) => setLevel(Number(e.target.value))}>
                {chosen.levels.map((l) => (
                  <option key={l.level} value={l.level}>
                    {l.level} {l.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="eng-row">
            <button type="button" className="tool-button ws-small" disabled={disabled || !chosen} onClick={() => { if (chosen) { apply(core.engineCard(chosen.id, Math.min(level, chosen.levels.length), { fits, compact, avoid: avoid?.(core) }), "question from the engine"); setPicking(false); } }}>
              Put it here
            </button>
            {every && (
              <button type="button" className="tool-button ws-small" disabled={disabled || !chosen} onClick={() => { if (chosen) { every.onPick(core, chosen.id, Math.min(level, chosen.levels.length)); setPicking(false); } }}>
                Put it {every.label}
              </button>
            )}
            <button type="button" className="tool-button ws-small" onClick={() => setPicking(false)}>
              Cancel
            </button>
          </div>
          <p className="ws-hint">Replaces this question with the family's card{compact ? ", with the least help that fits" : ""}. You can undo it.</p>
        </div>
      )}
    </div>
  );
}
