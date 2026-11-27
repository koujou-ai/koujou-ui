// Reads a beads project (one `bd export`) and turns it into kanban columns. No dependencies.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const COLUMNS = ["backlog", "active", "in_progress", "code_review", "merged", "deployed", "closed"];
export const TITLES = {
  backlog: "Backlog", active: "Active", in_progress: "In progress", code_review: "Code review",
  merged: "Merged", deployed: "Deployed", closed: "Closed",
};
// Minutes each agent role may run before the board flags it (the koujou factory's time boxes).
export const BOX = { builder: 60, reviewer: 30, "epic-review": 45, validator: 60, tester: 60, scout: 20, security: 30 };
const DONE_STAMP = { builder: "built_at", reviewer: "reviewed_at", validator: "validated_at" };
const HELD = ["factory:stuck", "factory:needs-user"];
const RECENT_MS = 7 * 24 * 3600 * 1000;

const ts = (v) => { const t = Date.parse(v ?? ""); return Number.isNaN(t) ? null : t; };
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export function exportIssues(path) {
  const dir = mkdtempSync(join(tmpdir(), "koujou-ui-"));
  const file = join(dir, "issues.jsonl");
  try {
    execFileSync("bd", ["export", "-o", file], { cwd: path, stdio: ["ignore", "ignore", "pipe"], timeout: 60_000 });
    return readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Where a card sits. The factory stamps metadata as work moves: built_at (builder done), merged_at (landed on the
// epic branch), pr_merged_at (its pull request merged), deployed_at (the deploy carrying it verified).
export function column(issue, epic) {
  const m = issue.metadata || {};
  const labels = issue.labels || [];
  if (issue.status === "closed") return "closed";
  if (m.deployed_at) return "deployed";
  if (m.pr_merged_at) return "merged";
  if (issue.status === "in_progress") {
    return m.built_at || m.merged_at || labels.includes("factory:awaiting-merge") ? "code_review" : "in_progress";
  }
  return epic?.status === "in_progress" ? "active" : "backlog";
}

// Agents marked live by `koujou spawned --role` (metadata agent_live = "role@time,…"), less those whose stage has
// since been stamped.
export function liveAgents(meta = {}, now = Date.now()) {
  return String(meta.agent_live || "").split(",").filter(Boolean).flatMap((part) => {
    const [role, at] = part.split("@");
    const t = ts(at);
    if (!t) return [];
    const done = ts(meta[DONE_STAMP[role]]);
    if (done && done >= t) return [];
    const min = Math.floor((now - t) / 60000);
    return [{ role, min, over: min > (BOX[role] ?? 60) }];
  });
}

function profileLimit(path, name) {
  try {
    const m = readFileSync(join(path, "FACTORY.md"), "utf8").match(new RegExp("`?" + name + "`?\\s*:\\s*(\\d+(?:\\.\\d+)?)"));
    return m ? Number(m[1]) : null;
  } catch { return null; }
}

// The run's budget, the way `koujou budget` computes it.
export function budget(path, epic, kids, now = Date.now()) {
  const meta = epic.metadata || {};
  const planned = kids.filter((k) => k.issue_type !== "bug").length;
  const runs = kids.reduce((s, k) => s + num(k.metadata?.agent_runs), 0) + num(meta.agent_runs);
  const agents = Math.floor(num(meta.agent_budget) || profileLimit(path, "max_agent_runs") || Math.max(10, 3 * planned));
  const hours = num(meta.time_budget_h) || profileLimit(path, "time_budget_hours") || Math.max(4, planned);
  const start = ts(meta.claimed_at) ?? ts(epic.started_at);
  const end = ts(epic.closed_at) ?? now;
  let worked = start ? (end - start) / 1000 - num(meta.waited_s) : 0;
  if (ts(meta.waiting_since)) worked -= (end - ts(meta.waiting_since)) / 1000;
  const usedH = Math.max(0, worked) / 3600;
  return { agents: runs, agentBudget: agents, hours: Math.round(usedH * 10) / 10, hourBudget: hours,
           over: runs > agents || usedH > hours };
}

export function projectData(path, name, now = Date.now()) {
  const issues = exportIssues(path);
  const byId = new Map(issues.map((d) => [d.id, d]));
  const parent = new Map();
  for (const d of issues) {
    for (const dep of d.dependencies || []) {
      if (dep.type === "parent-child" && dep.issue_id === d.id) parent.set(d.id, dep.depends_on_id);
    }
  }
  const cards = [];
  const epics = new Map();
  for (const d of issues) {
    const labels = d.labels || [];
    if (d.issue_type === "epic" || labels.includes("factory:run")) continue;
    const epic = byId.get(parent.get(d.id));
    const col = column(d, epic);
    if (col === "closed" && !(ts(d.closed_at) && now - ts(d.closed_at) < RECENT_MS)) continue;
    cards.push({
      id: d.id, title: d.title || "", type: d.issue_type || "", priority: num(d.priority ?? 9), column: col,
      epic: epic?.id ?? null,
      held: d.status === "closed" ? [] : labels.filter((l) => HELD.includes(l)).map((l) => l.replace("factory:", "")),
      tags: labels.filter((l) => ["security", "review", "qa", "factory:deferred", "factory:awaiting-merge"].includes(l))
        .map((l) => l.replace("factory:", "")),
      agents: liveAgents(d.metadata, now),
      updated: d.closed_at || d.updated_at,
    });
    if (epic) {
      if (!epics.has(epic.id)) {
        epics.set(epic.id, { id: epic.id, title: epic.title || "", status: epic.status,
                             agents: liveAgents(epic.metadata, now), counts: Object.fromEntries(COLUMNS.map((c) => [c, 0])) });
      }
      epics.get(epic.id).counts[col] += 1;
    }
  }
  for (const e of epics.values()) {
    if (e.status !== "in_progress") continue;
    const kids = issues.filter((d) => parent.get(d.id) === e.id && d.issue_type !== "epic");
    e.budget = budget(path, byId.get(e.id), kids, now);
  }
  cards.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const rank = { in_progress: 0, open: 1 };
  return {
    name, path, cards,
    asks: cards.filter((c) => c.held.length).map((c) => ({ id: c.id, title: c.title, why: c.held.join(", ") })),
    epics: [...epics.values()].sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2) || a.id.localeCompare(b.id)),
  };
}
