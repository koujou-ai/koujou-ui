import { useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, LinearProgress, List, ListItem, ListItemIcon, ListItemText,
  MenuItem, Paper, Stack, TextField, Typography,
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
          <Button size="small" sx={{ mt: 0.5 }} aria-expanded={open} onClick={toggle}>{open ? "▾ hide" : "▸ show"} {children.length} children</Button>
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

function Column({ status, items, showEpic, expanded, toggle }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <Paper variant="outlined" component="section" sx={{ p: 1, display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 0.5 }}>
        <Dot s={status} />
        <Typography variant="subtitle2" component="h2">{STATUS_TITLES[status]}</Typography>
        <Chip size="small" label={items.length} />
      </Stack>
      {shown.map((x) => x.epic === true
        ? <EpicCard key={"e:" + x.e.id} e={x.e} open={expanded.includes(x.e.id)} toggle={() => toggle(x.e.id)} />
        : <IssueCard key={x.id} c={x} showEpic={showEpic} />)}
      {items.length > shown.length && <Button size="small" onClick={() => setAll(true)}>show all {items.length}</Button>}
    </Paper>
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
  if (p.beads === false) {
    return <Box sx={{ p: 2 }}><Alert severity="info">No beads tracker here — run <code>koujou init</code> in {p.path} to start one.</Alert></Box>;
  }
  return (
    <Stack spacing={2} sx={{ p: 2, flex: 1 }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <TextField select size="small" label="Epic" value={epicId} onChange={(e) => setEpic(e.target.value)}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} sx={{ minWidth: 240, maxWidth: 480 }}>
          <MenuItem value="">All epics</MenuItem>
          {epics.map((e) => <MenuItem key={e.id} value={e.id}>{statusOf(e) === "in_progress" ? "▶ " : ""}{e.id} · {e.title.slice(0, 70)}</MenuItem>)}
        </TextField>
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
      <Box component="main" sx={{ display: "grid", gridTemplateColumns: `repeat(${STATUSES.length}, minmax(240px, 1fr))`, gap: 1, alignItems: "start", overflowX: "auto" }}>
        {STATUSES.map((s) => (
          <Column key={`${p.path}:${s}`} status={s} items={byStatus[s]} showEpic={!epicId} expanded={expanded} toggle={toggle} />
        ))}
      </Box>
    </Stack>
  );
}
