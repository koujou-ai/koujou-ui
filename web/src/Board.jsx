import { useMemo, useState } from "react";
import { Banner, Button, CounterLabel, Heading, Label, ProgressBar, SegmentedControl, Text, TextInput, ToggleSwitch } from "@primer/react";
import { ChevronDownIcon, ChevronRightIcon, CpuIcon, ListOrderedIcon, ProjectIcon, SearchIcon, WorkflowIcon } from "@primer/octicons-react";
import Agents_ from "./AgentsView.jsx";
import Issue from "./Issue.jsx";
import Next from "./Next.jsx";
import Tree from "./Tree.jsx";
import { STATUS_LABEL, statusColor, typeLabel } from "./theme.js";
import { Agents, Budget, STATUSES, STATUS_TITLES, Working, fluid, statusOf, store } from "./util.jsx";

const LIMIT = 40;
const muted = { color: "var(--fgColor-muted)" };
const row = { display: "flex", gap: 8, alignItems: "center" };
const cardStyle = { background: "var(--bgColor-default)", border: "1px solid var(--borderColor-default)", borderRadius: 6, padding: 12,
  boxShadow: "var(--shadow-resting-small)", cursor: "pointer", textAlign: "left", font: "inherit", color: "inherit", width: "100%" };

const Dot = ({ s }) => <span title={STATUS_TITLES[s]} style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: statusColor(s), flexShrink: 0 }} />;
const Id = ({ children }) => <span style={{ ...muted, fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12, whiteSpace: "nowrap" }}>{children}</span>;

function Head({ id, type, priority, live }) {
  return (
    <div style={row}>
      {live && <Working />}
      <Id>{id}</Id>
      {type}
      <span style={{ flex: 1 }} />
      <Text size="small" style={muted}>P{priority ?? "?"}</Text>
    </div>
  );
}

// A card opens the issue's details on click or Enter.
const opens = (fn) => ({ role: "button", tabIndex: 0, onClick: fn, onKeyDown: (e) => { if (e.key === "Enter" && e.target === e.currentTarget) fn(); } });

function IssueCard({ c, showEpic, open }) {
  const held = c.held || [], tags = c.tags || [], agents = c.agents || [];
  const sub = held.length || tags.length || agents.length || c.stage || (c.epic && showEpic);
  return (
    <div {...opens(() => open(c.id))} className="kou-card kou-in" aria-label={`Open ${c.id}`} style={held.length ? { ...cardStyle, borderColor: "var(--borderColor-attention-emphasis)" } : cardStyle}>
      <Head id={c.id} priority={c.priority} live={agents.length > 0 || statusOf(c) === "in_progress"} type={c.type && c.type !== "task" && <Label variant={typeLabel(c.type)}>{c.type}</Label>} />
      <div style={{ marginTop: 4, fontSize: 14 }}>{c.title}</div>
      {sub ? (
        <div style={{ ...row, gap: 4, flexWrap: "wrap", marginTop: 8 }}>
          <Agents list={agents} />
          {c.stage && <Label variant="accent">{c.stage}</Label>}
          {held.map((h) => <Label key={h} variant="attention">{h}</Label>)}
          {tags.map((t) => <Label key={t}>{t}</Label>)}
          {c.epic && showEpic && <Label variant="done">{c.epic}</Label>}
        </div>
      ) : null}
    </div>
  );
}

