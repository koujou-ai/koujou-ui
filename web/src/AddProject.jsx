import { useCallback, useEffect, useRef, useState } from "react";
import { get, post, tilde } from "./util.jsx";

// The Add dialog: type a folder's path, or pick one of the beads projects found under the workspace folders.
export default function AddProject({ open, onClose, refresh, home }) {
  const ref = useRef(null);
  const [path, setPath] = useState("");
  const [err, setErr] = useState("");
  const [found, setFound] = useState(null);
  const [ws, setWs] = useState("");
  const [wsErr, setWsErr] = useState("");

  const discover = useCallback(async () => {
    setFound(null);
    const d = await get("/api/discover");
    setFound(d.found || []); setWs((d.workspaces || []).join("\n"));
    setWsErr(d.error || "");
  }, []);

  useEffect(() => {
    if (!ref.current) return;
    if (open && !ref.current.open) { ref.current.showModal(); setPath(""); setErr(""); discover(); }
    if (!open && ref.current.open) ref.current.close();
  }, [open, discover]);

  const add = async (p, close) => {
    const r = await post("/api/projects/add", { path: p });
    if (r.error) return r.error;
    await refresh();
    if (close) onClose(); else discover();
    return "";
  };
  return (
    <dialog ref={ref} onClose={onClose} className="picker">
      <h3>Add a project</h3>
      <form className="pathbar" onSubmit={async (e) => { e.preventDefault(); if (path.trim()) setErr(await add(path.trim(), true)); }}>
        <input value={path} onChange={(e) => setPath(e.target.value)} aria-label="Folder path" placeholder="~/path/to/project"
               spellCheck={false} autoFocus />
        <button type="submit" className="primary">Add</button>
      </form>
      {err && <div className="err inline">{err}</div>}

      <div className="hint section">Found in your workspace</div>
      <div className="list">
        {found === null ? <div className="item"><span>looking…</span></div>
          : found.length ? found.map((f) => (
            <div className="item" key={f}><span>{tilde(f, home)}</span><button onClick={async () => setWsErr(await add(f, false))}>Add</button></div>
          )) : <div className="item"><span className="muted">nothing new found</span></div>}
      </div>
      <div className="hint">Workspace folders searched (one a line, up to three levels deep)</div>
      <textarea rows={3} value={ws} onChange={(e) => setWs(e.target.value)} spellCheck={false} />
      {wsErr && <div className="err inline">{wsErr}</div>}
      <div className="pickrow">
        <button onClick={async () => { const r = await post("/api/workspaces", { workspaces: ws.split("\n") }); if (r.error) setWsErr(r.error); else discover(); }}>Save folders and search again</button>
        <span className="spacer" />
        <button onClick={onClose}>Close</button>
      </div>
    </dialog>
  );
}
