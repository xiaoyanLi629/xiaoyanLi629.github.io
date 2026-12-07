/* project.js: detail pages. Plays the animations while they are on screen, lets the visitor jump between the parts of the
   main animation, loads the interactive figures, highlights the section in view, copies BibTeX. */
(function () {
  var HERE = (document.currentScript && document.currentScript.src) || location.href;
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

    // parts of the animation: a button for each jumps there; the line under them shows where the animation is and can be clicked
    var chs = [].slice.call(document.querySelectorAll('.pj-chapters button')), bar = document.querySelector('.pj-bar'), fill = bar && bar.querySelector('i');
    function seek(t, thenPlay) {
      var go = function () { try { stage.currentTime = t; } catch (e) {} if (thenPlay) { userPaused = false; play(); } else { pause(); } };
      if (!stage.src) { stage.src = stage.dataset.src; stage.addEventListener('loadedmetadata', go, { once: true }); stage.load(); } else if (stage.readyState < 1) { stage.addEventListener('loadedmetadata', go, { once: true }); } else go();
    }
    chs.forEach(function (b, i) {
      b.addEventListener('click', function () {
        var t = parseFloat(b.dataset.t), next = chs[i + 1] ? parseFloat(chs[i + 1].dataset.t) : (stage.duration || t + 4);
        // with reduced motion show the finished state of that part instead of playing it
        if (reduce) seek(Math.max(t, next - 0.7), false); else seek(t + 0.05, true);
      });
    });
    if (chs.length || bar) stage.addEventListener('timeupdate', function () {
      var t = stage.currentTime, cur = -1;
      chs.forEach(function (b, i) { if (t >= parseFloat(b.dataset.t) - 0.01) cur = i; });
      chs.forEach(function (b, i) { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', i === cur ? 'true' : 'false'); });
      if (fill && stage.duration) fill.style.width = (100 * t / stage.duration).toFixed(2) + '%';
    });
    if (bar) bar.addEventListener('click', function (e) {
      var r = bar.getBoundingClientRect(), u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), d = stage.duration;
      if (d) seek(u * d, !reduce && !stage.paused); else { stage.addEventListener('loadedmetadata', function () { stage.currentTime = u * stage.duration; }, { once: true }); seek(0, !reduce); }
    });
  }

  // animations inside the text: loaded and played while on screen; the button pauses them
  [].forEach.call(document.querySelectorAll('figure.loop video'), function (v) {
    var b = v.parentNode.querySelector('.pp'), paused = reduce;
    function st(on) { if (b) { b.dataset.state = on ? 'playing' : 'paused'; b.setAttribute('aria-label', on ? 'Pause animation' : 'Play animation'); } }
    function go() { if (paused) return; if (!v.src) v.src = v.dataset.src; var p = v.play(); if (p && p.catch) p.catch(function () {}); st(true); }
    st(!reduce);
    if ('IntersectionObserver' in window) { new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) go(); else v.pause(); }); }, { threshold: 0.3 }).observe(v); } else go();
    if (b) b.addEventListener('click', function () { if (v.paused) { paused = false; go(); } else { paused = true; v.pause(); st(false); } });
  });

  // full screen for any animation (the text of an animation is small on a phone)
  [].forEach.call(document.querySelectorAll('.pj-stage .fs, .lv .fs'), function (b) {
    var v = b.parentNode.querySelector('video');
    if (!v || !(v.requestFullscreen || v.webkitEnterFullscreen || v.webkitRequestFullscreen)) { b.hidden = true; return; }
    b.addEventListener('click', function () {
      if (!v.src) v.src = v.dataset.src;
      try { if (v.requestFullscreen) v.requestFullscreen(); else if (v.webkitRequestFullscreen) v.webkitRequestFullscreen(); else v.webkitEnterFullscreen(); } catch (e) {}
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  });

  // interactive figures: each is a module in the page's assets folder; it is loaded shortly before it scrolls into view
  var figs = [].slice.call(document.querySelectorAll('figure.ix[data-module]'));
  if (figs.length) {
    var base = new URL('assets/', location.href), kitP = null;
    var mountOne = function (f) {
      if (f.dataset.mounted) return; f.dataset.mounted = '1';
      var body = f.querySelector('.ix-body');
      kitP = kitP || import(new URL('pjkit.js', HERE).href);
      Promise.all([kitP, import(new URL(f.dataset.module, base).href)]).then(function (m) {
        var mount = m[1].default || m[1].mount, keep = body.innerHTML;
        body.innerHTML = '';
        try { mount(body, m[0], { asset: function (n) { return new URL(n, base).href; }, figure: f }); f.classList.add('ready'); }
        catch (e) { body.innerHTML = keep; f.classList.add('failed'); console.error(e); }
      }).catch(function (e) { f.classList.add('failed'); console.error(e); });
    };
    if ('IntersectionObserver' in window) {
      var fo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { fo.unobserve(e.target); mountOne(e.target); } }); }, { rootMargin: '400px 0px' });
      figs.forEach(function (f) { fo.observe(f); });
    } else figs.forEach(mountOne);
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
