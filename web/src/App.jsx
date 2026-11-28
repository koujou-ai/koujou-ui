import { useCallback, useEffect, useState } from "react";
import { Banner, BaseStyles, Breadcrumbs, Label, Link, Text, ThemeProvider } from "@primer/react";
import { CpuIcon } from "@primer/octicons-react";
import AddProject from "./AddProject.jsx";
import Board from "./Board.jsx";
import Factory, { Rail } from "./Factory.jsx";
import Home from "./Home.jsx";
import { Loading, REFRESH_MS, fluid, get, route, tilde } from "./util.jsx";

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
    const on = () => fluid(() => { setWhere(route(location.hash)); setAdding(false); });
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  // The home folder, for ~-shortened paths; the folder listing reports it.
  useEffect(() => { get("/api/browse").then((d) => { if (typeof d.home === "string") setHome(d.home); }); }, []);

  const ps = data?.projects || [];
  const p = where.page === "project" ? ps.find((x) => x.path === where.path) : null;
  useEffect(() => { document.title = p ? `${p.name} · Koujou board` : "Koujou board"; }, [p?.name]);
  const agents = (p ? [p] : ps).reduce((n, x) => n + (x.stats?.agents || 0), 0);

  return (
    <ThemeProvider colorMode="auto">
      <BaseStyles>
        <div style={{ ...(where.page === "home" ? { minHeight: "100vh" } : { height: "100vh", overflow: "hidden" }), display: "flex", flexDirection: "column", background: "var(--bgColor-default)", color: "var(--fgColor-default)" }}>
          <header className="kou-header" style={{ position: "sticky", top: 0, zIndex: 10, flexShrink: 0,
            background: "color-mix(in srgb, var(--bgColor-muted) 82%, transparent)" }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", padding: "4px 16px 0" }}>
              <a href="#/" aria-label="Koujou board, all projects" style={{ display: "flex", gap: 12, alignItems: "flex-end", flex: 1, color: "inherit", textDecoration: "none" }}>
                <Factory cell={3} sky={4} rail={false} />
                <span style={{ fontWeight: 600, fontSize: 16, paddingBottom: 10 }}>Koujou board</span>
              </a>
              {data && (
                <Label variant={agents ? "success" : "secondary"} size="large">
                  <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><CpuIcon size={12} />{agents} agent{agents === 1 ? "" : "s"} working</span>
                </Label>
              )}
              <Text size="small" style={{ color: "var(--fgColor-muted)" }}>
                {down ? "board server not reachable" : data ? `updated ${new Date(data.generated).toLocaleTimeString()} · refreshes every 5s` : "loading…"}
              </Text>
            </div>
            <Rail />
          </header>
          {where.page !== "home" && (
            <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 16px 0", flexShrink: 0, fontWeight: 600 }}>
              <div style={{ flexShrink: 0 }}><Breadcrumbs aria-label="breadcrumb">
                <Breadcrumbs.Item href="#/">Projects</Breadcrumbs.Item>
                <Breadcrumbs.Item href={location.hash} selected>{p ? p.name : where.path.split("/").pop()}</Breadcrumbs.Item>
              </Breadcrumbs></div>
              <span title={p ? p.path : undefined} style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 400,
                fontFamily: "var(--fontStack-monospace, monospace)", fontSize: 12, color: "var(--fgColor-muted)" }}>{p ? tilde(p.path, home) : ""}</span>
            </div>
          )}
          {where.page === "home" ? (
            <Home projects={ps} home={home} loaded={!!data} onAdd={() => setAdding(true)} refresh={refresh} />
          ) : !data ? <Loading /> : p ? (
            <Board key={p.path} p={p} />
          ) : (
            <div style={{ padding: 16 }}>
              <Banner title="Not on the board" variant="info" description={<>{where.path} is not on the board. <Link href="#/" inline>Back to Projects</Link></>} />
            </div>
          )}
          {adding && <AddProject onClose={() => setAdding(false)} refresh={refresh} home={home} />}
        </div>
      </BaseStyles>
    </ThemeProvider>
  );
}
