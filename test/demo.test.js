// `koujou-ui demo`: the seeded projects, read back through the board's own data rules. Never the real ~/.koujou.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let hasBd = true;
try { execFileSync("bd", ["version"], { stdio: "ignore" }); } catch { hasBd = false; }

test("kou-demo: seed makes three projects under a throwaway home, with work in every state the board shows", { skip: !hasBd && "bd not installed", timeout: 180_000 }, async () => {
  const { seed } = await import("../server/demo.js");
  const { projectData } = await import("../server/data.js");
  const root = mkdtempSync(join(tmpdir(), "kou-demo-"));
  try {
    const { home, state, paths } = seed(root);
    assert.deepEqual(paths.map((p) => p.slice(home.length)), ["/code/aurora", "/code/lighthouse", "/code/pantry"]);
    assert.deepEqual(readFileSync(join(state, "projects"), "utf8").trim().split("\n"), paths);
    const a = projectData(paths[0], "aurora");
    assert.ok(a.stats.open > 0 && a.stats.in_progress >= 3 && a.stats.blocked >= 2 && a.stats.deferred === 1 && a.stats.closed >= 1, JSON.stringify(a.stats));
    assert.equal(a.stats.agents, 2);
    assert.equal(a.stats.waiting, 1);
    assert.equal(a.epics.length, 2);
    assert.ok(a.epics.find((e) => e.status === "in_progress").budget, "the epic in progress has no budget");
    assert.ok(projectData(paths[2], "pantry").stats.closed === 2);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
