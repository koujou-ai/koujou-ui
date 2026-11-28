// The built page: small, and wired into index.html. The page itself is checked in a browser (see FACTORY.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const src = join(root, "web", "src");

test("kou-bvg: dist bundle is under 200 kB and index.html references every asset", () => {
  const assets = readdirSync(join(dist, "assets"));
  const js = assets.filter((f) => f.endsWith(".js"));
  assert.ok(js.length > 0, "no built js");
  const html = readFileSync(join(dist, "index.html"), "utf8");
  for (const f of js) {
    assert.ok(statSync(join(dist, "assets", f)).size < 200000, `${f} is 200 kB or more`);
    assert.ok(html.includes(`assets/${f}`), `index.html does not reference ${f}`);
  }
});

test("kou-bvg: the page has a home route, a project route and no tab row", () => {
  const files = readdirSync(src).filter((f) => f.endsWith(".jsx"));
  const all = files.map((f) => readFileSync(join(src, f), "utf8")).join("\n");
  assert.equal((all.match(/className="tabs"/g) || []).length, 0, "old tab row still present");
  assert.ok(all.includes("#/p/"), "no #/p/ project route");
  assert.ok(all.includes('placeholder="Filter"'), "no Filter box");
  assert.ok(all.includes(`aria-label="Folder path"`) && !all.includes("/api/browse?path"), "Add is a path field, with no folder list");
  const js = readdirSync(join(dist, "assets")).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(dist, "assets", f), "utf8")).join("\n");
  assert.ok(js.includes("Found in your workspace") && js.includes("Remove from board?"), "dist/ not rebuilt from the new page");
});
