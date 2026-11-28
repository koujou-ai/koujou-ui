import { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemText,
  Paper, Stack, TextField, Typography,
} from "@mui/material";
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
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Add a project</DialogTitle>
      <DialogContent>
        <Stack component="form" direction="row" spacing={1} sx={{ pt: 1 }}
          onSubmit={async (e) => { e.preventDefault(); if (path.trim()) setErr(await add(path.trim(), true)); }}>
          <TextField size="small" fullWidth autoFocus placeholder="~/path/to/project" value={path}
            onChange={(e) => setPath(e.target.value)} slotProps={{ htmlInput: { "aria-label": "Folder path", spellCheck: false } }} />
          <Button type="submit" variant="contained">Add</Button>
        </Stack>
        {err && <Alert severity="error" sx={{ mt: 1 }}>{err}</Alert>}

        <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>Found in your workspace</Typography>
        <Paper variant="outlined">
          <List dense disablePadding>
            {found === null ? <ListItem><ListItemText secondary="looking…" /></ListItem>
              : found.length ? found.map((f, i) => (
                <ListItem key={f} divider={i < found.length - 1}>
                  <ListItemText primary={tilde(f, home)} sx={{ wordBreak: "break-all" }} />
                  <Button size="small" onClick={async () => setWsErr(await add(f, false))}>Add</Button>
                </ListItem>
              )) : <ListItem><ListItemText secondary="nothing new found" /></ListItem>}
          </List>
        </Paper>
        <Box sx={{ mt: 3 }}>
          <TextField fullWidth multiline minRows={3} label="Workspace folders searched (one a line, up to three levels deep)"
            value={ws} onChange={(e) => setWs(e.target.value)} slotProps={{ htmlInput: { spellCheck: false } }} />
        </Box>
        {wsErr && <Alert severity="error" sx={{ mt: 1 }}>{wsErr}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={async () => { const r = await post("/api/workspaces", { workspaces: ws.split("\n") }); if (r.error) setWsErr(r.error); else discover(); }}>
          Save folders and search again
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
