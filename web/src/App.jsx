import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const LIMIT = 40;
const REFRESH_MS = 5000;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const post = (path, body) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "X-Koujou": "1" }, body: JSON.stringify(body) }).then((r) => r.json());

function Agents({ list }) {
  return (list || []).map((a, i) => (
    <span key={i} className={"agent" + (a.over ? " over" : "")}>{a.role} {a.min}m{a.over ? " · over box" : ""}</span>
  ));
}

function Budget({ b }) {
  if (!b) return null;
  return <span className={"budget" + (b.over ? " over" : "")}>{b.agents}/{b.agentBudget} agents · {b.hours}/{b.hourBudget}h{b.over ? " · over budget" : ""}</span>;
}

function Card({ c, showEpic }) {
  const sub = c.held.length || c.tags.length || c.agents.length || (c.epic && showEpic);
  return (
    <div className={"card" + (c.held.length ? " held" : "")}>
      <div className="row">
        <span className="id">{c.id}</span>
        {c.type && c.type !== "task" && <span className="tag">{c.type}</span>}
        <span className="p">P{c.priority}</span>
      </div>
      <div className="t">{c.title}</div>
      {sub ? (
        <div className="sub">
          <Agents list={c.agents} />
          {c.held.map((h) => <span key={h} className="tag h">{h}</span>)}
          {c.tags.map((t) => <span key={t} className="tag">{t}</span>)}
          {c.epic && showEpic && <span className="tag">{c.epic}</span>}
        </div>
      ) : null}
    </div>
  );
}

function Column({ col, title, cards, showEpic }) {
  const [all, setAll] = useState(false);
  const shown = all ? cards : cards.slice(0, LIMIT);
  return (
    <section className="col" style={{ "--cc": `var(--c-${col})` }}>
      <h2><i style={{ background: `var(--c-${col})` }} />{title}<span className="n">{cards.length}</span></h2>
      <div className="cards">
        {shown.map((c) => <Card key={c.id} c={c} showEpic={showEpic} />)}
        {cards.length > shown.length && <button className="more" onClick={() => setAll(true)}>show all {cards.length}</button>}
      </div>
    </section>
  );
}

