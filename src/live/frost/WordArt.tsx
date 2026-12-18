/**
 * "Say what you see" pictures for the Team Packs: words placed, sized, turned, split or boxed so the picture says a
 * phrase. Each is a small SVG, 240 by 84, drawn in black so it photocopies cleanly.
 */
import type { ReactNode } from "react";
import type { Art } from "./puzzles";

const W = 240, H = 84, CX = W / 2;
const FONT = { fontFamily: "'Arial Black', 'Arial', sans-serif", fontWeight: 900 } as const;
/** A font size that fits n characters across the width. */
const fit = (n: number, max: number) => Math.min(max, Math.floor((W - 16) / (Math.max(1, n) * 0.78)));

function T({ x = CX, y, size, children, anchor = "middle", ...rest }: { x?: number; y: number; size: number; children: ReactNode; anchor?: "start" | "middle" | "end"; [k: string]: unknown }) {
  return <text x={x} y={y} fontSize={size} textAnchor={anchor} {...FONT} fill="#14110f" {...rest}>{children}</text>;
}

export function WordArt({ art, id }: { art: Art; id: string }) {
  return <svg viewBox={`0 0 ${W} ${H}`} className="fw-art" role="img" aria-label="A word picture">{draw(art, id)}</svg>;
}

function draw(a: Art, id: string): ReactNode {
  if (a.k === "over") {
    const size = fit(Math.max(a.top.length, a.bottom.length), 28);
    if (a.gap === "on") return <><T y={40} size={size}>{a.top}</T><T y={40 + size * 0.98} size={size}>{a.bottom}</T></>;
    return <><T y={34} size={size}>{a.top}</T><line x1={40} x2={200} y1={44} y2={44} stroke="#14110f" strokeWidth="3" /><T y={44 + size + 4} size={size}>{a.bottom}</T></>;
  }
  if (a.k === "row") {
    const text = a.words.join("  ");
    return <T y={54} size={fit(text.length, 30)}>{text}</T>;
  }
  if (a.k === "lines") {
    const size = fit(Math.max(...a.lines.map((l) => l.length)), 28), top = H / 2 - ((a.lines.length - 1) * size * 1.1) / 2 + size * 0.36;
    return a.lines.map((l, i) => <T key={i} y={top + i * size * 1.1} size={size}>{l}</T>);
  }
  if (a.k === "down") {
    const letters = a.text.split(""), step = Math.min(19, 74 / letters.length);
    const order = a.dir === "up" ? [...letters].reverse() : letters;
    return <>{order.map((c, i) => <T key={i} y={8 + step * (i + 0.85)} size={step * 0.95}>{c}</T>)}<path d={a.dir === "up" ? "M160 70 V14 l-6 8 M160 14 l6 8" : "M160 14 V70 l-6 -8 M160 70 l6 -8"} stroke="#14110f" strokeWidth="2.5" fill="none" /></>;
  }
  if (a.k === "stairs") {
    const letters = a.text.split(""), n = letters.length, sx = 160 / n, sy = 56 / n;
    return letters.map((c, i) => {
      const x = 40 + i * sx, y = a.dir === "down" ? 22 + i * sy : 78 - i * sy;
      return <g key={i}><T x={x + sx / 2} y={y} size={18}>{c}</T><path d={`M${x} ${y + 3} h${sx}`} stroke="#14110f" strokeWidth="2.5" /></g>;
    });
  }
  if (a.k === "shape") {
    if (a.shape === "chimney")
      return (
        <>
          <rect x="96" y="4" width="48" height="76" fill="none" stroke="#14110f" strokeWidth="3" />
          <rect x="88" y="4" width="64" height="10" fill="#14110f" />
          {[24, 40, 56, 72].map((y) => <path key={y} d={`M96 ${y} H144 M${y % 32 ? 112 : 128} ${y - 16} V${y}`} stroke="#9a8f86" strokeWidth="1.2" />)}
          {a.text.split("").map((c, i) => <T key={i} y={28 + i * 12} size={12}>{c}</T>)}
        </>
      );
    const size = fit(a.text.length, 22);
    if (a.outside) return <><rect x="150" y="14" width="56" height="56" fill="none" stroke="#14110f" strokeWidth="3" /><T x={78} y={50} size={size}>{a.text}</T></>;
    if (a.shape === "circle") return <><circle cx={CX} cy={42} r={36} fill="none" stroke="#14110f" strokeWidth="3" /><T y={50} size={Math.min(size, 16)}>{a.text}</T></>;
    if (a.shape === "triangle") return <><path d="M120 4 L178 80 H62Z" fill="none" stroke="#14110f" strokeWidth="3" /><T y={66} size={12}>{a.text}</T></>;
    return <><rect x="70" y="10" width="100" height="64" fill="none" stroke="#14110f" strokeWidth="3" /><T y={50} size={Math.min(size, 20)}>{a.text}</T></>;
  }
  if (a.k === "cross") {
    const n = a.a.length, mid = Math.floor(n / 2), size = 15, sx = 17;
    const v = a.b.split("");
    return (
      <>
        {a.a.split("").map((c, i) => <T key={`a${i}`} x={CX + (i - mid) * sx} y={48} size={size}>{c}</T>)}
        {v.map((c, i) => (i === mid ? null : <T key={`b${i}`} x={CX} y={48 + (i - mid) * 16} size={size}>{c}</T>))}
      </>
    );
  }
  if (a.k === "hidden")
    return a.text.split("").map((c, i) => (
      <T key={i} x={22 + i * 22} y={52} size={22} fill={a.marks.includes(i) ? "#14110f" : "#b9b2ac"}>{c}</T>
    ));
  if (a.k === "ring")
    return (
      <>
        <defs><path id={`${id}-ring`} d="M120 42 m-32 0 a32 32 0 1 1 64 0 a32 32 0 1 1 -64 0" /></defs>
        <circle cx={CX} cy={42} r={22} fill="none" stroke="#14110f" strokeWidth="2" />
        <path d="M98 42 h44 M120 20 q-12 22 0 44 q12 -22 0 -44" stroke="#14110f" strokeWidth="1.5" fill="none" />
        <text fontSize="11" {...FONT} fill="#14110f"><textPath href={`#${id}-ring`}>{a.text} · {a.text} ·</textPath></text>
      </>
    );
  // A single word, in one of its styles.
  const t = a.text, size = fit(t.length, 34);
  switch (a.style) {
    case "big": return <T y={74} size={Math.min(68, fit(t.length, 68))}>{t}</T>;
    case "small": return <T y={46} size={10}>{t}</T>;
    case "thin": return <T y={56} size={size} fill="none" stroke="#14110f" strokeWidth="0.8" fontWeight={400}>{t}</T>;
    case "high": return <><T y={26} size={Math.min(size, 24)}>{t}</T><path d="M30 76 H210" stroke="#14110f" strokeWidth="2" strokeDasharray="6 4" /></>;
    case "upside": return <T y={54} size={size} transform={`rotate(180 ${CX} 44)`}>{t}</T>;
    case "half":
      return <><defs><clipPath id={`${id}-half`}><rect x="0" y="0" width={W} height="42" /></clipPath></defs><T y={60} size={size + 6} clipPath={`url(#${id}-half)`}>{t}</T></>;
    case "wavy":
      return <><defs><path id={`${id}-wave`} d="M20 50 q25 -22 50 0 t50 0 t50 0 t50 0" /></defs><text fontSize={size} {...FONT} fill="#14110f"><textPath href={`#${id}-wave`}>{t}</textPath></text></>;
    case "stretch": return <T x={14} y={54} size={18} anchor="start" textLength={212} lengthAdjust="spacing">{t}</T>;
    case "split": {
      const cut = Math.ceil(t.length / 2);
      return (
        <>
          <T x={CX - 8} y={56} size={size} anchor="end" transform={`rotate(-4 ${CX} 44)`}>{t.slice(0, cut)}</T>
          <T x={CX + 8} y={56} size={size} anchor="start" transform={`rotate(4 ${CX} 44)`}>{t.slice(cut)}</T>
          <path d={`M${CX} 10 l-5 12 l7 8 l-6 12 l6 10 l-4 12 l3 14`} stroke="#14110f" strokeWidth="2" fill="none" />
        </>
      );
    }
    case "left": return <><T x={10} y={54} size={size} anchor="start">{t}</T><path d="M230 44 H170 l10 -8 M170 44 l10 8" stroke="#b9b2ac" strokeWidth="2" fill="none" /></>;
    case "speed": return <><T x={150} y={56} size={size}>{t}</T><path d="M14 30 H84 M26 44 H90 M10 58 H80" stroke="#14110f" strokeWidth="3" strokeLinecap="round" /></>;
    case "grow": return t.split("").map((c, i) => <T key={i} x={40 + i * 38} y={66} size={12 + i * 9}>{c}</T>);
    case "falling": return t.split("").map((c, i) => <T key={i} x={50 + i * 44} y={22 + i * 18} size={24} transform={`rotate(${i * 12 - 10} ${50 + i * 44} ${16 + i * 18})`}>{c}</T>);
    default: return <T y={56} size={size}>{t}</T>;
  }
}
