import { useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, LinearProgress, List, ListItem, ListItemIcon, ListItemText,
  FormControlLabel, Paper, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import { statusColor } from "./theme.js";
import { Agents, Budget, STATUSES, STATUS_TITLES, statusOf, store } from "./util.jsx";

const LIMIT = 40;

const Dot = ({ s }) => <Box component="span" title={STATUS_TITLES[s]} sx={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", bgcolor: statusColor(s), flexShrink: 0 }} />;
const Id = ({ children }) => <Typography component="span" variant="caption" color="text.secondary" sx={{ fontFamily: "monospace" }}>{children}</Typography>;

function Head({ id, type, priority }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <Id>{id}</Id>
      {type}
      <Box sx={{ flex: 1 }} />
      <Typography variant="caption" color="text.secondary">P{priority ?? "?"}</Typography>
    </Stack>
  );
}

function IssueCard({ c, showEpic }) {
  const held = c.held || [], tags = c.tags || [], agents = c.agents || [];
  const sub = held.length || tags.length || agents.length || c.stage || (c.epic && showEpic);
  return (
    <Card variant="outlined" sx={held.length ? { borderColor: "warning.main" } : undefined}>
      <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
        <Head id={c.id} priority={c.priority} type={c.type && c.type !== "task" && <Chip size="small" label={c.type} />} />
        <Typography variant="body2" sx={{ mt: 0.5 }}>{c.title}</Typography>
        {sub ? (
          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", mt: 1 }}>
            <Agents list={agents} />
            {c.stage && <Chip size="small" color="primary" variant="outlined" label={c.stage} />}
            {held.map((h) => <Chip key={h} size="small" color="warning" label={h} />)}
            {tags.map((t) => <Chip key={t} size="small" variant="outlined" label={t} />)}
            {c.epic && showEpic && <Chip size="small" variant="outlined" label={c.epic} />}
          </Stack>
        ) : null}
      </CardContent>
    </Card>
  );
}

function EpicCard({ e, open, toggle }) {
  const children = e.children || [];
  const total = e.total ?? children.length;
  const done = e.done ?? children.filter((c) => c.status === "closed").length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <Card variant="outlined">
      <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
        <Head id={e.id} priority={e.priority} type={<Chip size="small" color="secondary" label="epic" />} />
        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: "bold" }}>{e.title}</Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 1 }}>
          <LinearProgress variant="determinate" value={pct} sx={{ flex: 1 }} aria-label={`${done} of ${total} children closed`} />
          <Typography variant="caption" color="text.secondary">{done}/{total}</Typography>
        </Stack>
        {(e.budget || (e.agents || []).length > 0) && (
          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", mt: 1 }}><Budget b={e.budget} /><Agents list={e.agents} /></Stack>
        )}
        {children.length > 0 && (
          <Button size="small" sx={{ mt: 0.5 }} aria-expanded={open} onClick={toggle}>{open ? "▾ hide" : "▸ show"} {children.length} {children.length === 1 ? "child" : "children"}</Button>
        )}
        {open && (
          <List dense disablePadding>
            {children.map((c) => (
              <ListItem key={c.id} disableGutters title={STATUS_TITLES[statusOf(c)]}>
                <ListItemIcon sx={{ minWidth: 20 }}><Dot s={statusOf(c)} /></ListItemIcon>
                <ListItemText primary={<><Id>{c.id}</Id> {c.title}</>} />
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
}

// One lane: a heading (status dot or none), a count and its cards, the first LIMIT unless asked for all.
function Column({ title, status, items, render }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <Paper variant="outlined" component="section" sx={{ p: 1, display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 0.5 }}>
        {status && <Dot s={status} />}
        <Typography variant="subtitle2" component="h2">{title}</Typography>
        <Chip size="small" label={items.length} />
      </Stack>
      {shown.map(render)}
      {items.length > shown.length && <Button size="small" onClick={() => setAll(true)}>show all {items.length}</Button>}
    </Paper>
  );
}

const Lanes = ({ n, children }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(180px, 1fr))`, gap: 1, alignItems: "start", overflowX: "auto" }}>{children}</Box>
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
    <Stack direction="row" spacing={1} sx={{ alignItems: "center", width: 200 }}>
      <LinearProgress variant="determinate" value={total ? Math.round((done / total) * 100) : 0} sx={{ flex: 1 }} aria-label={`${done} of ${total} children closed`} />
      <Typography variant="caption" color="text.secondary">{done}/{total}</Typography>
    </Stack>
  );
}

export default function Board({ p }) {
  const viewKey = "view:" + p.path, showKey = "show:" + p.path, openKey = "open:" + p.path;
  const [view, setViewRaw] = useState(() => store.get(viewKey, "lanes"));
  const [show, setShowRaw] = useState(() => store.get(showKey, "open"));
  const [expanded, setExpanded] = useState(() => store.get(openKey, []));
  const [query, setQuery] = useState("");
  const epics = p.epics || [];
  const grouped = view === "grouped";
  const showing = SHOW[show] ? show : "open";
  const setView = (v) => { setViewRaw(v); store.set(viewKey, v); };
  const setShow = (v) => { if (v) { setShowRaw(v); store.set(showKey, v); } };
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
    return <Box sx={{ p: 2 }}><Alert severity="info">No beads tracker here — run <code>koujou init</code> in {p.path} to start one.</Alert></Box>;
  }
  const q = query.toLowerCase();
  const epicCard = (e) => <EpicCard key={"e:" + e.id} e={e} open={expanded.includes(e.id)} toggle={() => toggle(e.id)} />;
  const card = (showEpic) => (c) => <IssueCard key={c.id} c={c} showEpic={typeof showEpic === "function" ? showEpic(c) : showEpic} />;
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
    <Stack spacing={2} sx={{ p: 2, flex: 1 }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <ToggleButtonGroup size="small" exclusive value={showing} onChange={(_, v) => setShow(v)} aria-label="Which epics">
          <ToggleButton value="open">Show open</ToggleButton>
          <ToggleButton value="closed">Show closed</ToggleButton>
          <ToggleButton value="all">Show all</ToggleButton>
        </ToggleButtonGroup>
        <FormControlLabel control={<Switch checked={grouped} onChange={(e) => setView(e.target.checked ? "grouped" : "lanes")} />} label="Group by epic" />
        <TextField size="small" placeholder="filter cards" value={query} onChange={(e) => setQuery(e.target.value)} />
        {epics.filter((e) => e.status === "in_progress").map((e) => (
          <Stack key={e.id} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
            <Typography variant="body2">▶ <Id>{e.id}</Id></Typography><Budget b={e.budget} /><Agents list={e.agents} />
          </Stack>
        ))}
      </Stack>
      {asks.length > 0 && (
        <Alert severity="warning">
          <b>Waiting on you ({asks.length})</b>{" "}
          {asks.map((a, i) => <span key={a.id}>{i ? " · " : ""}<Id>{a.id}</Id> {a.title} <i>({a.why})</i></span>)}
        </Alert>
      )}
      {p.error && <Alert severity="error">{p.error}</Alert>}
      {grouped ? (
        <Stack component="main" spacing={3}>
          {shownEpics.map((e) => (
            <Stack key={e.id} spacing={1}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="h6" component="h3"><Id>{e.id}</Id> {e.title}</Typography>
                <Chip size="small" label={STATUS_TITLES[statusOf(e)]} />
                <Progress e={e} />
              </Stack>
              <Lanes n={STATUSES.length}>{statusLanes(cards.filter((c) => home(c) === e.id), e.id, (c) => c.epic !== e.id)}</Lanes>
            </Stack>
          ))}
          {hasLoose && (
            <Stack spacing={1}>
              <Typography variant="h6" component="h3">Unknown tasks</Typography>
              <Typography variant="caption" color="text.secondary">tasks not in any epic</Typography>
              <Lanes n={STATUSES.length}>{statusLanes(loose, "", false)}</Lanes>
            </Stack>
          )}
        </Stack>
      ) : (
        <Box component="main">
          <Lanes n={STATUSES.length + 1}>
            <Column key={`${p.path}:epics`} title="Epics" items={shownEpics.filter((e) => !q || `${e.id} ${e.title}`.toLowerCase().includes(q))} render={epicCard} />
            {statusLanes(cards, "lanes", true)}
          </Lanes>
        </Box>
      )}
    </Stack>
  );
}
