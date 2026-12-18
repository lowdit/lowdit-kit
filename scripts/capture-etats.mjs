#!/usr/bin/env node
/* Capture d'une page, état par état (décision humaine du 2026-12-18 ; plan P-definitions-design-2026-12-17 § 3).
 * Lit data/lowdit/etats.yaml, capture chaque état « capture » par le protocole DevTools (CDP) de Chrome sans interface,
 * en pleine page, à chacune de ses largeurs : <etat>-<largeur>.png (et marques-<nom>-<largeur>.png). Node natif,
 * aucune dépendance. Reprend capture.mjs et mesure.mjs du plan P-page-composants-2026-12-17.
 *
 *   node scripts/capture-etats.mjs <url-de-la-page> <dossier-sortie> [--etats a,b] [--marque nom=url-de-base ...]
 *   (sortie 0 si l'outil a tourné, 1 si Chrome ne démarre pas, 2 en cas d'usage)
 *
 * Écrit aussi <dossier-sortie>/etats.json : versions (Chrome, Node), date, et pour chaque état « capturé » ou
 * « non capturé : <raison> » (états `donnee`, état qui ne s'applique pas à la page, marques non données).
 * Le profil Chrome est jeté à la fin. Chrome : variable CHROME, sinon l'emplacement macOS habituel.
 *
 * Gestes (champ `action` de etats.yaml), faits après avoir donné à la fenêtre la hauteur de la page entière :
 *   survol  Input.dispatchMouseEvent au centre du premier élément interactif de <main> (a[href], button, summary…)
 *   tab     Input.dispatchKeyEvent Tab, répété jusqu'à ce que le focus entre dans <main> (au plus 40 fois : les
 *           liens d'évitement et la navigation passent d'abord) ; le nombre de Tab est noté dans etats.json
 *   ouvrir  attribut `open` sur chaque <details> de <main> (aucun : non capturé)
 * Émulation : Emulation.setEmulatedMedia (prefers-reduced-motion, forced-colors) ; sans script :
 * Emulation.setScriptExecutionDisabled.
 * Zoom : le zoom du navigateur à z % équivaut à une fenêtre z fois plus étroite en pixels CSS, dessinée z fois plus
 * grande. On émule donc setDeviceMetricsOverride { width: largeur / z, deviceScaleFactor: z } : deviceScaleFactor seul
 * n'est PAS un zoom (il ne change pas la mise en page). La largeur du nom de fichier est celle de la fenêtre
 * (zoom-1280.png : 640 px CSS à 200 % ; zoom-640.png : reflow à 320 px CSS), l'image fait `largeur` pixels de large.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readYaml } from "./lib/yaml-mini.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
export const ETATS_YAML = join(racine, "data/lowdit/etats.yaml");
const ACTIONS = ["survol", "tab", "ouvrir"];

/** Lit etats.yaml : { schema, etats: [{ nom, regarde, produit, regles }] }. Refuse une action ou un champ inconnus. */
export function lireEtats(chemin = ETATS_YAML) {
  const d = readYaml(chemin);
  if (d.schema !== "lowdit-etats/1") throw new Error(`${chemin} : schéma « ${d.schema} » inattendu (lowdit-etats/1)`);
  const vus = new Set();
  for (const e of d.etats ?? []) {
    if (!e.nom || vus.has(e.nom)) throw new Error(`${chemin} : nom d'état manquant ou répété (« ${e.nom} »)`);
    vus.add(e.nom);
    if (!e.regarde) throw new Error(`${chemin} : état « ${e.nom} » sans « regarde »`);
    if (!!e.produit?.capture === !!e.produit?.donnee) throw new Error(`${chemin} : état « ${e.nom} » : produit = capture OU donnee`);
    const a = e.produit.capture?.action;
    if (a && !ACTIONS.includes(a)) throw new Error(`${chemin} : état « ${e.nom} » : action « ${a} » inconnue (${ACTIONS.join(", ")})`);
    if (!Array.isArray(e.regles)) throw new Error(`${chemin} : état « ${e.nom} » sans liste « regles »`);
  }
  return d;
}

/** « prefers-reduced-motion: reduce » → { name, value }. */
export const parseMedia = (s) => {
  const i = s.indexOf(":");
  if (i < 1) throw new Error(`média « ${s} » : attendu « nom: valeur »`);
  return { name: s.slice(0, i).trim(), value: s.slice(i + 1).trim() };
};

/** Adresse de la page sous une autre marque : base de la marque + chemin de la page. */
export const urlSousMarque = (urlPage, base) => {
  const u = new URL(urlPage);
  return base.replace(/\/+$/, "") + u.pathname + u.search;
};

