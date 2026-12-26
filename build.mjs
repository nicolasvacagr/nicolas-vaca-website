// Build for nicolasvacagr.com. Vercel runs this on every deploy (and once a day, see api/rebuild.js).
// 1. Copies site/ to dist/.
// 2. Reads the podcast feed, Apple Podcasts and the YouTube channel, and writes dist/data/episodes.json.
// 3. Writes one page per episode at /podcast/<number>-<guest> from site/_episode.html.
// 4. Refreshes the latest Substack posts and writes sitemap.xml.
// If a source cannot be reached, the build falls back to the saved copies in site/data/, so a deploy never breaks.
// Node 20+, no dependencies. Run locally with: node build.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SRC = path.join(ROOT, 'site');
const OUT = path.join(ROOT, 'dist');
const BASE = 'https://www.nicolasvacagr.com';
const FEED = 'https://anchor.fm/s/10e8379bc/podcast/rss';
const APPLE_ID = '1881240541';
const YT_CHANNEL = 'UCKPAlDAUMrxmPV_EtHhNmjQ';
const SUBSTACK = 'https://nicolasvaca.substack.com';
const NAME_FIX = { 'Don Lynam': 'Donald Lynam', 'Juan Sebastian Vaca': 'Juan Vaca' };

const log = (...a) => console.log('[build]', ...a);
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };

async function get(url, type = 'text') {
  const res = await fetch(url, { headers: { 'User-Agent': 'nicolasvacagr.com site build' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(url + ' -> ' + res.status);
  return type === 'json' ? res.json() : res.text();
}

// ---------------------------------------------------------------- text helpers
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e.toLowerCase()] ?? m));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const cdata = (s) => (s || '').replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1');
const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>')); return m ? cdata(m[1]).trim() : ''; };
const attr = (xml, name, a) => { const m = xml.match(new RegExp('<' + name + '\\s[^>]*?' + a + '="([^"]*)"')); return m ? decode(m[1]) : ''; };
const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const httpUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

// Feed descriptions are HTML from Spotify for Creators. Keep only paragraphs and links; everything else becomes plain text.
function cleanDescription(html) {
  const links = [];
  let s = decode(cdata(html)).replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, href, text) => {
    links.push([httpUrl(decode(href)), decode(text.replace(/<[^>]+>/g, ''))]);
    return '\u0000' + (links.length - 1) + '\u0000';
  });
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n\n').replace(/<[^>]+>/g, '');
  const paras = s.split(/\n{2,}/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const html_ = paras.map((p) => '<p>' + esc(p).replace(/\u0000(\d+)\u0000/g, (m, i) => {
    const [href, text] = links[Number(i)];
    return href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text);
  }) + '</p>').join('\n');
  const plain = paras.join(' ').replace(/\u0000(\d+)\u0000/g, (m, i) => links[Number(i)][1]);
  return { html: html_, plain };
}

