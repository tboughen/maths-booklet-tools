/**
 * The printed sheets for Lights Out: a Case File for each team (an illustrated cover with the story, an elf
 * electrician licence for up to four names, the rules and a bulb tracker, then each building's three repairs, each
 * with Percy the penguin's tip and first steps so a team is not left with the bare question again, and room to work)
 * and one answer sheet for the teacher. Both come from the same class code as the board, so they always agree. The
 * cumulative frequency graph is drawn by the Charts tool at true size.
 */
import { Fragment, type ReactNode } from "react";
import { groupedSvg } from "../../../packages/chart-core/src/grouped";
import { escapeQuestions, ROOMS, TEAMS, TIERS, type Block, type Made, type Tier } from "./lightsOut";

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
  if (b.kind === "pip") return <div className="lo-pipsays"><Pip /><p><b>Pip says:</b> <MathsText text={b.text} /></p></div>;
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
  "The ribbon machine is running on emergency power. Fix its three faults and the workshop lights come back on.",
  "No power, no ovens, no mince pies. Check the bakery’s numbers carefully: Pip has been “helping” again.",
  "The reindeer can’t be harnessed in the dark. Three repairs and the stables glow.",
  "Santa can’t steer without the stars. Mend the observatory and he’ll find his way home.",
];
const ROOM_COLOURS = ["#9b3030", "#9a6a3a", "#6a4628", "#34467e"];

/** Dark ink on a pale team colour, white on a strong one. */
function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? "#14203f" : "#ffffff";
}

/** A small picture for each building, for its page's banner. */
function RoomIcon({ room }: { room: number }) {
  const icons = [
    <g key="0"><rect x="6" y="14" width="28" height="22" rx="2" fill="#4cc27a" /><rect x="17" y="14" width="6" height="22" fill="#ffd35a" /><rect x="4" y="10" width="32" height="7" rx="2" fill="#3aa866" /><path d="M20 10 q-12 -12 -12 -2 q0 4 12 2 q12 2 12 -2 q0 -10 -12 2" fill="#ffd35a" /></g>,
    <g key="1"><ellipse cx="20" cy="26" rx="16" ry="9" fill="#c98a45" /><ellipse cx="20" cy="22" rx="16" ry="9" fill="#e7b66e" /><path d="M20 14 l2.4 5 5.4 .6 -4 3.6 1.2 5.3 -5 -2.8 -5 2.8 1.2 -5.3 -4 -3.6 5.4 -.6z" fill="#f6e3b8" /></g>,
    <g key="2"><path d="M8 36 V20 a12 12 0 0 1 24 0 V36" stroke="#c9d1ea" strokeWidth="6" fill="none" strokeLinecap="round" /><circle cx="8" cy="26" r="1.6" fill="#14203f" /><circle cx="32" cy="26" r="1.6" fill="#14203f" /><circle cx="11" cy="15" r="1.6" fill="#14203f" /><circle cx="29" cy="15" r="1.6" fill="#14203f" /></g>,
    <g key="3"><path d="M4 36 A16 16 0 0 1 36 36Z" fill="#c9d1ea" /><g transform="rotate(-35 20 24)"><rect x="18" y="18" width="22" height="7" rx="3" fill="#ffd35a" /></g><path d="M12 6 l1.6 3.4 3.6 .4 -2.7 2.4 .8 3.6 -3.3 -1.9 -3.3 1.9 .8 -3.6 -2.7 -2.4 3.6 -.4z" fill="#ffd35a" /></g>,
  ];
  return <svg className="lo-roomicon" viewBox="0 0 40 40" aria-hidden="true">{icons[room]}</svg>;
}

