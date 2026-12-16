/**
 * Lights Out at the North Pole on the board (Tim, 16 December 2026): one screen for the whole class on a touch board.
 * Two fuse boxes, so two teams can type at once: tap your team, tap the question you have finished, type the answer
 * on the big keypad, Check. Correct: a bell, and the team's bulb lights in that building (Jingle Bells when a building's
 * three are all lit; the chorus when the whole village is). Pip's mistake: an electric bzzt and what Pip forgot.
 * Another team's answer: the board says whose. Anything else: a bonk. The game is kept on this device, so a page
 * reload carries on where the class was. Teacher controls (the cog): clock, sound, lights by hand, undo, new game.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnswerSheet, CaseFiles } from "./CaseFiles";
import { buildClass, DEFAULT_CODE, judge, MAX_TEAMS, ROOM_QUESTIONS, ROOMS, TEAMS, type Made } from "./lightsOut";
import { bonk, bzzt, chorus, ding, jingle, wakeSound } from "./sounds";
import { villageSvg } from "./village";
import "./escape.css";

const KEY = "mathsdock-lights-out";
const NQ = 12;
type Game = {
  code: string;
  teams: number;
  minutes: number;
  left: number;
  running: boolean;
  started: boolean;
  done: number[][];
  wrong: Record<number, number>[];
  cool: Record<string, number>;
  log: [number, number][];
  launched: boolean;
  mute: boolean;
};
const fresh = (code: string, teams: number, minutes: number, mute = false): Game => ({
  code, teams, minutes, left: minutes * 60, running: false, started: false, mute, launched: false,
  done: Array.from({ length: MAX_TEAMS }, () => []), wrong: Array.from({ length: MAX_TEAMS }, () => ({})), cool: {}, log: [],
});
function readGame(): Game {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null") as Game | null;
    if (g && Array.isArray(g.done) && g.done.length === MAX_TEAMS) return { ...g, running: false };
  } catch {
    // A broken saved game starts a new one.
  }
  return fresh(DEFAULT_CODE, 12, 45);
}
/** Light text colours need dark ink for a team's name on white. */
const LIGHT = new Set(["#ffd35a", "#e8f0e0", "#8fd3ff", "#ffffff", "#bfe9ff", "#ffb347", "#f6e05e"]);
const ink = (c: string) => (LIGHT.has(c) ? "#14203f" : c);
const roomOf = (q: number) => ROOM_QUESTIONS.findIndex((r) => r.includes(q));
const clock = (s: number) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

function PipFace() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className="lo-pipface">
      <path d="M14 26 L30 2 L46 26Z" fill="#1f7a4d" /><circle cx="30" cy="3" r="3.5" fill="#fff" />
      <rect x="12" y="23" width="36" height="6" rx="3" fill="#fff" />
      <circle cx="30" cy="38" r="17" fill="#f7d2b2" />
      <circle cx="24" cy="36" r="2.4" fill="#14203f" /><circle cx="36" cy="36" r="2.4" fill="#14203f" />
      <circle cx="20" cy="42" r="3" fill="#f59a9a" /><circle cx="40" cy="42" r="3" fill="#f59a9a" />
      <path d="M24 45 Q30 50 36 45" stroke="#14203f" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

type Msg = { kind: "ok" | "no" | "pip" | "cool"; head: string; body?: string } | null;

