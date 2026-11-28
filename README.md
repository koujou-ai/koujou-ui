# koujou-ui

A live kanban of every [beads](https://github.com/steveyegge/beads) project on your machine, in the browser or the terminal. Built for the [koujou software factory](https://github.com/koujou-ai/koujou), and works with any beads tracker.

Each project's issues are cards in seven columns:

| Column | A card is here when |
|---|---|
| **Backlog** | it is open and not part of an epic being built |
| **Active** | it is open, in an epic that is in progress (queued for the current run) |
| **In progress** | it is in progress and not built yet |
| **Code review** | it is built (`built_at`), landed on the epic branch (`merged_at`) or waiting for its pull request (`factory:awaiting-merge`) |
| **Merged** | its pull request is merged (`pr_merged_at`) |
| **Deployed** | the deploy carrying it is verified (`deployed_at`) |
| **Closed** | it was closed in the last 7 days |

Stuck work and anything waiting on you is flagged on its card and listed at the top. For an epic in progress, the bar shows its budget (agents and hours used against the budget) and any agent still live, red once it is past its time box. The stamps are the metadata koujou writes as work moves; any tool that writes the same keys gets the same columns.

## Use

Needs Node 18+ and `bd` on the PATH.

```bash
git clone https://github.com/koujou-ai/koujou-ui && cd koujou-ui
npm install -g .                   # puts `koujou-ui` on your PATH; no build, no dependencies
# or run it in place, without installing: node server/cli.js start

koujou-ui start          # http://127.0.0.1:8787, in the background
koujou-ui install        # keep it always running: a macOS LaunchAgent or a Linux systemd user unit
koujou-ui tui            # the same board in the terminal, refreshing every 5 seconds
```

Add projects from the page or from the shell. Any existing folder can be added; one without a `.beads/` shows on the board with a note to run `koujou init`. On the page, **Add** opens a folder browser starting at your home directory (folders holding a `.beads/` are marked) and lists the beads projects found under your workspace folders, three levels deep.

```bash
koujou-ui add ~/code/app ~/code/api
koujou-ui workspace ~/code      # where the page looks for projects
koujou-ui list | remove <path> | status | stop | uninstall
```

`--port N` (or `KOUJOU_BOARD_PORT`) changes the port. The list of projects is kept in `~/.koujou/projects` (`KOUJOU_STATE` moves it), the same file `koujou init` adds to.

## How it works

- `server/`: Node with no dependencies. It reads each project with one `bd export`, sorts the issues into columns (`server/data.js`) and serves the page and `/data.json` on 127.0.0.1 only. The page polls every 5 seconds.
- `web/`: a small React app built with Vite into `dist/`. `dist/` is committed, so installing from git needs no build step: run `npm run build` and commit it with any change under `web/`.
- It only reads beads. The page can change the list of projects; those requests need a custom header, so another website cannot make them.

## Develop

```bash
npm install
npm run dev            # Vite on :5173, proxying to a board on :8787
npm test               # column rules, budget, live agents, and the server against a real beads project
```

## License

MIT