/** Percy the penguin, who gives the tips. */
function Percy() {
  return (
    <svg className="lo-percy" viewBox="0 0 40 44" aria-hidden="true">
      <ellipse cx="20" cy="26" rx="15" ry="17" fill="#1b2540" /><ellipse cx="20" cy="29" rx="10" ry="13" fill="#fff" />
      <circle cx="15.5" cy="17" r="2" fill="#fff" /><circle cx="24.5" cy="17" r="2" fill="#fff" /><circle cx="15.8" cy="17.3" r="1" fill="#1b2540" /><circle cx="24.2" cy="17.3" r="1" fill="#1b2540" />
      <path d="M17 21 l3 3 3 -3z" fill="#ff9f1c" /><path d="M10 40 q-2 3 3 3 h4 M30 40 q2 3 -3 3 h-4" stroke="#ff9f1c" strokeWidth="2.5" fill="none" />
      <path d="M7 12 q13 -14 26 0 q-13 -4 -26 0z" fill="#e03a3e" /><circle cx="33" cy="10" r="3" fill="#fff" /><rect x="6" y="11" width="28" height="4" rx="2" fill="#fff" />
      <path d="M8 27 q7 3 24 0 l1 5 q-13 4 -26 0z" fill="#e03a3e" />
    </svg>
  );
}

/** A bulb to colour in on the cover's tracker. */
function TrackBulb({ n }: { n: number }) {
  return (
    <svg className="lo-tbulb" viewBox="0 0 24 34" aria-label={`Repair ${n}`}>
      <path d="M12 1 C2 1 1 12 6 17 Q8.5 19.5 8.5 24 H15.5 Q15.5 19.5 18 17 C23 12 22 1 12 1Z" fill="#fff" stroke="#14203f" strokeWidth="1.3" />
      <path d="M5.5 7 Q6.5 3.5 10 2.6" stroke="#9fb3d9" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <rect x="8" y="24" width="8" height="7" rx="1.5" fill="#9aa3b2" stroke="#14203f" strokeWidth="1" />
      <path d="M8 26.3 H16 M8 28.6 H16" stroke="#14203f" strokeWidth=".7" />
      <path d="M10.5 31 h3 l-1.5 2.4z" fill="#14203f" />
      <text x="12" y="14" textAnchor="middle" fontSize="9" fontWeight="800" fill="#14203f">{n}</text>
    </svg>
  );
}

/** The cover's candy-cane frame, drawn as real stripes so every PDF viewer shows it the same. */
function CandyFrame() {
  const W = 192, H = 276, B = 5;
  const stripes = [];
  for (let k = -H; k < W + H; k += 8) stripes.push(<path key={k} d={`M${k} 0 L${k + 4} 0 L${k + 4 - H} ${H} L${k - H} ${H}Z`} fill="#d6262c" />);
  return (
    <svg className="lo-candy" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs><clipPath id="lo-candyclip"><path clipRule="evenodd" d={`M0 0H${W}V${H}H0Z M${B} ${B}V${H - B}H${W - B}V${B}Z`} /></clipPath></defs>
      <g clipPath="url(#lo-candyclip)"><rect width={W} height={H} fill="#fff" />{stripes}</g>
      <rect x=".2" y=".2" width={W - 0.4} height={H - 0.4} rx="1" fill="none" stroke="#8e1b23" strokeWidth=".4" />
      <rect x={B} y={B} width={W - 2 * B} height={H - 2 * B} fill="none" stroke="#8e1b23" strokeWidth=".4" />
    </svg>
  );
}

/** A sprig of holly. */
function Holly({ className = "lo-holly" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 30 20" aria-hidden="true">
      <path d="M15 12 C9 4 3 6 1 3 C1 8 4 8 3 12 C7 11 9 15 15 12Z" fill="#1f7a4d" />
      <path d="M15 12 C21 4 27 6 29 3 C29 8 26 8 27 12 C23 11 21 15 15 12Z" fill="#2a9a62" />
      <circle cx="13" cy="13" r="2.6" fill="#e03a3e" /><circle cx="17" cy="13.5" r="2.6" fill="#d6262c" /><circle cx="15" cy="16.5" r="2.6" fill="#e03a3e" />
    </svg>
  );
}