function EpicCard({ e, expanded, toggle, open, live }) {
  const children = e.children || [];
  const total = e.total ?? children.length;
  const done = e.done ?? children.filter((c) => c.status === "closed").length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div {...opens(() => open(e.id))} className="kou-card kou-in" aria-label={`Open ${e.id}`} style={cardStyle}>
      <Head id={e.id} priority={e.priority} live={live} type={<Label variant="done">epic</Label>} />
      <div style={{ marginTop: 4, fontSize: 14, fontWeight: 600 }}>{e.title}</div>
      <div style={{ ...row, marginTop: 8 }}>
        <div style={{ flex: 1 }}><ProgressBar progress={pct} barSize="small" bg="success.emphasis" aria-label={`${done} of ${total} children closed`} /></div>
        <Text size="small" style={muted}>{done}/{total}</Text>
      </div>
      {(e.budget || (e.agents || []).length > 0) && (
        <div style={{ ...row, gap: 4, flexWrap: "wrap", marginTop: 8 }}><Budget b={e.budget} /><Agents list={e.agents} /></div>
      )}
      {children.length > 0 && (
        <div style={{ marginTop: 6 }}>
          <Button size="small" variant="invisible" leadingVisual={expanded ? ChevronDownIcon : ChevronRightIcon} aria-expanded={expanded}
            onClick={(ev) => { ev.stopPropagation(); toggle(); }}>{expanded ? "hide" : "show"} {children.length} {children.length === 1 ? "child" : "children"}</Button>
        </div>
      )}
      {expanded && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
          {children.map((c) => (
            <div key={c.id} role="button" tabIndex={0} onClick={(ev) => { ev.stopPropagation(); open(c.id); }}
              onKeyDown={(ev) => { if (ev.key === "Enter") { ev.stopPropagation(); open(c.id); } }}
              className="kou-link" title={STATUS_TITLES[statusOf(c)]} style={{ ...row, alignItems: "baseline", fontSize: 13, padding: "2px 4px" }}>
              <Dot s={statusOf(c)} /><span><Id>{c.id}</Id> {c.title}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// One lane: a heading (status dot or none), a count and its cards, the first LIMIT unless asked for all.
function Column({ title, status, items, render }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <section style={{ background: "var(--bgColor-inset)", border: "1px solid var(--borderColor-default)", borderRadius: 8,
      display: "flex", flexDirection: "column", minWidth: 0, maxHeight: "100%" }}>
      <div style={{ ...row, padding: "10px 12px 6px" }}>
        {status && <Dot s={status} />}
        <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>{title}</h2>
        <CounterLabel>{items.length}</CounterLabel>
      </div>
      <div className="kou-scroll" style={{ display: "flex", flexDirection: "column", gap: 8, padding: 8, overflowY: "auto", minHeight: 0 }}>
        {shown.map(render)}
        {!items.length && <Text size="small" style={{ ...muted, padding: "4px 4px 8px" }}>Nothing here</Text>}
        {items.length > shown.length && <Button size="small" variant="invisible" onClick={() => setAll(true)}>show all {items.length}</Button>}
      </div>
    </section>
  );
}

// fill: the lanes take the height they are given and each scrolls on its own, like a project board.
const Lanes = ({ n, fill, children }) => (
  <div className="kou-scroll" style={{ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(200px, 1fr))`, gap: 12, alignItems: "start", overflowX: "auto",
    ...(fill ? { height: "100%", gridTemplateRows: "minmax(0, 1fr)" } : {}) }}>{children}</div>
);

// Child cards by beads status; recently closed first in Closed.
function byStatus(cards) {
  const out = Object.fromEntries(STATUSES.map((s) => [s, []]));
  for (const c of cards) out[statusOf(c)].push(c);
  out.closed.sort((a, b) => (b.updated || "").localeCompare(a.updated || ""));
  return out;
}

const SHOW = { open: (e) => statusOf(e) !== "closed", closed: (e) => statusOf(e) === "closed", all: () => true };

function Progress({ e }) {
  const total = e.total ?? (e.children || []).length, done = e.done ?? 0;
  return (
    <div style={{ ...row, width: 200 }}>
      <div style={{ flex: 1 }}><ProgressBar progress={total ? Math.round((done / total) * 100) : 0} barSize="small" bg="success.emphasis" aria-label={`${done} of ${total} children closed`} /></div>
      <Text size="small" style={muted}>{done}/{total}</Text>
    </div>
  );
}

const MODES = ["board", "tree", "next", "agents"];
const SHOWS = [["open", "Show open"], ["closed", "Show closed"], ["all", "Show all"]];

export default function Board({ p }) {
  const viewKey = "view:" + p.path, showKey = "show:" + p.path, openKey = "open:" + p.path;
  const [view, setViewRaw] = useState(() => store.get(viewKey, "lanes"));
  const [show, setShowRaw] = useState(() => store.get(showKey, "open"));
  const [expanded, setExpanded] = useState(() => store.get(openKey, []));
  const [query, setQuery] = useState("");
  // The issue dialog keeps where it has been, so a visit to a parent or child can be stepped back from.
  const [trail, setTrail] = useState([]);
  const detail = trail[trail.length - 1] || null;
  const setDetail = (id) => setTrail(id ? [id] : []);
  const visit = (id) => setTrail((t) => (t[t.length - 1] === id ? t : [...t, id]));
  const modeKey = "mode:" + p.path;
  const [mode, setModeRaw] = useState(() => (MODES.includes(store.get(modeKey, "board")) ? store.get(modeKey, "board") : "board"));
  const setMode = (m) => fluid(() => { setModeRaw(m); store.set(modeKey, m); });
  const epics = p.epics || [];
  const grouped = view === "grouped";
  const showing = SHOW[show] ? show : "open";
  const setView = (v) => fluid(() => { setViewRaw(v); store.set(viewKey, v); });
  const setShow = (v) => { if (v) fluid(() => { setShowRaw(v); store.set(showKey, v); }); };
  const toggle = (id) => setExpanded((cur) => {
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    store.set(openKey, next);
    return next;
  });

  const { shownEpics, cards } = useMemo(() => {
    const q = query.toLowerCase();
    const match = (x) => !q || `${x.id} ${x.title}`.toLowerCase().includes(q);
    const epicIds = new Set(epics.map((e) => e.id));
    return {
      shownEpics: epics.filter(SHOW[showing]),
      cards: (p.cards || []).filter((c) => !epicIds.has(c.id) && match(c)),
    };
  }, [p, epics, showing, query]);

  const asks = p.asks || [];
  if (p.beads === false) {
    return <div style={{ padding: 16 }}><Banner title="No beads tracker" variant="info" description={<>No beads tracker here — run <code>koujou init</code> in {p.path} to start one.</>} /></div>;
  }
  const q = query.toLowerCase();
  // An epic is being worked on when it or one of its tasks is in progress or has an agent live on it.
  const busy = new Set((p.cards || []).filter((c) => (c.agents || []).length || statusOf(c) === "in_progress").map((c) => c.epic));
  const epicLive = (e) => (e.agents || []).length > 0 || statusOf(e) === "in_progress" || busy.has(e.id);
  const epicCard = (e) => <EpicCard key={"e:" + e.id} e={e} expanded={expanded.includes(e.id)} toggle={() => toggle(e.id)} open={setDetail} live={epicLive(e)} />;
  const card = (showEpic) => (c) => <IssueCard key={c.id} c={c} showEpic={typeof showEpic === "function" ? showEpic(c) : showEpic} open={setDetail} />;
  const statusLanes = (list, key, showEpic) => {
    const by = byStatus(list);
    return STATUSES.map((s) => <Column key={`${p.path}:${key}:${s}`} title={STATUS_TITLES[s]} status={s} items={by[s]} render={card(showEpic)} />);
  };
  // An epic can sit inside another epic; a task goes under its nearest shown epic, so a parent epic's section also
  // holds its sub-epics' tasks. Tasks with no epic at all go under Unknown tasks.
  const up = new Map();
  for (const e of epics) for (const k of e.children || []) up.set(k.id, e.id);
  const shownIds = new Set(shownEpics.map((e) => e.id));
  const home = (c) => {
    for (let id = c.epic, seen = 0; id && seen < 50; id = up.get(id), seen++) if (shownIds.has(id)) return id;
    return null;
  };
  const loose = cards.filter((c) => !c.epic);
  const hasLoose = (p.cards || []).some((c) => !c.epic);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 16, flex: 1, minHeight: 0 }}>
      <div style={{ ...row, gap: 16, flexWrap: "wrap", flexShrink: 0 }}>
        <SegmentedControl aria-label="View" size="small" onChange={(n) => setMode(MODES[n])}>
          <SegmentedControl.Button selected={mode === "board"} leadingVisual={ProjectIcon}>Board</SegmentedControl.Button>
          <SegmentedControl.Button selected={mode === "tree"} leadingVisual={WorkflowIcon}>Tree</SegmentedControl.Button>
          <SegmentedControl.Button selected={mode === "next"} leadingVisual={ListOrderedIcon}>Next</SegmentedControl.Button>
          <SegmentedControl.Button selected={mode === "agents"} leadingVisual={CpuIcon} count={p.stats?.agents || undefined}>Agents</SegmentedControl.Button>
        </SegmentedControl>
        {mode === "board" && (
          <SegmentedControl aria-label="Which epics" size="small" onChange={(n) => setShow(SHOWS[n][0])}>
            {SHOWS.map(([v, label]) => <SegmentedControl.Button key={v} selected={showing === v}>{label}</SegmentedControl.Button>)}
          </SegmentedControl>
        )}
        {mode === "board" && (
          <div style={row}>
            <span id="group-by-epic" style={{ fontSize: 14 }}>Group by epic</span>
            <ToggleSwitch size="small" aria-labelledby="group-by-epic" checked={grouped} onClick={() => setView(grouped ? "lanes" : "grouped")} />
          </div>
        )}
        <TextInput leadingVisual={SearchIcon} placeholder="Filter" aria-label="Filter by id or title" value={query} onChange={(e) => setQuery(e.target.value)} />
        {epics.filter((e) => e.status === "in_progress").map((e) => (
          <div key={e.id} style={{ ...row, gap: 4 }}>
            <span>▶ <Id>{e.id}</Id></span><Budget b={e.budget} /><Agents list={e.agents} />
          </div>
        ))}
      </div>
      {asks.length > 0 && (
        <Banner title={`Waiting on you (${asks.length})`} variant="warning"
          description={asks.map((a, i) => <span key={a.id}>{i ? " · " : ""}<Id>{a.id}</Id> {a.title} <i>({a.why})</i></span>)} />
      )}
      {p.error && <Banner title="Could not read beads" variant="critical" description={p.error} />}
      {mode === "agents" ? (
        <main className="kou-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <Agents_ p={p} query={query} open={setDetail} />
        </main>
      ) : mode === "next" ? (
        <main className="kou-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <Next p={p} query={query} open={setDetail} />
        </main>
      ) : mode === "tree" ? (
        <main className="kou-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <Tree p={p} show={showing} setShow={setShow} query={query} open={setDetail} />
        </main>
      ) : grouped ? (
        <main className="kou-scroll" style={{ display: "flex", flexDirection: "column", gap: 32, flex: 1, minHeight: 0, overflowY: "auto" }}>
          {shownEpics.map((e) => (
            <div key={e.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ ...row, gap: 12, flexWrap: "wrap" }}>
                {epicLive(e) && <Working />}
                <Heading as="h3" style={{ fontSize: 16, cursor: "pointer" }} onClick={() => setDetail(e.id)}><Id>{e.id}</Id> {e.title}</Heading>
                <Label variant={STATUS_LABEL[statusOf(e)]}>{STATUS_TITLES[statusOf(e)]}</Label>
                <Progress e={e} />
              </div>
              <Lanes n={STATUSES.length}>{statusLanes(cards.filter((c) => home(c) === e.id), e.id, (c) => c.epic !== e.id)}</Lanes>
            </div>
          ))}
          {hasLoose && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ ...row, gap: 12 }}><Heading as="h3" style={{ fontSize: 16 }}>Unknown tasks</Heading><Text size="small" style={muted}>tasks not in any epic</Text></div>
              <Lanes n={STATUSES.length}>{statusLanes(loose, "", false)}</Lanes>
            </div>
          )}
        </main>
      ) : (
        <main style={{ flex: 1, minHeight: 0 }}>
          <Lanes n={STATUSES.length + 1} fill>
            <Column key={`${p.path}:epics`} title="Epics" items={shownEpics.filter((e) => !q || `${e.id} ${e.title}`.toLowerCase().includes(q))} render={epicCard} />
            {statusLanes(cards, "lanes", true)}
          </Lanes>
        </main>
      )}
      {detail && <Issue path={p.path} id={detail} card={(p.cards || []).find((c) => c.id === detail)} node={(p.nodes || []).find((n) => n.id === detail)}
        statusFor={(x) => { const n = (p.nodes || []).find((y) => y.id === x); return n ? statusOf(n) : null; }}
        open={visit} onBack={trail.length > 1 ? () => setTrail((t) => t.slice(0, -1)) : null} onClose={() => setDetail(null)} />}
    </div>
  );
}
