import { useEffect, useRef, useState } from "react";

// The pixel paper behind the home page: a faint grid, cells that light up in a random colour where the pointer passes
// and fade out again, and two small clusters that shimmer on their own. Decorative; only the still grid is drawn when
// the OS asks for reduced motion.
export const CELL = 7;
const HUES = ["#0969da", "#1a7f37", "#8250df", "#bf3989", "#bc4c00", "#54aeff", "#4ac26b", "#c297ff", "#ff80c8", "#d4a72c", "#a8d5b5", "#d8c7f0", "#e8dcc8", "#8c959f"];
const rnd = (n) => Math.floor(Math.random() * n);
const LIFE = 1600;
export const stillMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// The grid lines are barely there: they should only show once a cell lights up beside them.
const LINE = "color-mix(in srgb, var(--borderColor-muted) 38%, transparent)";
export const paper = {
  backgroundColor: "var(--bgColor-muted)",
  backgroundImage: `linear-gradient(${LINE} 1px, transparent 1px), linear-gradient(90deg, ${LINE} 1px, transparent 1px)`,
  backgroundSize: `${CELL}px ${CELL}px`,
};

// Where the pointer passes, cells light up and fade; some break loose and hop away cell by cell, in the direction the
// pointer was going, so the paper seems to crumble and move under it.
export function PixelField() {
  const ref = useRef(null);
  useEffect(() => {
    if (stillMotion()) return undefined;
    const cv = ref.current, ctx = cv.getContext("2d");
    let bits = [], frame = 0, last = null;
    const size = () => {
      const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const draw = (t) => {
      frame = 0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      bits = bits.filter((p) => t - p.t < p.life);
      for (const p of bits) {
        const age = (t - p.t) / p.life;
        // A loose cell hops whole cells, never slides: that is what keeps it looking like pixels.
        while (p.hop && t >= p.next) { p.x += p.dx; p.y += p.dy; p.next += p.hop; if (Math.random() < 0.3) [p.dx, p.dy] = [p.dy, p.dx]; }
        ctx.globalAlpha = (1 - age) * (1 - age) * p.a;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 1, CELL - 1);
      }
      ctx.globalAlpha = 1;
      if (bits.length) frame = requestAnimationFrame(draw);
    };
    const add = (x, y, a, life, dx = 0, dy = 0, hop = 0) => {
      const t = performance.now();
      bits.push({ x, y, a, life, dx, dy, hop, next: t + hop, c: HUES[rnd(HUES.length)], t });
    };
    const move = (ev) => {
      const r = cv.getBoundingClientRect();
      if (ev.clientY < r.top || ev.clientY > r.bottom) { last = null; return; }
      const x = Math.floor((ev.clientX - r.left) / CELL), y = Math.floor((ev.clientY - r.top) / CELL);
      if (last && last.x === x && last.y === y) return;
      const sx = last ? Math.sign(x - last.x) : 0, sy = last ? Math.sign(y - last.y) : 0;
      last = { x, y };
      add(x, y, 0.95, LIFE);
      for (let i = 0; i < 4; i++) if (Math.random() < 0.6) add(x + rnd(5) - 2, y + rnd(5) - 2, 0.2 + Math.random() * 0.5, LIFE * (0.5 + Math.random() * 0.6));
      // Two or three cells break off and travel.
      for (let i = 0; i < 3; i++) {
        if (Math.random() > 0.55) continue;
        const along = Math.random() < 0.7;
        const dx = along && sx ? sx : rnd(3) - 1, dy = along && sy ? sy : (dx ? 0 : (rnd(2) ? 1 : -1));
        add(x + rnd(3) - 1, y + rnd(3) - 1, 0.55 + Math.random() * 0.4, 700 + Math.random() * 900, dx, dx && dy && Math.random() < 0.5 ? 0 : dy, 70 + rnd(90));
      }
      if (bits.length > 900) bits.splice(0, bits.length - 900);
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
