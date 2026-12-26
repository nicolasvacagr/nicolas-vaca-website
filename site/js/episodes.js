/* Episode lists: the latest episode and recent strip (home), Start here + filterable grid (podcast page), "more" grid (episode pages).
   All of it comes from /data/episodes.json, which the build makes from the podcast feed. */
(function () {
  'use strict';
  const fmtDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const num = (e) => (e.qa ? 'Solo Q&A ' + Math.round(e.n / 10) : 'Episode ' + e.n);
  const href = (e) => '/podcast/' + e.slug;

  function card(e) {
    const a = el('article', 'card');
    const link = el('a', 'thumb');
    link.href = href(e);
    link.setAttribute('aria-label', num(e) + ': ' + e.headline);
    const img = el('img'); img.src = e.image; img.alt = ''; img.loading = 'lazy'; img.width = 960; img.height = 540;
    link.append(img);
    const h = el('h3'); const t = el('a', '', e.headline); t.href = href(e); h.append(t);
    a.append(link, el('div', 'by', e.guest || 'Solo Q&A'), h, el('div', 'sub', '#' + e.n + ' \u00b7 ' + fmtDate(e.date) + ' \u00b7 ' + e.minutes + ' min'));
    return a;
  }

  function feature(e, host) {
    host.replaceChildren();
    const thumb = el('a', 'thumb'); thumb.href = href(e);
    thumb.setAttribute('aria-label', e.headline);
    const img = el('img'); img.src = e.imageLarge; img.alt = num(e) + ' thumbnail: ' + e.headline + (e.guest ? ', ' + e.guest : ''); img.width = 1920; img.height = 1080;
    thumb.append(img);
    const body = el('div');
    const meta = el('div', 'ep-meta'); meta.append(el('span', '', num(e)), el('span', '', '\u00b7'), el('span', '', fmtDate(e.date)), el('span', '', '\u00b7'), el('span', '', e.minutes + ' min'));
    body.append(meta, el('h3', '', e.headline));
    if (e.guest) body.append(el('p', 'guest', 'with ' + e.guest));
    const row = el('div', 'btn-row'); const b = el('a', 'btn btn--solid', 'Listen now'); b.href = href(e); row.append(b);
    body.append(row);
    host.append(thumb, body);
  }

  Promise.all([fetch('/data/episodes.json').then((r) => r.json()), fetch('/data/start-here.json').then((r) => r.json()).catch(() => [])])
    .then(([eps, pick]) => {
      const byN = new Map(eps.map((e) => [e.n, e]));
      const feat = document.getElementById('feature');
      if (feat) feature(eps[0], feat);
      const strip = document.getElementById('strip');
      if (strip) eps.slice(1, 9).forEach((e) => strip.append(card(e)));
      const start = document.getElementById('start');
      if (start) pick.map((n) => byN.get(n)).filter(Boolean).forEach((e) => start.append(card(e)));
      document.querySelectorAll('[data-more]').forEach((g) => g.dataset.more.split(',').map(Number).map((n) => byN.get(n)).filter(Boolean).forEach((e) => g.append(card(e))));

      const grid = document.getElementById('grid');
      if (!grid) return;
      let kind = 'all', q = '';
      const count = document.getElementById('count');
      function render() {
        const list = eps.filter((e) => (kind === 'all' || (kind === 'qa') === e.qa) &&
          (!q || (e.headline + ' ' + (e.guest || '') + ' ' + e.desc).toLowerCase().includes(q)));
        grid.replaceChildren(...list.map(card));
        if (!list.length) grid.append(el('p', 'empty', 'No episodes match that search.'));
        if (count) count.textContent = list.length + (list.length === 1 ? ' episode' : ' episodes');
      }
      document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
        kind = c.dataset.kind;
        document.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
        render();
      }));
      document.getElementById('search').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); render(); });
      render();
    }).catch(() => {
      const feat = document.getElementById('feature');
      if (feat) feat.textContent = 'The episode list could not load. Listen on Spotify, Apple Podcasts or YouTube.';
    });
})();
