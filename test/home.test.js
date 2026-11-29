// Project home: beads status and stage per card, stats, every epic with its children, any-folder registry, browse.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import * as data from "../server/data.js";
const { status, stage } = data;

let hasBd = true;
try { execFileSync("bd", ["version"], { stdio: "ignore" }); } catch { hasBd = false; }

test("kou-y5h: status maps beads statuses; hooked is in_progress, pinned is open, open with an open blocker is blocked", () => {
  const byId = new Map([
    ["a", { id: "a", status: "open" }], ["c", { id: "c", status: "closed" }],
  ]);
  for (const s of ["open", "in_progress", "blocked", "deferred", "closed"]) assert.equal(status({ status: s }, byId), s);
  assert.equal(status({ status: "hooked" }, byId), "in_progress");
  assert.equal(status({ status: "pinned" }, byId), "open");
  const dep = (on, type = "blocks") => ({ status: "open", dependencies: [{ issue_id: "x", depends_on_id: on, type }] });
  assert.equal(status(dep("a"), byId), "blocked");
  assert.equal(status(dep("c"), byId), "open");
  assert.equal(status(dep("a", "parent-child"), byId), "open");
  assert.equal(status({ ...dep("a"), status: "pinned" }, byId), "blocked");
  assert.equal(status({ ...dep("a"), status: "in_progress" }, byId), "in_progress");
});

test("kou-y5h: stage follows deployed > PR merged > awaiting merge > merged > built", () => {
  assert.equal(stage({}), null);
  assert.equal(stage({ metadata: { built_at: "t" } }), "built");
  assert.equal(stage({ metadata: { built_at: "t", merged_at: "t" } }), "merged");
  assert.equal(stage({ metadata: { merged_at: "t" }, labels: ["factory:awaiting-merge"] }), "awaiting merge");
  assert.equal(stage({ metadata: { merged_at: "t", pr_merged_at: "t" }, labels: ["factory:awaiting-merge"] }), "PR merged");
  assert.equal(stage({ metadata: { pr_merged_at: "t", deployed_at: "t" } }), "deployed");
});

