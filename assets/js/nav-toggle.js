/* Menu replié sur petit écran (kit). Amélioration progressive : sans ce
   script, le bouton reste caché et la navigation visible. */
(function () {
  var btn = document.querySelector('.nav-toggle');
  var header = btn && btn.closest('.lowdit-header');
  if (!header) return;
  btn.hidden = false;
  header.classList.add('has-nav-toggle');
  function setOpen(open) {
    btn.setAttribute('aria-expanded', String(open));
    header.classList.toggle('is-nav-open', open);
  }
  btn.addEventListener('click', function () {
    setOpen(btn.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      btn.focus();
    }
  });
  // Le menu ouvert flotte au-dessus de la page : quand Tab ou Maj+Tab emmène le focus hors de l'en-tête, il se referme, sinon les
  // éléments suivants restent derrière lui (WCAG 2.4.11). relatedTarget est nul quand le focus part hors de la page, ou quand le
  // toucher n'a pas donné le focus : on ne ferme pas alors (le clic hors de l'en-tête, plus bas, s'en charge).
  header.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) setOpen(false);
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.lowdit-header')) setOpen(false);
  });
})();
