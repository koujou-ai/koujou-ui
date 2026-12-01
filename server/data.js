// Reads a beads project (one `bd export`) and turns it into kanban columns. No dependencies.
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const COLUMNS = ["backlog", "active", "in_progress", "code_review", "merged", "deployed", "closed"];
export const TITLES = {
  backlog: "Backlog", active: "Active", in_progress: "In progress", code_review: "Code review",
  merged: "Merged", deployed: "Deployed", closed: "Closed",
};
// What the board and koujou must agree on, a copy of koujou's bin/contract.json: test/contract.test.js fails when the
// two differ and runs its budget cases against budget() below. Never edit the numbers here; change both files.
export const CONTRACT = JSON.parse(readFileSync(new URL("./contract.json", import.meta.url), "utf8"));
// Minutes each agent role may run before the board flags it (the koujou factory's time boxes).
export const BOX = CONTRACT.boxes;
const DONE_STAMP = CONTRACT.done_stamp;
const HELD = CONTRACT.labels.held;
const AWAITING_MERGE = CONTRACT.labels.awaiting_merge;
const RUN = CONTRACT.labels.run;
const B = CONTRACT.budget;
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
    return m.built_at || m.merged_at || labels.includes(AWAITING_MERGE) ? "code_review" : "in_progress";
  }
  return epic?.status === "in_progress" ? "active" : "backlog";
}

// The issue's beads status, as the project kanban shows it: hooked counts as in progress, pinned as open, and an open
// issue with a blocker that is not closed is blocked.
export function status(issue, byId = new Map()) {
  const s = issue.status === "hooked" ? "in_progress" : issue.status === "pinned" ? "open" : issue.status;
  if (s !== "open") return s;
  const blocked = (issue.dependencies || []).some((dep) => {
    if (dep.type !== "blocks" || dep.depends_on_id === issue.id) return false;
    const on = byId.get(dep.depends_on_id);
    return on && on.status !== "closed";
  });
  return blocked ? "blocked" : "open";
}

// The furthest stage koujou has stamped on the issue, or null.
export function stage(issue) {
  const m = issue.metadata || {};
  if (m.deployed_at) return "deployed";
  if (m.pr_merged_at) return "PR merged";
  if ((issue.labels || []).includes(AWAITING_MERGE)) return "awaiting merge";
  if (m.merged_at) return "merged";
  if (m.built_at) return "built";
  return null;
}

// A metadata value holding JSON (beads keeps it as a string); anything unreadable is the empty value.
function json(v, empty) {
  let got = v;
  if (typeof v === "string") { try { got = JSON.parse(v); } catch { return empty; } }
  return got && typeof got === "object" && Array.isArray(got) === Array.isArray(empty) ? got : empty;
}

// Agents marked live by `koujou spawned --role` (metadata agent_live = "role@time,…"), less those whose stage has
// since been stamped, each with what it is for when `--for` gave it a brief (agent_brief, keyed by "role@time").
export function liveAgents(meta = {}, now = Date.now()) {
  const briefs = json(meta.agent_brief, {});
  return String(meta.agent_live || "").split(",").filter(Boolean).flatMap((part) => {
    const [role, at] = part.split("@");
    const t = ts(at);
    if (!t) return [];
    const done = ts(meta[DONE_STAMP[role]]);
    if (done && done >= t) return [];
    const min = Math.floor((now - t) / 60000);
    const box = BOX[role] ?? CONTRACT.default_box;
    const brief = typeof briefs[part] === "string" && briefs[part] ? { brief: briefs[part] } : {};
    return [{ role, min, box, over: min > box, since: new Date(t).toISOString(), ...brief }];
  });
}

