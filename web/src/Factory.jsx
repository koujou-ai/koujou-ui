import { useEffect, useRef, useState } from "react";
import { stillMotion } from "./Pixels.jsx";

// The board's emblem: a factory (koujou means factory) drawn in pixels, standing on the coloured rail. It builds
// itself row by row when the page opens, its windows change colour, and its chimneys puff smoke one cell at a time,
// leaning towards the pointer. Decorative; a still picture when the OS asks for reduced motion.
const CELL = 8, SKY = 7;
const MAP = [
  "...CC...................",
  "...SS...................",
  "...CC..CC...............",
  "...CC..SS..R...R...R....",
  "...CC..CC..RR..RR..RR...",
  "...CC..CC..RRR.RRR.RRR..",
  ".RRRRRRRRRRRRRRRRRRRRRR.",
  ".WWWWWWWWWWWWWWWWWWWWWW.",
  ".WWaaWWbbWWWWWWccWWddWW.",
  ".WWaaWWbbWWDDWWccWWddWW.",
  ".WWWWWWWWWWDDWWWWWWWWWW.",
  ".WWWWWWWWWWDDWWWWWWWWWW.",
];
const FILL = { C: "#8c959f", S: "#ff80c8", R: "#424a53", W: "#6e7781", D: "#218bff" };
const LIGHTS = ["#ffd33d", "#fb8f44", "#8dd6ff", "#5fed83", "#c297ff", "#ff80c8", "#424a53"];
const SMOKE = ["#afb8c1", "#d0d7de", "#afb8c1", "#d0d7de", "#8dd6ff", "#c297ff", "#5fed83"];
const STACKS = [{ cols: [3, 4], top: 0 }, { cols: [7, 8], top: 2 }];
const RAIL = ["#218bff", "#2da44e", "#218bff", "#c297ff", "#ff80c8", "#1a7f37"];
const COLS = MAP[0].length, ROWS = MAP.length;
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (list) => list[rnd(list.length)];

export default function Factory() {
  const still = stillMotion();
  const box = useRef(null);
  const lean = useRef(0);
  const [lights, setLights] = useState({ a: LIGHTS[0], b: LIGHTS[2], c: LIGHTS[3], d: LIGHTS[1] });
  const [smoke, setSmoke] = useState([]);
  useEffect(() => {
    if (still) return undefined;
    let n = 0;
    const move = (ev) => {
      const r = box.current.getBoundingClientRect();
      lean.current = Math.max(-1, Math.min(1, (ev.clientX - (r.left + r.width / 2)) / 400));
    };
    const windows = setInterval(() => setLights((cur) => ({ ...cur, [pick(["a", "b", "c", "d"])]: pick(LIGHTS) })), 1800);
    const puff = setInterval(() => {
      n += 1;
      setSmoke((cur) => {
        // Each puff climbs one cell and may drift one cell sideways, more often towards the pointer.
        const next = cur.map((p) => ({ ...p, y: p.y - 1, x: p.x + (Math.random() < 0.3 + Math.abs(lean.current) * 0.4 ? (Math.random() < 0.5 + lean.current * 0.5 ? 1 : -1) : 0), age: p.age + 1 }))
          .filter((p) => p.age < p.life && p.y >= -SKY);
        for (const s of STACKS) if ((n + s.top) % 2 === 0 && Math.random() < 0.8) next.push({ id: `${n}-${s.top}`, x: pick(s.cols), y: s.top - 1, age: 0, life: 4 + rnd(4), c: pick(SMOKE) });
        return next;
      });
    }, 480);
    window.addEventListener("pointermove", move, { passive: true });
    return () => { clearInterval(windows); clearInterval(puff); window.removeEventListener("pointermove", move); };
  }, [still]);
  const cells = [];
  MAP.forEach((line, y) => [...line].forEach((ch, x) => {
    if (ch === ".") return;
    const lit = lights[ch];
    cells.push(<rect key={`${x},${y}`} className={lit ? "kou-pop kou-win" : "kou-pop"} style={{ "--row": ROWS - y }} x={x * CELL} y={(y + SKY) * CELL}
      width={CELL} height={CELL} fill={lit || FILL[ch]} />);
  }));
  return (
    <div aria-hidden="true">
      <div ref={box} style={{ display: "flex", justifyContent: "center", paddingTop: 12 }}>
        <svg width={COLS * CELL} height={(ROWS + SKY) * CELL} style={{ display: "block" }}>
          {cells}
          {smoke.map((p) => (
            <rect key={p.id} className="kou-puff" x={p.x * CELL} y={(p.y + SKY) * CELL} width={CELL} height={CELL} fill={p.c} opacity={Math.max(0, 0.85 * (1 - p.age / p.life))} />
          ))}
        </svg>
      </div>
      <div style={{ height: 4, display: "flex" }}>{RAIL.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}</div>
    </div>
  );
}
