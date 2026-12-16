/**
 * The printed sheets for Lights Out: a Case File for each team (a cover with the story, the rules and a tracker,
 * then each building's three repairs with room to work) and one answer sheet for the teacher. Both come from the
 * same class code as the board, so they always agree. The cumulative frequency graph is drawn by the Charts tool at
 * true size.
 */
import { Fragment, type ReactNode } from "react";
import { groupedSvg } from "../../../packages/chart-core/src/grouped";
import { ESCAPE_QUESTIONS, ROOMS, TEAMS, type Block, type Made } from "./lightsOut";

/** Inside a fraction the families write 4.9-0.9 tight; it prints as 4.9 − 0.9. */
const spaced = (s: string) => s.replace(/(\S)([+-])(?=\S)/g, (_, a: string, op: string) => `${a} ${op === "-" ? "−" : "+"} `);

/** Booklet markup as the families write it: *x* italic, {a/b} a stacked fraction, ^2 a power. */
export function MathsText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\{([^{}]*)\/([^{}]*)\}|\*([^*]+)\*|\^(\d+|[a-z])/g;
  let at = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(text.slice(at, m.index));
    if (m[1] !== undefined) out.push(<span key={k++} className="lo-frac"><span><MathsText text={spaced(m[1])} /></span><span><MathsText text={spaced(m[2])} /></span></span>);
    else if (m[3] !== undefined) out.push(<i key={k++}>{m[3]}</i>);
    else out.push(<sup key={k++}>{m[4]}</sup>);
    at = re.lastIndex;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

function BlockView({ b }: { b: Block }) {
  if (b.kind === "p") return <p><MathsText text={b.text} /></p>;
  if (b.kind === "big") return <p className="lo-formula"><MathsText text={b.text} /></p>;
  if (b.kind === "pip") return <div className="lo-pipsays"><b>Pip says:</b> <MathsText text={b.text} /></div>;
  if (b.kind === "dots") return <div className="lo-dots" />;
  if (b.kind === "graph") return <div className="lo-graph" dangerouslySetInnerHTML={{ __html: groupedSvg(b.envelope) }} />;
  return (
    <table className="lo-table">
      <thead><tr>{b.columns.map((c) => <th key={c}><MathsText text={c} /></th>)}</tr></thead>
      <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><MathsText text={c} /></td>)}</tr>)}</tbody>
    </table>
  );
}

const BRIEFS = [
  "Mrs Claus says: “The ribbon machine is running on emergency power. Fix its three faults and the workshop lights come back on.”",
  "Mrs Claus says: “No power, no ovens, no mince pies. Check the bakery’s numbers carefully; Pip has been helping again.”",
  "Mrs Claus says: “The reindeer need light to get harnessed. Three repairs and the stables glow.”",
  "Mrs Claus says: “Santa can’t steer without the stars. Mend the observatory and he’ll find his way.”",
];

function CaseFile({ team, made, code }: { team: number; made: Made[]; code: string }) {
  const t = TEAMS[team];
  return (
    <section className="lo-sheet" style={{ ["--c" as string]: t.colour }}>
      <div className="lo-cover">
        <p className="lo-kicker">Case File · Team {t.name}</p>
        <h1>Lights Out at the North Pole</h1>
        <p>On Christmas Eve, Pip the elf plugged in one string of fairy lights too many and blew the North Pole fuse. The whole village went dark: the Wrapping Workshop, the Mince Pie Bakery, the Reindeer Stables, the Star Observatory and the Great Tree.</p>
        <p>You are Licensed Elf Electricians. Every repair in this Case File has one number for an answer. When you have it, go to either fuse box on the board, tap your team, tap the question and type your answer. A correct answer sends power down the wires and one of your lights comes on.</p>
        <ul>
          <li>Do the repairs in any order. Help each other: there are two of you.</li>
          <li>Your numbers are different from every other team’s. Another team’s answer won’t work for you.</li>
          <li>Pip has left notes about. Pip is always wrong, but in an interesting way. If the board says “Bzzt!”, you have made Pip’s mistake.</li>
          <li>Three wrong tries on one repair and that fuse needs 20 seconds to cool down.</li>
        </ul>
        <table className="lo-tracker"><tbody>
          {ROOMS.map((r, ri) => (
            <tr key={r}><th>{r}</th>{ESCAPE_QUESTIONS.filter((q) => q.room === ri).map((q) => <td key={q.n}>{q.n}</td>)}</tr>
          ))}
        </tbody></table>
        <p className="lo-small">Class code {code}. Tick a number when its light is on.</p>
      </div>
      {ROOMS.map((room, ri) => (
        <div key={room} className="lo-room">
          <h2>{room}</h2>
          <p className="lo-brief">{BRIEFS[ri]}</p>
          {ESCAPE_QUESTIONS.filter((q) => q.room === ri).map((q) => (
            <div key={q.n} className="lo-q">
              <h3>Repair {q.n}</h3>
              {made[q.n - 1].blocks.map((b, i) => <BlockView key={i} b={b} />)}
              <div className="lo-space" style={{ height: `${q.space}mm` }} />
              <p className="lo-answer">Answer for the board <span /></p>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

export function CaseFiles({ all, teams, code }: { all: Made[][]; teams: number; code: string }) {
  return <>{all.slice(0, teams).map((made, t) => <CaseFile key={t} team={t} made={made} code={code} />)}</>;
}

export function AnswerSheet({ all, teams, code }: { all: Made[][]; teams: number; code: string }) {
  return (
    <section className="lo-sheet lo-answers">
      <h1>Lights Out answers · class code {code}</h1>
      {all.slice(0, teams).map((made, t) => (
        <Fragment key={t}>
          <h2>Team {TEAMS[t].name}</h2>
          <table className="lo-table lo-anstable">
            <thead><tr><th>Repair</th><th>Answer</th><th>Working</th></tr></thead>
            <tbody>{made.map((m, i) => <tr key={i}><td>{i + 1}</td><td><b><MathsText text={m.answer} /></b></td><td><MathsText text={m.show} /></td></tr>)}</tbody>
          </table>
        </Fragment>
      ))}
    </section>
  );
}