function FuseBox({ side, game, all, onCorrect, onWrong }: { side: string; game: Game; all: Made[][]; onCorrect: (t: number, q: number) => Msg; onWrong: (t: number, q: number) => boolean }) {
  const [team, setTeam] = useState<number | null>(null);
  const [q, setQ] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [shake, setShake] = useState(0);
  const [, tick] = useState(0);
  const box = useRef<HTMLElement>(null);
  const t = team !== null && team < game.teams ? team : null;
  const has = (q: number) => t !== null && game.done[t].includes(q);
  const coolUntil = t !== null && q ? game.cool[`${t}-${q}`] ?? 0 : 0;
  const cooling = coolUntil > Date.now();
  useEffect(() => {
    if (!cooling) return;
    const id = setTimeout(() => tick((n) => n + 1), coolUntil - Date.now() + 100);
    return () => clearTimeout(id);
  }, [cooling, coolUntil]);

  const check = () => {
    if (t === null || !q || !typed) return;
    const v = judge(all, game.teams, t, q, typed);
    setTyped("");
    if (v.kind === "ok") return setMsg(onCorrect(t, q));
    const cooled = onWrong(t, q);
    const cool = cooled ? " Three tries on this one, so the fuse needs 20 seconds to cool. Check your working together." : "";
    if (v.kind === "pip") { bzzt(game.mute); setMsg({ kind: "pip", head: "Bzzt! That’s the mistake that blew the fuse!", body: `Pip forgot that ${v.why}.${cool}` }); return; }
    bonk(game.mute);
    if (v.kind !== "bad") setShake((n) => n + 1);
    if (v.kind === "other") setMsg({ kind: "no", head: `That’s Team ${TEAMS[v.team].name}’s answer!`, body: `Their lights are on a different circuit. Use the numbers in your own Case File.${cool}` });
    else if (v.kind === "bad") setMsg({ kind: "no", head: "Hmm.", body: "Type just a number, like 12.5 or 3/4." });
    else setMsg({ kind: "no", head: "Fizzle.", body: `The bulb stays dark. Check your working and try again.${cool}` });
  };
  const press = (k: string) => {
    wakeSound(game.mute);
    setMsg(null);
    if (k === "del") setTyped((s) => s.slice(0, -1));
    else if (k === "go") check();
    else setTyped((s) => (s.length < 10 ? s + k : s));
  };

  if (t === null)
    return (
      <section className="lo-station" ref={box} aria-label={`${side} fuse box`}>
        <h2>{side} fuse box</h2>
        <p className="lo-lead">Tap your team</p>
        <div className="lo-tpick">
          {TEAMS.slice(0, game.teams).map((tm, i) => (
            <button key={tm.name} type="button" style={{ ["--c" as string]: tm.colour }} onClick={() => { wakeSound(game.mute); setTeam(i); setQ(null); setTyped(""); setMsg(null); }}>
              <i />{tm.name}
            </button>
          ))}
        </div>
      </section>
    );
  const room = q ? roomOf(q) : -1;
  return (
    <section className={`lo-station${shake % 2 ? " lo-shake" : shake ? " lo-shake2" : ""}`} ref={box} aria-label={`${side} fuse box`}>
      <h2 style={{ color: ink(TEAMS[t].colour) }}>Team {TEAMS[t].name}<button type="button" onClick={() => { setTeam(null); setMsg(null); }}>Done</button></h2>
      <p className="lo-lead">{q ? `Question ${q} · ${ROOMS[room]}` : "Which question have you finished?"}</p>
      <div className="lo-qpick">
        {Array.from({ length: NQ }, (_, k) => k + 1).map((n) => (
          <button key={n} type="button" className={`${has(n) ? "is-done" : ""}${q === n ? " is-on" : ""}`} aria-label={`Question ${n}${has(n) ? ", light on" : ""}`} onClick={() => { setQ(n); setTyped(""); setMsg(null); }}>{n}</button>
        ))}
      </div>
      {q && !has(q) && !cooling && (
        <>
          <div className="lo-display" aria-live="polite">{typed || "\u00a0"}</div>
          <div className="lo-keys">
            {["7", "8", "9", "del", "4", "5", "6", ".", "1", "2", "3", "−", "0", "/", "go"].map((k) => (
              <button key={k} type="button" className={k === "go" ? "lo-go" : k === "del" ? "lo-del" : undefined} onClick={() => press(k)}>{k === "go" ? "Check" : k === "del" ? "Delete" : k}</button>
            ))}
          </div>
        </>
      )}
      {q && has(q) && !msg && <div className="lo-msg is-ok">That light is already on. Pick another question.</div>}
      {cooling && !msg && <div className="lo-msg is-cool">This fuse is cooling down. Check your working, then try again in a few seconds.</div>}
      {msg && (
        <div className={`lo-msg is-${msg.kind}`} role="status">
          {msg.kind === "pip" && <PipFace />}
          <div><b>{msg.head}</b>{msg.body && <><br />{msg.body}</>}</div>
        </div>
      )}
    </section>
  );
}

