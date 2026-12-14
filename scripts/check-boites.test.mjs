import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { enfantsDeMain, boites } from "./check-boites.mjs";

const script = join(dirname(fileURLToPath(import.meta.url)), "check-boites.mjs");
const lancer = (html) => {
  const d = mkdtempSync(join(tmpdir(), "boites-t-"));
  writeFileSync(join(d, "index.html"), html);
  const r = spawnSync("node", [script, "--site", d], { encoding: "utf8" });
  rmSync(d, { recursive: true, force: true });
  return r;
};
test("les enfants directs de main sont lus, les petits-enfants non", () => {
  const k = enfantsDeMain('<main><div class="stack"><p>x</p><img src="a"></div><p>y</p></main>');
  assert.deepEqual(k.map((x) => x.balise), ["div", "p"]);
});
test("les boîtes sont les classes racines de compositions.css", () => assert.ok(boites(".stack{} .wrapper[data-width]{} .stack > :where(*){}").has("wrapper")));
test("main = boîtes : vert", () => assert.equal(lancer('<main><div class="stack"><p>x</p></div><section class="bande">y</section></main>').status, 0));
test("un paragraphe nu dans main : rouge", () => { const r = lancer("<main><p>nu</p></main>"); assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /ÉCHEC/); });
