---
status: approved
---
# Retro: kou-3qa

## Speed

| Run | Tasks | Agents (budget) | Working hours (budget) | Hand estimate | Faster than by hand? |
|---|---|---|---|---|---|
| kou-3qa project home | 2 | 4 (10) | 0.4 (4) | ~1.5 h (≈700 lines across server, page, tests, plus browser checks) | Yes, about 3×; plus a security defect a single session would likely have missed |

## Numbers
- First-pass check: 2/2 tasks passed the orchestrator's check first time; 0 bounces, 0 rebase conflicts (lanes did not overlap).
- Epic review: 1 blocking finding (DNS rebinding), fixed by the orchestrator in one commit with two tests red on the old code.
- Validation: 1 round, pass; 2 minor bugs deferred (kou-l7w, kou-cjd).
- Late friction: the planned acceptance commands were malformed (directory argument; a filtered run hangs) — caught by both builders, cost ~5 min.

## Changes
- Project (`FACTORY.md`): node acceptance form; evidence kept out of this public repo; lessons on the Host allow-list and on validating with a throwaway `KOUJOU_STATE`.
- Factory (koujou, see its `CHANGELOG.md`): `koujou init` without bd's extra instruction files, with the hook and the commit identity reported; node acceptance form and "read why it fails" in factory-plan; a last-landing security task's review folded into the epic review; ship from a worktree without `--delete-branch`, and a merge commit when the base holds unpushed commits; validators use their own browser when others share it.
- Removed: one per-task reviewer when the security task lands last.
