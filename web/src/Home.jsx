import { useState } from "react";
import { ActionList, Banner, Button, ConfirmationDialog, Label, Text, TextInput } from "@primer/react";
import { CpuIcon, PlusIcon, RepoIcon, SearchIcon, TrashIcon } from "@primer/octicons-react";
import Mascot from "./Mascot.jsx";
import { Budget, Loading, ago, post, projectHref, tilde } from "./util.jsx";

const muted = { color: "var(--fgColor-muted)" };

function Stats({ p }) {
  if (p.error) return <Text size="small" style={{ color: "var(--fgColor-danger)" }}>{p.error}</Text>;
  if (p.beads === false) return <Text size="small" style={muted}>no beads tracker here — run <code>koujou init</code></Text>;
  const s = p.stats;
  if (!s) return null;
  const waiting = s.waiting ?? (p.asks || []).length;
  const live = (p.epics || []).filter((e) => e.status === "in_progress" && e.budget);
  const agents = s.agents || 0;
  return (
    <span style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
      <Text size="small" style={muted}>open {s.open ?? 0} · in progress {s.in_progress ?? 0} · blocked {s.blocked ?? 0} · closed {s.closed ?? 0}</Text>
      <Label variant={agents ? "success" : "secondary"}>
        <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><CpuIcon size={12} />{agents} agent{agents === 1 ? "" : "s"} working</span>
      </Label>
      {waiting > 0 && <Label variant="attention">{`${waiting} waiting on you`}</Label>}
      {live.map((e) => <Budget key={e.id} b={e.budget} />)}
      {s.updated && <Text size="small" style={muted}>updated {ago(s.updated)}</Text>}
    </span>
  );
}

export default function Home({ projects, home, loaded, onAdd, refresh }) {
  const [q, setQ] = useState("");
  const [removing, setRemoving] = useState(null);
  const [err, setErr] = useState("");
  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const needle = q.trim().toLowerCase();
  const shown = needle ? sorted.filter((p) => `${p.name}\n${p.path}\n${tilde(p.path, home)}`.toLowerCase().includes(needle)) : sorted;
  const remove = async (gesture) => {
    const p = removing;
    setRemoving(null);
    if (gesture !== "confirm") return;
    const r = await post("/api/projects/remove", { path: p.path });
    if (r.error) setErr(r.error); else { setErr(""); refresh(); }
  };
  return (
    <div style={{ flex: 1, width: "100%", maxWidth: 960, margin: "0 auto", padding: "0 16px 16px", display: "flex", flexDirection: "column" }}>
      <Mascot />
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <TextInput block leadingVisual={SearchIcon} placeholder="Filter" aria-label="Filter projects" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="primary" leadingVisual={PlusIcon} onClick={onAdd}>Add</Button>
      </div>
      {err && <div style={{ marginBottom: 8 }}><Banner title="Could not remove" variant="critical" description={err} /></div>}
      {!loaded ? <Loading /> : !projects.length ? (
        <Banner title="No projects" variant="info" description={<>No projects on the board yet. Press <b>Add</b> to add a folder.</>} />
      ) : shown.length ? (
        <div style={{ border: "1px solid var(--borderColor-default)", borderRadius: 6 }}>
          <ActionList showDividers>
            {shown.map((p) => (
              <ActionList.LinkItem key={p.path} href={projectHref(p.path)}>
                <ActionList.LeadingVisual><RepoIcon /></ActionList.LeadingVisual>
                <span style={{ fontWeight: 600, color: "var(--fgColor-accent)", marginRight: 8 }}>{p.name}</span>
                <Text size="small" style={muted}>{tilde(p.path, home)}</Text>
                <ActionList.Description variant="block"><Stats p={p} /></ActionList.Description>
                <ActionList.TrailingAction label={`Remove ${p.name} from the board`} icon={TrashIcon}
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
  );
}