/** Pip the elf, whose notes are always wrong in an interesting way. */
function Pip() {
  return (
    <svg className="lo-pipicon" viewBox="0 0 60 60" aria-hidden="true">
      <path d="M14 26 L30 2 L46 26Z" fill="#1f7a4d" /><circle cx="30" cy="3" r="3.5" fill="#e03a3e" />
      <rect x="12" y="23" width="36" height="6" rx="3" fill="#e03a3e" />
      <path d="M13 36 L4 28 L15 32Z M47 36 L56 28 L45 32Z" fill="#f7d2b2" />
      <circle cx="30" cy="38" r="17" fill="#f7d2b2" />
      <circle cx="24" cy="36" r="2.4" fill="#14203f" /><circle cx="36" cy="36" r="2.4" fill="#14203f" />
      <circle cx="20" cy="42" r="3" fill="#f59a9a" /><circle cx="40" cy="42" r="3" fill="#f59a9a" />
      <path d="M24 45 Q30 50 36 45" stroke="#14203f" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Mrs Claus, who sends the briefs. */
function MrsClaus() {
  return (
    <svg className="lo-mrsc" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="22" r="14" fill="#eef1fb" /><circle cx="20" cy="9" r="6" fill="#eef1fb" />
      <circle cx="20" cy="23" r="10" fill="#f7d2b2" />
      <circle cx="16" cy="22" r="3" fill="none" stroke="#c9a24a" strokeWidth="1" /><circle cx="24" cy="22" r="3" fill="none" stroke="#c9a24a" strokeWidth="1" /><path d="M19 22 h2" stroke="#c9a24a" strokeWidth="1" />
      <circle cx="16" cy="22" r="1" fill="#14203f" /><circle cx="24" cy="22" r="1" fill="#14203f" />
      <circle cx="13" cy="27" r="2" fill="#f59a9a" /><circle cx="27" cy="27" r="2" fill="#f59a9a" /><path d="M17 28 Q20 31 23 28" stroke="#14203f" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M8 36 Q20 30 32 36 V40 H8Z" fill="#d6262c" /><path d="M14 33 Q20 36 26 33" stroke="#fff" strokeWidth="2" fill="none" />
    </svg>
  );
}

/** Three baubles that hang from a building's banner. */
function Baubles() {
  const c = ["#ffd35a", "#e03a3e", "#4cc27a"];
  return (
    <svg className="lo-hang" viewBox="0 0 60 30" aria-hidden="true">
      {[0, 1, 2].map((i) => {
        const x = 10 + i * 20, len = [10, 4, 13][i];
        return <g key={i}><path d={`M${x} 0 V${len}`} stroke="#c9a24a" strokeWidth=".8" /><rect x={x - 2} y={len} width="4" height="2.5" fill="#c9a24a" /><circle cx={x} cy={len + 8} r="6" fill={c[i]} stroke="#14203f" strokeWidth=".5" /><ellipse cx={x - 2} cy={len + 6} rx="1.8" ry="1.1" fill="#fff" opacity=".6" /></g>;
      })}
    </svg>
  );
}

/** A few snowflakes for the banners. */
const Flake = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y})`} stroke="#fff" strokeWidth={r / 5} strokeLinecap="round" opacity=".8">
    {[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d={`M0 ${-r} V${r} M${-r / 3} ${-r * 0.7} L0 ${-r * 0.45} L${r / 3} ${-r * 0.7} M${-r / 3} ${r * 0.7} L0 ${r * 0.45} L${r / 3} ${r * 0.7}`} fill="none" />)}
  </g>
);

/** The cover's picture: the village in the dark, a string of lights and the title. */
function CoverBanner({ team, tier }: { team: number; tier: Tier }) {
  const t = TEAMS[team];
  const bulbs = Array.from({ length: 15 }, (_, i) => {
    const x = 8 + i * 13, y = 9 + Math.sin((i / 14) * Math.PI) * 5;
    return <g key={i}><rect x={x - 1.4} y={y - 2.5} width="2.8" height="3" fill="#9aa3b2" /><ellipse cx={x} cy={y + 2.6} rx="2.3" ry="3.1" fill={["#e03a3e", "#ffd35a", "#4cc27a", "#8fd3ff", "#ff8a3d"][i % 5]} /></g>;
  });
  return (
    <svg className="lo-banner" viewBox="0 0 196 62" aria-hidden="true">
      <defs><linearGradient id={`lo-bn-${team}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a1430" /><stop offset="1" stopColor="#26407e" /></linearGradient></defs>
      <rect width="196" height="62" rx="4" fill={`url(#lo-bn-${team})`} />
      {[[20, 20], [52, 30], [96, 16], [140, 26], [176, 34], [70, 22], [118, 34]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".6" fill="#fff" />)}
      <circle cx="184" cy="40" r="5" fill="#fdf6d8" />
      <Flake x={13} y={30} r={3} /><Flake x={186} y={16} r={2} /><Flake x={58} y={44} r={1.8} /><Flake x={146} y={45} r={2} />
      <path d="M0 6 Q98 18 196 6" stroke="#14203f" strokeWidth=".6" fill="none" />{bulbs}
      <text x="98" y="30" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="11.5" fill="#fff">Lights Out at the North Pole</text>
      <text x="98" y="39" textAnchor="middle" fontWeight="800" fontSize="4.6" letterSpacing=".5" fill="#ffd35a">{TIERS[tier].name.toUpperCase()} · CASE FILE · TEAM {t.name.toUpperCase()}</text>
      <path d="M0 52 L10 46 L18 52 L30 44 L40 52 L60 52 L70 45 L80 52 L118 52 L128 44 L138 52 L150 52 L160 46 L170 52 L196 52 V62 H0Z" fill="#14203f" />
      <path d="M90 52 L98 43 L106 52Z" fill="#0d3424" />
      <path d="M0 56 Q50 51 98 56 T196 55 V62 H0Z" fill="#eef3ff" />
    </svg>
  );
}

