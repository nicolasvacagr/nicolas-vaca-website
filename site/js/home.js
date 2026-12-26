/* Home page: the text fills in word by word while the visitor scrolls through the tall section,
   and each finished sentence eases back so the current one stands out. */
(function () {
  'use strict';
  const wrap = document.getElementById('story');
  if (!wrap || document.documentElement.classList.contains('no-motion')) return;
  const bar = wrap.querySelector('.story-bar b');
  const words = [];
  const ends = [];                                      // index of the first word after each sentence
  wrap.querySelectorAll('.s').forEach((sentence, i) => {
    const parts = sentence.textContent.split(/(\s+)/).filter(Boolean);
    sentence.textContent = '';
    parts.forEach((part) => {
      if (/^\s+$/.test(part)) { sentence.append(part); return; }
      const el = document.createElement('span');
      el.textContent = part;
      sentence.append(el);
      words.push({ el, s: i });
    });
    ends.push(words.length);
  });
  const SOFT = 5;                                       // how many words the leading edge is spread over
  const clamp = (v) => Math.max(0, Math.min(1, v));
  let ticking = false;
  function update() {
    ticking = false;
    const r = wrap.getBoundingClientRect();
    const span = wrap.offsetHeight - window.innerHeight;
    const lead = window.innerHeight * 0.35;             // start filling while the section is still arriving
    const p = clamp((lead - r.top) / (span + lead) / 0.94);
    const head = p * (words.length + SOFT);
    words.forEach((w, k) => {
      const lit = clamp((head - k) / SOFT);
      const done = w.s < ends.length - 1 ? clamp((head - ends[w.s] - 2) / 8) : 0;
      w.el.style.opacity = (0.14 + 0.86 * lit - 0.5 * done).toFixed(3);
    });
    if (bar) bar.style.setProperty('--p', clamp(-r.top / span).toFixed(4));
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
