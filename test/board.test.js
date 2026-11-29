// The project kanban (Board.jsx), rendered to HTML with a stubbed localStorage for the remembered view and filter.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "web", "src");

let renderBoard;
async function renderer() {
  if (renderBoard) return renderBoard;
  const { build } = await import("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "kou-l0r-"));
  try {
    const entry = join(dir, "entry.jsx");
    writeFileSync(entry, `import { renderToString } from "react-dom/server";
import Board from ${JSON.stringify(join(src, "Board.jsx"))};
export const render = (p, saved = {}) => {
  const m = new Map(Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)]));
  globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  try { return renderToString(<Board p={p} />); } finally { delete globalThis.localStorage; }
};`);
    const out = join(dir, "entry.cjs");
    await build({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", outfile: out, jsx: "automatic",
      nodePaths: [join(root, "node_modules")], logLevel: "silent", loader: { ".css": "empty" }, define: { "process.env.NODE_ENV": '"production"' } });
    renderBoard = createRequire(import.meta.url)(out).render;
    return renderBoard;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const P = "/tmp/demo";
const project = {
  name: "demo", path: P, beads: true, asks: [],
  epics: [
    { id: "d-ep1", title: "Live epic", status: "in_progress", priority: 1, done: 1, total: 2,
      children: [{ id: "d-a", title: "Child A", status: "closed" }, { id: "d-b", title: "Child B", status: "in_progress" }] },
    { id: "d-ep2", title: "Finished epic", status: "closed", priority: 2, done: 1, total: 1,
      children: [{ id: "d-c", title: "Child C", status: "closed" }] },
  ],
  cards: [
    { id: "d-a", title: "Child A", status: "closed", epic: "d-ep1", priority: 1 },
    { id: "d-b", title: "Child B", status: "in_progress", epic: "d-ep1", priority: 1 },
    { id: "d-c", title: "Child C", status: "closed", epic: "d-ep2", priority: 1 },
    { id: "d-x", title: "Loose task", status: "open", epic: null, priority: 2 },
  ],
};

// Each lane is a <section>; returns [heading, html] in page order.
const lanes = (html) => [...html.matchAll(/<section[^>]*>([\s\S]*?)<\/section>/g)]
  .map((m) => [(/<h2[^>]*>([^<]*)<\/h2>/.exec(m[1]) || [])[1], m[1]]);

test("kou-l0r: default view has six lanes, Epics first, and epic cards only in Epics", async () => {
  const render = await renderer();
  const ls = lanes(render(project));
  assert.deepEqual(ls.map((l) => l[0]), ["Epics", "Open", "In progress", "Blocked", "Deferred", "Closed"]);
  const [epics, ...rest] = ls;
  assert.match(epics[1], /Live epic/);
  assert.match(epics[1], /role="progressbar"/, "epic card lost its progress bar");
  for (const [name, html] of rest) assert.doesNotMatch(html, /Live epic|Finished epic|>epic</, `epic card in the ${name} lane`);
  assert.match(ls[2][1], /Child B/);
  assert.match(ls[1][1], /Loose task/);
  assert.match(ls[5][1], /Child A/);
});

test("kou-l0r: Show open | Show closed | Show all, default open, filters the Epics lane", async () => {
  const render = await renderer();
  const html = render(project);
  for (const label of ["Show open", "Show closed", "Show all"]) assert.match(html, new RegExp(`>${label}<`), `no ${label} toggle`);
  assert.match(html, /aria-label="Which epics"/);
  assert.match(html, /aria-pressed="true"[^>]*>(<[^>]+>)*Show open</, "Show open is not the default");
  const epicsLane = (h) => lanes(h)[0][1];
  assert.match(epicsLane(html), /Live epic/);
  assert.doesNotMatch(epicsLane(html), /Finished epic/, "closed epic shown under Show open");
  const closed = epicsLane(render(project, { ["show:" + P]: "closed" }));
  assert.match(closed, /Finished epic/);
  assert.doesNotMatch(closed, /Live epic/);
  const all = epicsLane(render(project, { ["show:" + P]: "all" }));
  assert.match(all, /Finished epic/);
  assert.match(all, /Live epic/);
  assert.doesNotMatch(html, /label="Epic"|All epics/, "old epic dropdown still present");
});

test("kou-l0r: group by epic shows one section per shown epic with five lanes, then Unknown tasks", async () => {
  const render = await renderer();
  const html = render(project, { ["view:" + P]: "grouped" });
  assert.match(html, /Group by epic/);
  assert.match(html, /aria-labelledby="group-by-epic"/);
  const heads = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
  assert.equal(heads.length, 2, `sections: ${heads.join(" | ")}`);
  assert.match(heads[0], /d-ep1/);
  assert.match(heads[0], /Live epic/);
  assert.match(heads[1], /Unknown tasks/);
  const ls = lanes(html);
  assert.deepEqual(ls.map((l) => l[0]), [...["Open", "In progress", "Blocked", "Deferred", "Closed"], ...["Open", "In progress", "Blocked", "Deferred", "Closed"]]);
  assert.match(ls[1][1], /Child B/);
  assert.match(ls[4][1], /Child A/);
  assert.match(ls[5][1], /Loose task/);
  for (const [, h] of ls) assert.doesNotMatch(h, /Child C/, "a hidden epic's child shown");
  const shownAll = render(project, { ["view:" + P]: "grouped", ["show:" + P]: "all" });
  assert.equal([...shownAll.matchAll(/<h3/g)].length, 3, "Show all should give both epics and Unknown tasks");
  assert.match(shownAll, /Finished epic/);
});

test("kou-nest: a parent epic's section holds its sub-epics' tasks; Unknown tasks holds only tasks with no epic", async () => {
  const render = await renderer();
  const nested = {
    ...project,
    epics: [
      { id: "n-top", title: "Parent epic", status: "open", priority: 1, done: 1, total: 1, children: [{ id: "n-sub", title: "Sub epic", status: "closed" }] },
      { id: "n-sub", title: "Sub epic", status: "closed", priority: 1, done: 1, total: 1, children: [{ id: "n-t", title: "Sub task", status: "closed" }] },
    ],
    cards: [
      { id: "n-t", title: "Sub task", status: "closed", epic: "n-sub", priority: 1 },
      { id: "n-x", title: "Loose task", status: "open", epic: null, priority: 2 },
    ],
  };
  const html = render(nested, { ["view:" + P]: "grouped" });
  const heads = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
  assert.equal(heads.length, 2, `sections: ${heads.join(" | ")}`);
  assert.match(heads[0], /Parent epic/);
  assert.match(heads[1], /Unknown tasks/);
  const ls = lanes(html);
  assert.match(ls[4][1], /Sub task/, "sub-epic's task missing from the parent's Closed lane");
  assert.match(ls[4][1], />n-sub</, "sub-epic task should name its epic");
  for (const [, h] of ls.slice(5)) assert.doesNotMatch(h, /Sub task/, "sub-epic task leaked into Unknown tasks");
  assert.match(ls[5][1], /Loose task/);
  // Shown together, the sub-epic gets its own section and the task is not repeated under the parent.
  const all = render(nested, { ["view:" + P]: "grouped", ["show:" + P]: "all" });
  assert.equal((all.match(/Sub task/g) || []).length, 1, "task repeated across sections");
});

test("kou-tree: Tree mode shows the project root with top-level beads collapsed; a remembered open epic shows its children", async () => {
  const render = await renderer();
  const tree = {
    ...project,
    nodes: [
      { id: "d-ep1", title: "Live epic", type: "epic", status: "in_progress", priority: 1, parent: null, waits: [], agents: 0 },
      { id: "d-a", title: "Child A", type: "task", status: "closed", priority: 1, parent: "d-ep1", waits: [], agents: 0 },
      { id: "d-b", title: "Child B", type: "bug", status: "open", priority: 1, parent: "d-ep1", waits: ["d-x"], agents: 1 },
      { id: "d-x", title: "Loose task", type: "task", status: "open", priority: 2, parent: null, waits: [], agents: 0 },
      { id: "d-old", title: "Old closed", type: "task", status: "closed", priority: 2, parent: null, waits: [], agents: 0 },
    ],
  };
  const board = render(tree);
  assert.match(board, />Board</);
  assert.match(board, />Tree</);
  assert.doesNotMatch(board, /role="tree"/, "Board is the default mode");
  const shut = render(tree, { ["mode:" + P]: "tree" });
  assert.match(shut, /role="tree"/);
  assert.doesNotMatch(shut, /Group by epic/, "the board's grouping switch has no place in the tree");
  assert.match(shut, /aria-label="Which beads"/, "the tree has no Open | Closed | All filter of its own");
  assert.match(shut, /aria-pressed="true"[^>]*>(<[^>]+>)*Open</, "Open is not the tree's default");
  assert.doesNotMatch(shut, /Show closed/, "the board's Show filter is repeated above the tree");
  assert.match(shut, /Live epic/);
  assert.match(shut, /Loose task/);
  assert.doesNotMatch(shut, /Child B/, "children shown though the epic is collapsed");
  assert.doesNotMatch(shut, /Old closed/, "a closed root shown under Show open");
  const opened = render(tree, { ["mode:" + P]: "tree", ["tree:" + P]: ["d-ep1"] });
  assert.match(opened, /Child B/);
  assert.match(opened, /waits on d-x/);
  assert.match(opened, />bug</);
  assert.match(opened, />epic</);
  assert.doesNotMatch(opened, /Child A/, "a closed child shown under Show open");
  assert.match(render(tree, { ["mode:" + P]: "tree", ["tree:" + P]: ["d-ep1"], ["show:" + P]: "all" }), /Child A[\s\S]*Old closed|Old closed[\s\S]*Child A/);
});

test("kou-next: Next mode lists work in progress, then ready work numbered by priority, then blocked work with what it waits on", async () => {
  const render = await renderer();
  const n = (id, title, status, priority, extra = {}) => ({ id, title, type: "task", status, priority, parent: null, waits: [], agents: 0, ...extra });
  const html = render({ ...project, nodes: [
    n("d-ep1", "Live epic", "in_progress", 0, { type: "epic" }),
    n("d-p1", "Urgent one", "open", 1), n("d-p3", "Later one", "open", 3, { type: "bug" }),
    n("d-run", "Being built", "in_progress", 2, { agents: 1, parent: "d-ep1" }),
    n("d-wait", "Stuck one", "blocked", 0, { waits: ["d-p1"] }), n("d-done", "Finished", "closed", 0),
  ] }, { ["mode:" + P]: "next" });
  assert.match(html, />Next</);
  const order = ["Now", "Being built", "Up next", "Urgent one", "Later one", "Blocked", "Stuck one"].map((t) => html.indexOf(">" + t + "<"));
  assert.ok(order.every((i) => i >= 0), `missing a row or heading: ${order}`);
  assert.deepEqual([...order].sort((a, b) => a - b), order, "wrong order");
  assert.match(html, /waits on d-p1/);
  assert.doesNotMatch(html, /Finished|Live epic</, "closed work or an epic listed as next");
  assert.doesNotMatch(html, /role="tree"|Group by epic/);
});

test("kou-live: a spinner marks what is being worked on: an in-progress or agent-held card, its epic, its tree row and parent, its queue row", async () => {
  const render = await renderer();
  const nodes = (bStatus, agents) => [
    { id: "d-ep1", title: "Live epic", type: "epic", status: "open", priority: 1, parent: null, waits: [], agents: 0 },
    { id: "d-b", title: "Child B", type: "task", status: bStatus, priority: 1, parent: "d-ep1", waits: [], agents },
    { id: "d-x", title: "Loose task", type: "task", status: "open", priority: 2, parent: null, waits: [], agents: 0 },
  ];
  const make = (bStatus, agents) => ({ ...project,
    epics: project.epics.map((e) => ({ ...e, status: e.status === "in_progress" ? "open" : e.status })),
    cards: project.cards.map((c) => (c.id === "d-b" ? { ...c, status: bStatus, agents: agents ? [{ role: "builder", min: 3, over: false }] : [] } : c)),
    nodes: nodes(bStatus, agents) });
  const spins = (html) => (html.match(/title="being worked on"/g) || []).length;
  const card = (html, id) => (new RegExp(`aria-label="Open ${id}"[\\s\\S]*?(?=aria-label="Open |</section>)`).exec(html) || [""])[0];
  for (const [what, proj] of [["in progress", make("in_progress", 0)], ["open with an agent on it", make("open", 1)]]) {
    const board = render(proj);
    assert.ok(spins(card(board, "d-b")) > 0, `no spinner on a card that is ${what}`);
    assert.ok(spins(card(board, "d-ep1")) > 0, `no spinner on the epic of a card that is ${what}`);
    assert.equal(spins(card(board, "d-x")), 0, "spinner on an idle card");
    assert.ok(spins(render(proj, { ["mode:" + P]: "tree" })) > 0, `collapsed tree hides work that is ${what}`);
    assert.ok(spins(render(proj, { ["mode:" + P]: "next" })) > 0, `no spinner in the queue for work that is ${what}`);
  }
  const idle = make("open", 0);
  for (const mode of ["board", "tree", "next"]) assert.equal(spins(render(idle, { ["mode:" + P]: mode })), 0, `spinner in ${mode} with nothing being worked on`);
});

test("kou-md: bead text renders as Markdown without injecting HTML", async () => {
  const { build } = await import("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "kou-md-"));
  try {
    const entry = join(dir, "entry.jsx");
    writeFileSync(entry, `import { renderToString } from "react-dom/server";
import Markdown from ${JSON.stringify(join(src, "Markdown.jsx"))};
export const render = (text) => renderToString(<Markdown text={text} />);`);
    const out = join(dir, "entry.cjs");
    await build({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", outfile: out, jsx: "automatic",
      nodePaths: [join(root, "node_modules")], logLevel: "silent", define: { "process.env.NODE_ENV": '"production"' } });
    const { render } = createRequire(import.meta.url)(out);
    const html = render("Intro line\nsecond line\n\n## Success Criteria\n- One `command` runs **every** suite\n- [x] done item\n1. first\n2. second\n\n```\ncode <b>here</b>\n```\n<script>alert(1)</script> [docs](https://example.test/a) [bad](javascript:alert(1))");
    assert.match(html, /<h4[^>]*>Success Criteria<\/h4>/, "## is not a heading");
    assert.match(html, /<ul[\s\S]*<li[\s\S]*<code[^>]*>command<\/code>[\s\S]*<strong>every<\/strong>/, "list, inline code or bold missing");
    assert.match(html, /type="checkbox"[^>]*checked/, "task box missing");
    assert.match(html, /<ol[\s\S]*first[\s\S]*second/, "numbered list missing");
    assert.match(html, /Intro line<br\/>second line/, "a single line break was lost");
    assert.match(html, /<pre[^>]*>code &lt;b&gt;here&lt;\/b&gt;/, "code fence missing or not escaped");
    assert.doesNotMatch(html, /<script>/, "raw HTML was injected");
    assert.match(html, /href="https:\/\/example\.test\/a"/, "http link missing");
    assert.doesNotMatch(html, /href="javascript:/, "a javascript: link was made clickable");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("kou-agents: Agents mode lists each live agent with its role, issue and time against its box, and each run's budget", async () => {
  const render = await renderer();
  const proj = { ...project, stats: { agents: 2 },
    epics: project.epics.map((e) => (e.id === "d-ep1" ? { ...e, budget: { agents: 4, agentBudget: 12, hours: 1.5, hourBudget: 5, over: false } } : e)),
    cards: project.cards.map((c) => (c.id === "d-b" ? { ...c, stage: "built", agents: [{ role: "builder", min: 75, box: 60, over: true }, { role: "reviewer", min: 5, box: 30, over: false }] } : c)) };
  const html = render(proj, { ["mode:" + P]: "agents" });
  assert.match(html, />Agents</);
  assert.match(html, />Working now</);
  const rows = ["builder", "reviewer"].map((r) => html.indexOf(">" + r + "<"));
  assert.ok(rows[0] > 0 && rows[1] > rows[0], "agents missing, or not longest running first");
  assert.match(html, /75m of 60m · over its time box/);
  assert.match(html, /5m of 30m/);
  assert.match(html, /Child B/);
  assert.match(html, />built</);
  assert.match(html, /4\/12 agents · 1\.5\/5h/);
  assert.doesNotMatch(html, /role="tree"|Group by epic|Up next/);
  assert.match(render(project, { ["mode:" + P]: "agents" }), /No agent is working on this project right now/);
});

test("kj-xfm.18: Agents mode shows each live agent's brief and, per issue, the agents that finished and how", async () => {
  const render = await renderer();
  const log = [{ role: "builder", brief: "build the agent log", start: "2026-11-27T10:00:00Z", end: "2026-11-27T10:42:00Z", outcome: "done", resumed: false },
               { role: "reviewer", brief: "", start: "2026-11-27T10:45:00Z", end: "2026-11-27T11:00:00Z", outcome: "fail", resumed: true }];
  const proj = { ...project, stats: { agents: 1 },
    cards: project.cards.map((c) => (c.id === "d-b" ? { ...c, agents: [{ role: "builder", min: 5, box: 60, over: false, brief: "fix what the reviewer found" }], log } : c)) };
  const html = render(proj, { ["mode:" + P]: "agents" });
  assert.match(html, /fix what the reviewer found/);
  assert.match(html, />Finished</);
  assert.match(html, /d-b[\s\S]*>done<[\s\S]*42m[\s\S]*build the agent log[\s\S]*>fail<[\s\S]*15m[\s\S]*\(resumed\)/);
  assert.match(render(project, { ["mode:" + P]: "agents" }), /No agent has finished on this project yet/);
});
