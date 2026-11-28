import { useEffect, useRef, useState } from "react";

// The pixel paper behind the home page: a faint grid, cells that light up in a random colour where the pointer passes
// and fade out again, and two small clusters that shimmer on their own. Decorative; only the still grid is drawn when
// the OS asks for reduced motion.
export const CELL = 7;
const HUES = ["#0969da", "#1a7f37", "#8250df", "#bf3989", "#bc4c00", "#54aeff", "#4ac26b", "#c297ff", "#ff80c8", "#d4a72c"];
const rnd = (n) => Math.floor(Math.random() * n);
const LIFE = 1600;
export const stillMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export const paper = {
  backgroundColor: "var(--bgColor-muted)",
  backgroundImage: "linear-gradient(var(--borderColor-muted) 1px, transparent 1px), linear-gradient(90deg, var(--borderColor-muted) 1px, transparent 1px)",
  backgroundSize: `${CELL}px ${CELL}px`,
};

export function PixelField() {
  const ref = useRef(null);
  useEffect(() => {
    if (stillMotion()) return undefined;
    const cv = ref.current, ctx = cv.getContext("2d");
    const lit = new Map();
    let frame = 0, last = "";
    const size = () => {
      const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const draw = (t) => {
      frame = 0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const [k, p] of lit) {
        const age = (t - p.t) / LIFE;
        if (age >= 1) { lit.delete(k); continue; }
        ctx.globalAlpha = (1 - age) * (1 - age) * p.a;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 1, CELL - 1);
      }
      ctx.globalAlpha = 1;
      if (lit.size) frame = requestAnimationFrame(draw);
    };
    const light = (x, y, a) => {
      if (x < 0 || y < 0) return;
      lit.set(`${x},${y}`, { x, y, a, c: HUES[rnd(HUES.length)], t: performance.now() });
    };
    const move = (ev) => {
      const r = cv.getBoundingClientRect();
      const x = Math.floor((ev.clientX - r.left) / CELL), y = Math.floor((ev.clientY - r.top) / CELL);
      if (ev.clientY < r.top || ev.clientY > r.bottom || `${x},${y}` === last) return;
      last = `${x},${y}`;
      light(x, y, 0.9);
      // A few neighbours spark too, so the trail looks scattered instead of drawn with a pen.
      for (let i = 0; i < 3; i++) if (Math.random() < 0.55) light(x + rnd(7) - 3, y + rnd(7) - 3, 0.25 + Math.random() * 0.45);
      if (!frame) frame = requestAnimationFrame(draw);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    window.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); ro.disconnect(); window.removeEventListener("pointermove", move); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}

const cells = () => Array.from({ length: 9 }, () => ({ c: HUES[rnd(HUES.length)], o: [0, 0, 0.3, 0.65, 1][rnd(5)] }));
export function Blocks({ side }) {
  const [px, setPx] = useState(cells);
  useEffect(() => {
    if (stillMotion()) return undefined;
    const t = setInterval(() => setPx((cur) => cur.map((p) => (Math.random() < 0.3 ? cells()[0] : p))), 650);
    return () => clearInterval(t);
  }, []);
  return (
    <svg aria-hidden="true" width={CELL * 3} height={CELL * 3} style={{ position: "absolute", top: CELL * 4, [side]: CELL * 4, pointerEvents: "none" }}>
      {px.map((p, i) => <rect key={i} className="kou-px" x={(i % 3) * CELL} y={Math.floor(i / 3) * CELL} width={CELL} height={CELL} fill={p.c} opacity={p.o} />)}
    </svg>
  );
}
