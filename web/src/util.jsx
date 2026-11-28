import { Box, Chip, CircularProgress } from "@mui/material";
// Small helpers shared by the page's views.
export const REFRESH_MS = 5000;

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// Every call that writes, or reads the filesystem beyond the registry, carries X-Koujou (see server/cli.js).
const H = { "X-Koujou": "1" };
async function json(r) {
  try { return await r.json(); } catch { return { error: `${r.status} ${r.statusText || "error"}` }; }
}
export const post = (path, body) =>
  fetch(path, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(json, () => ({ error: "board server not reachable" }));
export const get = (path) => fetch(path, { headers: H, cache: "no-store" }).then(json, () => ({ error: "board server not reachable" }));

// Routes: '#/' home, '#/p/' + encodeURIComponent(path) a project.
export const projectHref = (path) => "#/p/" + encodeURIComponent(path);
export function route(hash) {
  const m = /^#\/p\/(.+)$/.exec(hash || "");
  if (!m) return { page: "home" };
  try { return { page: "project", path: decodeURIComponent(m[1]) }; } catch { return { page: "project", path: m[1] }; }
}

export function tilde(path, home) {
  if (!path) return "";
  const h = home || (/^(\/Users\/[^/]+|\/home\/[^/]+)/.exec(path) || [])[1];
  return h && (path === h || path.startsWith(h + "/")) ? "~" + path.slice(h.length) : path;
}

export function ago(iso, now = Date.now()) {
  const t = Date.parse(iso || "");
  if (!t) return "";
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString();
}

export const STATUSES = ["open", "in_progress", "blocked", "deferred", "closed"];
export const STATUS_TITLES = { open: "Open", in_progress: "In progress", blocked: "Blocked", deferred: "Deferred", closed: "Closed" };
// A server older than the project-home contract sends only the factory column.
const LEGACY = { backlog: "open", active: "open", in_progress: "in_progress", code_review: "in_progress", merged: "in_progress", deployed: "in_progress", closed: "closed" };
export const statusOf = (x) => (STATUSES.includes(x?.status) ? x.status : LEGACY[x?.column] || "open");

export function Agents({ list }) {
  return (list || []).map((a, i) => (
    <Chip key={i} size="small" variant="outlined" color={a.over ? "error" : "success"} label={`${a.role} ${a.min}m${a.over ? " · over box" : ""}`} />
  ));
}

export function Budget({ b }) {
  if (!b) return null;
  return <Chip size="small" variant="outlined" color={b.over ? "error" : "default"}
    label={`${b.agents}/${b.agentBudget} agents · ${b.hours}/${b.hourBudget}h${b.over ? " · over budget" : ""}`} />;
}

// Shown until the first data.json arrives, so a slow first load is never a blank page.
export function Loading() {
  return (
    <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "50vh" }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  );
}
