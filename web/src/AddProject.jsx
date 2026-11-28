import { useCallback, useEffect, useRef, useState } from "react";
import { get, post, tilde } from "./util.jsx";

// The Add picker: a folder browser from ~ and the beads projects found under the workspace folders.
export default function AddProject({ open, onClose, refresh }) {
  const ref = useRef(null);
  const [dir, setDir] = useState(null);
  const [path, setPath] = useState("");
  const [err, setErr] = useState("");
  const [found, setFound] = useState(null);
  const [ws, setWs] = useState("");
  const [wsErr, setWsErr] = useState("");

  const browse = useCallback(async (p) => {
    const d = await get("/api/browse" + (p ? "?path=" + encodeURIComponent(p) : ""));
    if (d.error || !Array.isArray(d.dirs)) { setErr(d.error || "cannot list that folder"); return; }
    setDir(d); setPath(d.path); setErr("");
  }, []);
  const discover = useCallback(async () => {
    setFound(null);
    const d = await get("/api/discover");
    setFound(d.found || []); setWs((d.workspaces || []).join("\n"));
    setWsErr(d.error || "");
  }, []);

  useEffect(() => {
    if (!ref.current) return;
    if (open && !ref.current.open) { ref.current.showModal(); setErr(""); browse(""); discover(); }
    if (!open && ref.current.open) ref.current.close();
  }, [open, browse, discover]);

  const add = async (p, close) => {
    const r = await post("/api/projects/add", { path: p });
    if (r.error) return r.error;
    await refresh();
    if (close) onClose(); else discover();
    return "";
  };
  const home = dir?.home;
  return (
    <dialog ref={ref} onClose={onClose} className="picker">
      <h3>Add a project</h3>
      <form className="pathbar" onSubmit={(e) => { e.preventDefault(); browse(path); }}>
        <input value={path} onChange={(e) => setPath(e.target.value)} aria-label="Folder path" spellCheck={false} />
        <button type="submit">Go</button>
      </form>
      <div className="list dirs">
        {!dir ? <div className="item"><span>{err ? "—" : "loading…"}</span></div> : (
          <>
            {dir.parent && <div className="item dir" onClick={() => browse(dir.parent)}><span>..</span></div>}
            {dir.dirs.map((d) => (
              <div className="item dir" key={d.path} onClick={() => browse(d.path)}>
                <span>{d.name}</span>{d.beads && <span className="tag beads">beads</span>}
              </div>
            ))}
            {!dir.dirs.length && <div className="item"><span className="muted">no subfolders</span></div>}
          </>
        )}
      </div>
      {err && <div className="err inline">{err}</div>}
      <div className="pickrow">
        <span className="hint">{dir ? tilde(dir.path, home) : ""}</span>
        <span className="spacer" />
        <button className="primary" onClick={async () => setErr(await add(path, true))}>Add this folder</button>
      </div>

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
