import { useEffect, useRef } from "react";
import { stillMotion } from "./Pixels.jsx";

// The board's own mascot: a small bear in a factory hard hat, peeking over the coloured rail. It follows the pointer
// with its whole face, in layers (ears least, eyes most), on springs, so it moves like something soft; it blinks at
// uneven intervals, looks around when left alone and hops when clicked. Decorative, and still under reduced motion.
const RAIL = ["#0969da", "#1a7f37", "#0969da", "#8250df", "#bf3989", "#1a7f37"];

// A damped spring: value chases target with a little overshoot.
const spring = (s, target, k, c, dt) => { s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; };

export default function Mascot() {
  const svg = useRef(null);
  useEffect(() => {
    if (stillMotion()) return undefined;
    const el = svg.current;
    const q = (n) => el.querySelector(`[data-${n}]`);
    const body = q("body"), head = q("head"), ears = q("ears"), hat = q("hat"), face = q("face"), eyes = [...el.querySelectorAll("[data-eye]")], pupils = [...el.querySelectorAll("[data-pupil]")];
    const x = { x: 0, v: 0 }, y = { x: 0, v: 0 }, near = { x: 0, v: 0 }, lid = { x: 1, v: 0 };
    const want = { x: 0, y: 0, near: 0 };
    let frame = 0, prev = 0, moved = 0, blinkAt = 1500, lidWant = 1, hop = 0, twitchAt = 2500;
    const ear = { x: 0, v: 0 };
    const move = (ev) => {
      const r = el.getBoundingClientRect();
      const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height * 0.7);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
      want.x = (dx / d) * k; want.y = (dy / d) * k; want.near = Math.max(0, 1 - d / 600);
      moved = performance.now();
    };
    const tick = (t) => {
      const dt = Math.min(2.5, (t - (prev || t)) / 16.7); prev = t;
      // Left alone for a while, it looks around by itself.
      const idle = t - moved > 3500;
      const tx = idle ? Math.sin(t / 1900) * 0.55 : want.x, ty = idle ? Math.cos(t / 2700) * 0.3 - 0.1 : want.y;
      spring(x, tx, 0.035, 0.27, dt); spring(y, ty, 0.035, 0.27, dt); spring(near, idle ? 0.35 : want.near, 0.03, 0.26, dt);
      if (t > blinkAt) { lidWant = 0.06; if (t > blinkAt + 110) { lidWant = 1; blinkAt = t + (Math.random() < 0.2 ? 260 : 2200 + Math.random() * 4200); } }
      spring(lid, lidWant, 0.5, 0.75, dt);
      hop *= Math.pow(0.93, dt);
      const breathe = Math.sin(t / 1100);
      const rise = 13 - near.x * 13 + breathe * 1.2 - Math.sin(Math.min(1, hop) * Math.PI) * 18;
      if (t > twitchAt) { ear.v += 0.9; twitchAt = t + 3000 + Math.random() * 6000; }
      spring(ear, 0, 0.12, 0.18, dt);
      body.setAttribute("transform", `translate(${x.x * 3} ${rise}) scale(${1 + breathe * 0.006} ${1 - breathe * 0.008})`);
      head.setAttribute("transform", `rotate(${x.x * 5} 80 120)`);
      ears.setAttribute("transform", `translate(${-x.x * 2.5} ${-y.x * 1.5 - ear.x * 3}) rotate(${ear.x * 6} 80 64)`);
      hat.setAttribute("transform", `translate(${x.x * 2} ${y.x * 1.2})`);
      face.setAttribute("transform", `translate(${x.x * 7} ${y.x * 4.5})`);
      for (const e of eyes) e.setAttribute("transform", `scale(1 ${Math.max(0.05, Math.min(1.05, lid.x))})`);
      for (const p of pupils) p.setAttribute("transform", `translate(${x.x * 2.6} ${y.x * 2.2})`);
      frame = requestAnimationFrame(tick);
    };
    const jump = () => { hop = 1; };
    frame = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerdown", jump);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", jump); };
  }, []);
  const eye = (cx) => (
    <g key={cx} data-eye="" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
      <ellipse cx={cx} cy="84" rx="9.5" ry="11.5" fill="url(#kou-eye)" />
      <g data-pupil="">
        <ellipse cx={cx} cy="85" rx="5.5" ry="7" fill="#0b0a24" opacity=".55" />
        <circle cx={cx + 3.2} cy="79.5" r="3.4" fill="#fff" />
        <circle cx={cx - 3} cy="89.5" r="1.6" fill="#fff" opacity=".75" />
      </g>
    </g>
  );
  return (
    <div aria-hidden="true">
      <div style={{ height: 140, position: "relative" }}>
        <svg ref={svg} width="184" height="138" viewBox="0 0 160 120" style={{ position: "absolute", left: "50%", bottom: 0, marginLeft: -92, overflow: "hidden", cursor: "pointer" }}>
          <defs>
            <radialGradient id="kou-fur" cx=".5" cy=".3" r=".8"><stop offset="0" stopColor="#f6cf9f" /><stop offset="1" stopColor="#d89a5c" /></radialGradient>
            <radialGradient id="kou-eye" cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#5a4fcf" /><stop offset=".6" stopColor="#2a1f73" /><stop offset="1" stopColor="#120d3a" /></radialGradient>
            <linearGradient id="kou-hat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe066" /><stop offset="1" stopColor="#f5b301" /></linearGradient>
            <radialGradient id="kou-blush"><stop offset="0" stopColor="#ff7a9a" stopOpacity=".7" /><stop offset="1" stopColor="#ff7a9a" stopOpacity="0" /></radialGradient>
          </defs>
          <g data-body="" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            <g data-head="">
              <g data-ears="">
                <circle cx="34" cy="64" r="14" fill="#d89a5c" /><circle cx="34" cy="64" r="7.5" fill="#f7b9a6" />
                <circle cx="126" cy="64" r="14" fill="#d89a5c" /><circle cx="126" cy="64" r="7.5" fill="#f7b9a6" />
              </g>
              <ellipse cx="80" cy="86" rx="50" ry="46" fill="url(#kou-fur)" />
              <g data-face="">
                <ellipse cx="80" cy="99" rx="25" ry="18" fill="#fff4e3" />
                <ellipse cx="46" cy="99" rx="12" ry="8" fill="url(#kou-blush)" />
                <ellipse cx="114" cy="99" rx="12" ry="8" fill="url(#kou-blush)" />
                {eye(62)}{eye(98)}
                <ellipse cx="80" cy="93.5" rx="4.6" ry="3.2" fill="#4a2c1a" />
                <path d="M74.5 99.5 Q80 104.5 85.5 99.5" fill="none" stroke="#4a2c1a" strokeWidth="2" strokeLinecap="round" />
              </g>
              <ellipse cx="80" cy="64" rx="44" ry="7" fill="#8a5a2b" opacity=".18" />
              <g data-hat="">
                <path d="M37 58 C37 20 123 20 123 58 Z" fill="url(#kou-hat)" />
                <rect x="73" y="24" width="14" height="32" rx="7" fill="#fff3b0" opacity=".85" />
                <rect x="28" y="53" width="104" height="10" rx="5" fill="#e9a100" />
                <rect x="34" y="55" width="92" height="2.5" rx="1.25" fill="#fff" opacity=".35" />
              </g>
            </g>
          </g>
          <ellipse cx="50" cy="121" rx="13" ry="8" fill="#e6ad73" /><ellipse cx="110" cy="121" rx="13" ry="8" fill="#e6ad73" />
        </svg>
      </div>
      <div style={{ height: 4, display: "flex" }}>{RAIL.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}</div>
    </div>
  );
}
