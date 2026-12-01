// The contract with koujou (server/contract.json, a copy of koujou's bin/contract.json): the board's budget gives what
// the shared cases say, and where a koujou checkout can be found the copy is that file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOX, CONTRACT, budget, park } from "../server/data.js";

const here = dirname(fileURLToPath(import.meta.url));

// koujou's own file: KOUJOU_SRC, a checkout beside this one, or the checkout the `koujou` on the PATH is linked to.
function koujouContract() {
  const linked = () => {
    try { return join(dirname(realpathSync(execFileSync("which", ["koujou"], { encoding: "utf8" }).trim())), ".."); } catch { return null; }
  };
  for (const dir of [process.env.KOUJOU_SRC, join(here, "..", "..", "koujou"), linked()]) {
    if (dir && existsSync(join(dir, "bin", "contract.json"))) return join(dir, "bin", "contract.json");
  }
  return null;
}

test("the board's copy of the contract is koujou's", (t) => {
  const file = koujouContract();
  if (!file) return t.skip("no koujou checkout found (set KOUJOU_SRC)");
  assert.deepEqual(CONTRACT, JSON.parse(readFileSync(file, "utf8")), `server/contract.json differs from ${file}: change both together`);
});

test("time boxes come from the contract", () => {
  assert.equal(BOX, CONTRACT.boxes);
  assert.ok(Object.values(BOX).every((m) => Number.isFinite(m) && m > 0));
});

test("a park is read from the label and metadata koujou loop writes; a closed or unlabelled issue has none", () => {
  const meta = { parked: JSON.stringify({ marker: "STOP", arg: "over budget", at: "2026-11-29T10:00:00Z", why: "STOP over budget" }) };
  assert.deepEqual(park({ status: "in_progress", labels: ["factory:parked"], metadata: meta }),
    { marker: "STOP", arg: "over budget", at: "2026-11-29T10:00:00Z", why: "STOP over budget" });
  assert.equal(park({ status: "closed", labels: ["factory:parked"], metadata: meta }), null);
  assert.equal(park({ status: "in_progress", labels: [], metadata: meta }), null);
  assert.deepEqual(park({ status: "open", labels: ["factory:parked"], metadata: { parked: "not json" } }), { marker: "", arg: "", at: "", why: "" });
});

for (const c of CONTRACT.budget_cases) {
  test(`budget: ${c.name}`, () => {
    const b = budget("/nonexistent", c.holder, c.issues, Date.parse(c.now), (name) => c.profile[name] ?? null);
    assert.deepEqual({ runs: b.agents, agents: b.agentBudget, hours: b.hourBudget, used_h: b.hours, over: b.over },
      { runs: c.expect.runs, agents: c.expect.agents, hours: c.expect.hours, used_h: c.expect.used_h, over: c.expect.over });
  });
}
