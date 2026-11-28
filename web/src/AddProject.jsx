import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Group, Modal, Paper, Text, TextInput, Textarea } from "@mantine/core";
import { get, post, tilde } from "./util.jsx";

// The Add dialog: type a folder's path, or pick one of the beads projects found under the workspace folders.
export default function AddProject({ open, onClose, refresh, home }) {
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

  useEffect(() => { if (open) { setPath(""); setErr(""); discover(); } }, [open, discover]);

  const add = async (p, close) => {
    const r = await post("/api/projects/add", { path: p });
    if (r.error) return r.error;
    await refresh();
    if (close) onClose(); else discover();
    return "";
  };
  const row = (last) => ({ borderBottom: last ? undefined : "1px solid var(--mantine-color-default-border)" });
  return (
    <Modal opened={open} onClose={onClose} title="Add a project" size="lg">
      <form onSubmit={async (e) => { e.preventDefault(); if (path.trim()) setErr(await add(path.trim(), true)); }}>
        <Group gap="xs" wrap="nowrap">
          <TextInput style={{ flex: 1 }} data-autofocus placeholder="~/path/to/project" value={path} aria-label="Folder path"
            spellCheck={false} onChange={(e) => setPath(e.currentTarget.value)} />
          <Button type="submit">Add</Button>
        </Group>
      </form>
      {err && <Alert color="red" mt="xs">{err}</Alert>}

      <Text fw={600} size="sm" mt="lg" mb="xs">Found in your workspace</Text>
      <Paper withBorder>
        {found === null ? <Text size="sm" c="dimmed" p="sm">looking…</Text>
          : found.length ? found.map((f, i) => (
            <Group key={f} justify="space-between" wrap="nowrap" px="sm" py={6} style={row(i === found.length - 1)}>
              <Text size="sm" style={{ wordBreak: "break-all" }}>{tilde(f, home)}</Text>
              <Button size="xs" variant="light" onClick={async () => setWsErr(await add(f, false))}>Add</Button>
            </Group>
          )) : <Text size="sm" c="dimmed" p="sm">nothing new found</Text>}
      </Paper>
      <Textarea mt="lg" autosize minRows={3} spellCheck={false} label="Workspace folders searched (one a line, up to three levels deep)"
        value={ws} onChange={(e) => setWs(e.currentTarget.value)} />
      {wsErr && <Alert color="red" mt="xs">{wsErr}</Alert>}
      <Group justify="space-between" mt="md">
        <Button variant="default" onClick={async () => { const r = await post("/api/workspaces", { workspaces: ws.split("\n") }); if (r.error) setWsErr(r.error); else discover(); }}>
          Save folders and search again
        </Button>
        <Button variant="subtle" onClick={onClose}>Close</Button>
      </Group>
    </Modal>
  );
}
