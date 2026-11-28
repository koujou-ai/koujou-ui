// `koujou-ui demo`: three made-up beads projects under a throwaway home folder, for trying the board, checking a change
// or taking screenshots without a real project's name or path on screen. Nothing here touches ~/.koujou.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// [key, title, type, priority, parent key] then what happens to it.
const AURORA = [
  ["e1", "Theme settings: light, dark and system", "epic", 1],
  ["e2", "Offline drafts", "epic", 2],
  ["a1", "Theme toggle in settings", "feature", 1, "e1"],
  ["a2", "Persist the chosen theme across reloads", "task", 1, "e1"],
  ["a3", "Dark palette for charts", "task", 2, "e1"],
  ["a4", "Toggle flashes the wrong theme on first paint", "bug", 1, "e1"],
  ["a5", "Respect the system theme by default", "task", 2, "e1"],
  ["b1", "Local draft store", "feature", 2, "e2"],
  ["b2", "Sync drafts when the connection returns", "task", 2, "e2"],
  ["b3", "Decide: how long to keep unsynced drafts", "decision", 2, "e2"],
  ["l1", "Search ignores accents", "bug", 1],
  ["l2", "Export a report as PDF", "feature", 3],
  ["l3", "Upgrade the date library", "chore", 4],
];
const EPIC_TEXT = `Aurora has one look. People ask for a dark one **every week**.

Scope, in the order that helps most:
1. A toggle in settings: light, dark, system.
2. Persist the choice (\`localStorage\`, key \`aurora.theme\`).
3. Charts follow the theme.

## Success Criteria
- The page never flashes the wrong theme on first paint
- [x] System is the default
- [ ] Charts are readable in both themes`;
const SMALL = {
  lighthouse: ["lh", [["e", "Public status page", "epic", 1], ["t1", "Uptime chart", "feature", 2, "e"], ["t2", "Incident timeline", "feature", 2, "e"],
    ["t3", "Probe every region each minute", "task", 1, "e"], ["t4", "Alert when a probe is late", "task", 3]], ["t3"]],
  pantry: ["pn", [["t1", "Scan a barcode to add an item", "feature", 2], ["t2", "Shopping list from what is low", "feature", 2],
    ["t3", "Expiry reminders", "task", 2], ["t4", "Import from a spreadsheet", "task", 2]], ["t3", "t4"]],
};

function project(dir, prefix, issues) {
  mkdirSync(dir, { recursive: true });
  const env = { ...process.env, BEADS_ACTOR: "demo" };
  const run = (cmd, args) => execFileSync(cmd, args, { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const bd = (...args) => run("bd", args);
  run("git", ["init", "-q"]);
  bd("init", "--non-interactive", "--skip-agents", "--prefix", prefix);
  const id = {};
  for (const [key, title, type, priority, parent] of issues) {
    id[key] = bd("create", title, "-t", type, "-p", String(priority), "-d", "Demo data.", "--silent", ...(parent ? ["--parent", id[parent]] : []));
  }
  return { id, bd };
}

// Builds the demo under root (which must be new) and returns the registry's state folder and the home to serve with.
export function seed(root) {
  const home = join(root, "home"), state = join(root, "state"), code = join(home, "code");
  mkdirSync(state, { recursive: true });
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const { id, bd } = project(join(code, "aurora"), "au", AURORA);
  bd("update", id.e1, "-d", EPIC_TEXT);
  bd("update", id.b3, "--add-label", "factory:needs-user");
  bd("dep", "add", id.a3, id.a1); bd("dep", "add", id.b2, id.b1);
  bd("update", id.e1, "--claim", "--set-metadata", `claimed_at=${now}`, "--set-metadata", "agent_budget=12", "--set-metadata", "time_budget_h=5");
  bd("update", id.a1, "--claim", "--set-metadata", `built_at=${now}`, "--set-metadata", `merged_at=${now}`, "--set-metadata", "agent_runs=2");
  const brief = { a2: "Keep the chosen theme in local storage and read it on load", a4: "Set the theme before first paint so the page stops flashing" };
  for (const k of ["a2", "a4"]) bd("update", id[k], "--claim", "--set-metadata", `agent_live=builder@${now}`, "--set-metadata", "agent_runs=1",
    "--set-metadata", `agent_brief=${JSON.stringify({ [`builder@${now}`]: brief[k] })}`);
  const ago = (m) => new Date(Date.now() - m * 60000).toISOString().replace(/\.\d+Z$/, "Z");
  bd("update", id.a1, "--set-metadata", `agent_log=${JSON.stringify([
    { role: "builder", brief: "Build the theme toggle in settings", start: ago(95), end: ago(52), outcome: "done" },
    { role: "reviewer", brief: "Review the toggle against its criteria", start: ago(50), end: ago(31), outcome: "fail" },
    { role: "builder", brief: "Fix the reviewer's two findings", start: ago(30), end: ago(12), outcome: "done", resumed: true }])}`);
  bd("close", id.a5, "-r", "shipped");
  bd("update", id.l3, "--status", "deferred");
  const paths = [join(code, "aurora")];
  for (const [name, [prefix, issues, closed]] of Object.entries(SMALL)) {
    const p = project(join(code, name), prefix, issues);
    for (const k of closed) p.bd("close", p.id[k], "-r", "shipped");
    paths.push(join(code, name));
  }
  writeFileSync(join(state, "projects"), paths.join("\n") + "\n");
  return { home, state, paths };
}