/**
 * Plan de capture (pur, sans Chrome). Entrée : états de etats.yaml, adresse de la page, options
 * { etats: [noms] | null, marques: { nom: urlDeBase } }. Sortie :
 *   { prises: [{ etat, fichier, url, largeur, zoom, media, action, script, marque }], sans: [{ etat, raison }] }
 * `sans` : les états `donnee`, et ceux dont la condition (marques données) manque. Les conditions qui dépendent de
 * la page (aucun <details>, aucun élément interactif) se jugent à la capture.
 */
export function planDeCapture(etats, urlPage, opts = {}) {
  const { etats: choisis = null, marques = {} } = opts;
  const connus = new Set(etats.map((e) => e.nom));
  for (const n of choisis ?? []) if (!connus.has(n)) throw new Error(`état « ${n} » inconnu (connus : ${[...connus].join(", ")})`);
  const prises = [], sans = [];
  for (const e of etats) {
    if (choisis && !choisis.includes(e.nom)) continue;
    const c = e.produit.capture;
    if (!c) { sans.push({ etat: e.nom, raison: `donnée : à montrer à la main sur la planche (${e.produit.donnee})` }); continue; }
    const base = {
      etat: e.nom, zoom: c.zoom ?? 1, action: c.action ?? null, script: c.script !== false,
      media: (c.emulation?.media ?? []).map(parseMedia),
    };
    if (c.marques) {
      const noms = Object.keys(marques);
      if (!noms.length) { sans.push({ etat: e.nom, raison: "aucune adresse de marque donnée (--marque nom=url-de-base)" }); continue; }
      for (const m of noms) for (const l of c.largeurs)
        prises.push({ ...base, marque: m, url: urlSousMarque(urlPage, marques[m]), largeur: l, fichier: `${e.nom}-${m.toLowerCase()}-${l}.png` });
      continue;
    }
    for (const l of c.largeurs) prises.push({ ...base, marque: null, url: urlPage, largeur: l, fichier: `${e.nom}-${l}.png` });
  }
  return { prises, sans };
}

/** Arguments de la ligne de commande → { url, sortie, etats, marques } ou lève une erreur d'usage. */
export function lireArgs(argv) {
  const pos = [], marques = {};
  let etats = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--etats") { etats = (argv[++i] ?? "").split(",").filter(Boolean); if (!etats.length) throw new Error("--etats attend une liste"); }
    else if (a === "--marque") {
      const [nom, ...u] = (argv[++i] ?? "").split("=");
      if (!nom || !u.length) throw new Error("--marque attend nom=url");
      marques[nom] = u.join("=");
    } else if (a.startsWith("--")) throw new Error(`option « ${a} » inconnue`);
    else pos.push(a);
  }
  if (pos.length !== 2) throw new Error("attendu : <url-de-la-page> <dossier-sortie>");
  try { new URL(pos[0]); } catch { throw new Error(`adresse « ${pos[0]} » invalide`); }
  return { url: pos[0], sortie: pos[1], etats, marques };
}

