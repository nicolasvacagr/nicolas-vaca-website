/* About page: the header photos cross-fade every 5 seconds. */
(function () {
  'use strict';
  const imgs = Array.from(document.querySelectorAll('#slides img'));
  if (imgs.length < 2 || document.documentElement.classList.contains('no-motion')) return;
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    imgs[i].classList.remove('on');
    i = (i + 1) % imgs.length;
    imgs[i].classList.add('on');
  }, 5000);
})();

/* About page: the photo beside the timeline changes as each chapter reaches the middle of the screen. */
(function () {
  'use strict';
  const entries = Array.from(document.querySelectorAll('.tl'));
  const photos = Array.from(document.querySelectorAll('.tlp'));
  if (!entries.length || !photos.length || !('IntersectionObserver' in window)) { if (photos[0]) photos[0].classList.add('on'); return; }
  function select(i) {
    photos.forEach((p, k) => p.classList.toggle('on', k === i));
    entries.forEach((e, k) => e.classList.toggle('active', k === i));
  }
  const io = new IntersectionObserver((list) => {
    list.forEach((l) => { if (l.isIntersecting) select(Number(l.target.dataset.i)); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  entries.forEach((e) => io.observe(e));
  select(0);
})();
