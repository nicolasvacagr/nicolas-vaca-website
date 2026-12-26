/* Writing: the latest Substack posts. The build refreshes /data/posts.json from the Substack feed every day. */
(function () {
  'use strict';
  const host = document.getElementById('posts');
  if (!host) return;
  const limit = Number(host.dataset.limit || 12);
  const cfg = window.SITE || {};
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const safe = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };

  fetch('/data/posts.json').then((r) => r.json()).then((posts) => {
    if (!posts.length) return;
    host.replaceChildren(...posts.slice(0, limit).map((p) => {
      const a = el('article', 'post');
      const link = safe(p.link) || cfg.substack;
      const date = p.date ? new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      if (safe(p.img)) {
        const t = el('a', 'thumb'); t.href = link; t.target = '_blank'; t.rel = 'noopener'; t.tabIndex = -1; t.setAttribute('aria-hidden', 'true');
        const i = el('img'); i.src = safe(p.img); i.alt = ''; i.loading = 'lazy'; t.append(i); a.append(t);
      }
      const h = el('h3'); const l = el('a', '', p.title); l.href = link; l.target = '_blank'; l.rel = 'noopener'; h.append(l);
      a.append(el('span', 'date', date), h, el('p', '', p.desc || ''));
      const more = el('a', 'link-arrow', 'Read on Substack \u2192'); more.href = link; more.target = '_blank'; more.rel = 'noopener';
      a.append(more);
      return a;
    }));
  }).catch(() => {
    host.replaceChildren(el('p', '', 'Posts could not load. Read them on Substack.'));
  });
})();
