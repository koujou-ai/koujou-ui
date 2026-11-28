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
      style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", borderRadius: 0 }}>
      <Working label={`${a.role} at work`} />
      <span style={{ width: 96, flexShrink: 0 }}><Label variant={ROLE[a.role] || "secondary"}>{a.role}</Label></span>
      <span style={mono}>{a.id}</span>
      <span style={{ flex: 1, minWidth: 0 }}>{a.title}</span>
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

// Who is working right now: one row per agent the factory has marked live (`koujou spawned --role`), with the issue it
// is on, how long it has run against its role's time box, and each run's budget. It shows what the factory recorded;
// an agent started without `koujou spawned` is not here.
export default function AgentsView({ p, query, open }) {
  const q = query.trim().toLowerCase();
  const on = [];
  for (const e of p.epics || []) for (const a of e.agents || []) on.push({ ...a, id: e.id, title: e.title, status: statusOf(e), epic: null, stage: null });
  for (const c of p.cards || []) for (const a of c.agents || []) on.push({ ...a, id: c.id, title: c.title, status: statusOf(c), epic: c.epic, stage: c.stage });
  const live = on.filter((a) => !q || `${a.id} ${a.title} ${a.role}`.toLowerCase().includes(q)).sort((x, y) => y.min - x.min);
  const runs = (p.epics || []).filter((e) => e.budget);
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
    </div>
  );
}
