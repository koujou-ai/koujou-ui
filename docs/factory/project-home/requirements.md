---
status: approved
lane: M
---
# Project home and per-project kanban

## Problem
The board opens straight onto one project's kanban, with every project squeezed into a tab row and adding projects hidden in a dialog that only finds folders under workspace roots. The owner wants a lightweight, GitHub-Desktop-like start: a list of their projects with stats, add any local folder, remove one, and open a project into its kanban.

## Goals
- See every registered project and how it is doing at a glance, from one page.
- Add or remove any local folder without leaving the page or touching the terminal.
- Open a project into a kanban that reads like beads itself, with epics showing their children.

## Non-goals
- Editing issues from the page (the server stays read-only on beads).
- A native OS folder dialog (the browser cannot return a path); no Electron.
- Git status, branches or diffs per project (GitHub Desktop's other half).
- Changing what koujou stamps or the budget/time-box formulas.

## Requirements

### R1 — Home page lists projects
The page at `/` (the home route) shows every registered project as one row: name, path (shortened with `~`), and stats (R3). Rows are sorted by name. A Filter box narrows the list by name or path as you type.
Acceptance:
- Given three registered projects, when the home page loads, then three rows appear in name order, each showing name and `~`-shortened path.
- Given the filter text `orb`, then only rows whose name or path contains `orb` (case-insensitive) remain.
- Given no registered projects, then the page shows an empty state saying there are no projects and an **Add** button, and no list.

### R2 — Add any local folder
An **Add** button opens a picker with two ways in: (a) a folder browser starting at the home directory, showing subfolders, a ".." entry to go up, an editable path field, and an **Add this folder** button; folders that already contain `.beads/` are marked; (b) "Found in your workspace": beads projects discovered under workspace folders and not yet registered, each with an Add button (today's discovery). Any existing directory may be added, beads or not.
Acceptance:
- Given the browser at `~/x`, when the user opens subfolder `y` then presses Add this folder, then `~/x/y` appears on the home list without a page reload.
- Given the user types a path into the path field that is not an existing directory, then Add is refused with a visible message and the registry is unchanged.
- Given a path already registered, when added again, then the list still holds it once.
- Given a folder with no `.beads/`, when added, then its row appears with the note "no beads tracker here — run `koujou init`" instead of stats, and opening it shows the same note instead of a kanban.
- The folder-listing endpoint refuses requests without the `X-Koujou: 1` header (403), as the write endpoints do.

### R3 — Stats per project
Each home row shows, for a beads project: counts of open, in progress, blocked and closed issues (epics excluded); the number of issues waiting on the user (`factory:needs-user` or `factory:stuck`), highlighted when non-zero; live agents (count) when any; the in-progress epic's budget (`agents/budget · hours/budget h`) flagged when over; and when the project last changed (relative time, from the newest `updated_at`/`closed_at`). A project whose beads cannot be read shows its error.
Acceptance:
- Given a project with 2 open, 1 in_progress, 1 blocked, 3 closed tasks and one epic, then the row reads open 2 · in progress 1 · blocked 1 · closed 3.
- Given one task labelled `factory:needs-user`, then the row shows "1 waiting on you" in the alert colour.
- Given an in-progress epic over budget, then the row shows its budget in the over colour.

### R4 — Remove a project
Each row has a Remove action. It asks for confirmation inline (not a browser `confirm()` dialog) and then removes the project from the registry only; nothing on disk is touched.
Acceptance:
- Given a registered project, when the user presses Remove then confirms, then the row disappears and `$KOUJOU_STATE/projects` no longer lists it; the project folder still exists.
- When the user presses Remove then cancels, nothing changes.

### R5 — Open a project, breadcrumbs back
Clicking a row opens that project's kanban at its own URL (bookmarkable, survives reload, browser Back returns home). A breadcrumb bar on top reads `Projects / <name>`; clicking `Projects` returns to the home list.
Acceptance:
- When the user clicks a row, then the URL changes and the kanban for that project shows with the breadcrumb `Projects / <name>`.
- When the user reloads that URL, the same project's kanban shows.
- When the user clicks `Projects` in the breadcrumb, or presses browser Back, the home list shows.
- Given a URL for a project that is not registered, then the page says so with a link back to Projects.

### R6 — Kanban columns by beads status
The project kanban has five columns: Open, In progress, Blocked, Deferred, Closed, from each issue's beads status (`hooked` counts as In progress; `pinned` as Open). An open issue whose blockers are not all closed also sits in Blocked. Closed shows the most recently closed first. Each card keeps its id, title, type, priority, live agents, held labels and tags; when koujou has stamped a stage, the card shows it as a tag (`built`, `merged`, `PR merged`, `deployed`, `awaiting merge`). The epic filter, card filter, budget line and "waiting on you" strip stay.
Acceptance:
- Given issues with statuses open, in_progress, blocked, deferred, closed, then each lands in the matching column.
- Given an open task that depends on an open task, then it shows under Blocked.
- Given a task with `deployed_at` set and status in_progress, then it is under In progress with a `deployed` tag.

### R7 — Epics show their children
Epics are cards in their status column, marked as epics, with a progress bar and `done/total` of their children (closed / all children). A toggle on the card expands a list of every child: id, title and a status dot. Children also keep their own cards in their own columns. Selecting an epic in the epic filter still narrows the board to its children (and the epic itself).
Acceptance:
- Given an epic with 4 children, 1 closed, then its card shows 1/4 and a bar a quarter full.
- When the user expands the epic card, then the four children are listed with their status; collapsing hides them.
- Expanded state survives the 5-second refresh.

## Constraints
- Lightweight: no new runtime dependencies on the server. (Superseded 2026-11-27 by the owner: the page uses Material UI, no custom styling; bundle limit 600 kB, kou-cfp. The folder browser of R2 was replaced by a path field, PR #3.)
- The server stays read-only on beads. New endpoints that read the filesystem require the `X-Koujou: 1` header. Binds 127.0.0.1 only.
- The `koujou-ui tui` view and the `data.json` fields koujou relies on keep working (existing tests pass).
- Works in light and dark (the page's existing theme variables).
- Home with 20 projects refreshes in under 2 s (one `bd export` each, as today).

## Assumptions
- Routing uses the URL hash (`#/`, `#/p/<encoded path>`), so the static server needs no change and reload works.
- Closed issues: all are counted in stats; the Closed column shows those closed in the last 7 days plus a "show all" (today's limit of 40 per column stays).
- The folder browser shows directories only, hides dot-folders except `.beads` markers, and starts at the home directory.
- Removing a project is registry-only; there is no "delete from disk".
- The old tab row and Projects dialog go away, replaced by the home page; workspace-folder editing moves into the Add picker's "Found in your workspace" section.

## Prerequisites
| # | What | Needed by | Why | Status | If unavailable |
|---|---|---|---|---|---|
| — | none | | Local-only tool; `bd` and `gh` already on this machine | — | — |

## Open questions
None.
