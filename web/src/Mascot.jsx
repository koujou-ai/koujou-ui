import { useEffect, useRef } from "react";

// The board's own mascot: a small factory robot that peeks over a coloured rail and watches the pointer, with a few
// pixel blocks flickering at the ends of the rail. Decorative only; still when the OS asks for reduced motion.
const CSS = `
@keyframes kou-blink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
@keyframes kou-bob { 0%, 100% { transform: translateY(6px); } 50% { transform: translateY(0); } }
@keyframes kou-px { 0%, 100% { opacity: 0.15; } 50% { opacity: 1; } }
.kou-bot { animation: kou-bob 5s ease-in-out infinite; }
.kou-eye { transform-box: fill-box; transform-origin: center; animation: kou-blink 6s infinite; }
.kou-px { animation: kou-px 2.4s steps(3) infinite; }
@media (prefers-reduced-motion: reduce) { .kou-bot, .kou-eye, .kou-px { animation: none; } }
`;
const RAIL = ["#0969da", "#1a7f37", "#8250df", "#bf3989", "#bc4c00", "#1a7f37"];
const PIXELS = [[0, 0, 0, 0], [1, 0, 1, 0.5], [0, 1, 2, 1.1], [1, 1, 3, 1.6]];

function Blocks({ side }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{ position: "absolute", bottom: -40, [side]: 16 }}>
      {PIXELS.map(([x, y, c, d], i) => (
        <rect key={i} className="kou-px" x={x * 14} y={y * 14} width="14" height="14" fill={RAIL[(c + (side === "left" ? 0 : 2)) % RAIL.length]}
          style={{ animationDelay: `${d}s` }} />
      ))}
    </svg>
  );
}

export default function Mascot() {
  const svg = useRef(null);
  useEffect(() => {
    const move = (ev) => {
      const el = svg.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160);
      for (const p of el.querySelectorAll("[data-pupil]")) p.setAttribute("transform", `translate(${(dx / d) * 5 * k} ${(dy / d) * 4 * k})`);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <div aria-hidden="true" style={{ position: "relative", height: 76, marginBottom: 48, overflow: "visible" }}>
      <style>{CSS}</style>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 70, overflow: "hidden", display: "flex", justifyContent: "center" }}>
        <svg ref={svg} className="kou-bot" width="120" height="84" viewBox="0 0 120 84">
          <line x1="60" y1="14" x2="60" y2="4" stroke="var(--fgColor-muted)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="4" r="4" fill="#bf3989" />
          <rect x="14" y="14" width="92" height="80" rx="22" fill="var(--bgColor-neutral-emphasis)" />
          <rect x="24" y="26" width="72" height="44" rx="14" fill="var(--bgColor-default)" />
          <rect x="6" y="40" width="10" height="22" rx="5" fill="var(--bgColor-neutral-emphasis)" />
          <rect x="104" y="40" width="10" height="22" rx="5" fill="var(--bgColor-neutral-emphasis)" />
          {[44, 76].map((cx) => (
            <g key={cx} className="kou-eye">
              <circle cx={cx} cy="46" r="11" fill="var(--bgColor-accent-muted)" />
              <g data-pupil=""><circle cx={cx} cy="46" r="5.5" fill="var(--fgColor-accent)" /><circle cx={cx + 2} cy="44" r="1.6" fill="#fff" /></g>
            </g>
          ))}
        </svg>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: -4, height: 4, display: "flex" }}>
        {RAIL.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}
      </div>
      <Blocks side="left" /><Blocks side="right" />
    </div>
  );
}
