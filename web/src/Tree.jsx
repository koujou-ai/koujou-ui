import { useMemo, useState } from "react";
import { Button, CounterLabel, Label, SegmentedControl, TreeView } from "@primer/react";
import { BlockedIcon, BugIcon, ClockIcon, FoldIcon, IssueClosedIcon, IssueOpenedIcon, MilestoneIcon, RepoIcon, SyncIcon, UnfoldIcon } from "@primer/octicons-react";
import { STATUS_LABEL, statusColor } from "./theme.js";
import { STATUS_TITLES, Working, statusOf, store } from "./util.jsx";

const STATUS_ICON = { open: IssueOpenedIcon, in_progress: SyncIcon, blocked: BlockedIcon, deferred: ClockIcon, closed: IssueClosedIcon };
const mono = { fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12, color: "var(--fgColor-muted)", marginRight: 8 };
const TYPE_LABEL = { epic: "done", bug: "danger", feature: "accent" };

function icon(n) {
  const I = n.type === "epic" ? MilestoneIcon : n.type === "bug" ? BugIcon : STATUS_ICON[statusOf(n)] || IssueOpenedIcon;
  return <span style={{ color: statusColor(statusOf(n)), display: "inline-flex" }}><I /></span>;
}

// The beads view: every issue as a tree by parent, collapsed until opened. A row says what the issue is (epic, task,
// bug…), its status and what it still waits on; clicking it opens the details, the chevron opens its children.
const SHOWS = [["open", "Open"], ["closed", "Closed"], ["all", "All"]];

export default function Tree({ p, show, setShow, query, open }) {
  const key = "tree:" + p.path;
  const [openIds, setOpenIds] = useState(() => new Set(store.get(key, [])));
  const nodes = p.nodes || [];
  const { roots, kids, seen, busy } = useMemo(() => {
    const kids = new Map(), ids = new Set(nodes.map((n) => n.id));
    for (const n of nodes) {
      const up = ids.has(n.parent) ? n.parent : "";
      if (!kids.has(up)) kids.set(up, []);
      kids.get(up).push(n);
    }
    // A node shows when it passes the Show filter and the text filter, or something beneath it does.
    const q = query.trim().toLowerCase();
    const pass = (n) => (show === "all" || (show === "closed") === (statusOf(n) === "closed")) && (!q || `${n.id} ${n.title}`.toLowerCase().includes(q));
    const seen = new Set();
    const walk = (n, depth = 0) => {
      let any = pass(n);
      if (depth < 60) for (const c of kids.get(n.id) || []) any = walk(c, depth + 1) || any;
      if (any) seen.add(n.id);
      return any;
    };
    for (const n of kids.get("") || []) walk(n);
    // Being worked on: the issue, or something beneath it, is in progress or has an agent live on it, so a collapsed
    // row still shows it.
    const busy = new Set();
    const mark = (n, depth = 0) => {
      let any = n.agents > 0 || statusOf(n) === "in_progress";
      if (depth < 60) for (const c of kids.get(n.id) || []) any = mark(c, depth + 1) || any;
      if (any) busy.add(n.id);
      return any;
    };
    for (const n of kids.get("") || []) mark(n);
    return { roots: (kids.get("") || []), kids, seen, busy };
  }, [nodes, show, query]);

  const set = (next) => { setOpenIds(next); store.set(key, [...next]); };
  const toggle = (id, on) => { const next = new Set(openIds); if (on) next.add(id); else next.delete(id); set(next); };
  const filtering = !!query.trim();
  const parents = nodes.filter((n) => (kids.get(n.id) || []).length).map((n) => n.id);

  const item = (n, depth) => {
    const below = (kids.get(n.id) || []).filter((c) => seen.has(c.id));
    const all = kids.get(n.id) || [];
    const st = statusOf(n);
    return (
      <TreeView.Item key={n.id} id={`${p.path}:${n.id}`} expanded={below.length ? filtering || openIds.has(n.id) : undefined}
        onExpandedChange={(on) => toggle(n.id, on)} onSelect={() => open(n.id)}>
        <TreeView.LeadingVisual label={`${n.type}, ${STATUS_TITLES[st]}`}>{busy.has(n.id) ? <Working /> : icon(n)}</TreeView.LeadingVisual>
        <span style={mono}>{n.id}</span>
        <span style={{ fontWeight: n.type === "epic" ? 600 : 400 }}>{n.title}</span>
        <TreeView.TrailingVisual>
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            {n.agents > 0 && <Label variant="success">{n.agents} agent{n.agents === 1 ? "" : "s"}</Label>}
            {n.waits?.length > 0 && <Label variant="attention">{`waits on ${n.waits.join(", ")}`}</Label>}
            {all.length > 0 && <CounterLabel>{all.filter((c) => statusOf(c) === "closed").length}/{all.length}</CounterLabel>}
            <Label variant={TYPE_LABEL[n.type] || "secondary"}>{n.type}</Label>
            <Label variant={STATUS_LABEL[st]}>{STATUS_TITLES[st]}</Label>
          </span>
        </TreeView.TrailingVisual>
        {below.length > 0 && depth < 60 && <TreeView.SubTree>{below.map((c) => item(c, depth + 1))}</TreeView.SubTree>}
      </TreeView.Item>
    );
  };
  const top = roots.filter((n) => seen.has(n.id));
  return (
    <div className="kou-in" style={{ maxWidth: 1100, width: "100%", margin: "0 auto" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <SegmentedControl aria-label="Which beads" size="small" onChange={(n) => setShow(SHOWS[n][0])}>
          {SHOWS.map(([v, label]) => <SegmentedControl.Button key={v} selected={show === v}>{label}</SegmentedControl.Button>)}
        </SegmentedControl>
        <span style={{ flex: 1 }} />
        <Button size="small" variant="invisible" leadingVisual={UnfoldIcon} onClick={() => set(new Set(parents))}>Expand all</Button>
        <Button size="small" variant="invisible" leadingVisual={FoldIcon} onClick={() => set(new Set())}>Collapse all</Button>
      </div>
      <div style={{ border: "1px solid var(--borderColor-default)", borderRadius: 6, padding: 8, background: "var(--bgColor-default)" }}>
        <TreeView aria-label={`${p.name} beads`} truncate={false}>
          <TreeView.Item id={`${p.path}:root`} defaultExpanded>
            <TreeView.LeadingVisual><RepoIcon /></TreeView.LeadingVisual>
            <span style={{ fontWeight: 600 }}>{p.name}</span>
            <TreeView.TrailingVisual><CounterLabel>{top.length}</CounterLabel></TreeView.TrailingVisual>
            <TreeView.SubTree>
              {top.length ? top.map((n) => item(n, 0)) : <TreeView.Item id={`${p.path}:none`}>nothing to show with this filter</TreeView.Item>}
            </TreeView.SubTree>
          </TreeView.Item>
        </TreeView>
      </div>
    </div>
  );
}