export function EscapeRoom() {
  const [game, setGame] = useState<Game>(readGame);
  const [setup, setSetup] = useState(true);
  const [teacher, setTeacher] = useState(false);
  const [sure, setSure] = useState(false);
  const [finale, setFinale] = useState(false);
  const [printing, setPrinting] = useState<"" | "cases" | "answers">("");
  const [draft, setDraft] = useState({ code: game.code, teams: game.teams, minutes: game.minutes });
  const root = useRef<HTMLDivElement>(null);
  const all = useMemo(() => buildClass(game.code), [game.code]);
  const draftCode = draft.code.trim().toUpperCase() || DEFAULT_CODE;
  const printAll = useMemo(() => (printing ? buildClass(draftCode) : null), [printing, draftCode]);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(game)); } catch { /* only a convenience */ }
  }, [game]);
  useEffect(() => {
    if (!game.running) return;
    const id = setInterval(() => setGame((g) => (g.running && g.left > 0 ? { ...g, left: g.left - 1 } : g)), 1000);
    return () => clearInterval(id);
  }, [game.running]);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting("");
    window.addEventListener("afterprint", done);
    const id = setTimeout(() => window.print(), 300);
    return () => { clearTimeout(id); window.removeEventListener("afterprint", done); };
  }, [printing]);

  const lit = game.done.slice(0, game.teams).reduce((s, d) => s + d.length, 0), total = game.teams * NQ;
  const launch = () => { chorus(game.mute); setGame((g) => ({ ...g, launched: true })); setFinale(true); setTimeout(() => setFinale(false), 9000); };
  const onCorrect = (t: number, q: number): Msg => {
    const done = game.done.map((d, i) => (i === t ? [...d, q] : d));
    const g = { ...game, done, log: [...game.log, [t, q] as [number, number]] };
    setGame(g);
    const ri = roomOf(q), roomDone = ROOM_QUESTIONS[ri].every((x) => done[t].includes(x)), mine = done[t].length === NQ;
    const allLit = done.slice(0, g.teams).every((d) => d.length === NQ);
    if (allLit) launch();
    else if (roomDone) jingle(game.mute);
    else ding(game.mute);
    return { kind: "ok", head: mine ? `Every one of Team ${TEAMS[t].name}’s lights is on!` : roomDone ? `${ROOMS[ri]} is fully lit!` : "Correct!", body: mine ? "Brilliant elf work." : roomDone ? "All three of your lights there are on." : `A light just came on in ${ROOMS[ri]}.` };
  };
  const onWrong = (t: number, q: number) => {
    const tries = (game.wrong[t][q] ?? 0) + 1;
    const cooled = tries % 3 === 0;
    setGame((g) => ({
      ...g,
      wrong: g.wrong.map((w, i) => (i === t ? { ...w, [q]: tries } : w)),
      cool: cooled ? { ...g.cool, [`${t}-${q}`]: Date.now() + 20_000 } : g.cool,
    }));
    return cooled;
  };
  const toggle = (t: number, q: number) => setGame((g) => {
    const on = g.done[t].includes(q);
    return { ...g, launched: on ? false : g.launched, done: g.done.map((d, i) => (i !== t ? d : on ? d.filter((x) => x !== q) : [...d, q])), log: on ? g.log : [...g.log, [t, q]] };
  });
  const undo = () => setGame((g) => {
    const last = g.log[g.log.length - 1];
    if (!last) return g;
    return { ...g, launched: false, log: g.log.slice(0, -1), done: g.done.map((d, i) => (i === last[0] ? d.filter((x) => x !== last[1]) : d)) };
  });
  const full = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  const start = () => {
    const code = draftCode;
    wakeSound(game.mute);
    setGame({ ...fresh(code, draft.teams, draft.minutes, game.mute), started: true, running: true });
    setSetup(false);
  };
  const step = (k: "teams" | "minutes", d: number) => setDraft((x) => ({ ...x, [k]: k === "teams" ? Math.min(MAX_TEAMS, Math.max(2, x.teams + d)) : Math.min(90, Math.max(10, x.minutes + d)) }));

  return (
    <div className="lo-root" ref={root}>
      <div className="lo-snow" aria-hidden="true">{Array.from({ length: 50 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDuration: `${8 + ((i * 7) % 10)}s`, animationDelay: `-${(i * 13) % 18}s` }} />)}</div>
      <header className="lo-top">
        <h1>Lights Out at the North Pole</h1>
        <div className={`lo-clock${game.running ? "" : " is-paused"}`}><span>{clock(game.left)}</span><small>until Santa leaves</small></div>
        <div className="lo-meter"><b>North Pole power: {lit} of {total} lights back on</b><div className="lo-bar"><span style={{ width: `${total ? (lit / total) * 100 : 0}%` }} /></div></div>
        <button type="button" className="lo-pill is-gold" onClick={launch}>Launch the sleigh</button>
      </header>
      <p className="lo-story">On Christmas Eve, Pip plugged in one string of fairy lights too many and blew the North Pole fuse. Every correct answer sends power down the wires to one more light. Light all four buildings and the Great Tree, and Santa’s sleigh can leave on time.</p>
      <main className="lo-main">
        <FuseBox key={`L${game.code}${game.teams}`} side="Left" game={game} all={all} onCorrect={onCorrect} onWrong={onWrong} />
        <div className="lo-mid">
          <svg viewBox="0 0 800 520" role="img" aria-label="The North Pole village at night: four buildings with strings of fairy lights, the Great Tree and Santa’s sleigh" dangerouslySetInnerHTML={{ __html: villageSvg(game.done, game.teams, game.launched) }} />
          <div className="lo-prog">
            {TEAMS.slice(0, game.teams).map((tm, i) => (
              <div key={tm.name} className={game.done[i].length === NQ ? "is-all" : undefined} style={{ ["--c" as string]: tm.colour }}><i />{tm.name}<span>{game.done[i].length}/{NQ}</span></div>
            ))}
          </div>
        </div>
        <FuseBox key={`R${game.code}${game.teams}`} side="Right" game={game} all={all} onCorrect={onCorrect} onWrong={onWrong} />
      </main>
      {finale && <div className="lo-finale" aria-live="polite"><h2>Merry Christmas!</h2></div>}
      <button type="button" className="lo-gear" aria-label="Teacher controls" onClick={() => setTeacher(true)}>⚙</button>

      {setup && (
        <div className="lo-overlay" role="dialog" aria-modal="true" aria-labelledby="lo-setup-title">
          <div className="lo-panel">
            <h2 id="lo-setup-title">Lights Out at the North Pole</h2>
            <p>A Christmas escape room on the June 2026 Paper 3 (Higher) topics, for pairs. Print a Case File for each team, then teams come up to either fuse box after each question they finish.</p>
            <div className="lo-row"><label htmlFor="lo-code">Class code</label><input id="lo-code" value={draft.code} maxLength={20} onChange={(e) => setDraft((x) => ({ ...x, code: e.target.value }))} /><span className="lo-note">The same code makes the same Case Files.</span></div>
            <div className="lo-row"><span className="lo-label">Teams playing</span><div className="lo-step"><button type="button" aria-label="Fewer teams" onClick={() => step("teams", -1)}>−</button><b>{draft.teams}</b><button type="button" aria-label="More teams" onClick={() => step("teams", 1)}>+</button></div><span className="lo-note">{TEAMS.slice(0, draft.teams).map((t) => t.name).join(", ")}</span></div>
            <div className="lo-row"><span className="lo-label">Minutes</span><div className="lo-step"><button type="button" aria-label="Fewer minutes" onClick={() => step("minutes", -5)}>−</button><b>{draft.minutes}</b><button type="button" aria-label="More minutes" onClick={() => step("minutes", 5)}>+</button></div></div>
            <div className="lo-row">
              <button type="button" className="lo-plain" onClick={() => setPrinting("cases")}>Print Case Files</button>
              <button type="button" className="lo-plain" onClick={() => setPrinting("answers")}>Print answers</button>
            </div>
            <div className="lo-row">
              <button type="button" className="lo-big" onClick={start}>Switch off the lights and start</button>
              {game.started && <button type="button" className="lo-plain" onClick={() => setSetup(false)}>Carry on where we were</button>}
            </div>
          </div>
        </div>
      )}

      {teacher && (
        <div className="lo-overlay" role="dialog" aria-modal="true" aria-labelledby="lo-teacher-title">
          <div className="lo-panel is-wide">
            <h2 id="lo-teacher-title">Teacher controls</h2>
            <div className="lo-row">
              <button type="button" className="lo-plain" onClick={() => setGame((g) => ({ ...g, running: !g.running }))}>{game.running ? "Pause clock" : "Start clock"}</button>
              <button type="button" className="lo-plain" onClick={() => setGame((g) => ({ ...g, left: g.left + 300 }))}>+ 5 minutes</button>
              <button type="button" className="lo-plain" onClick={undo}>Undo last light</button>
              <button type="button" className="lo-plain" onClick={() => setGame((g) => ({ ...g, mute: !g.mute }))}>{game.mute ? "Sound off" : "Sound on"}</button>
              <button type="button" className="lo-plain" onClick={full}>Full screen</button>
              <button type="button" className="lo-plain" onClick={() => { setTeacher(false); setDraft({ code: game.code, teams: game.teams, minutes: game.minutes }); setSetup(true); }}>Set up and print</button>
              <button type="button" className="lo-plain is-danger" onClick={() => setSure(true)}>New game</button>
              <button type="button" className="lo-big" onClick={() => setTeacher(false)}>Back to the board</button>
            </div>
            <p>Tap a square to switch a team’s light on or off by hand (for an answer written another way, say). Class code {game.code}.</p>
            <div className="lo-grid">
              <table>
                <thead><tr><th>Team</th>{Array.from({ length: NQ }, (_, k) => <th key={k}>{k + 1}</th>)}</tr></thead>
                <tbody>
                  {TEAMS.slice(0, game.teams).map((tm, t) => (
                    <tr key={tm.name}>
                      <th><span style={{ color: ink(tm.colour) }}>●</span> {tm.name}<br /><small>{Object.values(game.wrong[t]).reduce((a, b) => a + b, 0)} wrong tries</small></th>
                      {Array.from({ length: NQ }, (_, k) => (
                        <td key={k}><button type="button" className={game.done[t].includes(k + 1) ? "is-done" : undefined} aria-label={`${tm.name} question ${k + 1}`} onClick={() => toggle(t, k + 1)}>{game.done[t].includes(k + 1) ? "✓" : ""}</button></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {sure && (
        <div className="lo-overlay" role="dialog" aria-modal="true" aria-labelledby="lo-sure-title">
          <div className="lo-panel is-narrow">
            <h2 id="lo-sure-title">Start a new game?</h2>
            <p>Every light switches off and the clock resets.</p>
            <div className="lo-row">
              <button type="button" className="lo-plain is-danger" onClick={() => { setSure(false); setTeacher(false); setDraft({ code: game.code, teams: game.teams, minutes: game.minutes }); setGame(fresh(game.code, game.teams, game.minutes, game.mute)); setSetup(true); }}>Yes, start again</button>
              <button type="button" className="lo-plain" onClick={() => setSure(false)}>Keep this game</button>
            </div>
          </div>
        </div>
      )}

      {printing && printAll && createPortal(
        <div className="lo-print">
          {printing === "cases"
            ? <CaseFiles all={printAll} teams={draft.teams} code={draftCode} />
            : <AnswerSheet all={printAll} teams={draft.teams} code={draftCode} />}
        </div>,
        document.body,
      )}
    </div>
  );
}
