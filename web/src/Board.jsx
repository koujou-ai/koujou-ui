import { useMemo, useState } from "react";
import { Alert, Badge, Box, Button, Card, Code, Group, Paper, Progress as Bar, SegmentedControl, Stack, Switch, Text, TextInput, Title } from "@mantine/core";
import { STATUS_COLOR, statusColor } from "./theme.js";
import { Agents, Budget, STATUSES, STATUS_TITLES, statusOf, store } from "./util.jsx";

const LIMIT = 40;

const Dot = ({ s }) => <Box component="span" title={STATUS_TITLES[s]} style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: statusColor(s), flexShrink: 0 }} />;
const Id = ({ children }) => <Text span size="xs" c="dimmed" ff="monospace" style={{ whiteSpace: "nowrap" }}>{children}</Text>;

function Head({ id, type, priority }) {
  return (
    <Group gap="xs" wrap="nowrap">
      <Id>{id}</Id>
      {type}
      <Box style={{ flex: 1 }} />
      <Text size="xs" c="dimmed">P{priority ?? "?"}</Text>
    </Group>
  );
}

function IssueCard({ c, showEpic }) {
  const held = c.held || [], tags = c.tags || [], agents = c.agents || [];
  const sub = held.length || tags.length || agents.length || c.stage || (c.epic && showEpic);
  return (
    <Card withBorder padding="sm" style={held.length ? { borderColor: "var(--mantine-color-orange-6)" } : undefined}>
      <Head id={c.id} priority={c.priority} type={c.type && c.type !== "task" && <Badge size="sm" variant="light" color="gray">{c.type}</Badge>} />
      <Text size="sm" mt={4}>{c.title}</Text>
      {sub ? (
        <Group gap={4} mt="xs">
          <Agents list={agents} />
          {c.stage && <Badge size="sm" variant="outline">{c.stage}</Badge>}
          {held.map((h) => <Badge key={h} size="sm" color="orange">{h}</Badge>)}
          {tags.map((t) => <Badge key={t} size="sm" variant="outline" color="gray">{t}</Badge>)}
          {c.epic && showEpic && <Badge size="sm" variant="dot" color="grape">{c.epic}</Badge>}
        </Group>
      ) : null}
    </Card>
  );
}

function EpicCard({ e, open, toggle }) {
  const children = e.children || [];
  const total = e.total ?? children.length;
  const done = e.done ?? children.filter((c) => c.status === "closed").length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <Card withBorder padding="sm">
      <Head id={e.id} priority={e.priority} type={<Badge size="sm" color="grape">epic</Badge>} />
      <Text size="sm" fw={700} mt={4}>{e.title}</Text>
      <Group gap="xs" mt="xs" wrap="nowrap">
        <Bar value={pct} style={{ flex: 1 }} role="progressbar" aria-label={`${done} of ${total} children closed`} />
        <Text size="xs" c="dimmed">{done}/{total}</Text>
      </Group>
      {(e.budget || (e.agents || []).length > 0) && (
        <Group gap={4} mt="xs"><Budget b={e.budget} /><Agents list={e.agents} /></Group>
      )}
      {children.length > 0 && (
        <Button size="compact-xs" variant="subtle" mt={6} style={{ alignSelf: "flex-start" }} aria-expanded={open} onClick={toggle}>{open ? "▾ hide" : "▸ show"} {children.length} {children.length === 1 ? "child" : "children"}</Button>
      )}
      {open && (
        <Stack gap={4} mt={4}>
          {children.map((c) => (
            <Group key={c.id} gap="xs" wrap="nowrap" align="flex-start" title={STATUS_TITLES[statusOf(c)]}>
              <Box pt={4}><Dot s={statusOf(c)} /></Box>
              <Text size="sm"><Id>{c.id}</Id> {c.title}</Text>
            </Group>
          ))}
        </Stack>
      )}
    </Card>
  );
}

// One lane: a heading (status dot or none), a count and its cards, the first LIMIT unless asked for all.
function Column({ title, status, items, render }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <Paper withBorder component="section" p="xs" bg="var(--mantine-color-default-hover)" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <Group gap="xs" px={4}>
        {status && <Dot s={status} />}
        <Text component="h2" size="sm" fw={600} m={0}>{title}</Text>
        <Badge size="sm" variant="light" color="gray">{items.length}</Badge>
      </Group>
      {shown.map(render)}
      {items.length > shown.length && <Button size="xs" variant="subtle" onClick={() => setAll(true)}>show all {items.length}</Button>}
    </Paper>
  );
}

const Lanes = ({ n, children }) => (
  <Box style={{ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(180px, 1fr))`, gap: 8, alignItems: "start", overflowX: "auto" }}>{children}</Box>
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
    <Group gap="xs" w={200} wrap="nowrap">
      <Bar value={total ? Math.round((done / total) * 100) : 0} style={{ flex: 1 }} role="progressbar" aria-label={`${done} of ${total} children closed`} />
      <Text size="xs" c="dimmed">{done}/{total}</Text>
    </Group>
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
    return <Box p="md"><Alert color="blue">No beads tracker here — run <Code>koujou init</Code> in {p.path} to start one.</Alert></Box>;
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
    <Stack gap="md" p="md" style={{ flex: 1 }}>
      <Group gap="md">
        <SegmentedControl size="sm" value={showing} onChange={setShow} aria-label="Which epics"
          data={[{ value: "open", label: "Show open" }, { value: "closed", label: "Show closed" }, { value: "all", label: "Show all" }]} />
        <Switch checked={grouped} onChange={(e) => setView(e.currentTarget.checked ? "grouped" : "lanes")} label="Group by epic" />
        <TextInput size="sm" placeholder="filter cards" value={query} onChange={(e) => setQuery(e.currentTarget.value)} />
        {epics.filter((e) => e.status === "in_progress").map((e) => (
          <Group key={e.id} gap={4}>
            <Text size="sm">▶ <Id>{e.id}</Id></Text><Budget b={e.budget} /><Agents list={e.agents} />
          </Group>
        ))}
      </Group>
      {asks.length > 0 && (
        <Alert color="orange">
          <b>Waiting on you ({asks.length})</b>{" "}
          {asks.map((a, i) => <span key={a.id}>{i ? " · " : ""}<Id>{a.id}</Id> {a.title} <i>({a.why})</i></span>)}
        </Alert>
      )}
      {p.error && <Alert color="red">{p.error}</Alert>}
      {grouped ? (
        <Stack component="main" gap="xl">
          {shownEpics.map((e) => (
            <Stack key={e.id} gap="xs">
              <Group gap="sm">
                <Title order={4} component="h3"><Id>{e.id}</Id> {e.title}</Title>
                <Badge variant="light" color={STATUS_COLOR[statusOf(e)]}>{STATUS_TITLES[statusOf(e)]}</Badge>
                <Progress e={e} />
              </Group>
              <Lanes n={STATUSES.length}>{statusLanes(cards.filter((c) => home(c) === e.id), e.id, (c) => c.epic !== e.id)}</Lanes>
            </Stack>
          ))}
          {hasLoose && (
            <Stack gap="xs">
              <Group gap="sm"><Title order={4} component="h3">Unknown tasks</Title><Text size="xs" c="dimmed">tasks not in any epic</Text></Group>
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
