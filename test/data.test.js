import { test } from "node:test";
import assert from "node:assert/strict";
import { agentLog, column, liveAgents, budget } from "../server/data.js";

const running = { status: "in_progress" };

test("an open task outside a running epic is backlog; inside one, active", () => {
  assert.equal(column({ status: "open" }, null), "backlog");
  assert.equal(column({ status: "open" }, { status: "open" }), "backlog");
  assert.equal(column({ status: "open" }, running), "active");
});

test("a task moves through in progress, code review, merged, deployed, closed by its stamps", () => {
  assert.equal(column({ status: "in_progress", metadata: {} }, running), "in_progress");
  assert.equal(column({ status: "in_progress", metadata: { built_at: "2026-11-27T10:00:00Z" } }, running), "code_review");
  assert.equal(column({ status: "in_progress", labels: ["factory:awaiting-merge"] }, running), "code_review");
  assert.equal(column({ status: "in_progress", metadata: { pr_merged_at: "x" } }, running), "merged");
  assert.equal(column({ status: "in_progress", metadata: { pr_merged_at: "x", deployed_at: "y" } }, running), "deployed");
  assert.equal(column({ status: "closed", metadata: { deployed_at: "y" } }, running), "closed");
});

test("live agents: age, over the time box, and dropped once their stage is stamped", () => {
  const now = Date.parse("2026-11-27T12:00:00Z");
  const a = liveAgents({ agent_live: "reviewer@2026-11-27T11:15:00Z,builder@2026-11-27T11:50:00Z" }, now);
  assert.deepEqual(a, [{ role: "reviewer", min: 45, box: 30, over: true, since: "2026-11-27T11:15:00.000Z" }, { role: "builder", min: 10, box: 60, over: false, since: "2026-11-27T11:50:00.000Z" }]);
  assert.deepEqual(liveAgents({ agent_live: "builder@2026-11-27T11:00:00Z", built_at: "2026-11-27T11:30:00Z" }, now), []);
});

test("budget: three agents per task (at least ten), the user's raise wins, waiting time does not count", () => {
  const now = Date.parse("2026-11-27T12:00:00Z");
  const epic = { metadata: { claimed_at: "2026-11-27T06:00:00Z", agent_runs: 2, waited_s: 7200 } };
  const kids = [{ issue_type: "task", metadata: { agent_runs: 3 } }, { issue_type: "task", metadata: {} }];
  const b = budget("/nonexistent", epic, kids, now);
  assert.deepEqual(b, { agents: 5, agentBudget: 10, hours: 4, hourBudget: 4, over: false });
  const raised = budget("/nonexistent", { ...epic, metadata: { ...epic.metadata, agent_budget: 3 } }, kids, now);
  assert.equal(raised.over, true);
});

test("kj-xfm.18: a live agent carries its brief from agent_brief; old agent_live without one reads as before", () => {
  const now = Date.parse("2026-11-27T12:00:00Z");
  const meta = { agent_live: "builder@2026-11-27T11:50:00Z,reviewer@2026-11-27T11:55:00Z",
                 agent_brief: JSON.stringify({ "builder@2026-11-27T11:50:00Z": "build the agent log" }) };
  const [b, r] = liveAgents(meta, now);
  assert.equal(b.brief, "build the agent log");
  assert.equal("brief" in r, false);
  assert.deepEqual(liveAgents({ agent_live: "builder@2026-11-27T11:50:00Z", agent_brief: "not json" }, now),
    [{ role: "builder", min: 10, box: 60, over: false, since: "2026-11-27T11:50:00.000Z" }]);
});

test("kj-xfm.18: agentLog reads agent_log, adds agents ended by their stage stamp once, and is empty for old data", () => {
  const log = [{ role: "builder", brief: "b", start: "2026-11-27T10:00:00Z", end: "2026-11-27T10:40:00Z", outcome: "done" },
               { role: "builder", brief: "b", start: "2026-11-27T10:50:00Z", end: "2026-11-27T11:00:00Z", outcome: "reported", resumed: true }];
  const got = agentLog({ agent_log: JSON.stringify(log) });
  assert.deepEqual(got.map((e) => [e.outcome, e.resumed, e.brief]), [["done", false, "b"], ["reported", true, "b"]]);
  const stamped = agentLog({ agent_log: JSON.stringify(log), agent_live: "reviewer@2026-11-27T11:10:00Z",
                             agent_brief: JSON.stringify({ "reviewer@2026-11-27T11:10:00Z": "review it" }), reviewed_at: "2026-11-27T11:30:00Z" });
  assert.deepEqual(stamped[2], { role: "reviewer", brief: "review it", start: "2026-11-27T11:10:00Z", end: "2026-11-27T11:30:00Z", outcome: "reviewed", resumed: false });
  const logged = [...log, { role: "reviewer", start: "2026-11-27T11:10:00Z", end: "2026-11-27T11:30:00Z", outcome: "reviewed" }];
  assert.equal(agentLog({ agent_log: JSON.stringify(logged), agent_live: "reviewer@2026-11-27T11:10:00Z", reviewed_at: "2026-11-27T11:30:00Z" }).length, 3);
  assert.deepEqual(agentLog({ agent_live: "builder@2026-11-27T11:50:00Z" }), []);
  assert.deepEqual(agentLog({}), []);
  assert.deepEqual(agentLog({ agent_log: "garbage" }), []);
});