function Bauble({ team }: { team: number }) {
  const t = TEAMS[team], ink = inkOn(t.colour), size = Math.min(8, 30 / (0.6 * t.name.length));
  return (
    <svg className="lo-bauble" viewBox="0 0 44 52" aria-label={`Team ${t.name}`}>
      <path d="M22 1 a3 3 0 1 1 0.1 0" stroke="#9aa3b2" strokeWidth="1.2" fill="none" />
      <rect x="17" y="5" width="10" height="6" rx="1.5" fill="#c9a24a" stroke="#7a5a1c" strokeWidth=".6" />
      <circle cx="22" cy="31" r="20" fill={t.colour} stroke="#14203f" strokeWidth="1" />
      <ellipse cx="15" cy="23" rx="5" ry="3.4" fill="#fff" opacity=".55" transform="rotate(-30 15 23)" />
      <path d="M3 27 Q22 33 41 27" stroke={ink} strokeWidth=".7" fill="none" opacity=".5" strokeDasharray="1.5 1.5" />
      <text x="22" y="34.5" textAnchor="middle" fontSize="4" fontWeight="800" fill={ink} letterSpacing=".6">TEAM</text>
      <text x="22" y={35 + size} textAnchor="middle" fontSize={size} fontWeight="800" fontFamily="Georgia, serif" fill={ink}>{t.name}</text>
    </svg>
  );
}

/** "___" in a support step prints as a dotted blank to write on. */
function Step({ text }: { text: string }) {
  const parts = text.split("___");
  return <li>{parts.map((p, i) => <Fragment key={i}><MathsText text={p} />{i < parts.length - 1 && <span className="lo-blank" />}</Fragment>)}</li>;
}

