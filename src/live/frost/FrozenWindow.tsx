/**
 * The Frozen Window on the board (Tim, 17 December 2026): one screen for the whole class on a touch board, in the
 * style of Lights Out. Two melting stations, so two teams can type at once (the first half of the teams on the left,
 * the rest on the right): tap your team's lantern, pick the round, type any shaded letters you have (gaps are fine)
 * and Melt. Every correct letter melts that puzzle's pane in the team's colour with a glassy tinkle; a wrong one
 * frosts its slot over for 15 seconds, so guessing A to Z takes longer than solving. There is no limit on tries.
 * The game is kept on this device, so a page reload carries on. Teacher controls (the cog): clock, sound, target,
 * panes by hand, undo, new game, set up and print.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { bonk, bzzt, chorus, jingle, melt, wakeSound } from "../escape/sounds";
import { buildClass, CHEERS, checkLetters, DEFAULT_CODE, MAX_TEAMS, OOPS, PER_ROUND, ROUNDS, roundList, TEAMS, type Made } from "./frozenWindow";
import { AnswerSheet, TeamPacks } from "./TeamPacks";
import { PanelIcon } from "./PanelIcon";
import { WindowArt } from "./WindowArt";
import { buildWindow } from "./windowArt";
import "./frost.css";

const KEY = "mathsdock-frozen-window";
const COOL_MS = 15_000;
const IDLE_MS = 75_000;
type Game = {
  code: string;
  teams: number;
  rounds: number;
  /** Cracker Jokes in place of Elf Anagrams. */
  jokes?: boolean;
  minutes: number;
  left: number;
  running: boolean;
  started: boolean;
  /** [round][team] lists the puzzles (0 to 11) whose pane is clear. */
  lit: number[][][];
  /** Wrong tries, by "round-team-puzzle". */
  wrong: Record<string, number>;
  /** Frosted-over slots, by "round-team-puzzle": until when. */
  cool: Record<string, number>;
  log: [number, number, number][];
  done: boolean;
  mute: boolean;
  /** The share of all the panes (per cent) the class needs before the light can come in. */
  need: number;
};
const empty = () => ROUNDS.map(() => Array.from({ length: MAX_TEAMS }, () => [] as number[]));
const fresh = (code: string, teams: number, rounds: number, minutes: number, need: number, mute = false): Game => ({
  code, teams, rounds, minutes, left: minutes * 60, running: false, started: false, lit: empty(), wrong: {}, cool: {}, log: [], done: false, mute, need,
});
function readGame(): Game {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null") as Game | null;
    if (g && Array.isArray(g.lit) && g.lit.length === ROUNDS.length && g.teams <= MAX_TEAMS) return { ...g, running: false };
  } catch {
    // A broken saved game starts a new one.
  }
  return fresh(DEFAULT_CODE, 8, 4, 40, 75);
}
const clock = (s: number) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const LIGHT = new Set(["#ffc233", "#c3e88d", "#5cc8ff", "#d9a066"]);
const inkOn = (c: string) => (LIGHT.has(c) ? "#14203f" : "#ffffff");

function PipFace() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className="fw-pipface">
      <path d="M14 26 L30 2 L46 26Z" fill="#1f7a4d" /><circle cx="30" cy="3" r="3.5" fill="#fff" />
      <rect x="12" y="23" width="36" height="6" rx="3" fill="#fff" />
      <circle cx="30" cy="38" r="17" fill="#f7d2b2" />
      <circle cx="24" cy="36" r="2.4" fill="#14203f" /><circle cx="36" cy="36" r="2.4" fill="#14203f" />
      <circle cx="20" cy="42" r="3" fill="#f59a9a" /><circle cx="40" cy="42" r="3" fill="#f59a9a" />
      <path d="M24 45 Q30 50 36 45" stroke="#14203f" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="48" r="8" fill="#f4f8ff" stroke="#9dc0e6" strokeWidth="1.5" />
    </svg>
  );
}

/** Which stations have a team typing, and when each was last touched: a laptop keyboard types into the latest one. */
const stationsNow: Record<string, { active: boolean; touch: number }> = {};
const keyOwner = () => Object.entries(stationsNow).filter(([, v]) => v.active).sort((a, b) => b[1].touch - a[1].touch)[0]?.[0];

type Msg = { kind: "ok" | "no" | "mixed" | "info"; head: string; body?: string } | null;

