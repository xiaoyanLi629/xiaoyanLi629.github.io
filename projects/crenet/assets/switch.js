// switch.js: what the classifier outputs for one deposit when a branch is switched off.
// The reader switches the optical, SEM and EDS branches on and off. The bars are the nine probabilities that the model retrained from the
// released code (seed 0, fold 3 of 5) outputs for deposit E-19 (condition E, recipe 4, droplet 19), which was held out of its training.
// How: pages/extract/crenet/extract.py runs the model once for each of the eight combinations, setting the feature vector of every
// switched-off branch to zero before the classification head (the modality_mask argument of CRENetEfficient.forward in experiments/models.py);
// packed by build_assets.py into switch.json. Nothing is retrained and nothing is averaged: one deposit, eight forward passes.
// The figure says that it is not a measure of what a branch contributes. Vector lengths 1,280, 256 and 128: experiments/models.py.
const VEC = [['Optical', 1280, '#1F7A93'], ['SEM', 256, '#C8402C'], ['EDS', 128, '#C8402C']];
const INK = '#1d1d1f', GREY = '#6b6b70', MID = '#8a8590', LINE = '#e4e0e8', LIGHT = '#d9d9de', PALE = '#f4f1f6', PURPLE = '#6C2280', AMBER = '#C98A00';
const N = n => n.toLocaleString('en-US');

