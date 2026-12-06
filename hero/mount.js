// Mounts the hero artwork and wires the network buttons (see hero.js for the API).
import { mountHero } from './hero.js';
(async function () {
  var art = document.getElementById('heroArt'), box = document.getElementById('nets'), h = null;
  var narrow = window.matchMedia('(max-width: 820px)').matches;
  // on a phone the art is its own block under the text, so centre the brain in it
  var opts = { meshBase: './hero/cortex/' };
  if (narrow) opts.anchor = { x: 0.5, y: 0.5, ppm: Math.min(art.clientWidth / 240, art.clientHeight / 190) };
  try { h = await mountHero(art, opts); }
  catch (e) { var i = new Image(); i.className = 'hero-poster'; i.alt = ''; i.src = './hero/poster.webp'; art.prepend(i); return; }
  if (h.fallback || !h.highlightNetworks) return;
  var names = (h.networks && h.networks.length) ? h.networks : ['Visual', 'Somatomotor', 'Dorsal attention', 'Ventral attention', 'Limbic', 'Control', 'Default'];
  var pinned = null;
  names.forEach(function (n) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('pointerenter', function () { h.highlightNetworks([n]); });
    b.addEventListener('focus', function () { h.highlightNetworks([n]); });
    function back() { h.highlightNetworks(pinned ? [pinned] : []); }
    b.addEventListener('pointerleave', back); b.addEventListener('blur', back);
    b.addEventListener('click', function () {
      pinned = (pinned === n) ? null : n;
      box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b && pinned === n)); });
      back();
    });
    box.appendChild(b);
  });
  box.hidden = false;
})();