/** A carved frame round each melting station: a brass lamp, a name plate and a frosted glass panel. */
function StationFrame({ name, teams, onTouch, children }: { name: string; teams: string; onTouch: () => void; children: ReactNode }) {
  return (
    <section className="fw-station" aria-label={name} onPointerDown={onTouch}>
      <header className="fw-plate"><span className="fw-lamp-icon" aria-hidden="true">🕯️</span><b>{name}</b><small>{teams}</small></header>
      <div className="fw-stationin">{children}</div>
    </section>
  );
}

function Station({ side, first, last, game, all, onMelt }: {
  side: string; first: number; last: number; game: Game; all: Made[][][];
  onMelt: (t: number, r: number, right: number[], wrong: number[]) => Msg;
}) {
  const [team, setTeam] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const [typed, setTyped] = useState<(string | null)[]>(() => Array(PER_ROUND).fill(null));
  const [at, setAt] = useState(0);
  const [msg, setMsg] = useState<Msg>(null);
  const [shake, setShake] = useState<number[]>([]);
  const [, tick] = useState(0);
  const touched = useRef(Date.now());
  const t = team !== null && team >= first && team < last ? team : null;
  const lit = (k: number) => t !== null && game.lit[round][t].includes(k);
  const coolLeft = (k: number) => (t === null ? 0 : Math.max(0, (game.cool[`${round}-${t}-${k}`] ?? 0) - Date.now()));
  const anyCool = t !== null && Array.from({ length: PER_ROUND }, (_, k) => coolLeft(k)).some((x) => x > 0);

  // Frosted slots count down; an idle station goes back to its lanterns for the next team.
  useEffect(() => {
    const id = setInterval(() => {
      tick((n) => n + 1);
      if (team !== null && Date.now() - touched.current > IDLE_MS) { setTeam(null); setMsg(null); }
    }, anyCool ? 500 : 5000);
    return () => clearInterval(id);
  }, [anyCool, team]);

  const open = (k: number) => !lit(k) && coolLeft(k) === 0;
  const nextOpen = (from: number) => {
    for (let i = 1; i <= PER_ROUND; i++) {
      const k = (from + i) % PER_ROUND;
      if (open(k) && !typed[k]) return k;
    }
    return from;
  };
  const choose = (r: number) => {
    setRound(r); setTyped(Array(PER_ROUND).fill(null)); setMsg(null);
    const firstOpen = Array.from({ length: PER_ROUND }, (_, k) => k).find((k) => t !== null && !game.lit[r][t].includes(k));
    setAt(firstOpen ?? 0);
  };
  const press = (key: string) => {
    touched.current = Date.now();
    wakeSound(game.mute);
    setMsg(null);
    if (key === "del") {
      if (typed[at]) setTyped((s) => s.map((x, i) => (i === at ? null : x)));
      else {
        const back = [...Array(PER_ROUND).keys()].reverse().find((k) => k < at && typed[k]);
        if (back !== undefined) { setTyped((s) => s.map((x, i) => (i === back ? null : x))); setAt(back); }
      }
      return;
    }
    if (!open(at)) return;
    setTyped((s) => s.map((x, i) => (i === at ? key : x)));
    setAt(nextOpen(at));
  };
  const check = () => {
    if (t === null) return;
    touched.current = Date.now();
    const result = checkLetters(all[round][t], typed.map((x, k) => (open(k) ? x : null)));
    const right = result.flatMap((v, k) => (v === true ? [k] : [])), wrong = result.flatMap((v, k) => (v === false ? [k] : []));
    if (!right.length && !wrong.length) { setMsg({ kind: "info", head: "Type a shaded letter first.", body: "Tap a slot, then a letter. Leave gaps for puzzles you haven’t solved." }); return; }
    setTyped(Array(PER_ROUND).fill(null));
    setShake(wrong);
    setTimeout(() => setShake([]), 700);
    setMsg(onMelt(t, round, right, wrong));
    const firstOpen = Array.from({ length: PER_ROUND }, (_, k) => k).find((k) => !right.includes(k) && !wrong.includes(k) && !game.lit[round][t].includes(k));
    setAt(firstOpen ?? 0);
  };
  // A real keyboard works too (laptops without a touch board): letters, Backspace, and Enter to melt.
  stationsNow[side] = { active: t !== null, touch: stationsNow[side]?.touch ?? 0 };
  const keys = useRef({ press, check });
  keys.current = { press, check };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyOwner() !== side || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]") || document.querySelector(".fw-overlay")) return;
      if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); keys.current.press(e.key.toUpperCase()); }
      else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); keys.current.press("del"); }
      else if (e.key === "Enter") { e.preventDefault(); keys.current.check(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); delete stationsNow[side]; };
  }, [side]);
  const touch = () => { stationsNow[side] = { active: t !== null, touch: Date.now() }; };

  const range = last - first === 1 ? `Team ${TEAMS[first].name}` : `Teams ${TEAMS[first].name} to ${TEAMS[last - 1].name}`;
  const name = `${side} melting station`;

  if (t === null)
    return (
      <StationFrame name={name} teams={range} onTouch={touch}>
        <p className="fw-lead">Tap your team’s lantern</p>
        <div className="fw-lanterns">
          {TEAMS.slice(first, last).map((tm, i) => {
            const n = first + i, total = game.lit.slice(0, game.rounds).reduce((s, r) => s + r[n].length, 0), of = game.rounds * PER_ROUND;
            return (
              <button key={tm.name} type="button" className="fw-lantern" style={{ ["--c" as string]: tm.colour, ["--glow" as string]: String(0.25 + (0.75 * total) / of) }} aria-label={`Team ${tm.name}, ${total} of ${of} panes clear`} onClick={() => { wakeSound(game.mute); touched.current = Date.now(); setTeam(n); choose(round); }}>
                <span className="fw-lanternhook" aria-hidden="true" />
                <span className="fw-lanternglass" aria-hidden="true"><i /></span>
                <b>{tm.name}</b>
                <small>{total}/{of}</small>
              </button>
            );
          })}
        </div>
      </StationFrame>
    );

  const tm = TEAMS[t];
  return (
    <StationFrame name={name} teams={range} onTouch={touch}>
      <div className="fw-teamplate" style={{ ["--c" as string]: tm.colour, color: inkOn(tm.colour) }}>
        <b>Team {tm.name}</b>
        <button type="button" onClick={() => { setTeam(null); setMsg(null); }}>Done ✓</button>
      </div>
      <div className="fw-tabs" role="tablist" aria-label="Rounds">
        {roundList(game.jokes).slice(0, game.rounds).map((r, i) => {
          const n = game.lit[i][t].length;
          return (
            <button key={r.id} type="button" role="tab" aria-selected={round === i} className={`${round === i ? "is-on" : ""}${n === PER_ROUND ? " is-full" : ""}`} onClick={() => { touched.current = Date.now(); choose(i); }}>
              <PanelIcon round={i} /><span>{i + 1}. {r.name}</span><small>{n}/{PER_ROUND}</small>
            </button>
          );
        })}
      </div>
      <p className="fw-lead">{roundList(game.jokes)[round].panel}: type the shaded letters you have</p>
      <div className="fw-slots">
        {Array.from({ length: PER_ROUND }, (_, k) => {
          const isLit = lit(k), cool = coolLeft(k);
          return (
            <button key={k} type="button" className={`fw-slot${isLit ? " is-lit" : ""}${cool ? " is-cool" : ""}${at === k && open(k) ? " is-at" : ""}${shake.includes(k) ? " is-shake" : ""}`}
              style={{ ["--c" as string]: tm.colour }} aria-label={`Puzzle ${k + 1}${isLit ? ", melted" : cool ? ", frosted over" : typed[k] ? `, ${typed[k]}` : ""}`}
              onClick={() => { touched.current = Date.now(); if (open(k)) setAt(k); }}>
              <small>{k + 1}</small>
              <span>{isLit ? "✦" : cool ? Math.ceil(cool / 1000) : typed[k] ?? ""}</span>
            </button>
          );
        })}
      </div>
      {msg && (
        <div className={`fw-msg is-${msg.kind}`} role="status">
          {(msg.kind === "no" || msg.kind === "mixed") && <PipFace />}
          <div><b>{msg.head}</b>{msg.body && <><br />{msg.body}</>}</div>
        </div>
      )}
      {game.lit[round][t].length === PER_ROUND ? (
        <div className="fw-msg is-ok"><div><b>Every pane of {roundList(game.jokes)[round].panel} is clear for Team {tm.name}!</b><br />Pick another round.</div></div>
      ) : (
        <>
          <div className="fw-keys">
            {["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row) => (
              <div key={row} className="fw-keyrow">
                {row.split("").map((c) => <button key={c} type="button" onClick={() => press(c)}>{c}</button>)}
                {row === "ZXCVBNM" && <button type="button" className="fw-del" onClick={() => press("del")} aria-label="Delete">⌫</button>}
              </div>
            ))}
          </div>
          <button type="button" className="fw-go" onClick={check}>Melt the frost ✦</button>
        </>
      )}
    </StationFrame>
  );
}