// The agents that have finished on an issue, the way `koujou times` lists them: the agent_log entries ({role, brief,
// start, end, outcome, resumed?}), then any agent still in agent_live whose stage was stamped after it started.
export function agentLog(meta = {}) {
  const briefs = json(meta.agent_brief, {});
  const log = json(meta.agent_log, []).filter((e) => e && typeof e === "object" && typeof e.role === "string")
    .map((e) => ({ role: e.role, brief: String(e.brief || ""), start: e.start || null, end: e.end || null,
                   outcome: String(e.outcome || ""), resumed: !!e.resumed }));
  const have = new Set(log.map((e) => `${e.role}@${e.start}`));
  for (const part of String(meta.agent_live || "").split(",").filter(Boolean)) {
    const [role, at] = part.split("@");
    const end = meta[DONE_STAMP[role]];
    if (ts(at) && ts(end) && ts(end) >= ts(at) && !have.has(part)) {
      log.push({ role, brief: String(briefs[part] || ""), start: at, end, outcome: DONE_STAMP[role].replace("_at", ""), resumed: false });
    }
  }
  return log;
}

// The loop's park on an epic or run record (label factory:parked, metadata `parked`: {marker, arg, at, why}), or null:
// koujou loop writes it when it stops working on a run until the owner answers. A closed issue is never parked.
export function park(issue) {
  if (issue.status === "closed" || !(issue.labels || []).includes(CONTRACT.labels.parked)) return null;
  const v = json((issue.metadata || {})[CONTRACT.park.metadata], {});
  return Object.fromEntries(CONTRACT.park.fields.map((k) => [k, typeof v[k] === "string" ? v[k] : ""]));
}

function profileLimit(path, name) {
  try {
    const m = readFileSync(join(path, "FACTORY.md"), "utf8").match(new RegExp("`?" + name + "`?\\s*:\\s*(\\d+(?:\\.\\d+)?)"));
    return m ? Number(m[1]) : null;
  } catch { return null; }
}

