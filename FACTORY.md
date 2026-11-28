# Factory profile

## Project

koujou-ui: the live kanban of every beads project on this machine, for the koujou factory (`koujou board`). A Node HTTP server with no dependencies (`server/`) reads each registered project with `bd export` and serves `data.json`; a React page (`web/`, built by Vite into the committed `dist/`) renders it. Public repository github.com/koujou-ai/koujou-ui; developed next to `../koujou`, whose metadata contract it reads (see `AGENTS.md`).

## Commands

Run from the repo root.

| Purpose | Command |
|---|---|
| Install | `npm ci` |
| Local services | none (needs `bd` on the PATH) |
| Gate | `npm test && npm run build` |
| Run locally | `node server/cli.js serve --port <free port>` → `http://127.0.0.1:<port>` (use `KOUJOU_STATE=<tmp dir>` to keep a test registry away from the real `~/.koujou`) |
| Worktree setup | `npm ci`. Per worktree: its own `--port` and its own `KOUJOU_STATE` |
| Deploy | merge to `main`, then in the main checkout: `git pull && koujou-ui install` (the global install is a link to this checkout, so `dist/` there is what the live board serves) |
| Watch a deploy | `koujou-ui status` |
| Post-deploy smoke | `curl -sf http://127.0.0.1:8787/data.json >/dev/null && curl -sf http://127.0.0.1:8787/ | grep -q '<div id="root">'` |

Known gaps in the gate: the React page has no automated tests (only the server and data rules do); look and layout are checked by hand or by the validator in a browser.

## Baseline

2026-11-27, `4c5dccc` (main, one unpushed commit: `bd init`). `npm test`: 6 pass, 0 fail, twice. `npm run build`: green. A fresh worktree with `npm ci` passes both.

## Git policy

- Base branch: `main`
- Epic branch: `factory/<epic-id>`; task branches: `factory-task/<task-id>`
- Commits: short imperative subject, ending with the bead id. Identity: `rummykhan <12664104+rummykhan@users.noreply.github.com>` (set in this repo's git config). Factory builders commit on their own task branch; this overrides the "do not commit without clear authority" line in the beads block of `AGENTS.md`.
- A change under `web/` is followed by `npm run build` and the rebuilt `dist/` is committed with it.
- Push: epic branch when shipping. Task branches are never pushed.
- Integration: pull request to `main`, opened by the factory.
- Merge: factory, as soon as the pull request is mergeable; method: squash.
- Required human review: none. No CI and no branch protection on the repository.

## Deploy policy

- Environments: local only. The "production" board is the LaunchAgent on this machine at http://127.0.0.1:8787, serving from this checkout.
- Who triggers: the factory, after merge (`git pull && koujou-ui install` in the main checkout).
- Validation target: a production build served from the task/epic worktree on a free port, with `KOUJOU_STATE` pointing at a temp dir holding a throwaway beads project. Reading real projects read-only is also safe (the server only reads beads).
- Deployed validation: smoke only (above).
- Rollback: `git revert` the merge, `git pull && koujou-ui install`.

## Validation

Start the server from the worktree (`KOUJOU_STATE=$(mktemp -d) node server/cli.js serve --port <p>`), run `node server/cli.js demo --port <free port>` from the worktree: three made-up projects (epics, live agents, blocked tasks, an ask, closed work) under a throwaway home and state, so paths read `~/code/<name>` and nothing real is on screen; it removes them when stopped. Use the page in Playwright. For a single project of your own shape, `koujou demo <dir>` and a temp `KOUJOU_STATE`.
Never use: the real `~/.koujou` registry for add/remove tests (it is the owner's live board list).

## Test map

| Module | Exercise it through | Its state lives in | Cross-check, read-only | Access |
|---|---|---|---|---|
| Registry (`server/cli.js` add/remove/discover) | `POST /api/projects/add|remove`, `/api/workspaces` (header `X-Koujou: 1`), `koujou-ui add/remove/list` | `$KOUJOU_STATE/projects`, `$KOUJOU_STATE/workspaces` | `cat $KOUJOU_STATE/projects` | local: yes |
| Board data (`server/data.js`) | `GET /data.json` | each project's beads (read-only) | `bd export` / `bd show <id> --json` in the project | local: yes |
| Page (`web/src/`) | the browser at the served URL | browser `localStorage` (per project: mode, view, show filter, expanded epics and tree rows) | page state | local: yes |
| Delivery path | `gh pr checks`, `gh pr view` | GitHub | `gh pr view <n> --json state` | gh authed |

## QA

- Acceptance suite: `test/*.test.js` (`node:test`), in the gate.
- One task's tests: `node --test --test-force-exit --test-name-pattern "<id>" test/*.test.js` (files, not the directory; `--test-force-exit` because test/server.test.js never exits when the filter skips its tests, kou-8uy)
- Browser testing: Playwright via the MCP browser or `npx playwright`; not a dependency of the repo.
- Test accounts and seed data: none needed; seed a throwaway beads project.
- Evidence: in the run's scratch folder, not the repository: screenshots show local paths and project names, and this repository is public.

## Security review

- Lenses: `access`, `input`, `exposure`
- Trust boundaries: server binds 127.0.0.1; anything that writes or reveals the filesystem beyond registered projects needs the `X-Koujou: 1` header (forces a CORS preflight the server never grants).
- Out of bounds: none beyond the real registry.

## Prerequisites and secrets

- None. No secrets in this project.

## Docs map

| Artifact | Location |
|---|---|
| Work orders | `docs/factory/<slug>/` |
| Requirements | `<work order>/requirements.md` |
| Design | `<work order>/design.md` |
| Decision log | none |
| Pitfalls / lessons | Lessons below |
| Human roadmap | none |

## Beads

- Prefix: `kou`; sync: local only.
- Conventions: factory defaults.

## Limits

- `max_fix_attempts`: 3
- `max_fix_depth`: 3
- `max_rebases`: 3
- `max_parallel_builders`: 2   <!-- the page is one small App.jsx; more builders would collide -->
- Worktree root: `../.factory-worktrees/koujou-ui`

## Lessons

- 2026-11-27 (kou-3qa): the server binds 127.0.0.1, but a DNS-rebinding page is same-origin with it, so the `X-Koujou` header alone guards nothing; every request is checked against the Host allow-list in `serve()`. Keep it when adding endpoints.
- 2026-11-28: when the owner asks for something "like" another product, open that product in the browser and read its markup, styles and timings before building; the pixel trail took three guesses and then one measured build.
- 2026-11-28: a small change ships with `koujou ship --deploy` from its own branch (or worktree), with a bead from `koujou direct start`.
- 2026-11-27 (kou-3qa): validate with a throwaway `KOUJOU_STATE` and beads projects under the scratch folder; the browser shows real paths, so keep evidence out of the repo.

## Open questions

## Project rules

Read before touching code: `AGENTS.md` (this package) and `../AGENTS.md` (workspace). A change to what koujou stamps, its time boxes or its budget is a change here too.
