/* Shared behaviour: navigation, clock, reveal on scroll, footer name, forms, video. */
(function () {
  'use strict';
  const doc = document.documentElement;
  const noMotion = doc.classList.contains('no-motion');
  const nav = document.getElementById('nav');
  const isHome = document.body.dataset.page === 'home';

  /* ---- navigation: full bar at the top of the home page, floating pill after scrolling; colours follow the section underneath ---- */
  const sections = Array.from(document.querySelectorAll('[data-theme]'));
  let ticking = false;
  function updateNav() {
    ticking = false;
    if (!nav) return;
    const y = 40;
    let theme = 'dark';
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { theme = s.dataset.theme; break; }
    }
    nav.classList.toggle('is-light', theme === 'light');
    if (isHome) nav.classList.toggle('is-compact', window.scrollY > 90);
    const tag = document.querySelector('.hero-tag');
    const hero = document.querySelector('.hero');
    if (tag && hero) tag.style.opacity = Math.max(0, 1 - window.scrollY / (hero.offsetHeight * 0.4)).toFixed(3);
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(updateNav); } }, { passive: true });
  window.addEventListener('resize', updateNav);
  updateNav();

  /* ---- smooth scrolling for mouse wheels and trackpads: the page glides to where you scrolled instead of jumping there.
     Touch, keyboard and scrollbar stay native, and it is off for visitors who ask for less motion. ---- */
  if (!noMotion) {
    const GLIDE = 140;                          // milliseconds: higher gives a longer, softer glide
    let target = 0, current = 0, expected = 0, before = 0, frameId = 0;
    const stop = () => { cancelAnimationFrame(frameId); frameId = 0; };
    const innerScroller = (node, dy) => {       // text boxes and other areas with their own scrollbar keep it
      for (let el = node; el && el !== document.body && el !== doc; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)
          && (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)) return true;
      }
      return false;
    };
    const frame = (now) => {
      if (Math.abs(window.scrollY - expected) > 2) return stop();   // something else moved the page, so let it
      const dt = before ? Math.min(50, now - before) : 16.7;
      before = now;
      current += (target - current) * (1 - Math.exp(-dt / GLIDE));
      if (Math.abs(target - current) < 0.5) current = target;
      window.scrollTo({ top: current, behavior: 'instant' });
      expected = window.scrollY;
      frameId = current === target ? 0 : requestAnimationFrame(frame);
    };
    window.addEventListener('wheel', (e) => {
      if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.shiftKey) return;          // zoom and sideways stay native
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.body.style.overflow === 'hidden' || innerScroller(e.target, e.deltaY)) return;
      e.preventDefault();
      if (!frameId) { target = current = expected = window.scrollY; before = 0; }
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      // one notch never moves more than 100px: some screens report bigger steps (150 at 150% Windows scaling)
      const step = Math.max(-100, Math.min(100, e.deltaY * unit));
      target = Math.max(0, Math.min(doc.scrollHeight - window.innerHeight, target + step));
      if (!frameId) frameId = requestAnimationFrame(frame);
    }, { passive: false });
    ['mousedown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, stop, { passive: true }));
  }

  /* ---- mobile menu ---- */
  const menu = document.getElementById('menu');
  const burger = document.getElementById('burger');
  const closeBtn = document.getElementById('menu-close');
  function setMenu(open) {
    if (!menu) return;
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? closeBtn : burger).focus();
  }
  if (burger) {
    burger.addEventListener('click', () => setMenu(true));
    closeBtn.addEventListener('click', () => setMenu(false));
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false); });
  }

  /* ---- Madrid clock ---- */
  const clocks = document.querySelectorAll('[data-clock]');
  function tick() {
    const t = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false });
    clocks.forEach((c) => { c.textContent = t; });
  }
  if (clocks.length) { tick(); setInterval(tick, 20000); }

  /* ---- reveal on scroll ---- */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !noMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* ---- giant name in the footer: as large as the width allows ---- */
  const fname = document.querySelector('.footer-name');
  function fit() {
    if (!fname) return;
    if (window.innerWidth <= 860) { fname.style.fontSize = ''; return; }
    const cs = getComputedStyle(fname.parentElement);
    const avail = fname.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let lo = 20, hi = 600;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      fname.style.fontSize = mid + 'px';
      if (fname.scrollWidth <= avail) lo = mid; else hi = mid;
    }
    fname.style.fontSize = lo + 'px';
  }
  if (fname) {
    fit();
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }

  const top = document.getElementById('to-top');
  if (top) top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: noMotion ? 'auto' : 'smooth' }));

  /* ---- video: nothing is loaded from YouTube until the visitor presses play ---- */
  document.querySelectorAll('[data-yt]').forEach((el) => {
    el.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(el.dataset.yt) + '?rel=0&autoplay=1&modestbranding=1';
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      f.allowFullscreen = true;
      f.title = el.dataset.title || 'Video';
      el.replaceChildren(f);
    }, { once: true });
  });

  /* ---- forms: sent to SITE.formEndpoint if set, otherwise they open the visitor's email app ---- */
  document.querySelectorAll('form[data-form]').forEach((form) => {
    const status = form.querySelector('.status');
    const btn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (data.company) return;                                        // honeypot: bots fill this in
      const subject = form.dataset.subject || 'Message from nicolasvacagr.com';
      const cfg = window.SITE || {};
      btn.disabled = true;
      if (cfg.formEndpoint) {
        try {
          const res = await fetch(cfg.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.assign({ _subject: subject }, data)) });
          if (!res.ok) throw new Error('bad status');
          form.reset();
          status.textContent = 'Sent. Thank you, I will reply soon.';
        } catch (err) {
          status.textContent = 'Something went wrong. Please email ' + cfg.email + ' instead.';
        }
      } else {
        const body = Object.entries(data).filter(([k]) => k !== 'company').map(([k, v]) => k + ': ' + v).join('\n\n');
        window.location.href = 'mailto:' + cfg.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        status.textContent = 'Your email app should open with the message ready to send. If nothing happens, write to ' + cfg.email + '.';
      }
      btn.disabled = false;
    });
  });
})();
