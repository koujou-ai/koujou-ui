import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let hasBd = true;
try { execFileSync("bd", ["version"], { stdio: "ignore" }); } catch { hasBd = false; }

const work = mkdtempSync(join(tmpdir(), "koujou-ui-test-"));
process.env.KOUJOU_STATE = join(work, "state");
const proj = join(work, "ws", "demo");
let server, base, epic;

before(async () => {
  if (!hasBd) return;
  mkdirSync(proj, { recursive: true });
  const bd = (...a) => execFileSync("bd", a, { cwd: proj, encoding: "utf8" }).trim();
  execFileSync("git", ["init", "-q"], { cwd: proj });
  bd("init", "--non-interactive", "--prefix", "dm");
  epic = bd("create", "An epic", "-t", "epic", "-d", "d", "--silent");
  const t1 = bd("create", "Built task", "-t", "task", "--parent", epic, "-d", "d", "--acceptance", "- x", "--silent");
  bd("create", "Queued task", "-t", "task", "--parent", epic, "-d", "d", "--acceptance", "- x", "--silent");
  bd("update", epic, "--claim");
  bd("update", t1, "--claim", "--set-metadata", "built_at=2026-11-27T10:00:00Z");
  const { serve } = await import("../server/cli.js");
  server = serve(0);
  await new Promise((r) => server.on("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server?.close(); rmSync(work, { recursive: true, force: true }); });

test("a project found in the workspace can be added, and its cards land in the right columns", { skip: !hasBd && "bd not installed" }, async () => {
  await fetch(`${base}/api/workspaces`, { method: "POST", headers: { "X-Koujou": "1" }, body: JSON.stringify({ workspaces: [join(work, "ws")] }) });
  const found = await fetch(`${base}/api/discover`).then((r) => r.json());
  assert.deepEqual(found.found, [proj]);
  const added = await fetch(`${base}/api/projects/add`, { method: "POST", headers: { "X-Koujou": "1" }, body: JSON.stringify({ path: proj }) }).then((r) => r.json());
  assert.deepEqual(added.projects, [proj]);
  const d = await fetch(`${base}/data.json`).then((r) => r.json());
  const cols = Object.fromEntries(d.projects[0].cards.map((c) => [c.title, c.column]));
  assert.deepEqual(cols, { "Built task": "code_review", "Queued task": "active" });
  assert.equal(d.projects[0].epics[0].id, epic);
  assert.equal(d.projects[0].epics[0].budget.agentBudget, 10);
});

test("the registry cannot be changed without the page's own header (no cross-site writes)", { skip: !hasBd && "bd not installed" }, async () => {
  const r = await fetch(`${base}/api/projects/remove`, { method: "POST", body: JSON.stringify({ path: proj }) });
  assert.equal(r.status, 403);
});
