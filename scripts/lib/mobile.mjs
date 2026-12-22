// Mesures du rendu sur petit écran (320 et 390 px) : débordement horizontal, reflow à 400 %, taille des cibles tactiles.
// Pur (sans Chrome) : les fonctions reçoivent des rectangles ; MESURE est le script qui les relève dans la page.
// Utilisé par scripts/check-mobile.mjs. Règles : WCAG 2.2 critères 1.4.10 (reflow), 2.5.8 (taille de cible, minimum), 2.4.11 (focus non masqué).

export const CIBLE_MIN = 24; // px CSS, critère 2.5.8 (AA)

const cercleCoupeRect = (c, r) => {
  const x = Math.max(r.x, Math.min(c.x, r.x + r.w)), y = Math.max(r.y, Math.min(c.y, r.y + r.h));
  return (c.x - x) ** 2 + (c.y - y) ** 2 < c.r ** 2;
};
const cercleCoupeCercle = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (a.r + b.r) ** 2;

/**
 * Critère 2.5.8, cibles de moins de 24 × 24 px et leurs exceptions. Entrée : [{ nom, x, y, w, h, inline?, natif?, href? }]
 * (rectangle de la zone qui réagit au doigt). Sortie : [{ nom, w, h, raison }] pour chaque cible trop petite qu'aucune exception ne sauve.
 *   espacement    un cercle de 24 px centré sur la cible ne coupe aucune autre cible (ni le cercle d'une autre cible trop petite)
 *   en ligne      la cible est un lien dans une phrase (`inline`)
 *   natif         contrôle du navigateur, non redessiné (`natif`)
 *   équivalent    une autre cible de la page, assez grande, mène à la même adresse (`href`)
 * `exceptions` (rempli si fourni) : { nom → raison } pour les cibles trop petites qui passent par une exception.
 */
export function ciblesTropPetites(cibles, exceptions = {}) {
  const petite = (c) => c.w < CIBLE_MIN || c.h < CIBLE_MIN;
  const cercle = (c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2, r: CIBLE_MIN / 2 });
  const echecs = [];
  for (const c of cibles.filter(petite)) {
    const note = (raison) => { exceptions[c.nom] = raison; };
    if (c.natif) { note("natif"); continue; }
    if (c.inline) { note("en ligne"); continue; }
    if (c.href && cibles.some((o) => o !== c && o.href === c.href && !petite(o))) { note("équivalent"); continue; }
    const k = cercle(c);
    const coupe = cibles.some((o) => o !== c && (petite(o) ? cercleCoupeCercle(k, cercle(o)) : cercleCoupeRect(k, o)));
    if (!coupe) { note("espacement"); continue; }
    echecs.push({ nom: c.nom, w: Math.round(c.w * 10) / 10, h: Math.round(c.h * 10) / 10, raison: "moins de 24 px et une autre cible à moins de 24 px" });
  }
  return echecs;
}

/** Script relevé dans la page : débordement, texte rogné, cibles. Rend un objet JSON. */
export const MESURE = `(() => {
  const vw = document.documentElement.clientWidth;
  const nom = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '') + ':' + ((e.textContent || e.getAttribute('aria-label') || e.getAttribute('title') || '').trim().replace(/\\s+/g, ' ').slice(0, 24));
  const visible = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('[inert]');
  const coupe = (e) => { for (let n = e.parentElement; n && n !== document.documentElement; n = n.parentElement) { const o = getComputedStyle(n).overflowX; if (o !== 'visible') return true; } return false; };
  // Débordement : élément visible dont la boîte sort de la fenêtre sans qu'un ancêtre ne la coupe ou ne la fasse défiler.
  const debord = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'BR'].includes(e.tagName) || !visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if ((r.right > vw + 1 || r.left < -1) && !coupe(e) && getComputedStyle(e).position !== 'fixed') debord.push({ nom: nom(e), gauche: Math.round(r.left), droite: Math.round(r.right) });
  }
  // Texte rogné : une boîte qui cache son excédent horizontal et en cache vraiment (hors cadres et régions faites pour défiler).
  const rogne = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (!visible(e) || e.tagName === 'IFRAME' || e.hasAttribute('data-defile') || !e.textContent.trim()) continue;
    const s = getComputedStyle(e);
    if ((s.overflowX === 'hidden' || s.overflowX === 'clip') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !(s.textOverflow === 'ellipsis')) rogne.push({ nom: nom(e), voulu: e.scrollWidth, visible: e.clientWidth });
  }
  // Cibles : tout ce qui réagit au doigt. Une case ou un bouton radio masqué à l'œil a pour cible son étiquette.
  const SEL = 'a[href], button, summary, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
  const cibles = [];
  for (const e of document.querySelectorAll(SEL)) {
    if (!visible(e) || e.disabled || e.getAttribute('aria-disabled') === 'true') continue;
    let r = e.getBoundingClientRect(), natif = false;
    if (e.tagName === 'INPUT' && /^(radio|checkbox)$/.test(e.type)) {
      const l = e.labels && e.labels[0];
      if (l && l.checkVisibility()) r = l.getBoundingClientRect(); else natif = getComputedStyle(e).appearance !== 'none';
    } else if (e.tagName === 'SELECT') natif = getComputedStyle(e).appearance !== 'none' && e.matches('[class=""], :not([class])');
    if (r.right < 0 || r.left > vw) continue;
    // Zone réelle d'un lien étendu à la carte (::after) : on sonde le doigt sur la carte, au pas de 6 px.
    if ((r.width < ${CIBLE_MIN} || r.height < ${CIBLE_MIN}) && e.tagName === 'A') {
      const h = e.closest('.lowdit-card, article, li');
      if (h) {
        h.scrollIntoView({ block: 'center' });
        const b = h.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        r = e.getBoundingClientRect();
        if (b.height <= innerHeight) for (let y = b.top + 3; y < b.bottom; y += 6) for (let x = Math.max(b.left, 0) + 3; x < Math.min(b.right, vw); x += 6) {
          const t = document.elementFromPoint(x, y);
          if (t && (t === e || e.contains(t))) { x0 = Math.min(x0, x - 3); y0 = Math.min(y0, y - 3); x1 = Math.max(x1, x + 3); y1 = Math.max(y1, y + 3); }
        }
        if (x1 > x0 && (x1 - x0) * (y1 - y0) > r.width * r.height) r = { left: x0, top: y0, width: x1 - x0, height: y1 - y0, right: x1, bottom: y1 };
      }
    }
    let inline = false;
    if (e.tagName === 'A' && getComputedStyle(e).display === 'inline') {
      const p = e.closest('p, li, td, dd, blockquote, figcaption, h1, h2, h3, h4, h5, h6, div');
      if (p) { const propre = [...p.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(); inline = propre.length > 0; }
    }
    cibles.push({ nom: nom(e), x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height, inline, natif, href: e.tagName === 'A' ? e.getAttribute('href') : null });
  }
  window.scrollTo(0, 0);
  return { vw, defilement: document.documentElement.scrollWidth, debord: debord.slice(0, 12), rogne: rogne.slice(0, 12), cibles };
})()`;

/** Débordement de la page elle-même : sa largeur de défilement dépasse la fenêtre, ou une boîte en sort. */
export function debordement(m) {
  const pb = [];
  if (m.defilement > m.vw + 1) pb.push(`la page défile à l'horizontale (${m.defilement} px pour ${m.vw})`);
  for (const d of m.debord) pb.push(`${d.nom} sort de la fenêtre (${d.gauche} → ${d.droite})`);
  return pb;
}
