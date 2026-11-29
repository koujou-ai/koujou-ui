import { CounterLabel, Label, ProgressBar, Text } from "@primer/react";
import { STATUS_LABEL } from "./theme.js";
import { Budget, STATUS_TITLES, Working, statusOf } from "./util.jsx";

const muted = { color: "var(--fgColor-muted)" };
const mono = { fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12, color: "var(--fgColor-muted)", whiteSpace: "nowrap" };
const box = { border: "1px solid var(--borderColor-default)", borderRadius: 8, background: "var(--bgColor-default)", boxShadow: "var(--shadow-resting-small)", overflow: "hidden" };
const head = { display: "flex", gap: 8, alignItems: "center", padding: "10px 12px", background: "var(--bgColor-muted)", borderBottom: "1px solid var(--borderColor-default)" };
const ROLE = { builder: "accent", reviewer: "done", "epic-review": "done", validator: "success", tester: "attention", scout: "secondary", security: "severe" };

function Row({ a, open }) {
  const pct = Math.min(100, Math.round((a.min / (a.box || 60)) * 100));
  return (
    <div role="button" tabIndex={0} className="kou-link kou-in" onClick={() => open(a.id)} onKeyDown={(e) => { if (e.key === "Enter") open(a.id); }}
      style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "10px 12px", borderRadius: 0 }}>
      <Working label={`${a.role} at work`} />
      <span style={{ width: 96, flexShrink: 0 }}><Label variant={ROLE[a.role] || "secondary"}>{a.role}</Label></span>
      <span style={mono}>{a.id}</span>
      <span style={{ flex: "1 1 220px", minWidth: 0 }}>
        {a.title}
        {a.brief && <Text as="div" size="small" style={muted}>{a.brief}</Text>}
      </span>
      {a.epic && <Label variant="done">{a.epic}</Label>}
      {a.stage && <Label variant="accent">{a.stage}</Label>}
      <Label variant={STATUS_LABEL[a.status]}>{STATUS_TITLES[a.status]}</Label>
      <span style={{ width: 150, flexShrink: 0 }} title={a.since ? `since ${new Date(a.since).toLocaleTimeString()}` : undefined}>
        <ProgressBar progress={pct} barSize="small" bg={a.over ? "danger.emphasis" : "accent.emphasis"} aria-label={`${a.min} of ${a.box} minutes`} />
        <Text size="small" style={a.over ? { color: "var(--fgColor-danger)" } : muted}>{`${a.min}m of ${a.box}m${a.over ? " · over its time box" : ""}`}</Text>
      </span>
    </div>
  );
}

