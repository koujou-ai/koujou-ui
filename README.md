<h1 align="center">koujou-ui</h1>

<p align="center">
  A live board of every <a href="https://github.com/steveyegge/beads">beads</a> project on your machine:<br>
  a kanban, a dependency tree, a what's-next queue and who is working on what, in the browser or the terminal.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2da44e"></a>
  <img alt="Node 18+" src="https://img.shields.io/badge/node-%E2%89%A5%2018-339933?logo=node.js&logoColor=white">
  <img alt="Server dependencies: none" src="https://img.shields.io/badge/server%20dependencies-none-0969da">
  <img alt="React 19" src="https://img.shields.io/badge/react-19-61dafb?logo=react&logoColor=white">
  <img alt="Design system: Primer" src="https://img.shields.io/badge/design%20system-Primer-8250df?logo=github&logoColor=white">
  <img alt="Tracker: beads" src="https://img.shields.io/badge/tracker-beads-e16f24">
  <img alt="Platforms: macOS and Linux" src="https://img.shields.io/badge/platform-macOS%20%7C%20Linux-6e7781">
  <a href="https://github.com/koujou-ai/koujou-ui/pulls"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-bf3989"></a>
</p>

<p align="center"><img alt="Koujou UI home: every project with its status bar, counts and agents working" src="docs/screenshots/home.png" width="900"></p>

Built for the [koujou software factory](https://github.com/koujou-ai/koujou) (*koujou*, 工場, is Japanese for factory), and works with any beads tracker. It only reads your beads; nothing is stored by the board.

## What you get

**Home.** Every project you added, with a status bar, counts per status, how many agents are working on it and what is waiting on you. Add any folder; remove one with a click.

**Board.** An Epics lane, then one lane per beads status: Open, In progress, Blocked, Deferred, Closed. Show open, closed or all epics, or group the lanes by epic. Each lane scrolls on its own.

<p align="center"><img alt="The board: an Epics lane and one lane per beads status" src="docs/screenshots/board.png" width="900"></p>

**Tree.** Every bead under its parent, collapsed until you open it: what it is (epic, task, bug, feature), its status, how many of its children are closed and what it still waits on.

<p align="center"><img alt="The tree: beads nested under their parents" src="docs/screenshots/tree.png" width="900"></p>

**Next.** The queue: what is being worked on, then what is ready to start, numbered in the order it will be picked (priority, then id), then what is blocked and on what.

<p align="center"><img alt="The queue: now, up next by priority, blocked" src="docs/screenshots/next.png" width="900"></p>

**Agents.** Who is working right now: each agent the factory has started and not yet heard back from, with its role, the bead it is on, how long it has run against its time box, and each run's budget of agents and hours.

**Details.** Click any card or row for the whole bead: fields, times, its epic, children and dependencies (each a click away, with Back to retrace your steps), the metadata koujou stamped on it, and its comments. Text is shown as Markdown, or Raw exactly as stored.

<p align="center"><img alt="A bead's details: status, times, children and its description as Markdown" src="docs/screenshots/details.png" width="900"></p>

A spinner marks whatever is being worked on: a task in progress or with an agent on it, its epic, and its project on the home page.

Light and dark follow your system. All motion stops when your system asks for reduced motion.

## Use

Needs Node 18+ and `bd` on the PATH.

```bash
git clone https://github.com/koujou-ai/koujou-ui && cd koujou-ui
npm install -g .                   # puts `koujou-ui` on your PATH; no build, no dependencies
# or run it in place, without installing: node server/cli.js start

koujou-ui start          # http://127.0.0.1:8787, in the background
koujou-ui install        # keep it always running: a macOS LaunchAgent or a Linux systemd user unit
koujou-ui tui            # the board in the terminal, refreshing every 5 seconds
koujou-ui demo           # try it on three made-up projects: http://127.0.0.1:8790, nothing of yours involved
```

Add projects from the page or from the shell. Any existing folder can be added; one without a `.beads/` shows on the board with a note to run `koujou init`. On the page, **Add** takes a folder's path and shows what is on the board, each with a Remove. Nothing is searched for or suggested: the board holds what you added.

```bash
koujou-ui add ~/code/app ~/code/api
koujou-ui list | remove <path> | status | stop | uninstall
```

`--port N` (or `KOUJOU_BOARD_PORT`) changes the port. The list of projects is kept in `~/.koujou/projects` (`KOUJOU_STATE` moves it), the same file `koujou init` adds to.

## With the koujou factory

The factory stamps metadata on each bead as work moves, and the board shows it:

| On the board | Comes from |
|---|---|
| A card's stage tag: built, merged, awaiting merge, PR merged, deployed | `built_at`, `merged_at`, `factory:awaiting-merge`, `pr_merged_at`, `deployed_at` |
| Agents working, and an agent past its time box in red | `agent_live` |
| An epic's budget: agents and hours used against the budget | `agent_runs`, `agent_budget`, `time_budget_h`, `claimed_at` |
| Waiting on you | the labels `factory:needs-user` and `factory:stuck` |

Any tool that writes the same keys gets the same board. The terminal view (`koujou-ui tui`) sorts cards into the factory's seven columns: backlog, active, in progress, code review, merged, deployed, closed.

## How it works

- `server/`: Node with no dependencies. It reads each project with one `bd export`, works out statuses, epics and stats (`server/data.js`) and serves the page and `/data.json` on 127.0.0.1 only. The page polls every 5 seconds.
- `web/`: a React app on [Primer](https://primer.style), GitHub's design system, built with Vite into `dist/`. `dist/` is committed, so installing from git needs no build step: run `npm run build` and commit it with any change under `web/`.
- It only reads beads. The page can change the list of projects and read one bead in full; those requests need a custom header and the board's own host name, so another website cannot make them.

## Develop

```bash
npm install
npm run dev            # Vite on :5173, proxying to a board on :8787
npm test               # status rules, budget, live agents, the server against a real beads project, the rendered page
```

The screenshots above show the made-up projects of `koujou-ui demo`.

## Contact

Rehan Manzoor · [rehan_manzoor@outlook.com](mailto:rehan_manzoor@outlook.com)

Issues and pull requests are welcome at [koujou-ai/koujou-ui](https://github.com/koujou-ai/koujou-ui).

## License

[MIT](LICENSE)
