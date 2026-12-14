#!/usr/bin/env node
/* Matrice page × 3 intentions extrêmes × 3 largeurs (BR3). Une page de site Hugo est construite sous chaque intention
 * (jetons dérivés par intention-vers-jetons.mjs, posés dans data/marque.yaml d'une COPIE du site), puis lue par Chrome
 * dans un cadre de 320, 768 et 1440 px. Chaque cellule contrôle :
 *   débordement  pas de défilement horizontal du document
 *   titre        le <h1> a la taille calculée de type-3xl à cette largeur (l'intention atteint la page), un seul <h1>
 *   cible        tout .lowdit-btn mesure au moins 24 px de haut et tient dans la largeur
 *   mesure       aucun paragraphe de .lowdit-body ne dépasse 75 ch
 * Avec --planche <dossier> : une capture PNG par intention (les 3 largeurs côte à côte) et planche.html.
 *   node scripts/matrice-intentions.mjs --site <site> --workspace <go.work> [--page /composants/bouton/] [--planche <dossier>]
 *   (code 77 si aucun Chrome ou Hugo : IGNORÉ)  Règles : css.echelle-fluide, css.mesure-prose, a11y cible ≥ 24 px (WCAG 2.5.8). */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { parseYaml } from "./lib/yaml-mini.mjs";
import { deriver } from "./intention-vers-jetons.mjs";
import { evalPx } from "./lib/fluid.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const site = arg("--site"), workspace = arg("--workspace"), page = arg("--page", "/composants/bouton/"), planche = arg("--planche");
if (!site || !workspace) { console.error("usage : matrice-intentions.mjs --site <site> --workspace <go.work> [--page /chemin/] [--planche <dossier>]"); process.exit(2); }
const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((c) => existsSync(c));
if (!chrome || spawnSync("hugo", ["version"]).status !== 0) { console.log("matrice : IGNORÉ (Chrome ou Hugo absent)"); process.exit(77); }

const INTENTIONS = ["sobre-dense", "normale", "monumental-aeree"];
const LARGEURS = [320, 768, 1440];
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json" };

const mime = (f) => TYPES[extname(f)] ?? "application/octet-stream";
function servir(dir) {
  return new Promise((ok) => {
    const s = createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
      const f = join(dir, p);
      if (!f.startsWith(dir) || !existsSync(f)) { res.writeHead(404); return res.end("404"); }
      res.writeHead(200, { "content-type": mime(f) }); res.end(readFileSync(f));
    }).listen(0, "127.0.0.1", () => ok(s));
  });
}

const mesures = `async function mesurer(f, W) {
  const d = f.contentDocument, w = f.contentWindow; await w.document.fonts.ready;
  const e = []; const cs = (x) => w.getComputedStyle(x);
  const trop = d.documentElement.scrollWidth - W; if (trop > 0) { const f1 = [...d.body.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > W + 0.5 && !x.closest("[tabindex],.lowdit-table-scroll") ).slice(0, 3).map((x) => x.tagName.toLowerCase() + (x.className ? "." + String(x.className).split(" ")[0] : "")); e.push("débordement de " + trop + " px" + (f1.length ? " (" + f1.join(", ") + ")" : "")); }
  const h1 = d.querySelectorAll("h1"); if (h1.length !== 1) e.push(h1.length + " <h1>");
  const taille = h1[0] ? parseFloat(cs(h1[0]).fontSize) : 0;
  for (const b of d.querySelectorAll(".lowdit-btn")) { const r = b.getBoundingClientRect(); if (r.height < 24 || r.right > W + 0.5 || r.left < -0.5) e.push("bouton « " + b.textContent.trim() + " » " + Math.round(r.width) + "×" + Math.round(r.height) + " à " + Math.round(r.left)); }
  for (const p of d.querySelectorAll(".lowdit-body p")) { const s = d.createElement("i"); s.style.cssText = "display:inline-block;width:1ch;height:0"; p.appendChild(s); const ch = s.getBoundingClientRect().width; s.remove(); const n = p.getBoundingClientRect().width / ch; if (n > 75.5 && p.textContent.length > 150) e.push("paragraphe de " + n.toFixed(0) + " ch"); }
  return { taille, e, utile: d.documentElement.clientWidth };
}`;

const lancer = (args, delai = 60000) => new Promise((ok) => {
  const p = spawn(chrome, args, { stdio: ["ignore", "pipe", "pipe"] }); let out = "", err = "";
  p.stdout.on("data", (x) => (out += x)); p.stderr.on("data", (x) => (err += x));
  const t = setTimeout(() => p.kill(), delai); p.on("close", () => { clearTimeout(t); ok({ stdout: out, stderr: err }); });
});