function CaseFile({ team, made, code, tier }: { team: number; made: Made[]; code: string; tier: Tier }) {
  const t = TEAMS[team], questions = escapeQuestions(tier);
  return (
    <section className="lo-sheet" style={{ ["--c" as string]: t.colour }}>
      <div className="lo-cover">
        <CandyFrame />
        <CoverBanner team={team} tier={tier} />
        <div className="lo-coverrow">
          <Bauble team={team} />
          <div className="lo-idcard">
            <p className="lo-idhead">North Pole Power Company · Licensed Elf Electricians</p>
            {[1, 2, 3, 4].map((n) => <p key={n} className="lo-idline">Elf {n} <span /></p>)}
            <p className="lo-idsign">Licence approved by Mrs Claus ✶ Valid Christmas Eve only</p>
          </div>
        </div>
        <p>On Christmas Eve, Pip the elf plugged in one string of fairy lights too many and blew the North Pole fuse. The whole village went dark: the Wrapping Workshop, the Mince Pie Bakery, the Reindeer Stables, the Star Observatory and even the Great Tree. Santa leaves at midnight, and he can’t find his way in the dark.</p>
        <ul className="lo-rules">
          <li>There are twelve repairs, three in each building. Do them in any order and share the work out.</li>
          <li>Every repair has one number for an answer. Take it to either fuse box on the board, flick your team’s switch, tap the repair and type the number.</li>
          <li>Your numbers are different from every other team’s, so another team’s answer won’t work for you.</li>
          <li>Pip has left notes about. Pip is always wrong, but in an interesting way. If the board says “Bzzt!”, you’ve made Pip’s mistake.</li>
          <li>Stuck? Percy the penguin has left a tip and some first steps on every repair.</li>
        </ul>
        <div className="lo-trackbox">
          <p className="lo-tracktitle">Our fairy lights: colour in a bulb when its light comes on</p>
          {ROOMS.map((r, ri) => (
            <div key={r} className="lo-trackrow"><span>{r}</span>{questions.filter((q) => q.room === ri).map((q) => <TrackBulb key={q.n} n={q.n} />)}</div>
          ))}
          <p className="lo-small">{TIERS[tier].name} · Class code {code} · Team {t.name}</p>
        </div>
      </div>
      {ROOMS.map((room, ri) => (
        <div key={room} className="lo-room" style={{ ["--rc" as string]: ROOM_COLOURS[ri] }}>
          <div className="lo-roomhead"><RoomIcon room={ri} /><div><small>Building {ri + 1} of 4 · Team {t.name} · {TIERS[tier].name}</small><h2>{room}</h2></div><Baubles /></div>
          <div className="lo-brief"><MrsClaus /><p><b>Mrs Claus says:</b> “{BRIEFS[ri]}”</p></div>
          {questions.filter((q) => q.room === ri).map((q) => {
            const m = made[q.n - 1];
            return (
              <div key={q.n} className="lo-q">
                <div className="lo-qhead"><Holly /><span className="lo-qnum">Repair {q.n}</span><span className="lo-qtopic">{q.topic}</span></div>
                {m.blocks.map((b, i) => <BlockView key={i} b={b} />)}
                <div className="lo-help">
                  <Percy />
                  <div>
                    <p><b>Percy’s tip:</b> <MathsText text={m.help.tip} /></p>
                    <ol>{m.help.steps.map((st, i) => <Step key={i} text={st} />)}</ol>
                  </div>
                </div>
                <div className="lo-space" style={{ height: `${Math.max(6, q.space - 6 * m.help.steps.length)}mm` }} />
                <div className="lo-answer"><span className="lo-anslabel">⚡ Answer for the board</span><span className="lo-fusebox" /></div>
              </div>
            );
          })}
          <div className="lo-stamp">
            <div><b>{room.replace(/^The /, "")}: all three lights on?</b><br />Show your teacher this page for the North Pole Power Company stamp.</div>
            <span className="lo-stampring">Mrs Claus approves</span>
          </div>
        </div>
      ))}
    </section>
  );
}

export function CaseFiles({ all, teams, code, tier }: { all: Made[][]; teams: number; code: string; tier: Tier }) {
  return <>{all.slice(0, teams).map((made, t) => <CaseFile key={t} team={t} made={made} code={code} tier={tier} />)}</>;
}

export function AnswerSheet({ all, teams, code, tier }: { all: Made[][]; teams: number; code: string; tier: Tier }) {
  return (
    <section className="lo-sheet lo-answers">
      <h1>Lights Out answers ({TIERS[tier].name}) · class code {code}</h1>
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
