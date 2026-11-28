import { useState } from "react";
import { Alert, Anchor, Badge, Box, Button, Code, Container, Group, Paper, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { Budget, Loading, ago, post, projectHref, tilde } from "./util.jsx";

function Stats({ p }) {
  if (p.error) return <Text size="sm" c="red">{p.error}</Text>;
  if (p.beads === false) return <Text size="sm" c="dimmed">no beads tracker here — run <Code>koujou init</Code></Text>;
  const s = p.stats;
  if (!s) return null;
  const waiting = s.waiting ?? (p.asks || []).length;
  const live = (p.epics || []).filter((e) => e.status === "in_progress" && e.budget);
  return (
    <Group gap="xs" mt={4}>
      <Text size="sm" c="dimmed">open {s.open ?? 0} · in progress {s.in_progress ?? 0} · blocked {s.blocked ?? 0} · closed {s.closed ?? 0}</Text>
      {waiting > 0 && <Badge color="orange">{`${waiting} waiting on you`}</Badge>}
      {s.agents > 0 && <Badge color="green" variant="outline">{`${s.agents} agent${s.agents === 1 ? "" : "s"} live`}</Badge>}
      {live.map((e) => <Budget key={e.id} b={e.budget} />)}
      {s.updated && <Text size="sm" c="dimmed">{ago(s.updated)}</Text>}
    </Group>
  );
}

function Row({ p, home, onRemoved, last }) {
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState("");
  const remove = async () => {
    const r = await post("/api/projects/remove", { path: p.path });
    if (r.error) return setErr(r.error);
    setAsking(false);
    onRemoved();
  };
  return (
    <Group wrap="nowrap" px="md" py="sm" style={last ? undefined : { borderBottom: "1px solid var(--mantine-color-default-border)" }}>
      <UnstyledButton component="a" href={projectHref(p.path)} style={{ flex: 1, minWidth: 0 }}>
        <Text span fw={700} mr="xs">{p.name}</Text>
        <Text span size="sm" c="dimmed">{tilde(p.path, home)}</Text>
        <Stats p={p} />
        {err && <Text size="sm" c="red">{err}</Text>}
      </UnstyledButton>
      {asking ? (
        <Group gap="xs" wrap="nowrap">
          <Text size="sm">Remove from board?</Text>
          <Button size="xs" color="red" onClick={remove}>Confirm</Button>
          <Button size="xs" variant="default" onClick={() => setAsking(false)}>Cancel</Button>
        </Group>
      ) : <Button size="xs" variant="subtle" color="gray" onClick={() => setAsking(true)}>Remove</Button>}
    </Group>
  );
}

export default function Home({ projects, home, loaded, onAdd, refresh }) {
  const [q, setQ] = useState("");
  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const needle = q.trim().toLowerCase();
  const shown = needle ? sorted.filter((p) => `${p.name}\n${p.path}\n${tilde(p.path, home)}`.toLowerCase().includes(needle)) : sorted;
  return (
    <Container size="md" py="md" w="100%" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Group gap="xs" mb="md" wrap="nowrap">
        <TextInput style={{ flex: 1 }} placeholder="Filter" aria-label="Filter projects" value={q} onChange={(e) => setQ(e.currentTarget.value)} />
        <Button onClick={onAdd}>Add</Button>
      </Group>
      {!loaded ? <Loading /> : !projects.length ? (
        <Alert color="blue">No projects on the board yet. Press <b>Add</b> to add a folder.</Alert>
      ) : (
        <Stack>
          {shown.length > 0 && (
            <Paper withBorder>
              {shown.map((p, i) => <Row key={p.path} p={p} home={home} onRemoved={refresh} last={i === shown.length - 1} />)}
            </Paper>
          )}
          {!shown.length && <Alert color="blue">No project matches “{q}”.</Alert>}
        </Stack>
      )}
    </Container>
  );
}