function Projects({ open, onClose, projects, refresh }) {
  const ref = useRef(null);
  const [found, setFound] = useState(null);
  const [ws, setWs] = useState("");
  const load = useCallback(async () => {
    setFound(null);
    const d = await fetch("/api/discover", { cache: "no-store" }).then((r) => r.json());
    setFound(d.found); setWs(d.workspaces.join("\n"));
  }, []);
  useEffect(() => {
    if (!ref.current) return;
    if (open && !ref.current.open) { ref.current.showModal(); load(); }
    if (!open && ref.current.open) ref.current.close();
  }, [open, load]);
  const act = async (path, body) => { await post(path, body); await refresh(); load(); };
  return (
    <dialog ref={ref} onClose={onClose}>
      <h3>Projects</h3>
      <div className="hint">On the board</div>
      <div className="list">
        {projects.length ? projects.map((p) => (
          <div className="item" key={p.path}><span>{p.path}</span><button onClick={() => act("/api/projects/remove", { path: p.path })}>Remove</button></div>
        )) : <div className="item"><span>none</span></div>}
      </div>
      <div className="hint">Found in your workspace, not on the board yet</div>
      <div className="list">
        {found === null ? <div className="item"><span>looking…</span></div>
          : found.length ? found.map((f) => (
            <div className="item" key={f}><span>{f}</span><button onClick={() => act("/api/projects/add", { path: f })}>Add</button></div>
          )) : <div className="item"><span>nothing new found</span></div>}
      </div>
      <div className="hint">Workspace folders searched (one a line, up to three levels deep)</div>
      <textarea rows={3} value={ws} onChange={(e) => setWs(e.target.value)} />
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button onClick={() => act("/api/workspaces", { workspaces: ws.split("\n") })}>Save folders and search again</button>
        <span className="spacer" />
        <button onClick={onClose}>Close</button>
      </div>
    </dialog>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [down, setDown] = useState(false);
  const [project, setProject] = useState(() => store.get("project", null));
  const [epic, setEpic] = useState(() => store.get("epic", ""));
  const [query, setQuery] = useState("");
  const [manage, setManage] = useState(false);

  const refresh = useCallback(async () => {
    try { setData(await fetch("data.json", { cache: "no-store" }).then((r) => r.json())); setDown(false); }
    catch { setDown(true); }
  }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, REFRESH_MS); return () => clearInterval(t); }, [refresh]);

  const ps = data?.projects || [];
  const p = ps.find((x) => x.name === project) || ps[0];
  const epicId = p?.epics.some((e) => e.id === epic) ? epic : "";
  const pick = (name) => { setProject(name); store.set("project", name); setEpic(""); store.set("epic", ""); };

  const byCol = useMemo(() => {
    if (!p || !data) return {};
    const q = query.toLowerCase();
    const cards = p.cards.filter((c) => (!epicId || c.epic === epicId) && (!q || `${c.id} ${c.title}`.toLowerCase().includes(q)));
    const out = Object.fromEntries(data.columns.map((c) => [c, []]));
    for (const c of cards) out[c.column].push(c);
    out.closed?.sort((a, b) => (b.updated || "").localeCompare(a.updated || ""));
    return out;
  }, [p, data, epicId, query]);

  return (
    <>
      <header>
        <div className="top">
          <h1>Koujou board</h1>
          <span className="meta">{down ? "board server not reachable" : data ? `updated ${new Date(data.generated).toLocaleTimeString()} · refreshes every 5s` : "loading…"}</span>
          <span className="spacer" />
          <button onClick={() => setManage(true)}>Projects…</button>
        </div>
        <div className="tabs">
          {ps.map((x) => {
            const live = x.cards.filter((c) => c.column === "in_progress" || c.column === "code_review").length;
            return (
              <button key={x.path} className={"tab" + (x === p ? " on" : "")} onClick={() => pick(x.name)}>
                {x.name}<span className="n">{live ? `${live} active` : ""}</span>
                {x.asks.length > 0 && <span className="alert">● {x.asks.length}</span>}
              </button>
            );
          })}
        </div>
      </header>
      {p && (
        <div className="bar">
          <select value={epicId} onChange={(e) => { setEpic(e.target.value); store.set("epic", e.target.value); }}>
            <option value="">All epics</option>
            {p.epics.map((e) => <option key={e.id} value={e.id}>{e.status === "in_progress" ? "▶ " : ""}{e.id} · {e.title.slice(0, 70)}</option>)}
          </select>
          <input placeholder="filter cards" value={query} onChange={(e) => setQuery(e.target.value)} size={18} />
          {p.epics.filter((e) => e.status === "in_progress").map((e) => (
            <span key={e.id} className="epicinfo">▶ <span className="id">{e.id}</span> <Budget b={e.budget} /> <Agents list={e.agents} /></span>
          ))}
        </div>
      )}
      {p?.asks.length > 0 && (
        <div className="asks"><b>Waiting on you ({p.asks.length})</b>
          {p.asks.map((a, i) => <span key={a.id}>{i ? " · " : ""}<span className="id">{a.id}</span> {a.title} <i>({a.why})</i></span>)}
        </div>
      )}
      {p?.error && <div className="err">{p.error}</div>}
      <main className="board">
        {!data ? null : !ps.length ? (
          <div className="empty">No projects on the board yet. Click <b>Projects…</b> to add some from your workspace.</div>
        ) : data.columns.map((col) => (
          <Column key={`${p.path}:${col}`} col={col} title={data.titles[col]} cards={byCol[col] || []} showEpic={!epicId} />
        ))}
      </main>
      <Projects open={manage} onClose={() => setManage(false)} projects={ps} refresh={refresh} />
    </>
  );
}