function parseTitle(title) {
  const m = title.match(/#\s*(\d+)\s*$/);
  if (!m) return null;                                              // the trailer has no number
  const n = Number(m[1]);
  const body = title.replace(/\s*-?\s*#\s*\d+\s*$/, '').trim();
  const parts = body.split(/\s+-\s+/).map((p) => p.trim());
  const qa = parts[0].startsWith('Q&A');
  let guest = !qa && parts.length > 1 ? parts[parts.length - 1] : null;
  guest = NAME_FIX[guest] || guest;
  const headline = qa ? body.replace(/^Q&A\s*-\s*/, '') : guest ? parts.slice(0, -1).join(' - ') : body;
  return { n, qa, guest, headline };
}

const minutesOf = (d) => {
  if (!d) return 0;
  if (!d.includes(':')) return Math.round(Number(d) / 60);
  const p = d.split(':').map(Number);
  return p.length === 3 ? p[0] * 60 + p[1] : p[0];
};

// ---------------------------------------------------------------- sources
async function episodesFromSources() {
  const xml = await get(FEED);
  const showImage = attr(xml.split('<item>')[0], 'itunes:image', 'href');
  let apple = [];
  try {
    const a = await get(`https://itunes.apple.com/lookup?id=${APPLE_ID}&entity=podcastEpisode&limit=300`, 'json');
    apple = a.results.filter((r) => r.wrapperType === 'podcastEpisode');
  } catch (e) { log('Apple lookup failed, episodes keep the show link:', e.message); }
  const yt = readJson(path.join(SRC, 'data', 'youtube.json'), {});
  try {
    const f = await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + YT_CHANNEL);
    for (const entry of f.split('<entry>').slice(1)) {
      const id = tag(entry, 'yt:videoId');
      const t = decode(tag(entry, 'title'));
      const m = t.match(/#\s*(\d+)\s*$/);                            // full episodes end in "- #N"; clips do not
      if (id && m && !yt[m[1]]) yt[m[1]] = id;
    }
  } catch (e) { log('YouTube feed failed, using saved video links:', e.message); }

  const eps = [];
  for (const item of xml.split('<item>').slice(1)) {
    const title = decode(tag(item, 'title'));
    const t = parseTitle(title);
    if (!t) continue;
    const guid = tag(item, 'guid');
    const d = cleanDescription(tag(item, 'description'));
    const ap = apple.find((r) => r.episodeGuid === guid) || apple.find((r) => (r.trackName || '').trim() === title.trim());
    const num = String(t.n).padStart(3, '0');
    const local = fs.existsSync(path.join(SRC, 'img', 'episodes', `ep${num}.webp`));
    const video = yt[String(t.n)] || null;
    const image = local ? `/img/episodes/ep${num}.webp` : video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : showImage;
    const imageLarge = local ? `/img/episodes/ep${num}-large.webp` : video ? `https://i.ytimg.com/vi/${video}/maxresdefault.jpg` : showImage;
    eps.push({
      n: t.n, qa: t.qa, guest: t.guest, headline: t.headline,
      slug: `${t.n}-${slugify(t.qa ? 'qa-' + Math.round(t.n / 10) : t.guest || t.headline)}`,
      date: new Date(tag(item, 'pubDate')).toISOString().slice(0, 10),
      minutes: minutesOf(tag(item, 'itunes:duration')),
      desc: d.plain.slice(0, 220), body: d.html,
      audio: httpUrl(attr(item, 'enclosure', 'url')),
      spotify: httpUrl(decode(tag(item, 'link'))),
      apple: ap ? httpUrl(ap.trackViewUrl.replace(/[?&]uo=\d+/, '')) : `https://podcasts.apple.com/podcast/id${APPLE_ID}`,
      youtube: video, image, imageLarge,
    });
  }
  eps.sort((a, b) => b.n - a.n);
  if (!eps.length) throw new Error('feed had no numbered episodes');
  return eps;
}

async function postsFromSubstack() {
  const xml = await get(SUBSTACK + '/feed');
  return xml.split('<item>').slice(1).map((it) => ({
    title: decode(tag(it, 'title')), link: httpUrl(decode(tag(it, 'link'))), date: tag(it, 'pubDate'),
    desc: decode(tag(it, 'description').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 260),
    img: httpUrl(attr(it, 'enclosure', 'url')),
  }));
}

// ---------------------------------------------------------------- episode page
const fmtDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const label = (e) => (e.qa ? `Solo Q&amp;A ${Math.round(e.n / 10)}` : `Episode ${e.n}`);
const absUrl = (u) => (u.startsWith('/') ? BASE + u : u);

function episodePage(tpl, e, prev, next, more) {
  const title = `${e.headline}${e.guest ? ' with ' + e.guest : ''} | Untold #${e.n}`;
  const pageUrl = `${BASE}/podcast/${e.slug}`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'PodcastEpisode', name: e.headline, episodeNumber: e.n, url: pageUrl,
    datePublished: e.date, timeRequired: `PT${e.minutes}M`, description: e.desc, image: absUrl(e.imageLarge),
    associatedMedia: e.audio ? { '@type': 'MediaObject', contentUrl: e.audio } : undefined,
    partOfSeries: { '@type': 'PodcastSeries', name: 'Untold', url: BASE + '/podcast' },
    ...(e.guest ? { actor: { '@type': 'Person', name: e.guest } } : {}),
  };
  const listen = [
    e.spotify && `<a class="btn btn--solid" href="${esc(e.spotify)}" target="_blank" rel="noopener">Spotify</a>`,
    `<a class="btn" href="${esc(e.apple)}" target="_blank" rel="noopener">Apple Podcasts</a>`,
    e.youtube && `<a class="btn" href="https://www.youtube.com/watch?v=${esc(e.youtube)}" target="_blank" rel="noopener">YouTube</a>`,
  ].filter(Boolean).join('');
  const media = e.youtube
    ? `<button class="video ep-video" data-yt="${esc(e.youtube)}" data-title="${esc(e.headline)}" aria-label="Watch the episode on YouTube">
        <img src="${esc(e.imageLarge)}" alt="" width="1920" height="1080"><span class="play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span></button>`
    : `<div class="thumb"><img src="${esc(e.imageLarge)}" alt="" width="1920" height="1080"></div>`;
  const player = e.audio ? `<div class="player" data-player>
      <audio preload="none" src="${esc(e.audio)}"></audio>
      <button class="pl-play" aria-label="Play the audio"><svg class="i-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><svg class="i-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>
      <div class="pl-main"><p class="pl-title">Listen here &middot; ${label(e)}</p>
        <input class="pl-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Position in the episode">
        <p class="pl-time"><span data-cur>0:00</span><span data-dur>${e.minutes} min</span></p></div>
      <button class="pl-back" aria-label="Back 15 seconds">&minus;15</button>
      <button class="pl-rate" aria-label="Playback speed">1&times;</button>
    </div>` : '';
  const nav = `<nav class="ep-nav" aria-label="More episodes">
      ${next ? `<a href="/podcast/${next.slug}"><span class="label">&larr; Newer</span><b>${esc(next.headline)}</b></a>` : '<span></span>'}
      ${prev ? `<a href="/podcast/${prev.slug}" style="text-align:right"><span class="label">Older &rarr;</span><b>${esc(prev.headline)}</b></a>` : '<span></span>'}
    </nav>`;
  const main = `<header class="page-head ep-head" data-theme="dark">
  <p class="label"><a href="/podcast">&larr; All episodes</a></p>
  <p class="label" style="margin-top:26px">${label(e)} &middot; ${fmtDate(e.date)} &middot; ${e.minutes} min</p>
  <h1 class="h-section" style="margin-top:14px;max-width:18em">${esc(e.headline)}</h1>
  ${e.guest ? `<p class="ep-guest">with ${esc(e.guest)}</p>` : ''}
</header>
<section class="section" data-theme="light" style="padding-top:var(--block)">
  <div class="wrap ep-grid">
    <div>${media}${player}</div>
    <div>
      <p class="label">Listen on</p>
      <div class="btn-row" style="margin:14px 0 34px">${listen}</div>
      <p class="label">About this episode</p>
      <div class="prose ep-body" style="margin-top:14px">${e.body}</div>
    </div>
  </div>
  <div class="wrap">${nav}</div>
</section>
<section class="section" data-theme="light" style="padding-top:0">
  <div class="wrap"><hr class="rule" style="margin-bottom:var(--block)"><div class="head-row"><div><p class="label">Keep listening</p><h2 class="h-section" style="margin-top:12px">More <em>conversations</em></h2></div><a class="link-arrow" href="/podcast">All episodes &rarr;</a></div>
  <div class="grid" data-more="${more.map((m) => m.n).join(',')}"></div></div>
</section>`;
  return tpl.replaceAll('{{TITLE}}', esc(title)).replaceAll('{{DESC}}', esc(e.desc)).replaceAll('{{URL}}', pageUrl)
    .replaceAll('{{OG}}', esc(absUrl(e.imageLarge))).replace('{{LD}}', `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`)
    .replace('{{MAIN}}', main);
}

// ---------------------------------------------------------------- main
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });
fs.rmSync(path.join(OUT, '_episode.html'));
fs.rmSync(path.join(OUT, 'data', 'episodes-saved.json'), { force: true });

