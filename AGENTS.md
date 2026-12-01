# koujou-ui: the live board (the page calls itself Koujou UI)

A live kanban of every beads project on the machine, for the koujou factory. Public repository. See the workspace `AGENTS.md` one level up for how it fits with koujou.

## Layout

| Path | What it is |
|---|---|
| `server/cli.js` | The command (`koujou-ui start|stop|status|install|uninstall|tui|add|remove|list|workspace|serve`) and the HTTP server on 127.0.0.1:8787. Node, no dependencies |
| `server/demo.js` | `koujou-ui demo`: seeds three made-up projects under a throwaway home and state, served on their own port |
| `server/data.js` | Reads a project with one `bd export` and sorts its issues into the seven columns; live agents and budget, computed the way koujou does |
| `web/` | The React page, built by Vite into `dist/` |
| `dist/` | The built page. **Committed**, so installing from git needs no build |
| `test/` | `node:test`: column rules, budget, live agents, and the server against a real beads project |

## Contract with koujou (change both sides together)

- The project list is `~/.koujou/projects` (`KOUJOU_STATE` moves it); `koujou init` appends to it.
- Columns come from beads status, labels (`factory:awaiting-merge`, `factory:stuck`, `factory:needs-user`) and metadata koujou stamps: `built_at`, `merged_at`, `pr_merged_at`, `deployed_at`, `agent_live` (`role@time,…`), `agent_brief` (JSON `{"role@time": brief}`), `agent_log` (JSON `[{role, brief, start, end, outcome, resumed?}]`), `agent_runs`, `agent_budget`, `time_budget_h`, `claimed_at`, `waited_s`, `waiting_since`, and a loop park: label `factory:parked` with metadata `parked` (JSON `{marker, arg, at, why}`) on the epic or run record, served as `parked` on each epic in `data.json` (the page does not show it yet).
- Time boxes, stage stamps, the held and awaiting-merge labels and the budget formula's numbers are `server/contract.json`, a copy of koujou's `bin/contract.json`; `server/data.js` reads them from it. Never edit one alone: `test/contract.test.js` fails when the copy differs from koujou's file (found beside this checkout, through the linked `koujou`, or `KOUJOU_SRC`) and runs the contract's budget cases against `budget()`, as koujou's static check does against `koujou budget`.

## Rules

- `npm test` passes before pushing. A change under `web/` is followed by `npm run build`, and `dist/` is committed with it.
- `npm run dev` serves the page with hot reload, proxying to the running board on :8787.
- The server only reads beads. Anything that writes (the project list) needs the `X-Koujou: 1` header; keep it that way.
- Commits use the GitHub noreply identity (`rummykhan <12664104+rummykhan@users.noreply.github.com>`).

<!-- BEGIN BEADS INTEGRATION v:1 profile:minimal hash:1105d646 -->
## Beads Issue Tracker

This project uses **bd (beads)** for issue tracking. Run `bd prime` to see full workflow context and commands.

### Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --claim  # Claim work
bd close <id>         # Complete work
```

### Rules

- Use `bd` for ALL task tracking — do NOT use TodoWrite, TaskCreate, or markdown TODO lists
- Run `bd prime` for detailed command reference and session close protocol
- Use `bd remember` for persistent knowledge — do NOT use MEMORY.md files

**Architecture in one line:** issues live in a local Dolt DB; sync uses `refs/dolt/data` on your git remote; `.beads/issues.jsonl` is a passive export. See https://github.com/gastownhall/beads/blob/main/docs/core-concepts/sync-concepts.md for details and anti-patterns.

## Agent Context Profiles

The managed Beads block is task-tracking guidance, not permission to override repository, user, or orchestrator instructions.

- **Conservative (default)**: Use `bd` for task tracking. Do not run git commits, git pushes, or Dolt remote sync unless explicitly asked. At handoff, report changed files, validation, and suggested next commands.
- **Minimal**: Keep tool instruction files as pointers to `bd prime`; use the same conservative git policy unless active instructions say otherwise.
- **Team-maintainer**: Only when the repository explicitly opts in, agents may close beads, run quality gates, commit, and push as part of session close. A current "do not commit" or "do not push" instruction still wins.

## Session Completion

This protocol applies when ending a Beads implementation workflow. It is subordinate to explicit user, repository, and orchestrator instructions.

1. **File issues for remaining work** - Create beads for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **Handle git/sync by active profile**:
   ```bash
   # Conservative/minimal/default: report status and proposed commands; wait for approval.
   git status

   # Team-maintainer opt-in only, unless current instructions forbid it:
   git pull --rebase
   git push
   git status
   ```
5. **Hand off** - Summarize changes, validation, issue status, and any blocked sync/commit/push step

**Critical rules:**
- Explicit user or orchestrator instructions override this Beads block.
- Do not commit or push without clear authority from the active profile or the current user request.
- If a required sync or push is blocked, stop and report the exact command and error.
<!-- END BEADS INTEGRATION -->

<!-- BEGIN BEADS CODEX SETUP: generated by bd setup codex -->
## Beads Issue Tracker

Use Beads (`bd`) for durable task tracking in repositories that include it. Use the `beads` skill at `.agents/skills/beads/SKILL.md` (project install) or `~/.agents/skills/beads/SKILL.md` (global install) for Beads workflow guidance, then use the `bd` CLI for issue operations.

### Quick Reference

```bash
bd ready                # Find available work
bd show <id>            # View issue details
bd update <id> --claim  # Claim work
bd close <id>           # Complete work
bd prime                # Refresh Beads context
```

### Rules

- Use `bd` for all task tracking; do not create markdown TODO lists.
- Run `bd prime` when Beads context is missing or stale. Codex 0.129.0+ can load Beads context automatically through native hooks; use `/hooks` to inspect or toggle them.
- Keep persistent project memory in Beads via `bd remember`; do not create ad hoc memory files.

**Architecture in one line:** issues live in a local Dolt DB; sync uses `refs/dolt/data` on your git remote; `.beads/issues.jsonl` is a passive export. See https://github.com/gastownhall/beads/blob/main/docs/core-concepts/sync-concepts.md for details and anti-patterns.
<!-- END BEADS CODEX SETUP -->

<!-- BEGIN SOFTWARE FACTORY — managed block. Edit through the factory (/factory-setup, /factory-run); keep these markers. -->
## How work gets done here

This project is delivered through the software factory. The project profile is [`FACTORY.md`](FACTORY.md): commands, the gate, git and deploy policy, QA, lessons learned. Read it before changing code.

- **Tasks live in beads** (`bd ready`, `bd show <id>`). Every task has acceptance criteria written before the code; work to them.
- **Pipeline:** requirements → design → plan → build → review → QA → validate, with the user approving requirements, design, plan and any deploy. Start a piece of work with `/factory`.
- **Nobody closes their own work.** A task is done when an independent review passes and the gate (`npm test && npm run build`) is green.
- **Need something only a human can provide** (a key, access, a decision)? Don't guess or stub silently: record it as a `factory:needs-user` bead and carry on with what does not depend on it.
- **Changed the system's shape?** Update the System design below in the same change.

## System design

_As built at `3b66a11` · updated 2026-11-27_

### Purpose
A local, read-only kanban of the beads projects registered on this machine, so the owner can watch koujou factory runs (columns, live agents, budgets, what waits on them).

### Components
| Component | Responsibility | Where |
|---|---|---|
| CLI and HTTP server | Registry (add/remove/discover), `data.json` snapshot (4 s cache), static page, background/LaunchAgent lifecycle, terminal view | `server/cli.js` |
| Board data | One `bd export` per project → cards (beads status, factory column and stage), epics with children, stats, live agents, epic budgets | `server/data.js` |
| Page | React on Primer, GitHub's design system (its light and dark themes follow the OS; layout is inline styles on Primer's tokens; `polish.css` holds only motion and hover; view changes cross-fade with the View Transitions API), hash-routed, a spinner until the first data: a sticky navbar on every page holding the emblem over a coloured rail (`Factory.jsx`: a factory drawn in 8px cells that builds itself row by row, with windows that change colour and chimney smoke that climbs cell by cell) above pixel paper (`Pixels.jsx`: 140 cells across with hairline lines that fade towards the middle, a one-cell-wide trail exactly under the pointer whose cells shrink away, on a canvas, and a 2x2 cluster in each top corner), both still under reduced motion, the list of projects with stats and agents working, filter, Add dialog (a path field and the list of what is on the board, each removable; it searches for nothing) and Remove with a confirmation (`Home.jsx`, `AddProject.jsx`); project kanban `#/p/<path>` with breadcrumbs and the project's path at the top of the page (not in the navbar); a spinner on whatever is in progress or has an agent live on it (a card, its epic, a tree row and its parents, a queue row, a project on home); an Epics lane (Show open/closed/all, default open) then five beads-status lanes that each scroll on their own, or with Group by epic one section per shown epic (holding its sub-epics' tasks) and a last Unknown tasks section (`Board.jsx`); a Board/Tree/Next/Agents switch, where Agents (`AgentsView.jsx`) lists each agent the factory has marked live (role, issue, its brief, minutes against its role's time box), each run's budget, and per issue the agents that finished (role, outcome, how long, brief), Next (`Next.jsx`) is the queue (in progress, then ready work numbered by priority then id, then blocked with what it waits on) and Tree (`Tree.jsx`) shows every bead under the project root by parent, collapsed by default, with its own Open/Closed/All filter beside Expand/Collapse all, and per row type, status, what it waits on and children closed; any card, tree row, epic or child opens the issue dialog (`Issue.jsx`: fields, times, epic, children, depends-on, metadata, comments, from `/api/issue`; text shown as Markdown by `Markdown.jsx`, a small renderer that builds elements and never injects HTML, or Raw; a Back button retraces visits to parents and children); view, show filter and expanded epics remembered per project in localStorage; polls `data.json` every 5 s | `web/src/` → `dist/` |