// ---------- the server against a real beads project ----------
const work = mkdtempSync(join(tmpdir(), "koujou-ui-home-"));
process.env.KOUJOU_STATE = join(work, "state");
const proj = join(work, "ws", "demo");
const plain = join(work, "ws", "plain");
const ids = {};
let server, base;
const post = (path, body, headers = { "X-Koujou": "1" }) =>
  fetch(`${base}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
const registry = () => { try { return readFileSync(join(work, "state", "projects"), "utf8"); } catch { return ""; } };

before(async () => {
  mkdirSync(plain, { recursive: true });
  mkdirSync(join(work, "ws", ".hidden"), { recursive: true });
  mkdirSync(join(work, "ws", "Beta"), { recursive: true });
  const { serve } = await import("../server/cli.js");
  server = serve(0);
  await new Promise((r) => server.on("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
  if (!hasBd) return;
  mkdirSync(proj, { recursive: true });
  const bd = (...a) => execFileSync("bd", a, { cwd: proj, encoding: "utf8" }).trim();
  execFileSync("git", ["init", "-q"], { cwd: proj });
  bd("init", "--non-interactive", "--prefix", "dm");
  const mk = (title, ...a) => bd("create", title, "-d", "d", "--silent", ...a);
  ids.epic = mk("Epic two kids", "-t", "epic");
  ids.lone = mk("Lone epic", "-t", "epic");
  ids.done = mk("Done kid", "-t", "task", "--parent", ids.epic);
  ids.kid = mk("Open kid", "-t", "task", "--parent", ids.epic);
  ids.blocked = mk("Waits on kid", "-t", "task");
  ids.ask = mk("Needs you", "-t", "task", "-l", "factory:needs-user");
  ids.hooked = mk("Hooked", "-t", "task");
  ids.deferred = mk("Deferred", "-t", "task");
  ids.oldClosed = mk("Old closed", "-t", "task");
  bd("dep", "add", ids.blocked, ids.kid);
  bd("close", ids.done);
  bd("close", ids.oldClosed);
  const at = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  bd("update", ids.hooked, "--status", "hooked", "--set-metadata", "agent_live=builder@" + at,
     "--set-metadata", "agent_brief=" + JSON.stringify({ ["builder@" + at]: "build the hook" }),
     "--set-metadata", "agent_log=" + JSON.stringify([{ role: "reviewer", brief: "first look", start: "2026-11-27T09:00:00Z", end: "2026-11-27T09:20:00Z", outcome: "fail" }]));
  bd("update", ids.deferred, "--status", "deferred");
  bd("update", ids.kid, "--set-metadata", "deployed_at=2026-11-27T10:00:00Z");
});
after(() => { server?.close(); rmSync(work, { recursive: true, force: true }); });

test("kou-y5h: a folder with no .beads/ can be added and appears with beads:false and stats null", async () => {
  const r = await post("/api/projects/add", { path: plain });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.ok, true);
  assert.ok(body.projects.includes(plain));
  const again = await post("/api/projects/add", { path: plain }).then((x) => x.json());
  assert.equal(again.projects.filter((p) => p === plain).length, 1);
  const d = await fetch(`${base}/data.json`).then((x) => x.json());
  const p = d.projects.find((x) => x.path === plain);
  assert.deepEqual(p, { name: "plain", path: plain, beads: false, stats: null, cards: [], asks: [], epics: [] });
});

test("kou-y5h: adding a path that is not an existing folder is 400 and leaves the registry unchanged", async () => {
  const beforeReg = registry();
  const missing = join(work, "nope");
  const r = await post("/api/projects/add", { path: missing });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: `not a folder: ${missing}` });
  const file = join(work, "ws", "a-file");
  execFileSync("touch", [file]);
  assert.equal((await post("/api/projects/add", { path: file })).status, 400);
  assert.equal(registry(), beforeReg);
});

test("kou-y5h: browse needs the X-Koujou header, lists subfolders (no dot-folders, beads flagged) and the parent", { skip: !hasBd && "bd not installed" }, async () => {
  const ws = join(work, "ws");
  assert.equal((await fetch(`${base}/api/browse?path=${encodeURIComponent(ws)}`)).status, 403);
  const r = await fetch(`${base}/api/browse?path=${encodeURIComponent(ws)}`, { headers: { "X-Koujou": "1" } });
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.path, ws);
  assert.equal(b.parent, work);
  assert.equal(b.home, homedir());
  assert.deepEqual(b.dirs, [
    { name: "Beta", path: join(ws, "Beta"), beads: false },
    { name: "demo", path: proj, beads: true },
    { name: "plain", path: plain, beads: false },
  ]);
  const root = await fetch(`${base}/api/browse?path=/`, { headers: { "X-Koujou": "1" } }).then((x) => x.json());
  assert.equal(root.parent, null);
  const home = await fetch(`${base}/api/browse`, { headers: { "X-Koujou": "1" } }).then((x) => x.json());
  assert.equal(home.path, homedir());
  const tilde = await fetch(`${base}/api/browse?path=~`, { headers: { "X-Koujou": "1" } }).then((x) => x.json());
  assert.equal(tilde.path, homedir());
  const bad = await fetch(`${base}/api/browse?path=${encodeURIComponent(join(work, "nope"))}`, { headers: { "X-Koujou": "1" } });
  assert.equal(bad.status, 400);
  assert.ok((await bad.json()).error);
});

async function demo() {
  await post("/api/projects/add", { path: proj });
  const d = await fetch(`${base}/data.json`).then((x) => x.json());
  return d.projects.find((x) => x.path === proj);
}

test("kou-y5h: stats count open/in_progress/blocked/deferred/closed over all non-epic issues, plus waiting, agents, updated", { skip: !hasBd && "bd not installed" }, async () => {
  const p = await demo();
  assert.equal(p.beads, true);
  const { updated, ...rest } = p.stats;
  // open: kid, ask; blocked: waits-on-kid; in_progress: hooked; closed: done kid and old closed
  assert.deepEqual(rest, { open: 2, in_progress: 1, blocked: 1, deferred: 1, closed: 2, waiting: 1, agents: 1 });
  assert.ok(Date.parse(updated) > Date.now() - 3600_000, `updated ${updated}`);
  const cards = Object.fromEntries(p.cards.map((c) => [c.title, c]));
  assert.equal(cards["Waits on kid"].status, "blocked");
  assert.equal(cards["Hooked"].status, "in_progress");
  assert.equal(cards["Deferred"].status, "deferred");
  assert.equal(cards["Open kid"].status, "open");
  assert.equal(cards["Open kid"].stage, "deployed");
  assert.equal(cards["Open kid"].column, "deployed");
  assert.equal(cards["Hooked"].stage, null);
});

test("kou-y5h: epics lists every epic with its children, done, total and status", { skip: !hasBd && "bd not installed" }, async () => {
  const p = await demo();
  const e = p.epics.find((x) => x.id === ids.epic);
  assert.equal(e.status, "open");
  assert.equal(e.title, "Epic two kids");
  assert.equal(e.done, 1);
  assert.equal(e.total, 2);
  assert.deepEqual(e.children, [
    { id: ids.done, title: "Done kid", status: "closed" },
    { id: ids.kid, title: "Open kid", status: "open" },
  ].sort((a, b) => a.id.localeCompare(b.id)));
  assert.equal(typeof e.priority, "number");
  assert.ok(Array.isArray(e.agents));
  assert.equal(e.budget, undefined);
  const lone = p.epics.find((x) => x.id === ids.lone);
  assert.deepEqual([lone.done, lone.total, lone.children], [0, 0, []]);
});

// fetch() will not let a test set Host, so these go through node:http.
import { request } from "node:http";
const raw = (method, path, headers, body) => new Promise((ok, no) => {
  const u = new URL(base + path);
  const r = request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers }, (res) => { res.resume(); res.on("end", () => ok(res.statusCode)); });
  r.on("error", no); r.end(body);
});

test("kou-y5h: a request for another host name is refused (DNS rebinding), the board's own names are not", async () => {
  const before = registry();
  assert.equal(await raw("GET", "/api/browse?path=%2F", { Host: "attacker.example:8787", "X-Koujou": "1" }), 403);
  assert.equal(await raw("POST", "/api/projects/add", { Host: "attacker.example", "X-Koujou": "1" }, JSON.stringify({ path: work })), 403);
  assert.equal(await raw("GET", "/data.json", { Host: "attacker.example" }), 403);
  assert.equal(registry(), before);
  for (const h of ["127.0.0.1:1234", "localhost:5173", "[::1]:8787", "LOCALHOST"]) {
    assert.equal(await raw("GET", "/api/browse?path=%2F", { Host: h, "X-Koujou": "1" }), 200, h);
  }
});

test("kou-y5h: a path with a line break is refused and cannot write a second registry entry", async () => {
  const before = registry();
  mkdirSync(join(work, "x\n" + work), { recursive: true });
  const r = await post("/api/projects/add", { path: join(work, "x\n" + work) });
  assert.equal(r.status, 400);
  assert.equal((await post("/api/workspaces", { workspaces: ["/tmp\n/Users"] })).status, 400);
  assert.equal(registry(), before);
});

test("kou-dtl: /api/issue returns one issue in full with its children and comments, only for a board project and with the header", { skip: !hasBd && "bd not installed" }, async () => {
  await demo();
  const get = (q, h = { "X-Koujou": "1" }) => fetch(`${base}/api/issue?${new URLSearchParams(q)}`, { headers: h });
  assert.equal((await get({ path: proj, id: ids.epic }, {})).status, 403, "no header must be refused");
  assert.equal((await get({ path: plain + "-not-on-board", id: ids.epic })).status, 404);
  assert.equal((await get({ path: proj, id: "--help" })).status, 400, "an id that reads as a flag must be refused");
  assert.equal((await get({ path: proj, id: "dm-nope" })).status, 404);
  execFileSync("bd", ["comments", "add", ids.kid, "a note for the dialog"], { cwd: proj });
  const kid = await (await get({ path: proj, id: ids.kid })).json();
  assert.equal(kid.issue.id, ids.kid);
  assert.equal(kid.issue.title, "Open kid");
  assert.equal(kid.issue.metadata.deployed_at, "2026-11-27T10:00:00Z");
  assert.ok(kid.issue.created_at, "no created_at");
  assert.ok(kid.issue.dependencies.some((d) => d.id === ids.epic && d.kind === "parent-child"), "parent epic missing");
  assert.equal(kid.comments.length, 1);
  assert.equal(kid.comments[0].text, "a note for the dialog");
  const epic = await (await get({ path: proj, id: ids.epic })).json();
  assert.deepEqual(epic.children.map((c) => c.id).sort(), [ids.done, ids.kid].sort());
});

test("kou-tree: nodes lists every issue with type, status, parent and the open issues it waits on", { skip: !hasBd && "bd not installed" }, async () => {
  const p = await demo();
  const by = Object.fromEntries(p.nodes.map((n) => [n.id, n]));
  assert.equal(p.nodes.length, 9, "every issue, epics and old closed ones included");
  assert.deepEqual([by[ids.epic].type, by[ids.epic].parent], ["epic", null]);
  assert.deepEqual([by[ids.kid].type, by[ids.kid].parent, by[ids.kid].status], ["task", ids.epic, "open"]);
  assert.equal(by[ids.done].parent, ids.epic);
  assert.equal(by[ids.oldClosed].status, "closed");
  assert.deepEqual(by[ids.blocked].waits, [ids.kid]);
  assert.deepEqual(by[ids.kid].waits, []);
  assert.equal(by[ids.hooked].agents, 1);
});

test("kj-xfm.18: cards carry each live agent's brief and the finished agent log from beads; issues without them get none", { skip: !hasBd && "bd not installed" }, async () => {
  const p = await demo();
  const hooked = p.cards.find((c) => c.id === ids.hooked);
  assert.equal(hooked.agents[0].brief, "build the hook");
  assert.deepEqual(hooked.log, [{ role: "reviewer", brief: "first look", start: "2026-11-27T09:00:00Z", end: "2026-11-27T09:20:00Z", outcome: "fail", resumed: false }]);
  const plainCard = p.cards.find((c) => c.id === ids.deferred);
  assert.deepEqual([plainCard.agents, plainCard.log], [[], []]);
  assert.deepEqual(p.epics.find((e) => e.id === ids.epic).log, []);
});
