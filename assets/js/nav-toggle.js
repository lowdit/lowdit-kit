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
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.lowdit-header')) setOpen(false);
  });
})();
