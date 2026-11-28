import { useCallback, useEffect, useState } from "react";
import { Alert, Anchor, Box, Breadcrumbs, Group, MantineProvider, Text, Title } from "@mantine/core";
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
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <Box mih="100vh" style={{ display: "flex", flexDirection: "column" }}>
        <Box component="header" px="md" py="sm" style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}>
          <Group justify="space-between" wrap="wrap">
            <Breadcrumbs aria-label="breadcrumb">
              {where.page === "home"
                ? <Title order={3} component="h1">Projects</Title>
                : <Anchor href="#/" fz="h3" fw={700}>Projects</Anchor>}
              {where.page !== "home" && (
                <Title order={3} component="h1">{p ? p.name : where.path.split("/").pop()}</Title>
              )}
            </Breadcrumbs>
            <Text size="xs" c="dimmed">
              {down ? "board server not reachable" : data ? `updated ${new Date(data.generated).toLocaleTimeString()} · refreshes every 5s` : "loading…"}
            </Text>
          </Group>
        </Box>
        {where.page === "home" ? (
          <Home projects={ps} home={home} loaded={!!data} onAdd={() => setAdding(true)} refresh={refresh} />
        ) : !data ? <Loading /> : p ? (
          <Board key={p.path} p={p} />
        ) : (
          <Box p="md">
            <Alert color="blue">{where.path} is not on the board. <Anchor href="#/">Back to Projects</Anchor></Alert>
          </Box>
        )}
        <AddProject open={adding} onClose={() => setAdding(false)} refresh={refresh} home={home} />
      </Box>
    </MantineProvider>
  );
}