const OUTCOME = { done: "success", pass: "success", built: "success", reviewed: "success", validated: "success", blocked: "attention", fail: "danger" };
const took = (e) => {
  const m = Math.round((Date.parse(e.end) - Date.parse(e.start)) / 60000);
  return Number.isFinite(m) && m >= 0 ? (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}m` : `${m}m`) : "";
};

// One issue's finished agents (its `agent_log`), oldest first: role, how it ended, how long it ran, what it was for.
function Finished({ x, open }) {
  return (
    <div style={{ padding: "10px 12px" }}>
      <div role="button" tabIndex={0} className="kou-link" onClick={() => open(x.id)} onKeyDown={(e) => { if (e.key === "Enter") open(x.id); }}
        style={{ display: "flex", gap: 12, alignItems: "center", borderRadius: 0 }}>
        <span style={mono}>{x.id}</span>
        <span style={{ flex: 1, minWidth: 0 }}>{x.title}</span>
        <CounterLabel>{x.log.length}</CounterLabel>
      </div>
      {x.log.map((e, i) => (
        <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "6px 0 0 0" }}>
          <span style={{ width: 96, flexShrink: 0 }}><Label variant={ROLE[e.role] || "secondary"}>{e.role}</Label></span>
          <span style={{ width: 90, flexShrink: 0 }}><Label variant={OUTCOME[e.outcome] || "secondary"}>{e.outcome || "ended"}</Label></span>
          <span style={{ ...mono, width: 56 }} title={e.end ? `ended ${new Date(e.end).toLocaleString()}` : undefined}>{took(e)}</span>
          <Text size="small" style={{ ...muted, flex: "1 1 220px", minWidth: 0 }}>{e.brief}{e.resumed ? " (resumed)" : ""}</Text>
        </div>
      ))}
    </div>
  );
}

// Who is working right now: one row per agent the factory has marked live (`koujou spawned --role`), with the issue it
// is on, what it is for, how long it has run against its role's time box; each run's budget; and per issue the agents
// that have finished, with how each ended. It shows what the factory recorded;
// an agent started without `koujou spawned` is not here.
export default function AgentsView({ p, query, open }) {
  const q = query.trim().toLowerCase();
  const on = [];
  for (const e of p.epics || []) for (const a of e.agents || []) on.push({ ...a, id: e.id, title: e.title, status: statusOf(e), epic: null, stage: null });
  for (const c of p.cards || []) for (const a of c.agents || []) on.push({ ...a, id: c.id, title: c.title, status: statusOf(c), epic: c.epic, stage: c.stage });
  const live = on.filter((a) => !q || `${a.id} ${a.title} ${a.role}`.toLowerCase().includes(q)).sort((x, y) => y.min - x.min);
  const runs = (p.epics || []).filter((e) => e.budget);
  const done = [...(p.epics || []), ...(p.cards || [])].filter((x) => (x.log || []).length && (!q || `${x.id} ${x.title}`.toLowerCase().includes(q)))
    .sort((x, y) => String(y.log.at(-1).end).localeCompare(String(x.log.at(-1).end)));
  return (
    <div style={{ maxWidth: 1100, width: "100%", margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
      <section style={box}>
        <div style={head}>
          <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>Working now</h2>
          <CounterLabel>{live.length}</CounterLabel>
          <Text size="small" style={muted}>agents the factory has started and not yet heard back from, longest running first</Text>
        </div>
        {live.length ? live.map((a, i) => (
          <div key={`${a.id}:${a.role}:${i}`} style={{ borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}><Row a={a} open={open} /></div>
        )) : <Text size="small" style={{ ...muted, display: "block", padding: 12 }}>No agent is working on this project right now.</Text>}
      </section>
      <section style={box}>
        <div style={head}>
          <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>Runs</h2>
          <CounterLabel>{runs.length}</CounterLabel>
          <Text size="small" style={muted}>epics in progress, with agents and hours used against their budget</Text>
        </div>
        {runs.length ? runs.map((e, i) => (
          <div key={e.id} role="button" tabIndex={0} className="kou-link" onClick={() => open(e.id)} onKeyDown={(ev) => { if (ev.key === "Enter") open(e.id); }}
            style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", borderRadius: 0, borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}>
            <span style={mono}>{e.id}</span>
            <span style={{ flex: 1, minWidth: 0, fontWeight: 600 }}>{e.title}</span>
            <Text size="small" style={muted}>{e.done}/{e.total} closed</Text>
            <Budget b={e.budget} />
          </div>
        )) : <Text size="small" style={{ ...muted, display: "block", padding: 12 }}>No run in progress.</Text>}
      </section>
      <section style={box}>
        <div style={head}>
          <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>Finished</h2>
          <CounterLabel>{done.reduce((n, x) => n + x.log.length, 0)}</CounterLabel>
          <Text size="small" style={muted}>agents that have reported or whose stage was stamped, by issue, latest first</Text>
        </div>
        {done.length ? done.map((x, i) => (
          <div key={x.id} style={{ borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}><Finished x={x} open={open} /></div>
        )) : <Text size="small" style={{ ...muted, display: "block", padding: 12 }}>No agent has finished on this project yet.</Text>}
      </section>
    </div>
  );
}