async function pourIntention(nom) {
  const I = parseYaml(readFileSync(join(racine, "scripts/fixtures/intentions", `${nom}.yaml`), "utf8"));
  const { rythme } = deriver(I, null);
  const tmp = mkdtempSync(join(tmpdir(), `matrice-${nom}-`));
  const copie = join(tmp, "site");
  cpSync(resolve(site), copie, { recursive: true, filter: (f) => !/[\\/](\.git|public|resources|\.venv[\w-]*)([\\/]|$)/.test(f) });
  if (existsSync(join(copie, "data/marque.yaml"))) throw new Error("data/marque.yaml existe déjà dans le site : fusion non gérée");
  mkdirSync(join(copie, "data"), { recursive: true });
  writeFileSync(join(copie, "data/marque.yaml"), `rythme:\n${Object.entries(rythme).map(([k, v]) => `  ${k}: "${v}"`).join("\n")}\n`);
  const out = join(tmp, "out");
  const b = spawnSync("hugo", ["--noBuildLock", "-d", out], { cwd: copie, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: resolve(workspace), GOPROXY: "off" } });
  if (b.status !== 0) throw new Error(`hugo : ${(b.stderr || b.stdout).slice(0, 400)}`);
  const srv = await servir(out); const base = `http://127.0.0.1:${srv.address().port}`;
  const cadres = LARGEURS.map((W, i) => `<figure style="margin:0 8px"><figcaption style="font:14px sans-serif">${W} px</figcaption><iframe id="f${i}" src="${page}" style="width:${W}px;height:2400px;border:1px solid #888;background:#fff"></iframe></figure>`).join("");
  const wrapper = `<!doctype html><meta charset="utf-8"><body style="margin:8px;display:flex;align-items:flex-start;background:#ddd"><div style="position:fixed;right:8px;top:0;font:13px sans-serif">${nom}</div>${cadres}<pre id="out" style="position:absolute;left:-9999px"></pre><script>
${mesures}
window.addEventListener("load", () => Promise.all([${LARGEURS.map((W, i) => `mesurer(document.getElementById("f${i}"), ${W})`).join(",")}]).then((r) => { document.getElementById("out").textContent = "RESULT" + JSON.stringify(r) + "END"; }));</script>`;
  writeFileSync(join(out, "__matrice.html"), wrapper);
  const url = `${base}/__matrice.html`;
  const run = await lancer(["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=2800,2500", "--virtual-time-budget=8000", "--dump-dom", url]);
  const m = /RESULT(\[[\s\S]*\])END/.exec((run.stdout || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
  if (!m) { srv.close(); rmSync(tmp, { recursive: true, force: true }); throw new Error("aucun résultat lu : " + (run.stdout || "").replace(/\s+/g, " ").slice(-700)); }
  const cellules = JSON.parse(m[1]).map((r, i) => {
    // vw se lit sur la largeur du cadre, avec ou sans sa barre de défilement selon le navigateur : on accepte l'intervalle.
    const W = LARGEURS[i], e = [...r.e], a1 = evalPx(rythme["type-3xl"], W), a2 = Math.min(evalPx(rythme["type-3xl"], r.utile), evalPx(rythme["type-3xl"], W - 17)), attendu = a1;
    if (r.taille < Math.min(a1, a2) - 0.5 || r.taille > Math.max(a1, a2) + 0.5) e.push(`h1 ${r.taille.toFixed(1)} px, attendu ${Math.min(a1, a2).toFixed(1)} à ${Math.max(a1, a2).toFixed(1)} px (type-3xl de l'intention)`);
    return { W, taille: r.taille, attendu, e };
  });
  if (planche) {
    mkdirSync(planche, { recursive: true });
    await lancer(["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=2800,2500", "--virtual-time-budget=8000", `--screenshot=${resolve(planche, nom + ".png")}`, url]);
  }
  srv.close(); rmSync(tmp, { recursive: true, force: true });
  return { nom, I, rythme, cellules };
}

const resultats = [];
let rouge = 0;
for (const nom of INTENTIONS) {
  const r = await pourIntention(nom); resultats.push(r);
  for (const c of r.cellules) {
    const ok = c.e.length === 0; if (!ok) rouge++;
    console.log(`${ok ? "OK   " : "ROUGE"} ${nom} · ${c.W} px · h1 ${c.taille.toFixed(1)} px (attendu ${c.attendu.toFixed(1)})${ok ? "" : "  [" + c.e.join(" ; ") + "]"}`);
  }
}
if (planche) {
  const lignes = resultats.map((r) => `<section><h2>${r.nom}</h2><p>titrage ${r.I.intention.titrage} · densité ${r.I.intention.densite} · mesure ${r.I.intention.mesure} · forme ${r.I.intention.forme}. ${r.cellules.map((c) => `${c.W} px : ${c.e.length ? "ROUGE" : "vert"}`).join(", ")}.</p><img src="${r.nom}.png" alt="${r.nom} : la page ${page} à 320, 768 et 1440 px" style="max-width:100%;border:1px solid #888"></section>`).join("\n");
  writeFileSync(resolve(planche, "planche.html"), `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Planche ${page}</title><body style="font:16px/1.5 system-ui;margin:16px;max-width:1500px"><h1>Planche : ${page}</h1><p>Trois intentions extrêmes, trois largeurs. Une page construite une fois, aucune retouche entre les intentions. Questions : le goût (police, couleur, proportion) ; la page se lit-elle ; une intention casse-t-elle un composant ?</p>\n${lignes}</body></html>\n`);
}
console.log(rouge ? `matrice : ${rouge} cellule(s) rouge(s) sur ${INTENTIONS.length * LARGEURS.length}` : `matrice : OK (${INTENTIONS.length * LARGEURS.length} cellules, ${page}, ${chrome})`);
process.exit(rouge ? 1 : 0);
