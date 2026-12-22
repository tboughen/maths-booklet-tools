import { useState } from "react";
import { Star } from "lucide-react";
import { FoldCard } from "../site/CardHelp";
import { LiveText } from "../site/LiveText";
import { OBJECTS, OBJECT_WORDS } from "../../packages/early-number-core/src/pictures";
import {
  activeMasks,
  MAX_PICTURES,
  regionName,
  type Envelope,
  type Picture,
} from "../../packages/venn-core/src";

const capital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** "6 pictures · 4 to sort", or "No pictures". */
function picturesSummary(pictures: Picture[] = []) {
  if (!pictures.length) return "No pictures";
  const sorting = pictures.filter((p) => p.place === "sort").length;
  return `${pictures.length} ${pictures.length === 1 ? "picture" : "pictures"}${sorting ? ` · ${sorting} to sort` : ""}`;
}

/**
 * Sorting with pictures (tooling map item 7): the early number objects in the loops. Each picture names its
 * correct region; "Pupils sort it" prints it under the diagram instead, and the answers copy shows it in its
 * region. Every change is one undo step; a refused change is reported here and nothing changes.
 */
export function VennPictures({
  e,
  disabled,
  onEdit,
}: {
  e: Envelope;
  disabled: boolean;
  /** Applies one change as one undo step; false (with the reason thrown) when the change is refused. */
  onEdit: (update: (n: Envelope["document"]) => void, label: string) => string | null;
}) {
  const [error, setError] = useState("");
  const pictures = e.document.pictures ?? [],
    masks = activeMasks(e);
  function edit(update: (n: Envelope["document"]) => void, label: string) {
    const refused = onEdit(update, label);
    setError(refused ?? "");
    return !refused;
  }
  function change(index: number, patch: Partial<Picture>, label: string) {
    edit((n) => {
      const list = n.pictures ?? [];
      list[index] = { ...list[index], ...patch };
    }, label);
  }
  function add() {
    const last = pictures[pictures.length - 1];
    // A new picture copies the last one's object, shade and region (not its label), so a row is quick to fill.
    const next: Picture = last
      ? { object: last.object, tone: last.tone, mask: last.mask, place: last.place }
      : { object: "star", tone: "dark", mask: masks[1] ?? 0, place: "sort" };
    edit((n) => {
      n.pictures = [...(n.pictures ?? []), next];
    }, "add a picture");
  }
  function remove(index: number) {
    edit((n) => {
      n.pictures = (n.pictures ?? []).filter((_, i) => i !== index);
      if (!n.pictures.length) {
        delete n.pictures;
        delete n.pictureColours;
      }
    }, "remove a picture");
  }
  return (
    <FoldCard
      tool="venn"
      title="Sorting pictures"
      icon={Star}
      summary={picturesSummary(pictures)}
      help="Counters, cubes, stars, balls, pencils, apples, cups, trees, cars and people from Early number. Choose each picture's correct region. Pupils sort it: the picture prints under the diagram, and the answers copy shows it in its region."
    >
      {pictures.length === 0 && (
        <p className="md-kit-note">Put pictures in the loops, or under the diagram for pupils to sort.</p>
      )}
      <ol className="vn-pictures" aria-label="Pictures">
        {pictures.map((p, i) => {
          const name = `Picture ${i + 1}`;
          return (
            <li key={i} className="vn-picture">
              <label>
                {name}
                <select
                  aria-label={`${name} object`}
                  disabled={disabled}
                  value={p.object}
                  onChange={(ev) => change(i, { object: ev.target.value as Picture["object"] }, "change a picture")}
                >
                  {OBJECTS.map((o) => (
                    <option key={o} value={o}>
                      {capital(OBJECT_WORDS[o][0])}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Shade
                <select
                  aria-label={`${name} shade`}
                  disabled={disabled}
                  value={p.tone}
                  onChange={(ev) => change(i, { tone: ev.target.value as Picture["tone"] }, "change a picture's shade")}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </label>
              <label className="vn-picture-wide">
                Correct region
                <select
                  aria-label={`${name} region`}
                  disabled={disabled}
                  value={p.mask}
                  onChange={(ev) => change(i, { mask: Number(ev.target.value) }, "move a picture")}
                >
                  {masks.map((m) => (
                    <option key={m} value={m}>
                      {regionName(m, e)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Pupils
                <select
                  aria-label={`${name} pupils`}
                  disabled={disabled}
                  value={p.place}
                  onChange={(ev) => change(i, { place: ev.target.value as Picture["place"] }, "change what pupils do with a picture")}
                >
                  <option value="sort">Sort it</option>
                  <option value="region">See it placed</option>
                </select>
              </label>
              <label>
                Label
                <LiveText
                  label={`${name} label`}
                  value={p.label ?? ""}
                  onCommit={(text) => {
                    if (text.length > 6) {
                      setError("Use a picture label of at most 6 characters.");
                      return false;
                    }
                    return edit((n) => {
                      const list = n.pictures ?? [];
                      const next = { ...list[i], label: text.trim() };
                      if (!next.label) delete (next as Partial<Picture>).label;
                      list[i] = next;
                    }, "change a picture label");
                  }}
                  onRevert={() => setError("")}
                />
              </label>
              <button
                type="button"
                className="vn-picture-wide"
                disabled={disabled}
                aria-label={`Remove ${name.toLowerCase()}`}
                onClick={() => remove(i)}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" disabled={disabled || pictures.length >= MAX_PICTURES} onClick={add}>
        Add a picture
      </button>
      {pictures.length > 0 && (
        <label>
          Picture colours
          <select
            aria-label="Picture colours"
            disabled={disabled}
            value={e.document.pictureColours ?? "grey"}
            onChange={(ev) =>
              edit((n) => {
                if (ev.target.value === "colour") n.pictureColours = "colour";
                else delete n.pictureColours;
              }, "change picture colours")
            }
          >
            <option value="grey">Dark grey and white</option>
            <option value="colour">Blue and amber</option>
          </select>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
    </FoldCard>
  );
}
