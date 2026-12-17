/**
 * The printed sheets for The Frozen Window: a Team Pack for each team (a cover with the story, four elf names, how to
 * play and a round tracker, then one page a round: twelve puzzles with letter boxes, the shaded box in each, a strip
 * to collect the twelve frost letters and Percy the penguin's hints printed upside down) and one answer sheet for the
 * teacher. Both come from the class code, so they always match the board.
 */
import { Fragment } from "react";
import { boxes, PER_ROUND, roundLetters, ROUNDS, TEAMS, type Made } from "./frozenWindow";
import { PanelIcon } from "./PanelIcon";
import { WordArt } from "./WordArt";

const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#14203f" : "#ffffff";
};

function Boxes({ m }: { m: Made }) {
  const words = boxes(m), n = m.answer.replace(/ /g, "").length;
  return (
    <div className={`fw-boxes${n > 16 ? " is-tight" : ""}`}>
      {words.map((w, i) => (
        <span key={i} className="fw-word">
          {w.map((b, j) => <i key={j} className={b.shaded ? "is-shaded" : undefined} />)}
        </span>
      ))}
    </div>
  );
}

function Puzzle({ m, n, id }: { m: Made; n: number; id: string }) {
  return (
    <div className="fw-card">
      <span className="fw-num">{n}</span>
      <div className="fw-q">
        {m.emoji && <span className="fw-emoji">{m.emoji}</span>}
        {m.art && <WordArt art={m.art} id={id} />}
        {m.muddle && <span className="fw-tiles">{m.muddle.split("").map((c, i) => <b key={i}>{c}</b>)}</span>}
        {m.muddle && <small className="fw-clue">{m.hint}</small>}
        {m.coded && <span className="fw-coded">{m.coded.split(" ").map((w, i) => <span key={i}>{w.split("").map((c, j) => <b key={j}>{c}</b>)}</span>)}</span>}
      </div>
      <Boxes m={m} />
    </div>
  );
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function RoundPage({ made, r, t, code }: { made: Made[]; r: number; t: number; code: string }) {
  const round = ROUNDS[r], tm = TEAMS[t];
  const hints = made.map((m, k) => (round.id === "anagram" ? `${k + 1}. Starts with ${m.answer[0]}` : round.id === "code" ? `${k + 1}. ${m.hint}` : `${k + 1}. ${m.hint}`));
  return (
    <section className="fw-page">
      <header className="fw-pagehead" style={{ ["--c" as string]: tm.colour }}>
        <PanelIcon round={r} size={44} />
        <div><small>Round {r + 1} · {round.panel}</small><h3>{round.name}</h3></div>
        <span className="fw-badge" style={{ background: tm.colour, color: inkOn(tm.colour) }}>Team {tm.name}</span>
      </header>
      <p className="fw-how">{round.how} Write every answer in its boxes; the shaded box is your <b>frost letter</b>.</p>
      {round.id === "code" && made[0].shift && (
        <div className="fw-alpha">
          <p>Pip moved every letter <b>{made[0].shift} place{made[0].shift > 1 ? "s" : ""} forward</b>, so move each one <b>{made[0].shift} back</b>. A ← B means B was A.</p>
          <div className="fw-strip">{ALPHABET.split("").map((c) => <span key={c}><b>{c}</b><i>{ALPHABET[(ALPHABET.indexOf(c) - made[0].shift! + 26) % 26]}</i></span>)}</div>
          <small>Top row: Pip’s letter. Bottom row: the real letter.</small>
        </div>
      )}
      <div className={`fw-cards${round.id === "code" ? " is-short" : ""}`}>
        {made.map((m, k) => <Puzzle key={k} m={m} n={k + 1} id={`p${code}-${t}-${r}-${k}`.replace(/[^\w-]/g, "")} />)}
      </div>
      <div className="fw-collect">
        <b>Your frost letters for {round.panel}</b>
        <div>{Array.from({ length: PER_ROUND }, (_, k) => <span key={k}><small>{k + 1}</small><i /></span>)}</div>
        <small>Copy each shaded letter here, then take them to a melting station. Gaps are fine: come back with more.</small>
      </div>
      <div className="fw-hints">
        <b>Percy the penguin’s hints (turn the page round to read them)</b>
        <ol>{hints.map((h) => <li key={h}>{h}</li>)}</ol>
      </div>
    </section>
  );
}

function Cover({ t, rounds, code }: { t: number; rounds: number; code: string }) {
  const tm = TEAMS[t];
  return (
    <section className="fw-cover" style={{ ["--c" as string]: tm.colour }}>
      <svg className="fw-coverart" viewBox="0 0 200 250" aria-hidden="true">
        <path d="M20 245 V100 Q20 20 100 6 Q180 20 180 100 V245Z" fill="#d9e6f4" stroke="#14110f" strokeWidth="5" />
        <circle cx="100" cy="82" r="44" fill={tm.colour} stroke="#14110f" strokeWidth="4" />
        <path d="M100 46 L108 74 L136 82 L108 90 L100 118 L92 90 L64 82 L92 74Z" fill="#fff6cf" stroke="#14110f" strokeWidth="3" />
        {[0, 1, 2].map((i) => <path key={i} d={`M${40 + i * 44} 245 V160 Q${58 + i * 44} 136 ${76 + i * 44} 160 V245Z`} fill={i === 1 ? tm.colour : "#eef4fb"} stroke="#14110f" strokeWidth="3" />)}
        <path d="M30 120 l14 6 M30 120 l6 14 M170 120 l-14 6 M170 120 l-6 14" stroke="#9dc0e6" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="fw-covertext">
        <small>Santa’s Grotto · Christmas Eve</small>
        <h1>The Frozen Window</h1>
        <p className="fw-teamname" style={{ background: tm.colour, color: inkOn(tm.colour) }}>Team {tm.name}</p>
        <p>Pip the elf was practising snowball throws in Santa’s Grotto and hit the great stained-glass window with an <b>enchanted snowball</b>. Now every pane is frozen in <b>puzzle frost</b>, and on Christmas morning the window’s light is what guides Santa’s sleigh home.</p>
        <p>Puzzle frost only melts when someone solves a puzzle. Every answer you get right melts one pane in your team’s colour.</p>
      </div>
      <div className="fw-names">
        <b>Frost-Melting Elves</b>
        {[1, 2, 3, 4].map((n) => <div key={n}><span>{n}</span><i /></div>)}
      </div>
      <div className="fw-rules">
        <b>How to melt the frost</b>
        <ol>
          <li>Solve a puzzle as a team and write the answer in its boxes, one letter a box.</li>
          <li>The <span className="fw-shadedbox" /> shaded box is your <b>frost letter</b>. Copy it into the strip at the bottom of the page.</li>
          <li>Whenever you have some letters, take your pack to a <b>melting station</b>. Tap your lantern, pick the round and type the letters you have. Gaps are fine.</li>
          <li>A correct letter melts your pane. A wrong one frosts that slot over for 15 seconds: check the puzzle, then try again.</li>
          <li>Stuck? Percy the penguin has printed a hint for every puzzle upside down at the bottom of the page.</li>
        </ol>
      </div>
      <div className="fw-tracker">
        <b>Our rounds</b>
        {ROUNDS.slice(0, rounds).map((r, i) => <div key={r.id}><PanelIcon round={i} size={22} /><span>{i + 1}. {r.name} · {r.panel}</span><i /></div>)}
      </div>
      <p className="fw-code">Class code {code} · Team {t + 1}</p>
    </section>
  );
}

export function TeamPacks({ all, teams, rounds, code }: { all: Made[][][]; teams: number; rounds: number; code: string }) {
  return (
    <>
      {TEAMS.slice(0, teams).map((tm, t) => (
        <Fragment key={tm.name}>
          <Cover t={t} rounds={rounds} code={code} />
          {ROUNDS.slice(0, rounds).map((r, i) => <RoundPage key={r.id} made={all[i][t]} r={i} t={t} code={code} />)}
        </Fragment>
      ))}
    </>
  );
}

export function AnswerSheet({ all, teams, rounds, code }: { all: Made[][][]; teams: number; rounds: number; code: string }) {
  return (
    <div className="fw-answers">
      <h1>The Frozen Window · answers</h1>
      <p>Class code {code}. The shaded letter of each answer is in red; the row under each round is what the team types.</p>
      {TEAMS.slice(0, teams).map((tm, t) => (
        <section key={tm.name} className="fw-ateam">
          <h2><span style={{ background: tm.colour }} /> Team {tm.name}</h2>
          <table>
            <thead><tr><th>#</th>{ROUNDS.slice(0, rounds).map((r) => <th key={r.id}>{r.name}</th>)}</tr></thead>
            <tbody>
              {Array.from({ length: PER_ROUND }, (_, k) => (
                <tr key={k}>
                  <td>{k + 1}</td>
                  {ROUNDS.slice(0, rounds).map((r, i) => {
                    const m = all[i][t][k];
                    let n = -1;
                    return <td key={r.id}>{m.answer.split("").map((c, j) => (c === " " ? " " : (++n === m.shade ? <b key={j}>{c}</b> : c)))}</td>;
                  })}
                </tr>
              ))}
              <tr className="fw-typed"><td>Type</td>{ROUNDS.slice(0, rounds).map((r, i) => <td key={r.id}>{roundLetters(all[i][t])}</td>)}</tr>
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
