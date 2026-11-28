import { useState } from "react";
import { Budget, ago, post, projectHref, tilde } from "./util.jsx";

function Stats({ p }) {
  if (p.error) return <div className="pstats err">{p.error}</div>;
  if (p.beads === false) return <div className="pstats muted"><span>no beads tracker here — run <code>koujou init</code></span></div>;
  const s = p.stats;
  if (!s) return null;
  const waiting = s.waiting ?? (p.asks || []).length;
  const live = (p.epics || []).filter((e) => e.status === "in_progress" && e.budget);
  return (
    <div className="pstats">
      <span>open {s.open ?? 0} · in progress {s.in_progress ?? 0} · blocked {s.blocked ?? 0} · closed {s.closed ?? 0}</span>
      {waiting > 0 && <span className="alert">{waiting} waiting on you</span>}
      {s.agents > 0 && <span className="live">{s.agents} agent{s.agents === 1 ? "" : "s"} live</span>}
      {live.map((e) => <span key={e.id}><Budget b={e.budget} /></span>)}
      {s.updated && <span className="muted">{ago(s.updated)}</span>}
    </div>
  );
}

function Row({ p, home, onRemoved }) {
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState("");
  const stop = (f) => (e) => { e.stopPropagation(); f(); };
  const remove = async () => {
    const r = await post("/api/projects/remove", { path: p.path });
    if (r.error) return setErr(r.error);
    setAsking(false);
    onRemoved();
  };
  return (
    <div className="prow" role="link" tabIndex={0} onClick={() => { location.hash = projectHref(p.path); }}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) location.hash = projectHref(p.path); }}>
      <div className="pmain">
        <div className="pname"><b>{p.name}</b><span className="ppath">{tilde(p.path, home)}</span></div>
        <Stats p={p} />
        {err && <div className="err inline">{err}</div>}
      </div>
      <div className="pact" onClick={(e) => e.stopPropagation()}>
        {asking ? (
          <>
            <span className="ask">Remove from board?</span>
            <button className="danger" onClick={stop(remove)}>Confirm</button>
            <button onClick={stop(() => setAsking(false))}>Cancel</button>
          </>
        ) : <button className="quiet" onClick={stop(() => setAsking(true))}>Remove</button>}
      </div>
    </div>
  );
}

export default function Home({ projects, home, loaded, onAdd, refresh }) {
  const [q, setQ] = useState("");
  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const needle = q.trim().toLowerCase();
  const shown = needle ? sorted.filter((p) => `${p.name}\n${p.path}\n${tilde(p.path, home)}`.toLowerCase().includes(needle)) : sorted;
  return (
    <main className="home">
      <div className="toolbar">
        <input className="filter" placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter projects" />
        <button className="primary" onClick={onAdd}>Add</button>
      </div>
      {!loaded ? null : !projects.length ? (
        <div className="empty">No projects on the board yet. Press <b>Add</b> to add a folder.</div>
      ) : (
        <div className="plist">
          {shown.map((p) => <Row key={p.path} p={p} home={home} onRemoved={refresh} />)}
          {!shown.length && <div className="empty">No project matches “{q}”.</div>}
        </div>
      )}
    </main>
  );
}