// --- Chrome (CDP) -----------------------------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function lancerChrome() {
  if (!existsSync(CHROME)) throw new Error(`Chrome introuvable (${CHROME}) ; variable CHROME`);
  const profil = mkdtempSync(join(tmpdir(), "capture-etats-"));
  const port = 9400 + Math.floor(Math.random() * 500);
  const proc = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, "--no-first-run", "--hide-scrollbars",
    `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
  // Chrome écrit encore dans son profil un instant après son arrêt : on attend sa sortie, puis on insiste.
  const sorti = new Promise((r) => proc.once("exit", r));
  const fin = async () => { try { proc.kill(); await Promise.race([sorti, sleep(3000)]); } catch {} rmSync(profil, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); };
  let ws, version;
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(250);
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      ws = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl;
    } catch {}
  }
  if (!ws) { await fin(); throw new Error("Chrome n'a pas répondu"); }
  const sock = new WebSocket(ws);
  await new Promise((r) => sock.addEventListener("open", r));
  let id = 0; const attente = new Map();
  sock.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && attente.has(m.id)) { attente.get(m.id)(m); attente.delete(m.id); } });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    attente.set(i, (m) => (m.error ? rej(new Error(`${method} : ${m.error.message}`)) : res(m.result)));
    sock.send(JSON.stringify({ id: i, method, params }));
  });
  const evaluer = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
  return { send, evaluer, version: version.Browser, fin: async () => { sock.close(); await fin(); } };
}

const PREMIER_INTERACTIF = `(() => { const e = document.querySelector('main a[href], main button:not([disabled]), main summary, main input:not([disabled])');
  if (!e) return null; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, nom: e.tagName.toLowerCase() }; })()`;

/** Une prise : règle l'émulation, charge la page, fait le geste, photographie. Rend { ok, raison? , note? }. */
async function prendre(c, p, sortie) {
  const { send, evaluer } = c;
  await send("Emulation.setScriptExecutionDisabled", { value: !p.script });
  await send("Emulation.setEmulatedMedia", { features: p.media });
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const cote = (h) => ({ width: Math.round(p.largeur / p.zoom), height: h, deviceScaleFactor: p.zoom, mobile: p.largeur < 600 });
  await send("Emulation.setDeviceMetricsOverride", cote(900));
  await send("Page.navigate", { url: p.url });
  for (let i = 0; i < 40 && (await evaluer("document.readyState")) !== "complete"; i++) await sleep(150);
  await sleep(900);
  const h = await evaluer("document.documentElement.scrollHeight");
  await send("Emulation.setDeviceMetricsOverride", cote(h));
  await sleep(400);
  let note = null;
  if (p.action === "ouvrir") {
    const n = await evaluer("(() => { const d = [...document.querySelectorAll('main details')]; d.forEach((x) => x.setAttribute('open', '')); return d.length; })()");
    if (!n) return { ok: false, raison: "aucun <details> dans <main>" };
    note = `${n} <details> ouvert(s)`;
    await sleep(300);
  } else if (p.action === "survol") {
    const pos = await evaluer(PREMIER_INTERACTIF);
    if (!pos) return { ok: false, raison: "aucun élément interactif dans <main>" };
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x, y: pos.y });
    note = `survol de <${pos.nom}>`;
    await sleep(500);
  } else if (p.action === "tab") {
    if (!p.script) return { ok: false, raison: "tab sans script non prévu" };
    let n = 0;
    for (; n < 40; n++) {
      for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      await sleep(60);
      if (await evaluer("!!document.activeElement && !!document.activeElement.closest('main')")) { n++; break; }
    }
    const sur = await evaluer("document.activeElement && document.activeElement.closest('main') ? document.activeElement.tagName.toLowerCase() : null");
    if (!sur) return { ok: false, raison: "le focus n'entre pas dans <main> en 40 tabulations" };
    note = `${n} Tab, focus sur <${sur}>`;
    await sleep(300);
  }
  const hauteur = await evaluer("document.documentElement.scrollHeight");
  if (hauteur !== h) await send("Emulation.setDeviceMetricsOverride", cote(hauteur));
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(sortie, p.fichier), Buffer.from(shot.data, "base64"));
  return { ok: true, note: `${note ? note + " ; " : ""}${hauteur} px de haut` };
}

async function principal(argv) {
  let a;
  try { a = lireArgs(argv); } catch (e) { console.error(`usage : capture-etats.mjs <url-de-la-page> <dossier-sortie> [--etats a,b] [--marque nom=url ...]\n${e.message}`); return 2; }
  let plan;
  try { plan = planDeCapture(lireEtats().etats, a.url, { etats: a.etats, marques: a.marques }); } catch (e) { console.error(e.message); return 2; }
  mkdirSync(a.sortie, { recursive: true });
  let c;
  try { c = await lancerChrome(); } catch (e) { console.error(e.message); return 1; }
  const bilan = new Map(); // etat → { fichiers: [], echecs: [], notes: [] }
  const ligne = (n) => bilan.get(n) ?? bilan.set(n, { fichiers: [], echecs: [], notes: [] }).get(n);
  try {
    for (const p of plan.prises) {
      let r;
      try { r = await prendre(c, p, a.sortie); } catch (e) { r = { ok: false, raison: e.message }; }
      const l = ligne(p.etat);
      if (r.ok) { l.fichiers.push(p.fichier); l.notes.push(`${p.fichier} : ${r.note}`); console.log(`${p.fichier}  ${r.note}`); }
      else { l.echecs.push(`${p.fichier} : ${r.raison}`); console.log(`${p.fichier}  non capturé : ${r.raison}`); }
    }
    // Rendre à Chrome un état neutre avant de le fermer.
    await c.send("Emulation.setScriptExecutionDisabled", { value: false }).catch(() => {});
  } finally { await c.fin(); }
  const etats = [];
  for (const e of lireEtats().etats) {
    if (a.etats && !a.etats.includes(e.nom)) continue;
    const sans = plan.sans.find((s) => s.etat === e.nom);
    if (sans) { etats.push({ nom: e.nom, statut: `non capturé : ${sans.raison}` }); continue; }
    const l = bilan.get(e.nom);
    if (l.fichiers.length) etats.push({ nom: e.nom, statut: "capturé", fichiers: l.fichiers, notes: l.notes, ...(l.echecs.length ? { echecs: l.echecs } : {}) });
    else etats.push({ nom: e.nom, statut: `non capturé : ${[...new Set(l.echecs.map((x) => x.split(" : ").slice(1).join(" : ")))].join(" ; ")}` });
  }
  const rapport = { page: a.url, date: new Date().toISOString(), chrome: c.version, node: process.version, marques: Object.keys(a.marques), etats };
  writeFileSync(join(a.sortie, "etats.json"), JSON.stringify(rapport, null, 2) + "\n");
  for (const e of etats) console.log(`${e.nom.padEnd(18)} ${e.statut}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await principal(process.argv.slice(2)));
