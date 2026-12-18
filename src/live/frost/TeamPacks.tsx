/**
 * The printed sheets for The Frozen Window: a Team Pack for each team (a cover with the story, four elf names, how to
 * play and a round tracker, then one page a round: twelve puzzles with letter boxes, the shaded box in each, a strip
 * to collect the twelve frost letters) and a teacher sheet for each team: every puzzle's answer, shaded letter and
 * Percy the penguin's hint, to read out when a team is stuck (Tim, 18 Dec 2026). Both come from the class code, so
 * they always match the board.
 */
import { Fragment } from "react";
import { boxes, PER_ROUND, roundLetters, TEAMS, type Made, type Round } from "./frozenWindow";
import { PanelIcon } from "./PanelIcon";
import { WordArt } from "./WordArt";

const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#14203f" : "#ffffff";
};

function Boxes({ m }: { m: Made }) {
  const words = boxes(m);
  return (
    <div className="fw-boxes">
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
        {m.joke && <span className="fw-joke"><span aria-hidden="true">🎉</span>{m.joke}</span>}
        {m.coded && <span className="fw-coded">{m.coded.split(" ").map((w, i) => <span key={i}>{w.split("").map((c, j) => <b key={j}>{c}</b>)}</span>)}</span>}
      </div>
      <Boxes m={m} />
    </div>
  );
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function RoundPage({ made, r, t, code, round }: { made: Made[]; r: number; t: number; code: string; round: Round }) {
  const tm = TEAMS[t];
  return (
    <section className="fw-page">
      <header className="fw-pagehead" style={{ ["--c" as string]: tm.colour }}>
        <PanelIcon round={r} size={44} />
        <div><small>Round {r + 1} · {round.panel}</small><h3>{round.name}</h3></div>
        <span className="fw-badge" style={{ background: tm.colour, color: inkOn(tm.colour) }}>Team {tm.name}</span>
      </header>
      <p className="fw-how">{round.how} The shaded box is your <b>frost letter</b>.</p>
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
    </section>
  );
}

function Cover({ t, rounds, code }: { t: number; rounds: Round[]; code: string }) {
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
          <li>Stuck? Percy the penguin has a hint for every puzzle: ask your teacher for one.</li>
        </ol>
      </div>
      <div className="fw-tracker">
        <b>Our rounds</b>
        {rounds.map((r, i) => <div key={r.id}><PanelIcon round={i} size={22} /><span>{i + 1}. {r.name} · {r.panel}</span><i /></div>)}
      </div>
      <p className="fw-code">Class code {code} · Team {t + 1}</p>
    </section>
  );
}

export function TeamPacks({ all, teams, rounds, code }: { all: Made[][][]; teams: number; rounds: Round[]; code: string }) {
  return (
    <>
      {TEAMS.slice(0, teams).map((tm, t) => (
        <Fragment key={tm.name}>
          <Cover t={t} rounds={rounds} code={code} />
          {rounds.map((r, i) => <RoundPage key={r.id} made={all[i][t]} r={i} t={t} code={code} round={r} />)}
        </Fragment>
      ))}
    </>
  );
}

/** Percy's hint for a puzzle: anagrams already print their clue, so his hint is the first letter. */
const percy = (m: Made) => (m.round === "anagram" ? `Starts with ${m.answer[0]}` : m.hint);

function Marked({ m }: { m: Made }) {
  let n = -1;
  return <>{m.answer.split("").map((c, j) => (c === " " ? " " : (++n === m.shade ? <b key={j}>{c}</b> : c)))}</>;
}

/** One page a team for the teacher: every round's answers with the shaded letter in red, Percy's hints, and the letters the team types. */
export function AnswerSheet({ all, teams, rounds, code }: { all: Made[][][]; teams: number; rounds: Round[]; code: string }) {
  return (
    <>
      {TEAMS.slice(0, teams).map((tm, t) => (
        <section key={tm.name} className={`fw-tsheet${rounds.length > 4 ? " is-five" : ""}`} style={{ ["--c" as string]: tm.colour }}>
          <header>
            <h1>Team {tm.name} <small>· teacher sheet</small></h1>
            <p>The Frozen Window · class code {code} · team {t + 1}. Shaded letters in red. Read Percy’s hint out when the team is stuck.</p>
          </header>
          <div className="fw-tgrid">
            {rounds.map((r, i) => (
              <table key={r.id}>
                <caption><PanelIcon round={i} size={16} /> {i + 1}. {r.name} <span>types <b>{roundLetters(all[i][t])}</b></span></caption>
                <tbody>
                  {all[i][t].map((m, k) => (
                    <tr key={k}><td>{k + 1}</td><td className="fw-tans"><Marked m={m} /></td><td>{percy(m)}</td></tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