export default function mount(root, kit, ctx) {
  const on = [true, true, true];
  let D = null, narrow = null, cvs = null, shown = null, raf = 0, from = null, u = 1;
  kit.json(ctx.asset('switch.json')).then(d => { D = d; shown = probs(); say(); cvs && cvs.redraw(); }).catch(() => {});
  const keyOf = () => { const k = (on[0] ? 'o' : '') + (on[1] ? 's' : '') + (on[2] ? 'e' : ''); return k || 'none'; };
  const probs = () => D.masks[keyOf()];
  const tg = VEC.map(([name], i) => kit.toggle(name + ' branch', true, v => { on[i] = v; change(); }));
  const reset = kit.button('Switch all on', () => { [0, 1, 2].forEach(i => { on[i] = true; tg[i].set(true); }); change(); });
  const read = kit.readout(''), host = kit.el('div', {class: 'ix-stage'});
  root.append(kit.controls(...tg, reset), host, read);

  function change() {
    if (!D) return; from = shown; shown = probs(); say(); cancelAnimationFrame(raf);
    if (kit.reduce) { u = 1; cvs && cvs.redraw(); return; }
    u = 0; const t0 = performance.now();
    const step = now => { u = Math.min(1, (now - t0) / 320); cvs && cvs.redraw(); if (u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function top(p) { let b = 0; p.forEach((v, i) => { if (v > p[b]) b = i; }); return b; }
  function say() {
    if (!D) { read.textContent = 'Loading the model output.'; return; }
    const p = probs(), b = top(p), L = D.letters, k = keyOf(), names = VEC.filter((_, i) => on[i]).map(v => v[0]);
    read.textContent = `Branches on: ${names.length ? names.join(', ') : 'none'}. Largest probability: condition ${L[b]}, ${p[b].toFixed(3)}; the true condition is ${D.true}`
      + (L[b] === D.true ? '.' : ', so the model is wrong for this deposit here.') + ` The other probabilities lie between ${Math.min(...p).toFixed(3)} and ${Math.max(...p.filter((_, i) => i !== b)).toFixed(3)}.`;
  }

  const geo = nw => nw ? {W: 440, H: 700, sc: 0.2, vx: 24, vy: 46, bx: 46, base: 528, bh: 290, bw: 32, pitch: 41, fs: 22, small: 19}
                       : {W: 1000, H: 580, sc: 0.5, vx: 24, vy: 54, bx: 76, base: 470, bh: 250, bw: 64, pitch: 98, fs: 22, small: 19};
  function draw(c, W, H) {
    const G = geo(narrow);
    c.save(); kit.rrect(c, 0, 0, W, H, 8); c.fillStyle = '#fff'; c.fill(); c.clip();
    const txt = (s, x, y, o) => kit.text(c, s, x, y, {color: INK, ...o});
    if (!D) { txt('Loading the model output', W / 2, H / 2, {size: 28, color: GREY, align: 'center'}); c.restore(); return; }
    // the three feature vectors that enter the head; a switched-off one is replaced by zeros
    txt(narrow ? 'Vectors that reach the head' : 'Feature vectors that reach the classification head', G.vx, 26, {size: G.small, color: GREY, weight: 600});
    let x = G.vx; const gap = narrow ? 6 : 14, h = narrow ? 26 : 46;
    VEC.forEach(([name, len, col], i) => {
      const w = len * G.sc;
      if (on[i]) { c.fillStyle = col; c.globalAlpha = 0.85; c.fillRect(x, G.vy, w, h); c.globalAlpha = 1; }
      else { c.fillStyle = PALE; c.fillRect(x, G.vy, w, h); c.strokeStyle = LIGHT; c.setLineDash([5, 4]); c.lineWidth = 1.6; c.strokeRect(x + 0.8, G.vy + 0.8, w - 1.6, h - 1.6); c.setLineDash([]); }
      if (!narrow) {
        txt(on[i] ? name : `${name}: zeros`, x, G.vy + h + 22, {size: G.small, color: on[i] ? INK : MID, weight: 600});
        txt(N(len) + ' numbers', x, G.vy + h + 44, {size: G.small - 1, color: GREY});
      } else {
        const yy = G.vy + h + 24 + i * 26;
        c.fillStyle = on[i] ? col : PALE; c.fillRect(24, yy - 8, 16, 16); c.strokeStyle = on[i] ? col : LIGHT; c.lineWidth = 1.4; c.strokeRect(24.5, yy - 7.5, 15, 15);
        txt(on[i] ? `${name}: ${N(len)} numbers` : `${name}: set to zero`, 50, yy, {size: G.small, color: on[i] ? INK : MID, weight: 600, base: 'middle'});
      }
      x += w + gap;
    });
    // the nine probabilities
    const p = D.masks[keyOf()], q = from && u < 1 ? from : p, L = D.letters, t = top(p);
    c.strokeStyle = LINE; c.lineWidth = 1.2;
    [0, 0.5, 1].forEach(v => { const y = G.base - v * G.bh; c.beginPath(); c.moveTo(G.bx - 10, y); c.lineTo(G.bx + 9 * G.pitch - (G.pitch - G.bw), y); c.stroke(); txt(String(v), G.bx - (narrow ? 12 : 22), y, {size: G.small, align: 'right', base: 'middle', color: GREY}); });
    L.forEach((l, i) => {
      const e = kit.smooth(u), v = from && u < 1 ? kit.lerp(q[i], p[i], e) : p[i], hh = v * G.bh, bx = G.bx + i * G.pitch, hot = i === t, tr = l === D.true;
      c.fillStyle = hot ? AMBER : LIGHT; c.fillRect(bx, G.base - hh, G.bw, hh);
      txt(v.toFixed(narrow ? 2 : 3), bx + G.bw / 2, G.base - hh - 14, {size: G.small, align: 'center', color: hot ? AMBER : GREY, weight: hot ? 700 : 500});
      txt(l, bx + G.bw / 2, G.base + 26, {size: G.fs, align: 'center', color: tr ? PURPLE : INK, weight: tr ? 700 : 500});
    });
    // the true condition and the note
    const ti = L.indexOf(D.true), tx = G.bx + ti * G.pitch + G.bw / 2;
    if (!narrow) {
      kit.rrect(c, tx - 64, G.base + 40, 128, 30, 4); c.fillStyle = PURPLE; c.fill();
      txt('true condition', tx, G.base + 56, {size: 18, color: '#fff', align: 'center', base: 'middle', weight: 600});
      txt('One deposit (E-19), eight forward passes of the same trained model; not a measure of what a branch contributes.', G.vx, H - 18, {size: G.small - 1, color: GREY});
    } else {
      c.fillStyle = PURPLE; c.beginPath(); c.moveTo(tx - 7, G.base + 50); c.lineTo(tx + 7, G.base + 50); c.lineTo(tx, G.base + 40); c.closePath(); c.fill();
      ['Purple letter: the true condition.', 'One deposit (E-19), eight forward passes;', 'not a measure of what a branch contributes.'].forEach((l, j) => txt(l, G.vx, G.base + 86 + j * 26, {size: G.small, color: GREY}));
    }
    c.restore();
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    const G = geo(nw);
    cvs = kit.canvas(host, {W: G.W, aspect: G.W / G.H, draw});
    cvs.cv.setAttribute('aria-label', 'The nine class probabilities that the trained model outputs for one deposit of condition E, for the chosen combination of switched-on branches.');
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