let episodes;
try {
  episodes = await episodesFromSources();
  fs.writeFileSync(path.join(SRC, 'data', 'episodes-saved.json'), JSON.stringify(episodes, null, 1));   // only matters locally
  log('episodes from the feed:', episodes.length);
} catch (e) {
  episodes = readJson(path.join(SRC, 'data', 'episodes-saved.json'), []);
  log('FEED FAILED, using saved episodes (' + episodes.length + '):', e.message);
}
let posts;
try { posts = await postsFromSubstack(); log('posts from Substack:', posts.length); }
catch (e) { posts = readJson(path.join(SRC, 'data', 'posts.json'), []); log('Substack failed, using saved posts:', e.message); }

const lean = episodes.map(({ body, audio, ...rest }) => rest);            // the lists do not need the full text
fs.writeFileSync(path.join(OUT, 'data', 'episodes.json'), JSON.stringify(lean));
fs.writeFileSync(path.join(OUT, 'data', 'posts.json'), JSON.stringify(posts));

const tpl = fs.readFileSync(path.join(SRC, '_episode.html'), 'utf8');
fs.mkdirSync(path.join(OUT, 'podcast'), { recursive: true });
episodes.forEach((e, i) => {
  const more = episodes.filter((x) => x.n !== e.n).sort((a, b) => Math.abs(a.n - e.n) - Math.abs(b.n - e.n)).slice(0, 3);
  fs.writeFileSync(path.join(OUT, 'podcast', e.slug + '.html'), episodePage(tpl, e, episodes[i + 1], episodes[i - 1], more));
});

const urls = ['/', '/about', '/podcast', '/thoughts', '/contact', '/privacy', ...episodes.map((e) => '/podcast/' + e.slug)];
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map((u) => `<url><loc>${BASE}${u}</loc></url>`).join('\n') + '\n</urlset>\n');
log('done:', episodes.length, 'episode pages');
