/* Episode page: the audio player (play/pause, seek, back 15 s, speed). The file only starts downloading when the visitor presses play. */
(function () {
  'use strict';
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
  document.querySelectorAll('[data-player]').forEach((box) => {
    const a = box.querySelector('audio');
    const play = box.querySelector('.pl-play');
    const seek = box.querySelector('.pl-seek');
    const cur = box.querySelector('[data-cur]');
    const dur = box.querySelector('[data-dur]');
    const rate = box.querySelector('.pl-rate');
    const RATES = [1, 1.25, 1.5, 2];
    let seeking = false;
    play.addEventListener('click', () => { if (a.paused) a.play(); else a.pause(); });
    a.addEventListener('play', () => { box.classList.add('playing'); play.setAttribute('aria-label', 'Pause'); });
    a.addEventListener('pause', () => { box.classList.remove('playing'); play.setAttribute('aria-label', 'Play the audio'); });
    a.addEventListener('loadedmetadata', () => { dur.textContent = fmt(a.duration); });
    a.addEventListener('timeupdate', () => {
      cur.textContent = fmt(a.currentTime);
      if (!seeking && a.duration) { seek.value = String(Math.round((a.currentTime / a.duration) * 1000)); seek.style.setProperty('--v', seek.value / 10 + '%'); }
    });
    seek.addEventListener('input', () => { seeking = true; seek.style.setProperty('--v', seek.value / 10 + '%'); if (a.duration) cur.textContent = fmt((seek.value / 1000) * a.duration); });
    seek.addEventListener('change', () => {
      seeking = false;
      if (a.duration) a.currentTime = (seek.value / 1000) * a.duration;
      else { a.addEventListener('loadedmetadata', () => { a.currentTime = (seek.value / 1000) * a.duration; }, { once: true }); a.load(); }
    });
    box.querySelector('.pl-back').addEventListener('click', () => { a.currentTime = Math.max(0, a.currentTime - 15); });
    rate.addEventListener('click', () => {
      const next = RATES[(RATES.indexOf(a.playbackRate) + 1) % RATES.length];
      a.playbackRate = next; rate.textContent = next + '\u00d7';
    });
  });
})();
