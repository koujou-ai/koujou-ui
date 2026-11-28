import { useEffect, useRef, useState } from "react";

// The board's own mascot: a small factory robot that peeks over a coloured rail, leans towards the pointer and
// follows it with its eyes, with pixel blocks shimmering at both ends of the rail. Its movement is eased every
// frame, so it never jumps. Decorative only, and still when the OS asks for reduced motion.
const RAIL = ["#0969da", "#1a7f37", "#0969da", "#8250df", "#bf3989", "#1a7f37"];
const HUES = ["#0969da", "#1a7f37", "#8250df", "#bf3989", "#bc4c00", "#54aeff", "#4ac26b", "#c297ff"];
const rnd = (n) => Math.floor(Math.random() * n);
const cells = () => Array.from({ length: 9 }, () => ({ c: HUES[rnd(HUES.length)], o: [0, 0.25, 0.6, 1][rnd(4)] }));

function Blocks({ side, still }) {
  const [px, setPx] = useState(cells);
  useEffect(() => {
    if (still) return undefined;
    const t = setInterval(() => setPx((cur) => cur.map((p) => (Math.random() < 0.3 ? { c: HUES[rnd(HUES.length)], o: [0, 0.25, 0.6, 1][rnd(4)] } : p))), 650);
    return () => clearInterval(t);
  }, [still]);
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" style={{ position: "absolute", top: "calc(100% + 14px)", [side]: 0 }}>
      {px.map((p, i) => <rect key={i} className="kou-px" x={(i % 3) * 12} y={Math.floor(i / 3) * 12} width="12" height="12" fill={p.c} opacity={p.o} />)}
    </svg>
  );
}

export default function Mascot() {
  const svg = useRef(null);
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (still) return undefined;
    const el = svg.current;
    const bot = el.querySelector("[data-bot]"), head = el.querySelector("[data-head]"), pupils = [...el.querySelectorAll("[data-pupil]")];
    const want = { x: 0, y: 0, near: 0 }, now = { x: 0, y: 0, near: 0 };
    let frame = 0, hop = 0;
    const move = (ev) => {
      const r = el.getBoundingClientRect();
      const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height * 0.55);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 220);
      want.x = (dx / d) * k; want.y = (dy / d) * k; want.near = Math.max(0, 1 - d / 520);
    };
    const jump = () => { hop = 1; };
    const tick = (t) => {
      for (const key of ["x", "y", "near"]) now[key] += (want[key] - now[key]) * 0.09;
      hop *= 0.9;
      const breathe = Math.sin(t / 900) * 1.5;
      const rise = 16 - now.near * 16 + breathe - Math.sin(hop * Math.PI) * 14;
      bot.setAttribute("transform", `translate(${now.x * 5} ${rise})`);
      head.setAttribute("transform", `rotate(${now.x * 7} 70 60)`);
      for (const p of pupils) p.setAttribute("transform", `translate(${now.x * 6.5} ${now.y * 5})`);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerdown", jump);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", jump); };
  }, [still]);
  return (
    <div aria-hidden="true" style={{ position: "relative", height: 96, marginBottom: 64 }}>
      <svg ref={svg} width="140" height="96" viewBox="0 0 140 96" style={{ position: "absolute", left: "50%", bottom: 0, marginLeft: -70, overflow: "hidden", cursor: "pointer" }}>
        <defs>
          <linearGradient id="kou-shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6e7781" /><stop offset="1" stopColor="#424a53" /></linearGradient>
          <linearGradient id="kou-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f2328" /><stop offset="1" stopColor="#0d1117" /></linearGradient>
          <radialGradient id="kou-glow"><stop offset="0" stopColor="#80ccff" /><stop offset="1" stopColor="#0969da" /></radialGradient>
        </defs>
        <g data-bot="">
          <g data-head="">
            <line x1="70" y1="20" x2="70" y2="9" stroke="#6e7781" strokeWidth="3" strokeLinecap="round" />
            <circle className="kou-ping" cx="70" cy="7" r="4" fill="#bf3989" />
            <circle cx="70" cy="7" r="4.5" fill="#bf3989" />
            <rect x="12" y="46" width="12" height="26" rx="6" fill="#57606a" />
            <rect x="116" y="46" width="12" height="26" rx="6" fill="#57606a" />
            <rect x="20" y="20" width="100" height="96" rx="30" fill="url(#kou-shell)" />
            <rect x="26" y="24" width="88" height="10" rx="5" fill="#fff" opacity=".14" />
            <rect x="31" y="36" width="78" height="46" rx="20" fill="url(#kou-visor)" />
            {[52, 88].map((cx) => (
              <g key={cx} className="kou-eye">
                <g data-pupil="">
                  <circle cx={cx} cy="58" r="9" fill="url(#kou-glow)" />
                  <circle cx={cx + 3} cy="54.5" r="2.6" fill="#fff" />
                </g>
              </g>
            ))}
          </g>
        </g>
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: "100%", height: 4, display: "flex", borderRadius: 2, overflow: "hidden" }}>
        {RAIL.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}
      </div>
      <Blocks side="left" still={still} /><Blocks side="right" still={still} />
    </div>
  );
}
