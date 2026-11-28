import { useCallback, useEffect, useState } from "react";
import { Banner, Button, Dialog, FormControl, Spinner, Text, TextInput, Textarea } from "@primer/react";
import { get, post, tilde } from "./util.jsx";

// The Add dialog: type a folder's path, or pick one of the beads projects found under the workspace folders.
export default function AddProject({ onClose, refresh, home }) {
  const [path, setPath] = useState("");
  const [err, setErr] = useState("");
  const [found, setFound] = useState(null);
  const [ws, setWs] = useState("");
  const [wsErr, setWsErr] = useState("");
  // What is in flight: "path" (the typed folder), "save" (the workspace folders) or a found folder's path.
  const [busy, setBusy] = useState("");

  const discover = useCallback(async () => {
    setFound(null);
    const d = await get("/api/discover");
    setFound(d.found || []); setWs((d.workspaces || []).join("\n"));
    setWsErr(d.error || "");
  }, []);
  useEffect(() => { discover(); }, [discover]);

  // Busy until the board has the project: the add itself is quick, the refresh that shows it is not.
  const add = async (p, close) => {
    setBusy(close ? "path" : p);
    try {
      const r = await post("/api/projects/add", { path: p });
      if (r.error) return r.error;
      await refresh();
      if (close) onClose(); else await discover();
      return "";
    } finally { setBusy(""); }
  };
  const line = { display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", padding: "6px 12px" };
  const saveFolders = async () => {
    setBusy("save");
    try { const r = await post("/api/workspaces", { workspaces: ws.split("\n") }); if (r.error) setWsErr(r.error); else await discover(); } finally { setBusy(""); }
  };
  return (
    <Dialog title="Add a project" onClose={onClose} width="large"
      footerButtons={[{ content: "Save folders and search again", onClick: saveFolders, loading: busy === "save", disabled: !!busy && busy !== "save" }, { content: "Close", onClick: onClose }]}>
      <form style={{ display: "flex", gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (path.trim() && !busy) setErr(await add(path.trim(), true)); }}>
        <TextInput block autoFocus placeholder="~/path/to/project" value={path} aria-label="Folder path" spellCheck={false}
          onChange={(e) => setPath(e.target.value)} />
        <Button type="submit" variant="primary" loading={busy === "path"} disabled={!!busy && busy !== "path"}>Add</Button>
      </form>
      {err && <div style={{ marginTop: 8 }}><Banner title="Could not add" variant="critical" description={err} /></div>}

      <div style={{ fontWeight: 600, margin: "24px 0 8px" }}>Found in your workspace</div>
      <div style={{ border: "1px solid var(--borderColor-default)", borderRadius: 6 }}>
        {found === null ? <div style={{ ...line, justifyContent: "flex-start" }}><Spinner size="small" srText="Looking for projects" /><Text size="small" style={{ color: "var(--fgColor-muted)" }}>looking…</Text></div>
          : found.length ? found.map((f, i) => (
            <div key={f} style={{ ...line, borderTop: i ? "1px solid var(--borderColor-muted)" : undefined }}>
              <Text size="small" style={{ wordBreak: "break-all" }}>{tilde(f, home)}</Text>
              <Button size="small" loading={busy === f} disabled={!!busy && busy !== f} onClick={async () => setWsErr(await add(f, false))}>Add</Button>
            </div>
          )) : <div style={line}><Text size="small" style={{ color: "var(--fgColor-muted)" }}>nothing new found</Text></div>}
      </div>
      <div style={{ marginTop: 24 }}>
        <FormControl>
          <FormControl.Label>Workspace folders searched (one a line, up to three levels deep)</FormControl.Label>
          <Textarea block rows={3} spellCheck={false} value={ws} onChange={(e) => setWs(e.target.value)} />
        </FormControl>
      </div>
      {wsErr && <div style={{ marginTop: 8 }}><Banner title="Problem" variant="critical" description={wsErr} /></div>}
    </Dialog>
  );
}
