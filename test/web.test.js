// The built page: small, and wired into index.html. The page itself is checked in a browser (see FACTORY.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const src = join(root, "web", "src");

test("kou-bvg: dist bundle is under 1 MB and index.html references every asset", () => {
  const assets = readdirSync(join(dist, "assets"));
  const js = assets.filter((f) => f.endsWith(".js"));
  assert.ok(js.length > 0, "no built js");
  const html = readFileSync(join(dist, "index.html"), "utf8");
  for (const f of js) {
    assert.ok(statSync(join(dist, "assets", f)).size < 1000000, `${f} is 1 MB or more`);
    assert.ok(html.includes(`assets/${f}`), `index.html does not reference ${f}`);
  }
});

test("kou-bvg: the page has a home route, a project route and no tab row", () => {
  const files = readdirSync(src).filter((f) => f.endsWith(".jsx"));
  const all = files.map((f) => readFileSync(join(src, f), "utf8")).join("\n");
  assert.equal((all.match(/className="tabs"/g) || []).length, 0, "old tab row still present");
  assert.ok(all.includes("#/p/"), "no #/p/ project route");
  assert.ok(all.includes('placeholder="Filter"'), "no Filter box");
  assert.ok((all.includes(`aria-label="Folder path"`) || all.includes(`"aria-label": "Folder path"`)) && !all.includes("/api/browse?path"), "Add is a path field, with no folder list");
  const js = readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(dist, "assets", f), "utf8")).join("\n");
  assert.ok(js.includes("On the board (") && js.includes("Remove from board?"), "dist/ not rebuilt from the new page");
  assert.ok(!all.includes("/api/discover") && !all.includes("/api/workspaces") && !js.includes("Found in your workspace"), "the Add dialog still searches for projects by itself");
});

const distJs = () => readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".js"));

test("kou-cfp: bundle is the Primer page, under 1 MB, referenced by index.html", () => {
  const js = distJs();
  assert.ok(js.length > 0, "no built js");
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const code = js.map((f) => readFileSync(join(dist, "assets", f), "utf8")).join("\n");
  for (const f of js) {
    assert.ok(statSync(join(dist, "assets", f)).size < 1000000, `${f} is 1 MB or more`);
    assert.ok(html.includes(`assets/${f}`), `index.html does not reference ${f}`);
  }
  for (const c of ["Breadcrumbs", "Spinner", "ProgressBar", "Dialog", "SegmentedControl", "ToggleSwitch"]) {
    assert.ok(code.includes(c), `dist/ has no ${c}: not rebuilt from the Primer page`);
  }
});

test("kou-cfp: the only stylesheet in web/src is polish.css, small and built on Primer tokens", () => {
  const css = readdirSync(src).filter((f) => f.endsWith(".css"));
  assert.deepEqual(css, ["polish.css"], `unexpected CSS: ${css.join(", ")}`);
  const text = readFileSync(join(src, "polish.css"), "utf8");
  assert.ok(text.length < 4000, "polish.css has grown past motion and hover");
  assert.doesNotMatch(text, /#[0-9a-f]{3,8}\b|rgb\(/i, "polish.css hard-codes a colour instead of a Primer token");
  assert.match(text, /prefers-reduced-motion/);
});

// Render the real App before any data.json has arrived (effects do not run in renderToString, so data stays null).
async function renderBeforeData(hashes) {
  const { build } = await import("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "kou-cfp-"));
  try {
    const entry = join(dir, "entry.jsx");
    writeFileSync(entry, `import { renderToString } from "react-dom/server";
import App from ${JSON.stringify(join(src, "App.jsx"))};
export const render = (hash) => { globalThis.location = { hash }; return renderToString(<App />); };`);
    const out = join(dir, "entry.cjs");
    await build({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", outfile: out, jsx: "automatic",
      nodePaths: [join(root, "node_modules")], logLevel: "silent", loader: { ".css": "empty" }, define: { "process.env.NODE_ENV": '"production"' } });
    const { render } = createRequire(import.meta.url)(out);
    return hashes.map(render);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("kou-cfp: home and project pages show a Spinner until the first data.json arrives", async () => {
  const [home, project] = await renderBeforeData(["#/", "#/p/" + encodeURIComponent("/tmp/some/project")]);
  for (const [name, html] of [["home", home], ["project", project]]) {
    assert.match(html, /role="status"[\s\S]*Loading/, `${name} page renders no spinner before data`);
    assert.doesNotMatch(html, /No projects on the board yet/, `${name} page claims there are no projects while loading`);
    assert.doesNotMatch(html, /is not on the board/, `${name} page claims the project is missing while loading`);
  }
});

test("kou-busy: adding and removing a project show a loading state until the board has caught up", () => {
  const add = readFileSync(join(src, "AddProject.jsx"), "utf8"), home = readFileSync(join(src, "Home.jsx"), "utf8");
  assert.match(add, /loading=\{busy === "add"\}/, "the Add button does not spin while adding");
  assert.match(add, /loading=\{busy === p\.path\}/, "Remove in the dialog does not spin while removing");
  assert.match(add, /await refresh\(\);[\s\S]*finally \{ setBusy\(""\); \}/, "the dialog stops spinning before the board is refreshed");
  assert.match(home, /loading=\{leaving === p\.path\}/, "Remove does not spin while removing");
  assert.match(home, /await refresh\(\)[\s\S]*finally \{ setLeaving\(""\); \}/, "removing stops spinning before the board is refreshed");
});

test("kou-nav: the sticky navbar stays under dialogs (they once opened half hidden behind it)", () => {
  const app = readFileSync(join(src, "App.jsx"), "utf8");
  const z = /className="kou-header"[^>]*zIndex: (\d+)/.exec(app);
  assert.ok(z, "the navbar has no z-index of its own");
  assert.ok(Number(z[1]) <= 1, `navbar z-index ${z[1]} is above Primer's dialog layer`);
});
