#!/usr/bin/env node
// koujou-ui: a live kanban of every beads project on this machine.
//   koujou-ui start|stop|status [--port N]   run it in the background (default port 8787)
//   koujou-ui install|uninstall              keep it always running (macOS LaunchAgent, Linux systemd user unit)
//   koujou-ui tui [<project>] [--once]       the same columns in the terminal, refreshing every 5 seconds
//   koujou-ui add <path>... | remove <path> | list | workspace [<dir>...]
//   koujou-ui serve [--port N]               run in the foreground
//   koujou-ui demo [--port N]                a board of made-up projects under a throwaway home (default port 8790)
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir, platform, tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { COLUMNS, ISSUE_ID, TITLES, issueDetail, projectData } from "./data.js";
import { seed } from "./demo.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, "..", "dist");
// Shared with the koujou factory, which registers each project it sets up.
const STATE = process.env.KOUJOU_STATE || join(homedir(), ".koujou");
const REG = join(STATE, "projects"), WS = join(STATE, "workspaces"), PIDF = join(STATE, "board.pid");
const LABEL = "dev.koujou.board";

// ---------- registry ----------
const lines = (f) => { try { return readFileSync(f, "utf8").split("\n").map((s) => s.trim()).filter(Boolean); } catch { return []; } };
const hasBeads = (p) => existsSync(join(p, ".beads"));
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const save = (f, items) => { mkdirSync(STATE, { recursive: true }); writeFileSync(f, items.map((i) => i + "\n").join("")); };
// Any folder may be on the board; one with no .beads/ shows as such. Folders that no longer exist drop off.
export const projects = () => [...new Set(lines(REG))].filter(isDir);
const expand = (p) => resolve(p.replace(/^~(?=$|\/)/, homedir()));

export function add(paths) {
  const have = projects();
  const said = [];
  for (const raw of paths) {
    const p = expand(raw);
    if (!isDir(p)) said.push(`  skip  ${p} (not a folder)`);
    else if (have.includes(p)) said.push(`  ok    ${p}`);
    else { have.push(p); said.push(`  added ${p}`); }
  }
  save(REG, have);
  return said;
}
const remove = (p) => save(REG, projects().filter((x) => x !== expand(p)));

export function workspaces() {
  const ws = lines(WS);
  return ws.length ? ws : [...new Set(projects().map((p) => dirname(p)))].sort();
}

// Folders with a .beads/ up to three levels under each workspace folder, not yet on the board.
export function discover() {
  const have = new Set(projects()), found = new Set();
  const skip = new Set(["node_modules", ".git", ".factory-worktrees", "dist", "build", ".next", "cdk.out"]);
  for (const root of workspaces()) {
    const stack = [[root, 0]];
    while (stack.length) {
      const [d, depth] = stack.pop();
      if (hasBeads(d)) { if (!have.has(d)) found.add(d); continue; }
      if (depth >= 3) continue;
      let names = [];
      try { names = readdirSync(d); } catch { continue; }
      for (const n of names) {
        if (n.startsWith(".") || skip.has(n)) continue;
        const c = join(d, n);
        try { if (statSync(c).isDirectory()) stack.push([c, depth + 1]); } catch {}
      }
    }
  }
  return [...found].sort();
}

// ---------- data ----------
let cache = { at: 0, body: null };
export function snapshot(force = false) {
  if (!force && cache.body && Date.now() - cache.at < 4000) return cache.body;
  const out = { generated: new Date().toISOString(), columns: COLUMNS, titles: TITLES, projects: [] };
  for (const p of projects()) {
    if (!hasBeads(p)) { out.projects.push({ name: basename(p), path: p, beads: false, stats: null, cards: [], asks: [], epics: [] }); continue; }
    try { out.projects.push(projectData(p, basename(p))); }
    catch (e) { out.projects.push({ name: basename(p), path: p, beads: true, error: String(e.message || e).slice(0, 300), stats: null, cards: [], asks: [], epics: [] }); }
  }
  cache = { at: Date.now(), body: JSON.stringify(out) };
  return cache.body;
}

