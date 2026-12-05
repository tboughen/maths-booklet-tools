/** A live tool opened from a lesson in Present: the board, and the full tool on request. Loaded only when opened. */
import { useState } from "react";
import { LiveWorkspace } from "./LiveWorkspace";
import { readLiveState, type LiveState } from "./liveLinks";
import "./live.css";

export default function LiveEmbed({ url, full }: { url: string; full: boolean }) {
  const [state, setState] = useState<LiveState>(() => {
    const u = new URL(url, location.href);
    return readLiveState({ search: u.search, hash: u.hash });
  });
  return <LiveWorkspace state={state} onState={setState} full={full} />;
}
