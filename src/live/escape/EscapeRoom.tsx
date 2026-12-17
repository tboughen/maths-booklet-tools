/**
 * Lights Out at the North Pole on the board (Tim, 16 December 2026): one screen for the whole class on a touch board.
 * Two fuse boxes, so two teams can type at once (the first half of the teams on the left, the rest on the right): flick your team's switch, tap the question you have finished, type the answer
 * on the big keypad, Check. Correct: a bell, and the team's bulb lights in that building (Jingle Bells when a building's
 * three are all lit; the chorus when the whole village is). Pip's mistake: an electric bzzt and what Pip forgot.
 * Another team's answer: the board says whose. Anything else: a bonk. The game is kept on this device, so a page
 * reload carries on where the class was. Teacher controls (the cog): clock, sound, lights by hand, undo, new game.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnswerSheet, CaseFiles } from "./CaseFiles";
import { buildClass, DEFAULT_CODE, judge, MAX_TEAMS, ROOM_QUESTIONS, ROOMS, TEAMS, TIERS, type Made, type Tier } from "./lightsOut";
import { bonk, bzzt, chorus, ding, jingle, wakeSound } from "./sounds";
import { santaSleighSvg, villageSvg } from "./village";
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
  /** The share of all the lights (per cent) the class needs before the sleigh will start. */
  need: number;
  tier: Tier;
};
const fresh = (code: string, teams: number, minutes: number, mute = false, need = 100, tier: Tier = "higher"): Game => ({
  code, teams, minutes, left: minutes * 60, running: false, started: false, mute, launched: false, need, tier,
  done: Array.from({ length: MAX_TEAMS }, () => []), wrong: Array.from({ length: MAX_TEAMS }, () => ({})), cool: {}, log: [],
});
function readGame(): Game {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null") as Game | null;
    if (g && Array.isArray(g.done) && g.done.length === MAX_TEAMS) return { ...g, need: g.need ?? 100, tier: g.tier ?? "higher", running: false };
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

/**
 * The village picture. Its markup is set only when it changes, never on a clock tick, so the twinkling lights and
 * Santa's flight run on without restarting.
 */
function Village({ html }: { html: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const last = useRef("");
  useLayoutEffect(() => {
    if (ref.current && last.current !== html) { ref.current.innerHTML = html; last.current = html; }
  }, [html]);
  return <svg ref={ref} viewBox="0 0 800 520" role="img" aria-label="The North Pole village at night: four buildings with strings of fairy lights, the Great Tree and Santa’s sleigh" />;
}

/** The four brass screws and the label plate every fuse box has. */
function FuseFrame({ name, teams, children, className = "" }: { name: string; teams: string; children: ReactNode; className?: string }) {
  return (
    <section className={`lo-fuse ${className}`} aria-label={name}>
      <i className="lo-screw is-tl" /><i className="lo-screw is-tr" /><i className="lo-screw is-bl" /><i className="lo-screw is-br" />
      <header className="lo-plate"><span className="lo-bolt" aria-hidden="true">⚡</span><b>{name}</b><small>{teams}</small></header>
      <div className="lo-hazard" aria-hidden="true" />
      <div className="lo-panelin">{children}</div>
    </section>
  );
}

function FuseBox({ side, first, last, game, all, onCorrect, onWrong }: { side: string; first: number; last: number; game: Game; all: Made[][]; onCorrect: (t: number, q: number) => Msg; onWrong: (t: number, q: number) => boolean }) {
  const [team, setTeam] = useState<number | null>(null);
  const [q, setQ] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [shake, setShake] = useState(0);
  const [, tick] = useState(0);
  const t = team !== null && team >= first && team < last ? team : null;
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
    const v = judge(all, game.teams, t, q, typed, game.tier);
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
  const range = last - first === 1 ? `Team ${TEAMS[first].name}` : `Teams ${TEAMS[first].name} to ${TEAMS[last - 1].name}`;
  const name = `${side} fuse box`;

  if (t === null)
    return (
      <FuseFrame name={name} teams={range}>
        <p className="lo-lead">Flick your team’s switch</p>
        <div className="lo-breakers">
          {TEAMS.slice(first, last).map((tm, k) => {
            const i = first + k, n = game.done[i].length;
            return (
              <button key={tm.name} type="button" className={`lo-breaker${n === NQ ? " is-full" : ""}`} style={{ ["--c" as string]: tm.colour }} aria-label={`Team ${tm.name}, ${n} of ${NQ} lights on`} onClick={() => { wakeSound(game.mute); setTeam(i); setQ(null); setTyped(""); setMsg(null); }}>
                <span className="lo-led" style={{ opacity: 0.35 + (0.65 * n) / NQ }} />
                <span className="lo-switch"><span className="lo-lever" /></span>
                <span className="lo-tape">{tm.name}</span>
                <small>{n}/{NQ}</small>
              </button>
            );
          })}
        </div>
      </FuseFrame>
    );
  const room = q ? roomOf(q) : -1;
  return (
    <FuseFrame name={name} teams={range} className={shake % 2 ? "lo-shake" : shake ? "lo-shake2" : ""}>
      <div className="lo-teamplate" style={{ ["--c" as string]: TEAMS[t].colour }}><span className="lo-led is-on" /><b>Team {TEAMS[t].name}</b><button type="button" onClick={() => { setTeam(null); setMsg(null); }}>Done</button></div>
      <p className="lo-lead">{q ? `Repair ${q} · ${ROOMS[room]}` : "Which repair have you finished?"}</p>
      <div className="lo-fuses">
        {Array.from({ length: NQ }, (_, k) => k + 1).map((n) => (
          <button key={n} type="button" className={`${has(n) ? "is-done" : ""}${q === n ? " is-on" : ""}`} aria-label={`Repair ${n}${has(n) ? ", light on" : ""}`} onClick={() => { setQ(n); setTyped(""); setMsg(null); }}><span>{n}</span></button>
        ))}
      </div>
      {q && has(q) && !msg && <div className="lo-msg is-ok">That light is already on. Pick another repair.</div>}
      {cooling && !msg && <div className="lo-msg is-cool">This fuse is cooling down. Check your working, then try again in a few seconds.</div>}
      {msg && (
        <div className={`lo-msg is-${msg.kind}`} role="status">
          {msg.kind === "pip" && <PipFace />}
          <div><b>{msg.head}</b>{msg.body && <><br />{msg.body}</>}</div>
        </div>
      )}
      {q && !has(q) && !cooling && (
        <>
          <div className="lo-display" aria-live="polite"><small>ANSWER</small>{typed || "\u00a0"}</div>
          <div className="lo-keys">
            {["7", "8", "9", "del", "4", "5", "6", ".", "1", "2", "3", "−", "0", "/", "go"].map((k) => (
              <button key={k} type="button" className={k === "go" ? "lo-go" : k === "del" ? "lo-del" : undefined} onClick={() => press(k)}>{k === "go" ? "Check ⚡" : k === "del" ? "Delete" : k}</button>
            ))}
          </div>
        </>
      )}
    </FuseFrame>
  );
}

/** The end of the lesson: the whole screen goes to night sky, fireworks burst and Santa flies over the lit village. */
function Finale({ lit, total, teams, onClose }: { lit: number; total: number; teams: number; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current, ctx = c?.getContext("2d");
    if (!c || !ctx || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    type P = { x: number; y: number; vx: number; vy: number; life: number; colour: string };
    const colours = ["#ffd35a", "#e03a3e", "#4cc27a", "#8fd3ff", "#ff8a3d", "#ffffff", "#b36bff"];
    let parts: P[] = [], raf = 0, next = 0;
    const size = () => { c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio; };
    size();
    window.addEventListener("resize", size);
    const burst = () => {
      const x = c.width * (0.15 + Math.random() * 0.7), y = c.height * (0.12 + Math.random() * 0.35), colour = colours[Math.floor(Math.random() * colours.length)];
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * Math.PI * 2, v = (2 + Math.random() * 4) * devicePixelRatio;
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, colour: Math.random() < 0.2 ? "#ffffff" : colour });
      }
    };
    const step = (t: number) => {
      if (t > next) { burst(); next = t + 350 + Math.random() * 650; }
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,.18)";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.05 * devicePixelRatio; p.vx *= 0.985; p.vy *= 0.985; p.life -= 0.011;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.colour;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2 * devicePixelRatio, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }, []);
  return (
    <div className="lo-grand" role="dialog" aria-modal="true" aria-labelledby="lo-grand-title">
      <canvas ref={canvas} className="lo-fireworks" aria-hidden="true" />
      <svg className="lo-grandsky" viewBox="0 0 800 300" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<g class="lo-grandsleigh">${santaSleighSvg(true)}</g>` }} />
      <div className="lo-grandtext">
        <h2 id="lo-grand-title">Merry Christmas!</h2>
        <p>The North Pole is shining again and Santa is on his way, right on time.</p>
        <p className="lo-grandstat">{lit} of {total} lights back on · {teams} teams of Licensed Elf Electricians</p>
        <p className="lo-grandthanks">Thank you, elves. That’s the end of the lesson!</p>
      </div>
      <button type="button" className="lo-grandclose" onClick={onClose}>Close</button>
    </div>
  );
}

export function EscapeRoom() {
  const [game, setGame] = useState<Game>(readGame);
  const [setup, setSetup] = useState(true);
  const [teacher, setTeacher] = useState(false);
  const [sure, setSure] = useState(false);
  const [finale, setFinale] = useState(false);
  const [printing, setPrinting] = useState<"" | "cases" | "answers">("");
  const [draft, setDraft] = useState({ code: game.code, teams: game.teams, minutes: game.minutes, need: game.need, tier: game.tier });
  const [notReady, setNotReady] = useState(0);
  const [isFull, setIsFull] = useState(false);
  useEffect(() => {
    const on = () => setIsFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const root = useRef<HTMLDivElement>(null);
  const all = useMemo(() => buildClass(game.code, MAX_TEAMS, game.tier), [game.code, game.tier]);
  const draftCode = draft.code.trim().toUpperCase() || DEFAULT_CODE;
  const printAll = useMemo(() => (printing ? buildClass(draftCode, MAX_TEAMS, draft.tier) : null), [printing, draftCode, draft.tier]);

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

  const half = Math.ceil(game.teams / 2);
  const villageHtml = useMemo(() => villageSvg(game.done, game.teams, game.launched), [game.done, game.teams, game.launched]);
  const lit = game.done.slice(0, game.teams).reduce((s, d) => s + d.length, 0), total = game.teams * NQ;
  const pct = total ? Math.floor((lit / total) * 100) : 0, ready = pct >= game.need;
  const launch = () => {
    if (!ready) {
      bzzt(game.mute);
      setNotReady((n) => n + 1);
      return;
    }
    chorus(game.mute);
    setGame((g) => ({ ...g, launched: true, running: false }));
    setFinale(true);
    if (!document.fullscreenElement) void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  useEffect(() => {
    if (!notReady) return;
    const id = setTimeout(() => setNotReady(0), 5000);
    return () => clearTimeout(id);
  }, [notReady]);
  const onCorrect = (t: number, q: number): Msg => {
    const done = game.done.map((d, i) => (i === t ? [...d, q] : d));
    const g = { ...game, done, log: [...game.log, [t, q] as [number, number]] };
    setGame(g);
    const ri = roomOf(q), roomDone = ROOM_QUESTIONS[ri].every((x) => done[t].includes(x)), mine = done[t].length === NQ;
    const allLit = done.slice(0, g.teams).every((d) => d.length === NQ);
    if (allLit) chorus(game.mute);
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
    setGame({ ...fresh(code, draft.teams, draft.minutes, game.mute, draft.need, draft.tier), started: true, running: true });
    setSetup(false);
  };
  const step = (k: "teams" | "minutes", d: number) => setDraft((x) => ({ ...x, [k]: k === "teams" ? Math.min(MAX_TEAMS, Math.max(2, x.teams + d)) : Math.min(90, Math.max(10, x.minutes + d)) }));

  return (
    <div className="lo-root" ref={root}>
      <div className="lo-snow" aria-hidden="true">{Array.from({ length: 50 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDuration: `${8 + ((i * 7) % 10)}s`, animationDelay: `-${(i * 13) % 18}s` }} />)}</div>
      <header className="lo-top">
        <h1>Lights Out at the North Pole <span className="lo-tier">{TIERS[game.tier].name}</span></h1>
        <div className={`lo-clock${game.running ? "" : " is-paused"}`}><span>{clock(game.left)}</span><small>until Santa leaves</small></div>
        <div className="lo-meter"><b>North Pole power: {lit} of {total} lights back on</b><div className="lo-bar"><span style={{ width: `${total ? (lit / total) * 100 : 0}%` }} /></div></div>
        <button type="button" className="lo-pill lo-fullbtn" onClick={full} aria-label={isFull ? "Leave full screen" : "Full screen"}>{isFull ? "⤡ Leave full screen" : "⤢ Full screen"}</button>
        <button type="button" className={`lo-pill is-gold lo-launch${ready ? " is-ready" : ""}`} onClick={launch}>{ready ? "✨ Launch the sleigh! ✨" : "Launch the sleigh"}<small>{ready ? "The sleigh is ready" : `Needs ${game.need}% of the lights`}</small></button>
      </header>
      <p className="lo-story">On Christmas Eve, Pip plugged in one string of fairy lights too many and blew the North Pole fuse. Every correct answer sends power down the wires to one more light. Light all four buildings and the Great Tree, and Santa’s sleigh can leave on time.</p>
      <main className="lo-main">
        <FuseBox key={`L${game.code}${game.teams}`} side="Left" first={0} last={half} game={game} all={all} onCorrect={onCorrect} onWrong={onWrong} />
        <div className="lo-mid">
          <Village html={villageHtml} />
          <div className="lo-prog">
            {TEAMS.slice(0, game.teams).map((tm, i) => (
              <div key={tm.name} className={game.done[i].length === NQ ? "is-all" : undefined} style={{ ["--c" as string]: tm.colour }}><i />{tm.name}<span>{game.done[i].length}/{NQ}</span></div>
            ))}
          </div>
        </div>
        <FuseBox key={`R${game.code}${game.teams}`} side="Right" first={half} last={game.teams} game={game} all={all} onCorrect={onCorrect} onWrong={onWrong} />
      </main>
      {notReady > 0 && (
        <div key={notReady} className="lo-notready" role="status" onClick={() => setNotReady(0)}>
          <b>Splutter… clunk. The sleigh won’t start!</b>
          <span>Only {pct}% of the North Pole’s lights are on. Santa needs {game.need}% before the sleigh can take off. Keep repairing!</span>
        </div>
      )}
      {finale && <Finale lit={lit} total={total} teams={game.teams} onClose={() => setFinale(false)} />}
      <button type="button" className="lo-gear" aria-label="Teacher controls" onClick={() => setTeacher(true)}>⚙</button>

      {setup && (
        <div className="lo-overlay" role="dialog" aria-modal="true" aria-labelledby="lo-setup-title">
          <div className="lo-panel">
            <h2 id="lo-setup-title">Lights Out at the North Pole</h2>
            <p>A Christmas escape room for teams of up to four, on the {TIERS[draft.tier].paper} questions the class found hardest. Print a Case File for each team, then teams come up to either fuse box after each question they finish.</p>
            <div className="lo-row"><span className="lo-label">Tier</span>
              <div className="lo-tiers" role="radiogroup" aria-label="Tier">
                {(["higher", "foundation"] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={draft.tier === t} className={draft.tier === t ? "is-on" : undefined} onClick={() => setDraft((x) => ({ ...x, tier: t }))}>{TIERS[t].name}</button>)}
              </div>
            </div>
            <div className="lo-row"><label htmlFor="lo-code">Class code</label><input id="lo-code" value={draft.code} maxLength={20} onChange={(e) => setDraft((x) => ({ ...x, code: e.target.value }))} /><span className="lo-note">The same code makes the same Case Files.</span></div>
            <div className="lo-row"><span className="lo-label">Teams playing</span><div className="lo-step"><button type="button" aria-label="Fewer teams" onClick={() => step("teams", -1)}>−</button><b>{draft.teams}</b><button type="button" aria-label="More teams" onClick={() => step("teams", 1)}>+</button></div><span className="lo-note">{TEAMS.slice(0, draft.teams).map((t) => t.name).join(", ")}</span></div>
            <div className="lo-row"><span className="lo-label">Launch needs</span><div className="lo-step"><button type="button" aria-label="Lower launch target" onClick={() => setDraft((x) => ({ ...x, need: Math.max(10, x.need - 10) }))}>−</button><b>{draft.need}%</b><button type="button" aria-label="Raise launch target" onClick={() => setDraft((x) => ({ ...x, need: Math.min(100, x.need + 10) }))}>+</button></div><span className="lo-note">of all the lights on before the sleigh will start.</span></div>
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
              <button type="button" className="lo-plain" onClick={undo}>Undo last light</button>
              <button type="button" className="lo-plain" onClick={() => setGame((g) => ({ ...g, mute: !g.mute }))}>{game.mute ? "Sound off" : "Sound on"}</button>
              <button type="button" className="lo-plain" onClick={full}>Full screen</button>
              <button type="button" className="lo-plain" onClick={() => { setTeacher(false); setDraft({ code: game.code, teams: game.teams, minutes: game.minutes, need: game.need, tier: game.tier }); setSetup(true); }}>Set up and print</button>
              <button type="button" className="lo-plain is-danger" onClick={() => setSure(true)}>New game</button>
              <button type="button" className="lo-big" onClick={() => setTeacher(false)}>Back to the board</button>
            </div>
            <div className="lo-row">
              <span className="lo-label">Time left {clock(game.left)}</span>
              {[-300, -60, 60, 300].map((d) => <button key={d} type="button" className="lo-plain" onClick={() => setGame((g) => ({ ...g, left: Math.max(0, g.left + d) }))}>{d > 0 ? "+" : "−"} {Math.abs(d) / 60} min</button>)}
            </div>
            <div className="lo-row">
              <span className="lo-label">Launch needs {game.need}%</span>
              <button type="button" className="lo-plain" aria-label="Lower launch target" onClick={() => setGame((g) => ({ ...g, need: Math.max(10, g.need - 10) }))}>− 10%</button>
              <button type="button" className="lo-plain" aria-label="Raise launch target" onClick={() => setGame((g) => ({ ...g, need: Math.min(100, g.need + 10) }))}>+ 10%</button>
              <span className="lo-note">The class has {pct}% of the lights on now.</span>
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
              <button type="button" className="lo-plain is-danger" onClick={() => { setSure(false); setTeacher(false); setDraft({ code: game.code, teams: game.teams, minutes: game.minutes, need: game.need, tier: game.tier }); setGame(fresh(game.code, game.teams, game.minutes, game.mute, game.need, game.tier)); setSetup(true); }}>Yes, start again</button>
              <button type="button" className="lo-plain" onClick={() => setSure(false)}>Keep this game</button>
            </div>
          </div>
        </div>
      )}

      {printing && printAll && createPortal(
        <div className="lo-print">
          {printing === "cases"
            ? <CaseFiles all={printAll} teams={draft.teams} code={draftCode} tier={draft.tier} />
            : <AnswerSheet all={printAll} teams={draft.teams} code={draftCode} tier={draft.tier} />}
        </div>,
        document.body,
      )}
    </div>
  );
}
