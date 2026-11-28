---
status: approved
---
# Report: kou-3qa — project home and per-project kanban

**Shipped** (pending merge): R1–R7 as specified.

| Req | What | Task |
|---|---|---|
| R1 | Home list of projects, sorted, Filter, empty state with Add | kou-bvg |
| R2 | Add picker: folder browser (`/api/browse`), path field, workspace finds; any folder; bad path refused | kou-y5h, kou-bvg |
| R3 | Per-project stats: open / in progress / blocked / closed, waiting on you, live agents, budget, last change | kou-y5h, kou-bvg |
| R4 | Inline Remove with Confirm / Cancel, registry only | kou-bvg |
| R5 | `#/p/<path>` route, breadcrumb, reload / Back, unknown project | kou-bvg |
| R6 | Five beads-status columns, factory stage as a tag | kou-y5h, kou-bvg |
| R7 | Epic cards with done/total bar, expandable children, kept across refresh | kou-y5h, kou-bvg |

## Evidence
- Gate `npm test && npm run build`: 17/17 pass, bundle 156 kB, at 9c757c3.
- `koujou accept --parent kou-3qa`: both tasks pass; both red without their change.
- Epic review: fail on one blocking finding — no Host check, so DNS rebinding defeated the `X-Koujou` guard (new exposure via `/api/browse`; also older endpoints). Fixed by the orchestrator (Host allow-list: 127.0.0.1, localhost, [::1]; plus refusing line breaks in registry paths), pinned by two tests red on the old code.
- Validator (browser, light/dark, 600 px): pass on every criterion, cross-checked against the registry file and `bd list`. Screenshots kept outside the repo (they show local paths).

## Time
Build waves 14m48s; start to validated 23m52s; 1 validation round; 4 agents of a 10-agent budget, 0.4 h of 4 h.

## Deferred
- kou-8uy test/server.test.js hangs under a non-matching name filter
- kou-1zz pin "closed counts every closed issue" with an old close
- kou-l7w unreadable beads error is cut mid-path and leaks a temp path
- kou-cjd the Add picker requests /api/browse twice

## Not verified
Closed column's 7-day window with old closes; refresh time with 20 projects; `koujou-ui tui` (unchanged code path, tests pass).

## Decisions taken that you might reverse
- The per-task security review of kou-y5h was folded into the epic review (same diff, last landing).
- `waiting` counts every not-closed issue labelled needs-user/stuck (as the old `asks` did), not only `open` ones.