### Data model
- Registry: `$KOUJOU_STATE/projects` (one absolute path a line, any existing folder, beads or not; `koujou init` appends) and `$KOUJOU_STATE/workspaces` (folders searched for `.beads/`).
- Issues: read from each project's beads; nothing is stored by the board.

### Key flows
1. **Refresh:** page → `GET /data.json` → `snapshot()` → `projectData()` per registered project → JSON.
2. **Add a project:** Add dialog → a typed path → `POST /api/projects/add` → registry file. (`/api/discover` and `/api/workspaces` remain on the server for the CLI; the page does not use them.)
3. **Open a project:** home row → `#/p/<encoded path>` → `Board` renders that project from the same `data.json`.

### Interfaces
- `GET /data.json` `{generated, columns, titles, projects:[{name, path, beads, error?, stats, cards, asks, epics}]}`: `beads:false` (no `.beads/`) has `stats:null` and empty lists; `stats {open, in_progress, blocked, deferred, closed, waiting, agents, updated}` over all non-epic issues; each card adds `status` (beads status: hooked→in_progress, pinned→open, open with an unclosed blocker→blocked) and `stage` (`built|merged|awaiting merge|PR merged|deployed|null`); `nodes` holds every issue lightly (`id, title, type, status, priority, parent, waits, agents`) for the tree; `epics` holds every epic with `status, priority, children:[{id, title, status}], done, total` (and `budget` when in progress)
- `GET /api/discover`, `GET /api/browse?path=` (`{path, parent, home, dirs:[{name, path, beads}]}`), `POST /api/projects/add|remove {path}` (add: any existing folder, else 400), `POST /api/workspaces {workspaces}`, `GET /api/issue?path=&id=` (`{issue, children, comments}` for one issue of a board project: `bd show`, `bd list --parent`, `bd comments`; read-only) (POST, browse and issue need `X-Koujou: 1`)
- CLI: `koujou-ui start|stop|status|install|uninstall|tui|add|remove|list|workspace|serve|demo`

### External dependencies
| Service | Used for | Configured by | Stand-in for tests |
|---|---|---|---|
| `bd` CLI | reading issues | PATH | a throwaway beads project |

### Decisions that constrain changes
- No server dependencies; `dist/` committed so a git install needs no build. The page's libraries (React, Primer) are dev dependencies, since they only reach `dist/`.
- The owner does not want custom styling: use the design system's components and tokens (Primer on this branch), not bespoke CSS. The page must be predictable: it shows and changes only what the owner asked for, and does not search, guess or suggest (the Add dialog once listed projects it found by itself, and was cut for it). The pixel factory and pixel paper on the home page are the hand-drawn pieces, asked for by the owner.
- The page's columns are beads statuses; the factory columns (`column` on each card) remain for `koujou-ui tui`. Time boxes and budget come from `server/contract.json`, a copy of koujou's `bin/contract.json` held equal by `test/contract.test.js`.

### In progress
- none
<!-- END SOFTWARE FACTORY -->
