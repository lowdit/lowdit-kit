/* Instrument de rendu commun : construire un site Hugo sous une intention, le servir, le lire dans Chrome à plusieurs
 * largeurs. Utilisé par matrice-intentions.mjs (BR3) et check-kit-rendu.mjs. Une seule copie du banc de mesure.
 *   const chrome = trouverChrome();              // null si Chrome ou Hugo absent : le contrôle sort en code 77 (IGNORÉ)
 *   const b = await construire({ site, workspace, intention: "sobre-dense" });  // intention null : marque par défaut
 *   const r = await mesurerCadres({ base: b.base, page, largeurs: [320, 768], script });  b.fermer();
 * `script` définit `async function mesurer(f, W)` : f = iframe chargée à la largeur W ; il renvoie un objet JSON. */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { parseYaml } from "./yaml-mini.mjs";
import { deriver } from "../intention-vers-jetons.mjs";

export const racine = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json" };

export function trouverChrome() {
  const c = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((x) => existsSync(x));
  return c && spawnSync("hugo", ["version"]).status === 0 ? c : null;
}

export const lireIntention = (nom) => parseYaml(readFileSync(join(racine, "scripts/fixtures/intentions", `${nom}.yaml`), "utf8"));

const mime = (f) => TYPES[extname(f)] ?? "application/octet-stream";
export function servir(dir) {
  return new Promise((ok) => {
    const s = createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
      const f = join(dir, p);
      if (!f.startsWith(dir) || !existsSync(f)) { res.writeHead(404); return res.end("404"); }
      res.writeHead(200, { "content-type": mime(f) }); res.end(readFileSync(f));
    }).listen(0, "127.0.0.1", () => ok(s));
  });
}

export const lancer = (chrome, args, delai = 60000) => new Promise((ok) => {
  const p = spawn(chrome, args, { stdio: ["ignore", "pipe", "pipe"] }); let out = "", err = "";
  p.stdout.on("data", (x) => (out += x)); p.stderr.on("data", (x) => (err += x));
  const t = setTimeout(() => p.kill(), delai); p.on("close", () => { clearTimeout(t); ok({ stdout: out, stderr: err }); });
});

/* Construit une COPIE du site sous une intention (jetons posés dans data/marque.yaml de la copie) et la sert. */
export async function construire({ site, workspace, intention }) {
  const tmp = mkdtempSync(join(tmpdir(), `rendu-${intention ?? "defaut"}-`));
  const copie = join(tmp, "site"), out = join(tmp, "out");
  cpSync(resolve(site), copie, { recursive: true, filter: (f) => !/[\\/](\.git|public|resources|\.venv[\w-]*)([\\/]|$)/.test(f) });
  let I = null, rythme = null;
  if (intention) {
    I = lireIntention(intention); rythme = deriver(I, null).rythme;
    if (existsSync(join(copie, "data/marque.yaml"))) throw new Error("data/marque.yaml existe déjà dans le site : fusion non gérée");
    mkdirSync(join(copie, "data"), { recursive: true });
    writeFileSync(join(copie, "data/marque.yaml"), `rythme:\n${Object.entries(rythme).map(([k, v]) => `  ${k}: "${v}"`).join("\n")}\n`);
  }
  const b = spawnSync("hugo", ["--noBuildLock", "-d", out], { cwd: copie, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: resolve(workspace), GOPROXY: "off" } });
  if (b.status !== 0) throw new Error(`hugo : ${(b.stderr || b.stdout).slice(0, 400)}`);
  const srv = await servir(out);
  return { tmp, out, I, rythme, base: `http://127.0.0.1:${srv.address().port}`, fermer: () => { srv.close(); rmSync(tmp, { recursive: true, force: true }); } };
}

/* Charge `page` dans un cadre par largeur, exécute `mesurer` dans chacun, renvoie les résultats (un par largeur).
 * `url` du wrapper : utile à la planche (capture). */
export async function mesurerCadres({ chrome, base, out, page, largeurs, script, etiquette = "", hauteur = 2400 }) {
  const cadres = largeurs.map((W, i) => `<figure style="margin:0 8px"><figcaption style="font:14px sans-serif">${W} px</figcaption><iframe id="f${i}" src="${page}" style="width:${W}px;height:${hauteur}px;border:1px solid #888;background:#fff"></iframe></figure>`).join("");
  const wrapper = `<!doctype html><meta charset="utf-8"><body style="margin:8px;display:flex;align-items:flex-start;background:#ddd"><div style="position:fixed;right:8px;top:0;font:13px sans-serif">${etiquette}</div>${cadres}<pre id="out" style="position:absolute;left:-9999px"></pre><script>
${script}
window.addEventListener("load", () => Promise.all([${largeurs.map((W, i) => `mesurer(document.getElementById("f${i}"), ${W})`).join(",")}]).then((r) => { document.getElementById("out").textContent = "RESULT" + JSON.stringify(r) + "END"; }));</script>`;
  writeFileSync(join(out, "__matrice.html"), wrapper);
  const url = `${base}/__matrice.html`;
  const run = await lancer(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=2800,2500", "--virtual-time-budget=8000", "--dump-dom", url]);
  const m = /RESULT(\[[\s\S]*\])END/.exec((run.stdout || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
  if (!m) throw new Error("aucun résultat lu : " + (run.stdout || "").replace(/\s+/g, " ").slice(-700));
  return { resultats: JSON.parse(m[1]), url };
}
