import { useEffect, useRef, useState } from "react";

// The pixel paper behind the home page: hairline grid lines that fade out towards the middle, a trail of single cells
// exactly where the pointer passes (each one solid, then shrinking into its own centre), and a 2x2 cluster in each
// top corner whose cells light up in turn. 140 cells across, as wide as the page allows. Decorative; only the still
// grid is drawn when the OS asks for reduced motion.
const HUES = ["#2da44e", "#3fb950", "#0969da", "#218bff", "#54aeff", "#e16f24", "#e3b341", "#8250df", "#a475f9", "#e85aad"];
const rnd = (n) => Math.floor(Math.random() * n);
const HOLD = 195, SHRINK = 525;
// cubic-bezier(.3, .41, .04, 1.01), close enough: fast at first, long soft tail.
const ease = (u) => 1 - Math.pow(1 - u, 3.2);
export const stillMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const cellFor = (width) => Math.max(7, Math.min(10, Math.round(width / 140)));

function Trail({ cell }) {
  const ref = useRef(null);
  useEffect(() => {
    if (stillMotion()) return undefined;
    const cv = ref.current, ctx = cv.getContext("2d");
    const lit = new Map();
    let frame = 0, last = null;
    const size = () => {
      const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const draw = (t) => {
      frame = 0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const [k, p] of lit) {
        const u = (t - p.t - HOLD) / SHRINK;
        if (u >= 1) { lit.delete(k); continue; }
        const s = u <= 0 ? 1 : 1 - ease(u), w = cell * s;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x * cell + (cell - w) / 2, p.y * cell + (cell - w) / 2, w, w);
      }
      if (lit.size) frame = requestAnimationFrame(draw);
    };
    const light = (x, y, t) => { if (x >= 0 && y >= 0) lit.set(`${x},${y}`, { x, y, t, c: lit.get(`${x},${y}`)?.c || HUES[rnd(HUES.length)] }); };
    const move = (ev) => {
      const r = cv.getBoundingClientRect();
      if (ev.clientY < r.top || ev.clientY > r.bottom || ev.clientX < r.left || ev.clientX > r.right) { last = null; return; }
      const x = Math.floor((ev.clientX - r.left) / cell), y = Math.floor((ev.clientY - r.top) / cell);
      if (last && last.x === x && last.y === y) return;
      // Every cell on the way from the last one, so a fast pointer still leaves an unbroken line one cell wide.
      const t = performance.now();
      let cx = last ? last.x : x, cy = last ? last.y : y;
      const dx = Math.abs(x - cx), dy = -Math.abs(y - cy), sx = cx < x ? 1 : -1, sy = cy < y ? 1 : -1;
      let err = dx + dy, guard = 0;
      while (guard++ < 400) {
        light(cx, cy, t);
        if (cx === x && cy === y) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; cx += sx; }
        if (e2 <= dx) { err += dx; cy += sy; }
      }
      last = { x, y };
      if (!frame) frame = requestAnimationFrame(draw);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    window.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); ro.disconnect(); window.removeEventListener("pointermove", move); };
  }, [cell]);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}

// [column, row, colour, always lit]
const CORNERS = {
  left: [[0, 0, "#3fb950", true], [1, 0, "#2da44e", false], [1, 1, "#a475f9", false], [0, 1, "#54aeff", false]],
  right: [[0, 0, "#e16f24", false], [1, 0, "#e3b341", false], [1, 1, "#54aeff", false], [0, 1, "#2da44e", true]],
};
function Corner({ side, cell }) {
  return (
    <svg aria-hidden="true" width={cell * 2} height={cell * 2} style={{ position: "absolute", top: cell * 2, [side]: cell * 2, pointerEvents: "none" }}>
      {CORNERS[side].map(([x, y, c, on], i) => (
        <rect key={i} className={on ? undefined : "kou-dot"} style={{ "--i": i }} x={x * cell} y={y * cell} width={cell} height={cell} fill={c} />
      ))}
    </svg>
  );
}

export function Paper({ children, style }) {
  const ref = useRef(null);
  const [cell, setCell] = useState(10);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setCell(cellFor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const line = "var(--borderColor-muted)";
  const fade = "linear-gradient(to bottom, #000 0, transparent 45%, transparent 55%, #000 100%)";
  return (
    <div ref={ref} style={{ position: "relative", background: "var(--bgColor-muted)", ...style }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.7,
        backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
        backgroundSize: `${cell}px ${cell}px`, maskImage: fade, WebkitMaskImage: fade }} />
      <Trail cell={cell} />
      <Corner side="left" cell={cell} /><Corner side="right" cell={cell} />
      {children}
    </div>
  );
}
