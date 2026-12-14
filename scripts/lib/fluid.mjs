// Valeurs fluides en paires { min, max } : de deux largeurs d'écran à un clamp(), et retour.
// Utilisé par intention-vers-jetons.mjs et check-derivation-intention.mjs.
const R = (n) => Math.round(n * 1e4) / 1e4;

/** Paire en px entre deux largeurs d'écran → « clamp(min, a + b*vw, max) » en rem (1 rem = 16 px). */
export function pairToClamp(minPx, maxPx, [vMin, vMax]) {
  if (minPx === maxPx) return `${R(minPx / 16)}rem`;
  const pente = (maxPx - minPx) / (vMax - vMin);            // px par px de largeur
  const base = minPx - pente * vMin;                          // px à 0 de largeur
  const signe = base < 0 ? "-" : "+";
  return `clamp(${R(minPx / 16)}rem, ${R(base / 16)}rem ${signe} ${R(Math.abs(pente) * 100)}vw, ${R(maxPx / 16)}rem)`;
}

/** Valeur calculée en px d'un jeton « Xrem » ou « clamp(a, b + c vw, d) » à une largeur d'écran. */
export function evalPx(valeur, largeur) {
  const v = String(valeur).trim();
  const px = (expr) => expr.split(/\s(?=[+-]\s)|(?<=\))\s/).join(" ").replace(/\s+/g, " ").trim()
    .split(/ (?=[+-] )/).reduce((s, part) => {
      const m = part.trim().match(/^([+-])?\s*(-?[\d.]+)(rem|px|vw)$/);
      if (!m) throw new Error(`fluid : terme illisible « ${part} » dans « ${v} »`);
      const n = parseFloat(m[2]) * (m[1] === "-" ? -1 : 1);
      return s + (m[3] === "rem" ? n * 16 : m[3] === "px" ? n : (n / 100) * largeur);
    }, 0);
  const c = v.match(/^clamp\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/);
  if (!c) return px(v);
  return Math.min(px(c[3]), Math.max(px(c[1]), px(c[2])));
}
