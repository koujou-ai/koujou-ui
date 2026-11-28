import { useCallback, useEffect, useState } from "react";
import AddProject from "./AddProject.jsx";
import Board from "./Board.jsx";
import Home from "./Home.jsx";
import { REFRESH_MS, get, route } from "./util.jsx";

export default function App() {
  const [data, setData] = useState(null);
  const [down, setDown] = useState(false);
  const [where, setWhere] = useState(() => route(location.hash));
  const [adding, setAdding] = useState(false);
  const [home, setHome] = useState("");

  const refresh = useCallback(async () => {
    try { setData(await fetch("data.json", { cache: "no-store" }).then((r) => r.json())); setDown(false); }
    catch { setDown(true); }
  }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, REFRESH_MS); return () => clearInterval(t); }, [refresh]);
  useEffect(() => {
    const on = () => { setWhere(route(location.hash)); setAdding(false); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  // The home folder, for ~-shortened paths; the folder listing reports it.
  useEffect(() => { get("/api/browse").then((d) => { if (typeof d.home === "string") setHome(d.home); }); }, []);

  const ps = data?.projects || [];
  const p = where.page === "project" ? ps.find((x) => x.path === where.path) : null;
  useEffect(() => { document.title = p ? `${p.name} · Koujou board` : "Koujou board"; }, [p?.name]);

  return (
    <>
      <header>
        <div className="top">
          <nav className="crumbs">
            {where.page === "home" ? <h1>Projects</h1> : (
              <h1><a href="#/">Projects</a><span className="sep">/</span>{p ? p.name : where.path.split("/").pop()}</h1>
            )}
          </nav>
          <span className="spacer" />
          <span className="meta">{down ? "board server not reachable" : data ? `updated ${new Date(data.generated).toLocaleTimeString()} · refreshes every 5s` : "loading…"}</span>
        </div>
      </header>
      {where.page === "home" ? (
        <Home projects={ps} home={home} loaded={!!data} onAdd={() => setAdding(true)} refresh={refresh} />
      ) : !data ? null : p ? (
        <Board key={p.path} p={p} />
      ) : (
        <div className="empty">{where.path} is not on the board. <a href="#/">Back to Projects</a></div>
      )}
      <AddProject open={adding} onClose={() => setAdding(false)} refresh={refresh} home={home} />
    </>
  );
}
