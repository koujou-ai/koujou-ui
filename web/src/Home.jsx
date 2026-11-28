import { useState } from "react";
import { Alert, Box, Button, Chip, Container, List, ListItem, ListItemButton, ListItemText, Paper, Stack, TextField, Typography } from "@mui/material";
import { Budget, Loading, ago, post, projectHref, tilde } from "./util.jsx";

function Stats({ p }) {
  if (p.error) return <Typography variant="body2" color="error">{p.error}</Typography>;
  if (p.beads === false) return <Typography variant="body2" color="text.secondary">no beads tracker here — run <code>koujou init</code></Typography>;
  const s = p.stats;
  if (!s) return null;
  const waiting = s.waiting ?? (p.asks || []).length;
  const live = (p.epics || []).filter((e) => e.status === "in_progress" && e.budget);
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", mt: 0.5 }}>
      <Typography variant="body2" color="text.secondary">
        open {s.open ?? 0} · in progress {s.in_progress ?? 0} · blocked {s.blocked ?? 0} · closed {s.closed ?? 0}
      </Typography>
      {waiting > 0 && <Chip size="small" color="warning" label={`${waiting} waiting on you`} />}
      {s.agents > 0 && <Chip size="small" color="success" variant="outlined" label={`${s.agents} agent${s.agents === 1 ? "" : "s"} live`} />}
      {live.map((e) => <Budget key={e.id} b={e.budget} />)}
      {s.updated && <Typography variant="body2" color="text.secondary">{ago(s.updated)}</Typography>}
    </Stack>
  );
}

function Row({ p, home, onRemoved, divider }) {
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState("");
  const remove = async () => {
    const r = await post("/api/projects/remove", { path: p.path });
    if (r.error) return setErr(r.error);
    setAsking(false);
    onRemoved();
  };
  const action = asking ? (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <Typography variant="body2">Remove from board?</Typography>
      <Button size="small" color="error" variant="contained" onClick={remove}>Confirm</Button>
      <Button size="small" onClick={() => setAsking(false)}>Cancel</Button>
    </Stack>
  ) : <Button size="small" color="inherit" onClick={() => setAsking(true)}>Remove</Button>;
  return (
    <ListItem disablePadding divider={divider}>
      <ListItemButton component="a" href={projectHref(p.path)}>
        <ListItemText
          primary={<><Typography component="span" sx={{ fontWeight: "bold", mr: 1 }}>{p.name}</Typography>
            <Typography component="span" variant="body2" color="text.secondary">{tilde(p.path, home)}</Typography></>}
          secondary={<><Stats p={p} />{err && <Typography variant="body2" color="error">{err}</Typography>}</>}
          slotProps={{ secondary: { component: "div" } }}
        />
      </ListItemButton>
      <Box sx={{ px: 2, flexShrink: 0 }}>{action}</Box>
    </ListItem>
  );
}

export default function Home({ projects, home, loaded, onAdd, refresh }) {
  const [q, setQ] = useState("");
  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const needle = q.trim().toLowerCase();
  const shown = needle ? sorted.filter((p) => `${p.name}\n${p.path}\n${tilde(p.path, home)}`.toLowerCase().includes(needle)) : sorted;
  return (
    <Container maxWidth="md" sx={{ py: 2, flex: 1, display: "flex", flexDirection: "column" }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <TextField size="small" fullWidth placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)}
          slotProps={{ htmlInput: { "aria-label": "Filter projects" } }} />
        <Button variant="contained" onClick={onAdd}>Add</Button>
      </Stack>
      {!loaded ? <Loading /> : !projects.length ? (
        <Alert severity="info">No projects on the board yet. Press <b>Add</b> to add a folder.</Alert>
      ) : (
        <Box>
          {shown.length > 0 && (
            <Paper variant="outlined">
              <List disablePadding>
                {shown.map((p, i) => <Row key={p.path} p={p} home={home} onRemoved={refresh} divider={i < shown.length - 1} />)}
              </List>
            </Paper>
          )}
          {!shown.length && <Alert severity="info">No project matches “{q}”.</Alert>}
        </Box>
      )}
    </Container>
  );
}
