# koujou-ui: the live board

A live kanban of every beads project on the machine, for the koujou factory. Public repository. See the workspace `AGENTS.md` one level up for how it fits with koujou.

## Layout

| Path | What it is |
|---|---|
| `server/cli.js` | The command (`koujou-ui start|stop|status|install|uninstall|tui|add|remove|list|workspace|serve`) and the HTTP server on 127.0.0.1:8787. Node, no dependencies |
| `server/data.js` | Reads a project with one `bd export` and sorts its issues into the seven columns; live agents and budget, computed the way koujou does |
| `web/` | The React page, built by Vite into `dist/` |
| `dist/` | The built page. **Committed**, so installing from git needs no build |
| `test/` | `node:test`: column rules, budget, live agents, and the server against a real beads project |

## Contract with koujou (change both sides together)

- The project list is `~/.koujou/projects` (`KOUJOU_STATE` moves it); `koujou init` appends to it.
- Columns come from beads status, labels (`factory:awaiting-merge`, `factory:stuck`, `factory:needs-user`) and metadata koujou stamps: `built_at`, `merged_at`, `pr_merged_at`, `deployed_at`, `agent_live` (`role@time,…`), `agent_runs`, `agent_budget`, `time_budget_h`, `claimed_at`, `waited_s`, `waiting_since`.
- Time boxes (`BOX` in `server/data.js`) and the budget formula mirror `bin/koujou-spawned.py` and `bin/koujou-budget.py` in koujou.

## Rules

- `npm test` passes before pushing. A change under `web/` is followed by `npm run build`, and `dist/` is committed with it.
- `npm run dev` serves the page with hot reload, proxying to the running board on :8787.
- The server only reads beads. Anything that writes (the project list) needs the `X-Koujou: 1` header; keep it that way.
- Commits use the GitHub noreply identity (`rummykhan <12664104+rummykhan@users.noreply.github.com>`).
