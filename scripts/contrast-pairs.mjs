/**
 * Paires de contraste du kit — déclarées par rôles, jamais par valeurs.
 *
 * Les valeurs sont lues dans assets/css/tokens/colors.css par check-contrast.mjs :
 * une couleur modifiée dans les jetons est contrôlée immédiatement.
 */

/** Seuils WCAG 2.2 : 1.4.3 (texte) et 1.4.11 (composants d'interface). */
export const TEXT = 4.5;
export const UI = 3;

const fonds = ["--lowdit-color-background", "--lowdit-color-surface"];
const sur = (fg, min) => fonds.map((bg) => ({ fg, bg, min }));

/** @type {{ fg: string, bg: string, min: number }[]} */
export const pairs = [
  ...sur("--lowdit-color-text", TEXT),
  ...sur("--lowdit-color-text-muted", TEXT),
  ...sur("--lowdit-color-link", TEXT),
  ...sur("--lowdit-color-link-hover", TEXT),
  { fg: "--lowdit-color-action", bg: "--lowdit-color-background", min: UI },
  { fg: "--lowdit-color-action-foreground", bg: "--lowdit-color-action", min: TEXT },
  { fg: "--lowdit-color-action-foreground", bg: "--lowdit-color-action-hover", min: TEXT },
  ...sur("--lowdit-color-focus", UI),
  ...sur("--lowdit-color-line-control", UI),
  ...["success", "warning", "error", "info"].flatMap((s) => [
    { fg: `--lowdit-color-${s}`, bg: "--lowdit-color-surface", min: TEXT },
    { fg: `--lowdit-color-${s}-line`, bg: "--lowdit-color-surface", min: UI },
  ]),
];
