/* Home page: the sentences light up one at a time while the visitor scrolls through the tall section. */
(function () {
  'use strict';
  const wrap = document.getElementById('story');
  if (!wrap || document.documentElement.classList.contains('no-motion')) return;
  const sentences = Array.from(wrap.querySelectorAll('.s'));
  const bar = wrap.querySelector('.story-bar b');
  let ticking = false;
  function update() {
    ticking = false;
    const r = wrap.getBoundingClientRect();
    const span = wrap.offsetHeight - window.innerHeight;
    const p = Math.max(0, Math.min(1, -r.top / span));
    const n = sentences.length;
    sentences.forEach((el, i) => {
      el.classList.toggle('lit', p >= i / n && p < (i + 1) / n);
      el.classList.toggle('read', p >= (i + 1) / n);
    });
    if (p >= 1) sentences[n - 1].classList.replace('read', 'lit');
    if (bar) bar.style.setProperty('--p', p.toFixed(4));
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
