/* Runs before the page paints: turns on the animation styles, unless the visitor asked for less motion. */
document.documentElement.classList.add('js');
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('no-motion');
}
