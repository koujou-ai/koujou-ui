import { useState } from "react";
import { Banner, Button, Dialog, IconButton, Text, TextInput } from "@primer/react";
import { TrashIcon } from "@primer/octicons-react";
import { post, tilde } from "./util.jsx";

const muted = { color: "var(--fgColor-muted)" };

// The Add dialog does what it says and nothing else: type a folder's path to add it, and see exactly what is on the
// board, each with a Remove. Nothing is searched for or suggested.
export default function AddProject({ projects, onClose, refresh, home }) {
  const [path, setPath] = useState("");
  const [err, setErr] = useState("");
  // What is in flight: "add", or the path of the project being removed. asking: the path awaiting a yes.
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState("");
  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

  // Busy until the board has caught up: the call itself is quick, the refresh that shows its result is not.
  const run = async (what, url, body, after) => {
    setBusy(what); setErr("");
    try {
      const r = await post(url, body);
      if (r.error) return setErr(r.error);
      await refresh();
      after?.();
    } finally { setBusy(""); }
  };
  const add = (e) => { e.preventDefault(); if (path.trim() && !busy) run("add", "/api/projects/add", { path: path.trim() }, () => setPath("")); };
  const remove = (p) => { setAsking(""); run(p.path, "/api/projects/remove", { path: p.path }); };
  return (
    <Dialog title="Add a project" onClose={onClose} width="large" footerButtons={[{ content: "Done", onClick: onClose }]}>
      <form style={{ display: "flex", gap: 8 }} onSubmit={add}>
        <TextInput block autoFocus placeholder="~/path/to/project" value={path} aria-label="Folder path" spellCheck={false}
          onChange={(e) => setPath(e.target.value)} />
        <Button type="submit" variant="primary" loading={busy === "add"} disabled={!!busy && busy !== "add"}>Add</Button>
      </form>
      {err && <div style={{ marginTop: 8 }}><Banner title="That did not work" variant="critical" description={err} /></div>}

      <div style={{ fontWeight: 600, margin: "24px 0 8px" }}>On the board ({sorted.length})</div>
      <div style={{ border: "1px solid var(--borderColor-default)", borderRadius: 6 }}>
        {sorted.length ? sorted.map((p, i) => (
          <div key={p.path} aria-busy={busy === p.path} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 8px 6px 12px",
            borderTop: i ? "1px solid var(--borderColor-muted)" : undefined, opacity: busy === p.path ? 0.5 : 1 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 14, marginRight: 8 }}>{p.name}</span>
              <Text size="small" style={{ ...muted, wordBreak: "break-all" }}>{tilde(p.path, home)}</Text>
            </div>
            {asking === p.path ? (
              <>
                <Text size="small">Remove from board?</Text>
                <Button size="small" variant="danger" onClick={() => remove(p)}>Remove</Button>
                <Button size="small" onClick={() => setAsking("")}>Cancel</Button>
              </>
            ) : (
              <IconButton size="small" variant="invisible" icon={TrashIcon} aria-label={`Remove ${p.name} from the board`}
                loading={busy === p.path} disabled={!!busy && busy !== p.path} onClick={() => setAsking(p.path)} />
            )}
          </div>
        )) : <div style={{ padding: 12 }}><Text size="small" style={muted}>Nothing yet. Add a folder above.</Text></div>}
      </div>
    </Dialog>
  );
}