// The subfolders of a folder, for the page's folder picker: directories only, dot-folders hidden, beads ones marked.
export function browse(raw) {
  const p = expand(raw || "~");
  const names = readdirSync(p);
  const dirs = names.filter((n) => !n.startsWith(".")).map((n) => ({ name: n, path: join(p, n) }))
    .filter((d) => isDir(d.path)).map((d) => ({ ...d, beads: hasBeads(d.path) }))
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.name.localeCompare(b.name));
  return { path: p, parent: p === dirname(p) ? null : dirname(p), home: homedir(), dirs };
}

// ---------- server ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

export function serve(port) {
  const server = createServer((req, res) => {
    const send = (code, body, type = "application/json") => {
      res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
      res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };
    // Only the board's own name: a DNS-rebinding page (attacker.example resolved to 127.0.0.1) would otherwise be
    // same-origin with the board and could send X-Koujou without a preflight. Any port, for the Vite dev proxy.
    const host = String(req.headers.host || "").replace(/:\d+$/, "").toLowerCase();
    if (!["127.0.0.1", "localhost", "[::1]"].includes(host)) return send(403, { error: "forbidden host" });
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET") {
      if (url.pathname === "/data.json") return send(200, snapshot());
      if (url.pathname === "/api/discover") return send(200, { workspaces: workspaces(), found: discover() });
      if (url.pathname === "/api/browse") {
        // Lists folders anywhere on the machine, so it needs the page's own header like the writes do.
        if (req.headers["x-koujou"] !== "1") return send(403, { error: "forbidden" });
        const raw = url.searchParams.get("path") || "~";
        if (!isDir(expand(raw))) return send(400, { error: `not a readable folder: ${expand(raw)}` });
        try { return send(200, browse(raw)); } catch { return send(400, { error: `not a readable folder: ${expand(raw)}` }); }
      }
      if (url.pathname === "/api/issue") {
        // One issue in full, from a project on the board only. Same header as the writes: it reveals issue text.
        if (req.headers["x-koujou"] !== "1") return send(403, { error: "forbidden" });
        const path = url.searchParams.get("path") || "", id = url.searchParams.get("id") || "";
        if (!projects().includes(path)) return send(404, { error: "not a project on the board" });
        if (!ISSUE_ID.test(id)) return send(400, { error: "bad issue id" });
        return issueDetail(path, id).then((d) => send(200, d), () => send(404, { error: `no issue ${id} in ${basename(path)}` }));
      }
      const file = join(DIST, url.pathname === "/" ? "index.html" : url.pathname);
      if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
        return send(404, existsSync(join(DIST, "index.html")) ? "not found" : "the page is not built: run `npm run build`", "text/plain");
      }
      return send(200, readFileSync(file), TYPES[extname(file)] || "application/octet-stream");
    }
    if (req.method === "POST") {
      // A custom header makes any cross-site request need a CORS preflight, which this server never grants, so only
      // the board's own page can change the registry.
      if (req.headers["x-koujou"] !== "1") return send(403, { error: "forbidden" });
      let raw = "";
      req.on("data", (c) => { raw += c; if (raw.length > 1e5) req.destroy(); });
      req.on("end", () => {
        let body;
        try { body = JSON.parse(raw || "{}"); } catch { return send(400, { error: "bad json" }); }
        if (!body || typeof body !== "object") return send(400, { error: "bad json" });
        // The registry files are one path a line: a path with a line break would write a second entry.
        const paths = [body.path, ...(Array.isArray(body.workspaces) ? body.workspaces : [])];
        if (paths.some((x) => /[\r\n]/.test(String(x ?? "")))) {
          return send(400, { error: "a path may not contain a line break" });
        }
        if (url.pathname === "/api/projects/add") {
          const p = expand(String(body.path || ""));
          if (!body.path || !isDir(p)) return send(400, { error: `not a folder: ${body.path ? p : ""}` });
          add([p]);
        }
        else if (url.pathname === "/api/projects/remove") remove(String(body.path || ""));
        else if (url.pathname === "/api/workspaces") save(WS, (body.workspaces || []).map((w) => String(w).trim()).filter(Boolean).map(expand));
        else return send(404, { error: "not found" });
        snapshot(true);
        send(200, { ok: true, projects: projects() });
      });
      return;
    }
    send(405, { error: "method not allowed" });
  });
  server.listen(port, "127.0.0.1");
  return server;
}

