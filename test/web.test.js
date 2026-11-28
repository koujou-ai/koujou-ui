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

test("kou-bvg: dist bundle is under 600 kB and index.html references every asset", () => {
  const assets = readdirSync(join(dist, "assets"));
  const js = assets.filter((f) => f.endsWith(".js"));
  assert.ok(js.length > 0, "no built js");
  const html = readFileSync(join(dist, "index.html"), "utf8");
  for (const f of js) {
    assert.ok(statSync(join(dist, "assets", f)).size < 600000, `${f} is 600 kB or more`);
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
  assert.ok(js.includes("Found in your workspace") && js.includes("Remove from board?"), "dist/ not rebuilt from the new page");
});

const distJs = () => readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".js"));

test("kou-cfp: bundle is the Material UI page, under 600 kB, referenced by index.html", () => {
  const js = distJs();
  assert.ok(js.length > 0, "no built js");
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const code = js.map((f) => readFileSync(join(dist, "assets", f), "utf8")).join("\n");
  for (const f of js) {
    assert.ok(statSync(join(dist, "assets", f)).size < 600000, `${f} is 600 kB or more`);
    assert.ok(html.includes(`assets/${f}`), `index.html does not reference ${f}`);
  }
  for (const c of ["MuiAppBar", "MuiBreadcrumbs", "MuiCircularProgress", "MuiLinearProgress", "MuiDialog", "MuiChip"]) {
    assert.ok(code.includes(c), `dist/ has no ${c}: not rebuilt from the MUI page`);
  }
});

test("kou-cfp: no hand-written stylesheet in web/src", () => {
  const css = readdirSync(src).filter((f) => f.endsWith(".css"));
  assert.deepEqual(css, [], `custom CSS still present: ${css.join(", ")}`);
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
      nodePaths: [join(root, "node_modules")], logLevel: "silent", define: { "process.env.NODE_ENV": '"production"' } });
    const { render } = createRequire(import.meta.url)(out);
    return hashes.map(render);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("kou-cfp: home and project pages show a CircularProgress until the first data.json arrives", async () => {
  const [home, project] = await renderBeforeData(["#/", "#/p/" + encodeURIComponent("/tmp/some/project")]);
  for (const [name, html] of [["home", home], ["project", project]]) {
    assert.match(html, /MuiCircularProgress-root/, `${name} page renders no CircularProgress before data`);
    assert.match(html, /role="progressbar"/, `${name} page spinner has no progressbar role`);
    assert.doesNotMatch(html, /No projects on the board yet/, `${name} page claims there are no projects while loading`);
    assert.doesNotMatch(html, /is not on the board/, `${name} page claims the project is missing while loading`);
  }
});
