import { useCallback, useEffect, useState } from "react";
import { Alert, AppBar, Box, Breadcrumbs, CssBaseline, Link, ThemeProvider, Toolbar, Typography } from "@mui/material";
import AddProject from "./AddProject.jsx";
import Board from "./Board.jsx";
import Home from "./Home.jsx";
import { theme } from "./theme.js";
import { Loading, REFRESH_MS, get, route } from "./util.jsx";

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
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <AppBar position="static">
          <Toolbar variant="dense" sx={{ gap: 2, flexWrap: "wrap" }}>
            <Breadcrumbs aria-label="breadcrumb" sx={{ color: "inherit", flex: 1 }}>
              {where.page === "home"
                ? <Typography variant="h6" component="h1" color="inherit">Projects</Typography>
                : <Link href="#/" color="inherit" underline="hover" variant="h6">Projects</Link>}
              {where.page !== "home" && (
                <Typography variant="h6" component="h1" color="inherit">{p ? p.name : where.path.split("/").pop()}</Typography>
              )}
            </Breadcrumbs>
            <Typography variant="caption">
              {down ? "board server not reachable" : data ? `updated ${new Date(data.generated).toLocaleTimeString()} · refreshes every 5s` : "loading…"}
            </Typography>
          </Toolbar>
        </AppBar>
        {where.page === "home" ? (
          <Home projects={ps} home={home} loaded={!!data} onAdd={() => setAdding(true)} refresh={refresh} />
        ) : !data ? <Loading /> : p ? (
          <Board key={p.path} p={p} />
        ) : (
          <Box sx={{ p: 2 }}>
            <Alert severity="info">{where.path} is not on the board. <Link href="#/">Back to Projects</Link></Alert>
          </Box>
        )}
        <AddProject open={adding} onClose={() => setAdding(false)} refresh={refresh} home={home} />
      </Box>
    </ThemeProvider>
  );
}