// ---------- background and always running ----------
function running() {
  try {
    const [pid, port] = readFileSync(PIDF, "utf8").trim().split(/\s+/).map(Number);
    process.kill(pid, 0);
    return { pid, port };
  } catch { return null; }
}
function stop() {
  const r = running();
  if (r) { try { process.kill(r.pid, "SIGTERM"); } catch {} }
  try { unlinkSync(PIDF); } catch {}
  return r;
}

function install(port) {
  const node = process.execPath, me = fileURLToPath(import.meta.url);
  mkdirSync(STATE, { recursive: true });
  stop();
  if (platform() === "darwin") {
    const plist = join(homedir(), "Library/LaunchAgents", `${LABEL}.plist`);
    mkdirSync(dirname(plist), { recursive: true });
    writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${node}</string><string>${me}</string><string>serve</string><string>--port</string><string>${port}</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${process.env.PATH}</string><key>KOUJOU_STATE</key><string>${STATE}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${join(STATE, "board.log")}</string>
  <key>StandardErrorPath</key><string>${join(STATE, "board.log")}</string>
</dict></plist>
`);
    try { execFileSync("launchctl", ["unload", plist], { stdio: "ignore" }); } catch {}
    execFileSync("launchctl", ["load", "-w", plist]);
  } else if (platform() === "linux") {
    const unit = join(homedir(), ".config/systemd/user/koujou-board.service");
    mkdirSync(dirname(unit), { recursive: true });
    writeFileSync(unit, `[Unit]\nDescription=koujou-ui board\n[Service]\nEnvironment=PATH=${process.env.PATH}\nEnvironment=KOUJOU_STATE=${STATE}\nExecStart=${node} ${me} serve --port ${port}\nRestart=always\n[Install]\nWantedBy=default.target\n`);
    execFileSync("systemctl", ["--user", "daemon-reload"]);
    execFileSync("systemctl", ["--user", "enable", "--now", "koujou-board.service"]);
  } else {
    throw new Error("install supports macOS and Linux; use `start` elsewhere");
  }
  return `board installed: always running at http://127.0.0.1:${port} (uninstall to remove)`;
}

function uninstall() {
  if (platform() === "darwin") {
    const plist = join(homedir(), "Library/LaunchAgents", `${LABEL}.plist`);
    try { execFileSync("launchctl", ["unload", "-w", plist], { stdio: "ignore" }); } catch {}
    try { unlinkSync(plist); } catch {}
  } else if (platform() === "linux") {
    try { execFileSync("systemctl", ["--user", "disable", "--now", "koujou-board.service"], { stdio: "ignore" }); } catch {}
    try { unlinkSync(join(homedir(), ".config/systemd/user/koujou-board.service")); } catch {}
  }
  stop();
  return "board uninstalled";
}

// ---------- terminal ----------
async function tui(only, once) {
  for (;;) {
    const d = JSON.parse(snapshot(true));
    const out = [`koujou ui · ${new Date().toLocaleTimeString()} · ctrl-c to quit`, ""];
    for (const p of d.projects) {
      if (only && only !== p.name) continue;
      const n = Object.fromEntries(COLUMNS.map((c) => [c, p.cards.filter((x) => x.column === c).length]));
      out.push(`${p.name}${p.error ? "  ERROR " + p.error : ""}`);
      out.push("  " + COLUMNS.map((c) => `${TITLES[c]} ${n[c]}`).join(" · "));
      for (const e of p.epics.filter((e) => e.status === "in_progress")) {
        const b = e.budget;
        out.push(`  ▶ ${e.id} ${e.title.slice(0, 60)}${b ? `  ${b.agents}/${b.agentBudget} agents, ${b.hours}/${b.hourBudget}h${b.over ? "  OVER BUDGET" : ""}` : ""}`);
      }
      for (const c of p.cards.filter((c) => ["in_progress", "code_review", "merged", "deployed"].includes(c.column) || c.held.length)) {
        const ag = c.agents.map((a) => `[${a.role} ${a.min}m${a.over ? " OVER" : ""}]`).join(" ");
        out.push(`    ${TITLES[c.column].padEnd(12)} ${c.id.padEnd(12)} ${c.title.slice(0, 58)}${c.held.length ? " !" + c.held.join(",") : ""} ${ag}`);
      }
      out.push("");
    }
    process.stdout.write((once ? "" : "\x1b[2J\x1b[H") + out.join("\n") + "\n");
    if (once) return;
    await new Promise((r) => setTimeout(r, 5000));
  }
}

// ---------- main ----------
async function main(argv) {
  const pi = argv.indexOf("--port");
  const port = pi >= 0 ? Number(argv[pi + 1]) : Number(process.env.KOUJOU_BOARD_PORT || 8787);
  const args = argv.filter((a, i) => !(i === pi || i === pi + 1) || pi < 0);
  const [cmd = "status", ...rest] = args;
  switch (cmd) {
    case "add": return console.log(add(rest.length ? rest : ["."]).join("\n"));
    case "remove": if (!rest[0]) throw new Error("usage: remove <path>"); remove(rest[0]); return;
    case "list": return console.log(projects().join("\n") || "no projects on the board (add <path>)");
    case "workspace": if (rest.length) save(WS, rest.map(expand)); return console.log(workspaces().join("\n"));
    case "serve": mkdirSync(STATE, { recursive: true }); writeFileSync(PIDF, `${process.pid} ${port}`); serve(port); return;
    case "demo": {
      // Its own state and its own home, so the real board and real paths are never involved; gone when it stops.
      const root = mkdtempSync(join(tmpdir(), "koujou-ui-demo-"));
      console.log("building three demo projects…");
      const { home, state } = seed(root);
      const p = pi >= 0 ? port : 8790;
      console.log(`demo board: http://127.0.0.1:${p}  (ctrl-c to stop; it leaves nothing behind)`);
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "serve", "--port", String(p)],
                          { stdio: "inherit", env: { ...process.env, HOME: home, KOUJOU_STATE: state } });
      const end = () => { child.kill(); rmSync(root, { recursive: true, force: true }); process.exit(0); };
      process.on("SIGINT", end); process.on("SIGTERM", end);
      return new Promise((done) => child.on("exit", () => { rmSync(root, { recursive: true, force: true }); done(); }));
    }
    case "tui": return tui(rest.find((a) => a !== "--once"), rest.includes("--once"));
    case "install": {
      const said = install(port);
      for (let i = 0; i < 50 && !running(); i++) await new Promise((r) => setTimeout(r, 100));
      return console.log(running() ? said : said + "\n(not answering yet; see " + join(STATE, "board.log") + ")");
    }
    case "uninstall": return console.log(uninstall());
    case "start": {
      const r = running();
      if (r) return console.log(`board already running: http://127.0.0.1:${r.port}`);
      if (hasBeads(process.cwd())) add([process.cwd()]);
      mkdirSync(STATE, { recursive: true });
      const log = openSync(join(STATE, "board.log"), "a");
      spawn(process.execPath, [fileURLToPath(import.meta.url), "serve", "--port", String(port)],
            { detached: true, stdio: ["ignore", log, log], env: process.env }).unref();
      for (let i = 0; i < 30 && !running(); i++) await new Promise((r) => setTimeout(r, 100));
      return console.log(`board: http://127.0.0.1:${port}  (${projects().length} project(s); stop with: koujou-ui stop)`);
    }
    case "stop": return console.log(stop() ? "board stopped" : "board not running");
    case "status": { const r = running(); return console.log(r ? `board running: http://127.0.0.1:${r.port}` : "board not running (start, or install to keep it always running)"); }
    default: throw new Error(`unknown command ${cmd}; see the README`);
  }
}

// Run as a command (also through npm's bin symlink), not when imported by the tests.
const invoked = (() => { try { return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } })();
if (invoked) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message || e); process.exit(1); });
}
