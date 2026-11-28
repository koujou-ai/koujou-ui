import { useMemo, useState } from "react";
import { Agents, Budget, STATUSES, STATUS_TITLES, statusOf, store } from "./util.jsx";

const LIMIT = 40;
const dot = (s) => ({ background: `var(--c-${s})` });

function Card({ c, showEpic }) {
  const held = c.held || [], tags = c.tags || [], agents = c.agents || [];
  const sub = held.length || tags.length || agents.length || c.stage || (c.epic && showEpic);
  return (
    <div className={"card" + (held.length ? " held" : "")}>
      <div className="row">
        <span className="id">{c.id}</span>
        {c.type && c.type !== "task" && <span className="tag">{c.type}</span>}
        <span className="p">P{c.priority}</span>
      </div>
      <div className="t">{c.title}</div>
      {sub ? (
        <div className="sub">
          <Agents list={agents} />
          {c.stage && <span className="tag stage">{c.stage}</span>}
          {held.map((h) => <span key={h} className="tag h">{h}</span>)}
          {tags.map((t) => <span key={t} className="tag">{t}</span>)}
          {c.epic && showEpic && <span className="tag">{c.epic}</span>}
        </div>
      ) : null}
    </div>
  );
}

function EpicCard({ e, open, toggle }) {
  const children = e.children || [];
  const total = e.total ?? children.length;
  const done = e.done ?? children.filter((c) => c.status === "closed").length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="card epic">
      <div className="row">
        <span className="id">{e.id}</span>
        <span className="tag epictag">epic</span>
        <span className="p">P{e.priority ?? "?"}</span>
      </div>
      <div className="t">{e.title}</div>
      <div className="progress"><div className="bar-track"><div className="bar-fill" style={{ width: pct + "%" }} /></div><span className="n">{done}/{total}</span></div>
      {(e.budget || (e.agents || []).length > 0) && <div className="sub"><Budget b={e.budget} /><Agents list={e.agents} /></div>}
      {children.length > 0 && (
        <button className="toggle" aria-expanded={open} onClick={toggle}>{open ? "▾ hide" : "▸ show"} {children.length} children</button>
      )}
      {open && (
        <ul className="children">
          {children.map((c) => (
            <li key={c.id} title={STATUS_TITLES[statusOf(c)]}><i style={dot(statusOf(c))} /><span className="id">{c.id}</span> {c.title}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Column({ status, items, showEpic, expanded, toggle }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <section className="col" style={{ "--cc": `var(--c-${status})` }}>
      <h2><i style={dot(status)} />{STATUS_TITLES[status]}<span className="n">{items.length}</span></h2>
      <div className="cards">
        {shown.map((x) => x.epic === true
          ? <EpicCard key={"e:" + x.e.id} e={x.e} open={expanded.includes(x.e.id)} toggle={() => toggle(x.e.id)} />
          : <Card key={x.id} c={x} showEpic={showEpic} />)}
        {items.length > shown.length && <button className="more" onClick={() => setAll(true)}>show all {items.length}</button>}
      </div>
    </section>
  );
}

export default function Board({ p }) {
  const epicKey = "epic:" + p.path, openKey = "open:" + p.path;
  const [epic, setEpicRaw] = useState(() => store.get(epicKey, ""));
  const [expanded, setExpanded] = useState(() => store.get(openKey, []));
  const [query, setQuery] = useState("");
  const epics = p.epics || [];
  const epicId = epics.some((e) => e.id === epic) ? epic : "";
  const setEpic = (v) => { setEpicRaw(v); store.set(epicKey, v); };
  const toggle = (id) => setExpanded((cur) => {
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    store.set(openKey, next);
    return next;
  });

  const byStatus = useMemo(() => {
    const q = query.toLowerCase();
    const match = (x) => !q || `${x.id} ${x.title}`.toLowerCase().includes(q);
    const epicIds = new Set(epics.map((e) => e.id));
    const out = Object.fromEntries(STATUSES.map((s) => [s, []]));
    const cards = (p.cards || []).filter((c) => !epicIds.has(c.id) && (!epicId || c.epic === epicId) && match(c));
    for (const c of cards) out[statusOf(c)].push(c);
    out.closed.sort((a, b) => (b.updated || "").localeCompare(a.updated || ""));
    for (const e of epics) {
      if ((epicId && e.id !== epicId) || !match(e)) continue;
      out[statusOf(e)].push({ epic: true, e });
    }
    // Epics lead their column, except Closed, where finished epics would push recent work out of sight.
    for (const s of STATUSES) {
      const head = out[s].filter((x) => x.epic === true), rest = out[s].filter((x) => x.epic !== true);
      out[s] = s === "closed" ? [...rest, ...head] : [...head, ...rest];
    }
    return out;
  }, [p, epics, epicId, query]);

  const asks = p.asks || [];
  if (p.beads === false) return <div className="empty">No beads tracker here — run <code>koujou init</code> in {p.path} to start one.</div>;
  return (
    <>
      <div className="bar">
        <select value={epicId} onChange={(e) => setEpic(e.target.value)}>
          <option value="">All epics</option>
          {epics.map((e) => <option key={e.id} value={e.id}>{statusOf(e) === "in_progress" ? "▶ " : ""}{e.id} · {e.title.slice(0, 70)}</option>)}
        </select>
        <input placeholder="filter cards" value={query} onChange={(e) => setQuery(e.target.value)} size={18} />
        {epics.filter((e) => e.status === "in_progress").map((e) => (
          <span key={e.id} className="epicinfo">▶ <span className="id">{e.id}</span> <Budget b={e.budget} /> <Agents list={e.agents} /></span>
        ))}
      </div>
      {asks.length > 0 && (
        <div className="asks"><b>Waiting on you ({asks.length})</b>
          {asks.map((a, i) => <span key={a.id}>{i ? " · " : ""}<span className="id">{a.id}</span> {a.title} <i>({a.why})</i></span>)}
        </div>
      )}
      {p.error && <div className="err">{p.error}</div>}
      <main className="board">
        {STATUSES.map((s) => (
          <Column key={`${p.path}:${s}`} status={s} items={byStatus[s]} showEpic={!epicId} expanded={expanded} toggle={toggle} />
        ))}
      </main>
    </>
  );
}
