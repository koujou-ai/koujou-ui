import { useState } from "react";
import { ActionList, Banner, Button, ConfirmationDialog, Heading, Label, ProgressBar, Text, TextInput } from "@primer/react";
import { CpuIcon, PlusIcon, RepoIcon, SearchIcon, TrashIcon } from "@primer/octicons-react";
import Factory from "./Factory.jsx";
import { Paper } from "./Pixels.jsx";
import { statusColor } from "./theme.js";
import { Budget, Loading, STATUSES, STATUS_TITLES, Working, ago, post, projectHref, tilde } from "./util.jsx";

const BAR = { open: "success.emphasis", in_progress: "accent.emphasis", blocked: "danger.emphasis", deferred: "attention.emphasis", closed: "done.emphasis" };

const muted = { color: "var(--fgColor-muted)" };

function Stats({ p }) {
  if (p.error) return <Text size="small" style={{ color: "var(--fgColor-danger)" }}>{p.error}</Text>;
  if (p.beads === false) return <Text size="small" style={muted}>no beads tracker here — run <code>koujou init</code></Text>;
  const s = p.stats;
  if (!s) return null;
  const waiting = s.waiting ?? (p.asks || []).length;
  const live = (p.epics || []).filter((e) => e.status === "in_progress" && e.budget);
  const agents = s.agents || 0;
  const total = STATUSES.reduce((n, k) => n + (s[k] || 0), 0);
  return (
    <span style={{ display: "block", marginTop: 6 }}>
      {total > 0 && (
        <ProgressBar className="kou-bar" barSize="small" aria-label={`${s.closed || 0} of ${total} closed`}>
          {STATUSES.filter((k) => s[k]).map((k) => <ProgressBar.Item key={k} progress={(s[k] / total) * 100} bg={BAR[k]} aria-label={`${STATUS_TITLES[k]} ${s[k]}`} />)}
        </ProgressBar>
      )}
      <span style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
        {STATUSES.filter((k) => k !== "deferred" || s[k]).map((k) => (
          <Text key={k} size="small" style={{ ...muted, display: "inline-flex", gap: 4, alignItems: "center" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor(k) }} />{STATUS_TITLES[k].toLowerCase()} {s[k] ?? 0}
          </Text>
        ))}
        <Label variant={agents ? "success" : "secondary"}>
          <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><CpuIcon size={12} />{agents} agent{agents === 1 ? "" : "s"} working</span>
        </Label>
        {waiting > 0 && <Label variant="attention">{`${waiting} waiting on you`}</Label>}
        {live.map((e) => <Budget key={e.id} b={e.budget} />)}
        {s.updated && <Text size="small" style={muted}>updated {ago(s.updated)}</Text>}
      </span>
    </span>
  );
}

export default function Home({ projects, home, loaded, onAdd, refresh }) {
  const [q, setQ] = useState("");
  const [removing, setRemoving] = useState(null);
  const [err, setErr] = useState("");
  const [leaving, setLeaving] = useState("");
  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const needle = q.trim().toLowerCase();
  const shown = needle ? sorted.filter((p) => `${p.name}\n${p.path}\n${tilde(p.path, home)}`.toLowerCase().includes(needle)) : sorted;
  const remove = async (gesture) => {
    const p = removing;
    setRemoving(null);
    if (gesture !== "confirm") return;
    // The row stays, dimmed and spinning, until the board's next snapshot no longer has it.
    setLeaving(p.path);
    try {
      const r = await post("/api/projects/remove", { path: p.path });
      if (r.error) setErr(r.error); else { setErr(""); await refresh(); }
    } finally { setLeaving(""); }
  };
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <Factory />
      <Paper style={{ flex: 1 }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 960, margin: "0 auto", padding: "40px 16px 48px", display: "flex", flexDirection: "column" }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <Heading as="h1" style={{ fontSize: 28, letterSpacing: "-0.02em" }}>Koujou board</Heading>
        <Text style={{ ...muted, display: "block", marginTop: 4 }}>Every beads project on this machine, live.</Text>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <TextInput block size="large" leadingVisual={SearchIcon} placeholder="Filter" aria-label="Filter projects" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="primary" size="large" leadingVisual={PlusIcon} onClick={onAdd}>Add</Button>
      </div>
      {err && <div style={{ marginBottom: 8 }}><Banner title="Could not remove" variant="critical" description={err} /></div>}
      {!loaded ? <Loading /> : !projects.length ? (
        <Banner title="No projects" variant="info" description={<>No projects on the board yet. Press <b>Add</b> to add a folder.</>} />
      ) : shown.length ? (
        <div className="kou-in" style={{ border: "1px solid var(--borderColor-default)", borderRadius: 8, boxShadow: "var(--shadow-resting-small)", background: "var(--bgColor-default)" }}>
          <ActionList showDividers>
            {shown.map((p) => (
              <ActionList.LinkItem key={p.path} href={projectHref(p.path)} aria-busy={leaving === p.path} style={leaving === p.path ? { opacity: 0.5 } : undefined}>
                <ActionList.LeadingVisual>{p.stats?.agents > 0 || p.stats?.in_progress > 0 ? <Working label="work is in progress in this project" /> : <RepoIcon />}</ActionList.LeadingVisual>
                <span style={{ fontWeight: 600, color: "var(--fgColor-accent)", marginRight: 8 }}>{p.name}</span>
                <Text size="small" style={muted}>{tilde(p.path, home)}</Text>
                <ActionList.Description variant="block"><Stats p={p} /></ActionList.Description>
                <ActionList.TrailingAction label={`Remove ${p.name} from the board`} icon={TrashIcon} loading={leaving === p.path}
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setRemoving(p); }} />
              </ActionList.LinkItem>
            ))}
          </ActionList>
        </div>
      ) : <Banner title="No match" variant="info" description={<>No project matches “{q}”.</>} />}
      {removing && (
        <ConfirmationDialog title="Remove from board?" confirmButtonContent="Remove" confirmButtonType="danger" onClose={remove}>
          {removing.name} leaves the board. The folder and its beads are not touched.
        </ConfirmationDialog>
      )}
      </div>
      </Paper>
    </div>
  );
}
