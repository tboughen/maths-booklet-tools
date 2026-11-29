import type { RoomLayout } from "./model";

import type { Overlay } from "./overlays";
import { OverlaySquares } from "./OverlaySquares";

interface Props {
  value: Overlay;
  onChange: (value: Overlay) => void;
  room: RoomLayout;
  onRoomChange: (value: RoomLayout) => void;
}

/** Room layout and the overlay squares, shown straight in the foot bar as in Present (Tim, 29 Nov 2026). */
export function OverlayControls({ value, onChange, room, onRoomChange }: Props) {
  // Arrow keys choose colours without navigating away from the question.
  return <div className="qb-view-tools" onKeyDown={event => event.stopPropagation()}>
    <label className="qb-layout">Room <select aria-label="Room layout" value={room} onChange={event => onRoomChange(event.target.value as RoomLayout)}>
      <option value="auto">Auto</option><option value="single">Single view</option><option value="two">Two views</option>
    </select></label>
    <OverlaySquares value={value} onChange={onChange} size={30}/>
  </div>;
}