// The run's budget, the way `koujou budget` computes it (bin/koujou-budget.py, figures()). `limit` reads a profile
// limit by name; the contract's budget cases pass their own.
export function budget(path, epic, kids, now = Date.now(), limit = (name) => profileLimit(path, name)) {
  const meta = epic.metadata || {};
  const planned = kids.filter((k) => !B.unplanned_types.includes(k.issue_type)
    && !(k.labels || []).some((l) => B.unplanned_labels.includes(l))).length;
  const runs = kids.reduce((s, k) => s + num(k.metadata?.agent_runs), 0) + num(meta.agent_runs);
  const agents = Math.floor(num(meta.agent_budget) || limit(B.profile_agents) || Math.max(B.min_agents, B.agents_per_task * planned));
  const hours = num(meta.time_budget_h) || limit(B.profile_hours) || Math.max(B.min_hours, B.hours_per_task * planned);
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
  const stats = { open: 0, in_progress: 0, blocked: 0, deferred: 0, closed: 0, waiting: 0, agents: 0, updated: null };
  let newest = null;
  for (const d of issues) {
    const labels = d.labels || [];
    const st = status(d, byId);
    stats.agents += liveAgents(d.metadata, now).length;
    for (const t of [ts(d.updated_at), ts(d.closed_at)]) if (t && (newest === null || t > newest)) newest = t;
    if (d.issue_type === "epic") {
      epics.set(d.id, { id: d.id, title: d.title || "", status: st, priority: num(d.priority ?? 9),
                        agents: liveAgents(d.metadata, now), log: agentLog(d.metadata), parked: park(d), counts: Object.fromEntries(COLUMNS.map((c) => [c, 0])),
                        children: [], done: 0, total: 0 });
      continue;
    }
    if (st in stats) stats[st] += 1;
    if (d.status !== "closed" && labels.some((l) => HELD.includes(l))) stats.waiting += 1;
  }
  stats.updated = newest === null ? null : new Date(newest).toISOString();
  for (const d of issues) {
    const e = epics.get(parent.get(d.id));
    if (!e) continue;
    const st = status(d, byId);
    e.children.push({ id: d.id, title: d.title || "", status: st });
    e.total += 1;
    if (st === "closed") e.done += 1;
  }
  for (const e of epics.values()) e.children.sort((a, b) => a.id.localeCompare(b.id));
  for (const d of issues) {
    const labels = d.labels || [];
    if (d.issue_type === "epic" || labels.includes(RUN)) continue;
    const epic = byId.get(parent.get(d.id));
    const col = column(d, epic);
    if (col === "closed" && !(ts(d.closed_at) && now - ts(d.closed_at) < RECENT_MS)) continue;
    cards.push({
      id: d.id, title: d.title || "", type: d.issue_type || "", priority: num(d.priority ?? 9), column: col,
      status: status(d, byId), stage: stage(d),
      epic: epic?.id ?? null,
      held: d.status === "closed" ? [] : labels.filter((l) => HELD.includes(l)).map((l) => l.replace("factory:", "")),
      tags: labels.filter((l) => ["security", "review", "qa", "factory:deferred", "factory:awaiting-merge"].includes(l))
        .map((l) => l.replace("factory:", "")),
      agents: liveAgents(d.metadata, now),
      log: agentLog(d.metadata),
      updated: d.closed_at || d.updated_at,
    });
    if (epics.has(epic?.id)) epics.get(epic.id).counts[col] += 1;
  }
  for (const e of epics.values()) {
    if (e.status !== "in_progress") continue;
    const kids = issues.filter((d) => parent.get(d.id) === e.id && d.issue_type !== "epic");
    e.budget = budget(path, byId.get(e.id), kids, now);
  }
  // Every issue, light, for the page's tree view: its parent (parent-child) and the open issues it waits on (blocks).
  const nodes = issues.filter((d) => !(d.labels || []).includes(RUN)).map((d) => ({
    id: d.id, title: d.title || "", type: d.issue_type || "task", status: status(d, byId), priority: num(d.priority ?? 9),
    parent: byId.has(parent.get(d.id)) ? parent.get(d.id) : null,
    waits: (d.dependencies || []).filter((dep) => dep.type === "blocks" && dep.issue_id === d.id && byId.get(dep.depends_on_id)
      && byId.get(dep.depends_on_id).status !== "closed").map((dep) => dep.depends_on_id),
    agents: liveAgents(d.metadata, now).length,
  })).sort((x, y) => x.priority - y.priority || x.id.localeCompare(y.id));
  cards.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const rank = { in_progress: 0, open: 1 };
  return {
    name, path, beads: true, stats, cards, nodes,
    asks: cards.filter((c) => c.held.length).map((c) => ({ id: c.id, title: c.title, why: c.held.join(", ") })),
    epics: [...epics.values()].sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2) || a.id.localeCompare(b.id)),
  };
}

// Everything the board knows about one issue, for the page's details dialog: the issue as `bd show` gives it (with
// its dependencies reduced to id, title, status, type and kind), its children and its comments. Read-only.
export const ISSUE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;
export async function issueDetail(path, id) {
  if (!ISSUE_ID.test(id)) throw new Error("bad issue id");
  // The three reads run at once and off the event loop: each bd call takes about a second.
  const bd = (args) => new Promise((ok, no) => execFile("bd", args, { cwd: path, timeout: 30_000, maxBuffer: 32 << 20 },
    (err, out) => { if (err) return no(err); try { ok(JSON.parse(out || "null")); } catch (e) { no(e); } }));
  const [shown, kids, notes] = await Promise.all([
    bd(["show", id, "--json"]),
    bd(["list", "--parent", id, "--all", "--json"]).catch(() => []),
    bd(["comments", id, "--json"]).catch(() => []),
  ]);
  const issue = Array.isArray(shown) ? shown[0] : shown;
  if (!issue || issue.id !== id) throw new Error(`no issue ${id}`);
  const brief = (d) => ({ id: d.id, title: d.title || "", status: d.status, type: d.issue_type || "", kind: d.dependency_type || null });
  issue.dependencies = (issue.dependencies || []).map(brief);
  return {
    issue,
    children: (kids || []).map(brief),
    comments: (notes || []).map((c) => ({ author: c.author, text: c.text, created_at: c.created_at })),
  };
}
