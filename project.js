/* project.js: detail pages. Plays the result loop while it is on screen, highlights the section in view, copies BibTeX. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the animated result: load it when it comes into view, pause it when it leaves; the button toggles it
  var stage = document.querySelector('.pj-stage video');
  if (stage) {
    var btn = document.querySelector('.pj-stage .pp');
    var userPaused = reduce;
    function setState(playing) { if (btn) { btn.dataset.state = playing ? 'playing' : 'paused'; btn.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation'); } }
    function play() { if (userPaused) return; if (!stage.src) stage.src = stage.dataset.src; var p = stage.play(); if (p && p.catch) p.catch(function () {}); setState(true); }
    function pause() { stage.pause(); setState(false); }
    setState(!reduce);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? play() : (stage.pause()); }); }, { threshold: 0.25 }).observe(stage);
    } else { play(); }
    if (btn) btn.addEventListener('click', function () { if (stage.paused) { userPaused = false; play(); } else { userPaused = true; pause(); } });
  }

  // current section in the contents list
  var links = [].slice.call(document.querySelectorAll('.pj-toc a'));
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  if ('IntersectionObserver' in window && links.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); }); }
      });
    }, { rootMargin: '-84px 0px -65% 0px' });
    secs.forEach(function (s) { if (s) io.observe(s); });
  }

  // copy BibTeX
  document.querySelectorAll('.copybtn').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = document.getElementById(b.dataset.copy).textContent;
      var done = function () { var o = b.textContent; b.textContent = 'Copied'; setTimeout(function () { b.textContent = o; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done); }
      else { var r = document.createRange(); r.selectNodeContents(document.getElementById(b.dataset.copy)); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done(); } catch (e) {} s.removeAllRanges(); }
    });
  });

  // the top bar turns solid once the page scrolls (it already is solid here, so only the shadow of the hero matters)
})();