/** Christmas morning: the whole window blazes, the sun comes up and Santa's sleigh flies home across it. */
function Finale({ clear, total, teams, onClose }: { clear: number; total: number; teams: number; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current, ctx = c?.getContext("2d");
    if (!c || !ctx || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    type P = { x: number; y: number; vx: number; vy: number; life: number; colour: string; spin: number };
    const colours: string[] = [...TEAMS.map((t) => t.colour), "#ffffff", "#fff3c4"];
    let parts: P[] = [], raf = 0, next = 0;
    const size = () => { c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio; };
    size();
    window.addEventListener("resize", size);
    const burst = () => {
      const x = c.width * (0.12 + Math.random() * 0.76), y = c.height * (0.1 + Math.random() * 0.35), colour = colours[Math.floor(Math.random() * colours.length)];
      for (let i = 0; i < 70; i++) {
        const a = (i / 70) * Math.PI * 2, v = (1.5 + Math.random() * 4) * devicePixelRatio;
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, colour: Math.random() < 0.2 ? "#ffffff" : colour, spin: Math.random() * 6 });
      }
    };
    const step = (time: number) => {
      if (time > next) { burst(); next = time + 380 + Math.random() * 700; }
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,.2)";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.045 * devicePixelRatio; p.vx *= 0.985; p.vy *= 0.985; p.life -= 0.011; p.spin += 0.2;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.colour;
        // Little shards of coloured glass, turning as they fall.
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin);
        ctx.beginPath(); ctx.moveTo(0, -4 * devicePixelRatio); ctx.lineTo(3 * devicePixelRatio, 0); ctx.lineTo(0, 4 * devicePixelRatio); ctx.lineTo(-3 * devicePixelRatio, 0); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }, []);
  return (
    <div className="fw-grand" role="dialog" aria-modal="true" aria-labelledby="fw-grand-title">
      <div className="fw-sunrise" aria-hidden="true" />
      <canvas ref={canvas} className="fw-fireworks" aria-hidden="true" />
      <svg className="fw-grandsky" viewBox="0 0 800 300" aria-hidden="true">
        <g className="fw-grandsleigh">
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${200 + i * 52} -6)`}>
              <ellipse cx="0" cy="0" rx="18" ry="9" fill="#5a3a26" />
              <path d="M12 -4 l9 -13" stroke="#5a3a26" strokeWidth="7" strokeLinecap="round" />
              <ellipse cx="24" cy="-19" rx="7" ry="6" fill="#5a3a26" />
              <path d="M22 -24 l-3 -10 l-4 3 M24 -24 l3 -10 l4 3" stroke="#5a3a26" strokeWidth="2.2" fill="none" />
              <path d="M-10 6 l-3 12 M10 6 l3 12" stroke="#5a3a26" strokeWidth="3.5" />
              {i === 2 && <circle cx="31" cy="-18" r="3.6" fill="#ff3b30" className="fw-nose" />}
            </g>
          ))}
          <path d="M0 0 Q60 -16 140 -6 L196 -8" stroke="#d9b46a" strokeWidth="1.6" fill="none" />
          <path d="M10 14 H120 Q140 14 146 0 L150 2 Q142 22 120 22 H10Z" fill="#d9b46a" />
          <path d="M20 10 H118 L132 -16 H96 Q80 -4 60 -6 L44 -22 H26Z" fill="#c8323a" stroke="#7d1b22" strokeWidth="2" />
          <circle cx="60" cy="-28" r="12" fill="#c8323a" /><circle cx="60" cy="-30" r="8" fill="#f7d2b2" />
          <path d="M50 -36 Q60 -52 72 -36Z" fill="#c8323a" /><circle cx="73" cy="-37" r="3" fill="#fff" />
          <path d="M52 -24 Q60 -12 68 -24" fill="#fff" />
          <rect x="84" y="-34" width="22" height="20" fill="#3fbf6e" /><rect x="93" y="-34" width="4" height="20" fill="#ffd35a" />
        </g>
      </svg>
      <div className="fw-grandtext">
        <h2 id="fw-grand-title">Merry Christmas!</h2>
        <p>The frost has melted, the great window is shining, and Santa’s sleigh is following its light all the way home.</p>
        <p className="fw-grandstat">{Math.round(clear * total)} of {total} panes clear · {teams} teams of Frost-Melting Elves</p>
        <p className="fw-grandthanks">Thank you, elves. Pip promises never to throw a snowball indoors again.</p>
      </div>
      <button type="button" className="fw-grandclose" onClick={onClose}>Close</button>
    </div>
  );
}

export function FrozenWindow() {
  const [game, setGame] = useState<Game>(readGame);
  const [setup, setSetup] = useState(true);
  const [teacher, setTeacher] = useState(false);
  const [grid, setGrid] = useState(0);
  const [sure, setSure] = useState(false);
  const [finale, setFinale] = useState(false);
  const [printing, setPrinting] = useState<"" | "packs" | "answers">("");
  const [draft, setDraft] = useState({ code: game.code, teams: game.teams, rounds: game.rounds, jokes: !!game.jokes, minutes: game.minutes, need: game.need });
  const [notReady, setNotReady] = useState(0);
  const [isFull, setIsFull] = useState(false);
  const [sparks, setSparks] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = () => setIsFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const all = useMemo(() => buildClass(game.code, roundList(game.jokes), MAX_TEAMS), [game.code, game.jokes]);
  const panels = useMemo(() => buildWindow(game.code, game.teams, game.rounds), [game.code, game.teams, game.rounds]);
  const draftCode = draft.code.trim().toUpperCase() || DEFAULT_CODE;
  const printAll = useMemo(() => (printing ? buildClass(draftCode, roundList(draft.jokes), MAX_TEAMS) : null), [printing, draftCode, draft.jokes]);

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
  useEffect(() => {
    if (!notReady) return;
    const id = setTimeout(() => setNotReady(0), 5000);
    return () => clearTimeout(id);
  }, [notReady]);

  const half = Math.ceil(game.teams / 2);
  const total = game.teams * game.rounds * PER_ROUND;
  const clearCount = game.lit.slice(0, game.rounds).reduce((s, r) => s + r.slice(0, game.teams).reduce((a, k) => a + k.length, 0), 0);
  const clear = total ? clearCount / total : 0;
  const pct = Math.floor(clear * 100), ready = pct >= game.need;
  const litView = useMemo(() => game.lit.slice(0, game.rounds).map((r) => r.slice(0, game.teams)), [game.lit, game.rounds, game.teams]);

  const onMelt = (t: number, r: number, right: number[], wrong: number[]): Msg => {
    const lit = game.lit.map((teams, ri) => (ri === r ? teams.map((ks, ti) => (ti === t ? [...ks, ...right.filter((k) => !ks.includes(k))] : ks)) : teams));
    const now = Date.now(), cool = { ...game.cool }, wrongs = { ...game.wrong };
    for (const k of wrong) { cool[`${r}-${t}-${k}`] = now + COOL_MS; wrongs[`${r}-${t}-${k}`] = (wrongs[`${r}-${t}-${k}`] ?? 0) + 1; }
    setGame((g) => ({ ...g, lit, cool, wrong: wrongs, log: [...g.log, ...right.map((k) => [r, t, k] as [number, number, number])] }));
    if (right.length) {
      const keys = right.map((k) => `${r}-${t}-${k}`);
      setSparks((s) => [...s, ...keys]);
      setTimeout(() => setSparks((s) => s.filter((x) => !keys.includes(x))), 3200);
    }
    const panelDone = lit[r].slice(0, game.teams).every((ks) => ks.length === PER_ROUND);
    const allDone = lit.slice(0, game.rounds).every((teams) => teams.slice(0, game.teams).every((ks) => ks.length === PER_ROUND));
    const mine = lit[r][t].length === PER_ROUND;
    if (allDone) chorus(game.mute);
    else if (right.length && (mine || panelDone)) jingle(game.mute);
    else if (right.length) melt(game.mute, right.length);
    else bonk(game.mute);
    const panel = roundList(game.jokes)[r].panel;
    const recheck = wrong.length ? `Recheck puzzle${wrong.length > 1 ? "s" : ""} ${wrong.map((k) => k + 1).join(", ").replace(/, (\d+)$/, " and $1")}: ${wrong.length > 1 ? "they are" : "it is"} frosted over for 15 seconds.` : "";
    if (!right.length) return { kind: "no", head: pick(OOPS), body: recheck };
    const head = panelDone ? `${panel} is completely clear!` : mine ? `Team ${TEAMS[t].name} has melted all of ${panel}!` : `${right.length} pane${right.length > 1 ? "s" : ""} melted! ${pick(CHEERS)}`;
    return { kind: wrong.length ? "mixed" : "ok", head, body: recheck || undefined };
  };
  const toggle = (r: number, t: number, k: number) => setGame((g) => {
    const on = g.lit[r][t].includes(k);
    return { ...g, lit: g.lit.map((teams, ri) => (ri !== r ? teams : teams.map((ks, ti) => (ti !== t ? ks : on ? ks.filter((x) => x !== k) : [...ks, k])))), log: on ? g.log : [...g.log, [r, t, k]] };
  });
  const undo = () => setGame((g) => {
    const last = g.log[g.log.length - 1];
    if (!last) return g;
    const [r, t, k] = last;
    return { ...g, log: g.log.slice(0, -1), lit: g.lit.map((teams, ri) => (ri !== r ? teams : teams.map((ks, ti) => (ti !== t ? ks : ks.filter((x) => x !== k))))) };
  });
  const full = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  const letIn = () => {
    if (!ready) { bzzt(game.mute); setNotReady((n) => n + 1); return; }
    chorus(game.mute);
    setGame((g) => ({ ...g, done: true, running: false }));
    setFinale(true);
    if (!document.fullscreenElement) void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  const start = () => {
    wakeSound(game.mute);
    setGame({ ...fresh(draftCode, draft.teams, draft.rounds, draft.minutes, draft.need, game.mute), jokes: draft.jokes, started: true, running: true });
    setSetup(false);
  };
  const back = () => ({ code: game.code, teams: game.teams, rounds: game.rounds, jokes: !!game.jokes, minutes: game.minutes, need: game.need });
  const step = (k: "teams" | "minutes" | "need", d: number) => setDraft((x) => ({
    ...x,
    [k]: k === "teams" ? Math.min(MAX_TEAMS, Math.max(2, x.teams + d)) : k === "minutes" ? Math.min(90, Math.max(10, x.minutes + d)) : Math.min(100, Math.max(10, x.need + d)),
  }));

  return (
    <div className="fw-root" ref={root} style={{ ["--fw-clear" as string]: clear.toFixed(3) }} data-clear={clear >= 1 ? 2 : clear >= 0.5 ? 1 : 0}>
      <div className="fw-corner is-tl" aria-hidden="true" /><div className="fw-corner is-tr" aria-hidden="true" />
      <div className="fw-corner is-bl" aria-hidden="true" /><div className="fw-corner is-br" aria-hidden="true" />
      <div className="fw-snow" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, fontSize: `${10 + (i % 4) * 5}px`, animationDuration: `${10 + ((i * 7) % 12)}s`, animationDelay: `-${(i * 13) % 20}s` }}>❄</i>)}</div>
      <header className="fw-top">
        <h1>The Frozen Window <small>A Christmas puzzle quiz</small></h1>
        <div className={`fw-clock${game.running ? "" : " is-paused"}`}><span>{clock(game.left)}</span><small>until Christmas morning</small></div>
        <div className="fw-meter"><b>The window is {pct}% clear · {clearCount} of {total} panes</b><div className="fw-bar"><span style={{ width: `${clear * 100}%` }} /><i style={{ left: `${game.need}%` }} title={`Target ${game.need}%`} /></div></div>
        <button type="button" className="fw-pill" onClick={full} aria-label={isFull ? "Leave full screen" : "Full screen"}>{isFull ? "⤡ Leave full screen" : "⤢ Full screen"}</button>
        <button type="button" className={`fw-pill is-gold${ready ? " is-ready" : ""}`} onClick={letIn}>{ready ? "☀ Let the light in! ☀" : "Let the light in"}<small>{ready ? "The window is ready" : `Needs ${game.need}% clear`}</small></button>
      </header>
      <p className="fw-story">Pip was practising snowball throws in Santa’s Grotto and hit the great window with an enchanted snowball. Now it’s frozen in puzzle frost, and on Christmas morning its light guides Santa’s sleigh home. Every puzzle you solve melts one pane.</p>
      <main className="fw-main">
        <Station key={`L${game.code}${game.teams}${game.rounds}`} side="Left" first={0} last={half} game={game} all={all} onMelt={onMelt} />
        <div className="fw-mid">
          <WindowArt panels={panels} lit={litView} fresh={sparks} clear={clear} />
          <div className="fw-legend">
            {roundList(game.jokes).slice(0, game.rounds).map((r, i) => {
              const n = game.lit[i].slice(0, game.teams).reduce((s, k) => s + k.length, 0), of = game.teams * PER_ROUND;
              return <span key={r.id} className={n === of ? "is-done" : undefined}><PanelIcon round={i} size={20} />{r.panel} <small>{n}/{of}</small></span>;
            })}
          </div>
          <div className="fw-prog">
            {TEAMS.slice(0, game.teams).map((tm, t) => {
              const n = game.lit.slice(0, game.rounds).reduce((s, r) => s + r[t].length, 0);
              return <div key={tm.name} className={n === game.rounds * PER_ROUND ? "is-all" : undefined} style={{ ["--c" as string]: tm.colour }}><i />{tm.name}<span>{n}</span></div>;
            })}
          </div>
        </div>
        <Station key={`R${game.code}${game.teams}${game.rounds}`} side="Right" first={half} last={game.teams} game={game} all={all} onMelt={onMelt} />
      </main>
      {notReady > 0 && (
        <div key={notReady} className="fw-notready" role="status" onClick={() => setNotReady(0)}>
          <b>Crackle… the frost is still too thick!</b>
          <span>The window is {pct}% clear. Santa needs {game.need}% before its light can reach the sleigh. Keep melting!</span>
        </div>
      )}
      {finale && <Finale clear={clear} total={total} teams={game.teams} onClose={() => setFinale(false)} />}
      <button type="button" className="fw-gear" aria-label="Teacher controls" onClick={() => setTeacher(true)}>⚙</button>

      {setup && (
        <div className="fw-overlay" role="dialog" aria-modal="true" aria-labelledby="fw-setup-title">
          <div className="fw-panel">
            <h2 id="fw-setup-title">The Frozen Window</h2>
            <p>A Christmas puzzle quiz for teams of three or four. Print a Team Pack for each team: every team gets different puzzles, and every answer has one shaded letter. Teams come up to either station whenever they have some letters to type.</p>
            <div className="fw-row"><label htmlFor="fw-code">Class code</label><input id="fw-code" value={draft.code} maxLength={20} onChange={(e) => setDraft((x) => ({ ...x, code: e.target.value }))} /><span className="fw-note">The same code makes the same Team Packs.</span></div>
            <div className="fw-row"><span className="fw-label">Teams playing</span><div className="fw-step"><button type="button" aria-label="Fewer teams" onClick={() => step("teams", -1)}>−</button><b>{draft.teams}</b><button type="button" aria-label="More teams" onClick={() => step("teams", 1)}>+</button></div><span className="fw-note">{TEAMS.slice(0, draft.teams).map((t) => t.name).join(", ")}</span></div>
            <div className="fw-row"><span className="fw-label">Rounds</span>
              <div className="fw-choice" role="radiogroup" aria-label="Rounds">
                {[4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={draft.rounds === n} className={draft.rounds === n ? "is-on" : undefined} onClick={() => setDraft((x) => ({ ...x, rounds: n }))}>{n} rounds · {n * PER_ROUND} puzzles</button>)}
              </div>
              <span className="fw-note">{roundList(draft.jokes).slice(0, draft.rounds).map((r) => r.name).join(", ")}</span>
            </div>
            <div className="fw-row"><span className="fw-label">Round 3</span>
              <div className="fw-choice" role="radiogroup" aria-label="Round 3">
                {[false, true].map((j) => <button key={String(j)} type="button" role="radio" aria-checked={draft.jokes === j} className={draft.jokes === j ? "is-on" : undefined} onClick={() => setDraft((x) => ({ ...x, jokes: j }))}>{j ? "Cracker Jokes" : "Elf Anagrams"}</button>)}
              </div>
              <span className="fw-note">{draft.jokes ? "Write the punchline of a Christmas cracker joke." : "Unmuddle a Christmas word from its clue."}</span>
            </div>
            <div className="fw-row"><span className="fw-label">Light needs</span><div className="fw-step"><button type="button" aria-label="Lower target" onClick={() => step("need", -5)}>−</button><b>{draft.need}%</b><button type="button" aria-label="Raise target" onClick={() => step("need", 5)}>+</button></div><span className="fw-note">of the window clear before the light can come in.</span></div>
            <div className="fw-row"><span className="fw-label">Minutes</span><div className="fw-step"><button type="button" aria-label="Fewer minutes" onClick={() => step("minutes", -5)}>−</button><b>{draft.minutes}</b><button type="button" aria-label="More minutes" onClick={() => step("minutes", 5)}>+</button></div></div>
            <div className="fw-row">
              <button type="button" className="fw-plain" onClick={() => setPrinting("packs")}>Print Team Packs</button>
              <button type="button" className="fw-plain" onClick={() => setPrinting("answers")}>Print teacher sheets</button>
              <span className="fw-note">Colour printing shows the emoji best.</span>
            </div>
            <div className="fw-row">
              <button type="button" className="fw-big" onClick={start}>Freeze the window and start</button>
              {game.started && <button type="button" className="fw-plain" onClick={() => setSetup(false)}>Carry on where we were</button>}
            </div>
          </div>
        </div>
      )}

      {teacher && (
        <div className="fw-overlay" role="dialog" aria-modal="true" aria-labelledby="fw-teacher-title">
          <div className="fw-panel is-wide">
            <h2 id="fw-teacher-title">Teacher controls</h2>
            <div className="fw-row">
              <button type="button" className="fw-plain" onClick={() => setGame((g) => ({ ...g, running: !g.running }))}>{game.running ? "Pause clock" : "Start clock"}</button>
              <button type="button" className="fw-plain" onClick={undo}>Undo last pane</button>
              <button type="button" className="fw-plain" onClick={() => setGame((g) => ({ ...g, mute: !g.mute }))}>{game.mute ? "Sound off" : "Sound on"}</button>
              <button type="button" className="fw-plain" onClick={full}>Full screen</button>
              <button type="button" className="fw-plain" onClick={() => { setTeacher(false); setDraft(back()); setSetup(true); }}>Set up and print</button>
              <button type="button" className="fw-plain is-danger" onClick={() => setSure(true)}>New game</button>
              <button type="button" className="fw-big" onClick={() => setTeacher(false)}>Back to the board</button>
            </div>
            <div className="fw-row">
              <span className="fw-label">Time left {clock(game.left)}</span>
              {[-300, -60, 60, 300].map((d) => <button key={d} type="button" className="fw-plain" onClick={() => setGame((g) => ({ ...g, left: Math.max(0, g.left + d) }))}>{d > 0 ? "+" : "−"} {Math.abs(d) / 60} min</button>)}
            </div>
            <div className="fw-row">
              <span className="fw-label">Light needs {game.need}%</span>
              <button type="button" className="fw-plain" aria-label="Lower target" onClick={() => setGame((g) => ({ ...g, need: Math.max(10, g.need - 5) }))}>− 5%</button>
              <button type="button" className="fw-plain" aria-label="Raise target" onClick={() => setGame((g) => ({ ...g, need: Math.min(100, g.need + 5) }))}>+ 5%</button>
              <span className="fw-note">The window is {pct}% clear now.</span>
            </div>
            <p>Tap a square to melt or refreeze a team’s pane by hand. Class code {game.code}.</p>
            <div className="fw-tabs is-teacher" role="tablist" aria-label="Round">
              {roundList(game.jokes).slice(0, game.rounds).map((r, i) => <button key={r.id} type="button" role="tab" aria-selected={grid === i} className={grid === i ? "is-on" : undefined} onClick={() => setGrid(i)}><PanelIcon round={i} size={20} /><span>{r.name}</span></button>)}
            </div>
            <div className="fw-grid">
              <table>
                <thead><tr><th>Team</th>{Array.from({ length: PER_ROUND }, (_, k) => <th key={k}>{k + 1}</th>)}</tr></thead>
                <tbody>
                  {TEAMS.slice(0, game.teams).map((tm, t) => (
                    <tr key={tm.name}>
                      <th><span style={{ color: tm.colour }}>●</span> {tm.name}<br /><small>{Object.entries(game.wrong).filter(([k]) => k.startsWith(`${grid}-${t}-`)).reduce((a, [, v]) => a + v, 0)} wrong letters</small></th>
                      {Array.from({ length: PER_ROUND }, (_, k) => (
                        <td key={k}><button type="button" className={game.lit[grid][t].includes(k) ? "is-done" : undefined} aria-label={`${tm.name} puzzle ${k + 1}`} onClick={() => toggle(grid, t, k)}>{game.lit[grid][t].includes(k) ? "✦" : ""}</button></td>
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
        <div className="fw-overlay" role="dialog" aria-modal="true" aria-labelledby="fw-sure-title">
          <div className="fw-panel is-narrow">
            <h2 id="fw-sure-title">Start a new game?</h2>
            <p>Every pane freezes over again and the clock resets.</p>
            <div className="fw-row">
              <button type="button" className="fw-plain is-danger" onClick={() => { setSure(false); setTeacher(false); setDraft(back()); setGame({ ...fresh(game.code, game.teams, game.rounds, game.minutes, game.need, game.mute), jokes: game.jokes }); setSetup(true); }}>Yes, start again</button>
              <button type="button" className="fw-plain" onClick={() => setSure(false)}>Keep this game</button>
            </div>
          </div>
        </div>
      )}

      {printing && printAll && createPortal(
        <div className="fw-print">
          {printing === "packs"
            ? <TeamPacks all={printAll} teams={draft.teams} rounds={roundList(draft.jokes).slice(0, draft.rounds)} code={draftCode} />
            : <AnswerSheet all={printAll} teams={draft.teams} rounds={roundList(draft.jokes).slice(0, draft.rounds)} code={draftCode} />}
        </div>,
        document.body,
      )}
    </div>
  );
}
