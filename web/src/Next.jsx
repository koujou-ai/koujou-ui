import { CounterLabel, Label, Text } from "@primer/react";
import { STATUS_LABEL, statusColor } from "./theme.js";
import { STATUS_TITLES, Working, statusOf } from "./util.jsx";

const muted = { color: "var(--fgColor-muted)" };
const mono = { fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12, color: "var(--fgColor-muted)", whiteSpace: "nowrap" };
const TYPE_LABEL = { bug: "danger", feature: "accent" };
const PRIORITY = ["severe", "attention", "accent", "secondary", "secondary"];

function Row({ n, rank, epic, open }) {
  const st = statusOf(n);
  return (
    <div role="button" tabIndex={0} className="kou-link kou-in" onClick={() => open(n.id)} onKeyDown={(e) => { if (e.key === "Enter") open(n.id); }}
      style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 12px", borderRadius: 0 }}>
      <span style={{ width: 28, display: "inline-flex", justifyContent: "flex-end", fontVariantNumeric: "tabular-nums", fontWeight: 600, color: rank ? statusColor(st) : "var(--fgColor-muted)" }}>{n.agents > 0 || st === "in_progress" ? <Working /> : rank || "·"}</span>
      <Label variant={PRIORITY[n.priority] || "secondary"}>P{n.priority}</Label>
      <span style={mono}>{n.id}</span>
      <span style={{ flex: 1, minWidth: 0 }}>{n.title}</span>
      {n.agents > 0 && <Label variant="success">{`${n.agents} agent${n.agents === 1 ? "" : "s"}`}</Label>}
      {n.waits?.length > 0 && <Label variant="attention">{`waits on ${n.waits.join(", ")}`}</Label>}
      {epic && <Label variant="done">{epic}</Label>}
      {n.type !== "task" && <Label variant={TYPE_LABEL[n.type] || "secondary"}>{n.type}</Label>}
    </div>
  );
}

function Group({ title, hint, status, list, ranked, parentOf, open }) {
  return (
    <section style={{ border: "1px solid var(--borderColor-default)", borderRadius: 8, background: "var(--bgColor-default)", boxShadow: "var(--shadow-resting-small)", overflow: "hidden" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 12px", background: "var(--bgColor-muted)", borderBottom: "1px solid var(--borderColor-default)" }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: statusColor(status) }} />
        <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>{title}</h2>
        <CounterLabel>{list.length}</CounterLabel>
        <Text size="small" style={muted}>{hint}</Text>
      </div>
      {list.length ? list.map((n, i) => (
        <div key={n.id} style={{ borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}>
          <Row n={n} rank={ranked ? i + 1 : 0} epic={parentOf(n)} open={open} />
        </div>
      )) : <Text size="small" style={{ ...muted, display: "block", padding: 12 }}>Nothing here</Text>}
    </section>
  );
}

// The queue: what is being worked on, then what is ready to start in the order it will be picked (priority, then
// id, the way `bd ready` orders it), then what cannot start yet and what it waits on. Epics are not work items.
export default function Next({ p, query, open }) {
  const q = query.trim().toLowerCase();
  const nodes = (p.nodes || []).filter((n) => n.type !== "epic" && (!q || `${n.id} ${n.title}`.toLowerCase().includes(q)));
  const ids = new Set((p.nodes || []).map((n) => n.id));
  const parentOf = (n) => (ids.has(n.parent) ? n.parent : null);
  const of = (s) => nodes.filter((n) => statusOf(n) === s);
  return (
    <div style={{ maxWidth: 1100, width: "100%", margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
      <Group title="Now" hint="being worked on" status="in_progress" list={of("in_progress")} parentOf={parentOf} open={open} />
      <Group title="Up next" hint="ready to start, in the order it will be picked" status="open" list={of("open")} ranked parentOf={parentOf} open={open} />
      <Group title="Blocked" hint="cannot start until what it waits on is closed" status="blocked" list={of("blocked")} parentOf={parentOf} open={open} />
      {of("deferred").length > 0 && <Group title="Deferred" hint="put off" status="deferred" list={of("deferred")} parentOf={parentOf} open={open} />}
    </div>
  );
}
