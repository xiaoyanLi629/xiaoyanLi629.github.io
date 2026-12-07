// deposit.js: one deposit seen three ways. The reader chooses the optical photograph, the electron micrograph, or one of the seven
// EDS element maps, alone or drawn over the micrograph (the two were acquired in the same instrument and share a frame).
// Images: one deposit of the public dataset (condition E, droplet 2), the same files as in the animation; provenance in pages/crenet.md.
// Facts in the read-out lines: paper Section 3 (image sizes, magnification, the seven elements, footnote 4 on oxygen).
const ELS = [
  ['C', 'Carbon'], ['O', 'Oxygen'], ['Na', 'Sodium'], ['Mg', 'Magnesium'], ['S', 'Sulfur'], ['Cl', 'Chlorine'], ['Ca', 'Calcium'],
];
const SAY = {
  opt: 'Optical micrograph at 100× magnification. The network receives it as an RGB image, resized to 224 × 224 for the pretrained EfficientNet-B0 branch.',
  sem: 'Scanning electron micrograph of the same deposit, a grayscale image of 512 × 512 pixels for the five-layer SEM branch. Crystals stand out that the optical photograph barely shows.',
};

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), W = 1000, H = 750;
  const st = {view: 'eds', el: 'Ca', over: true, mixFrom: null, u: 1};
  const im = {};
  const host = kit.el('div', {class: 'ix-stage'});
  const elSeg = kit.segmented(ELS.map(([s]) => [s, s]), v => { change(() => { st.el = v; }); }, {value: st.el, label: 'Element'});
  const overT = kit.toggle('Draw over the electron micrograph', st.over, on => { change(() => { st.over = on; }); });
  const viewSeg = kit.segmented([['opt', 'Optical'], ['sem', 'SEM'], ['eds', 'EDS element map']], v => { change(() => { st.view = v; }); sync(); }, {value: st.view, label: 'Image'});
  const row2 = kit.controls(elSeg, overT);
  const read = kit.readout('');
  root.append(kit.controls(viewSeg), row2, host, read);

  // one frame of the current choice, drawn to any 2D context
  function paint(c, s) {
    c.fillStyle = P.slide; c.fillRect(0, 0, W, H);
    if (s.view === 'opt' && im.opt) {
      const k = Math.min(W / im.opt.naturalWidth, H / im.opt.naturalHeight), w = im.opt.naturalWidth * k, h = im.opt.naturalHeight * k;
      c.drawImage(im.opt, (W - w) / 2, (H - h) / 2, w, h);
    } else if (s.view === 'sem' && im.sem) {
      c.drawImage(im.sem, 0, 0, W, H);
    } else if (s.view === 'eds') {
      if (s.over && im.sem) { c.save(); c.filter = 'brightness(0.5) contrast(1.25)'; c.drawImage(im.sem, 0, 0, W, H); c.restore(); }
      const m = im[s.el];
      if (m) { c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(m, 0, 0, W, H); if (s.over) { c.globalAlpha = 0.6; c.drawImage(m, 0, 0, W, H); } c.restore(); }
    }
  }
  const back = document.createElement('canvas'); back.width = W; back.height = H; const bc = back.getContext('2d');
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'The chosen image of the deposit', draw(c) {
    if (!im.sem) { kit.text(c, 'Loading the images', W / 2, H / 2, {size: 38, color: P.mute, align: 'center'}); return; }
    paint(c, st);
    if (st.mixFrom && st.u < 1) { c.save(); c.globalAlpha = 1 - kit.smooth(st.u); c.drawImage(back, 0, 0); c.restore(); }
    if (st.view === 'eds') {                       // the element symbol, large enough to read on a phone
      const name = ELS.find(e => e[0] === st.el)[1];
      c.save(); c.font = `700 42px ${P.display}`; const w1 = c.measureText(st.el).width; c.font = `500 36px ${P.display}`; const w2 = c.measureText(name).width;
      c.fillStyle = 'rgba(7,11,20,.74)'; kit.rrect(c, 24, H - 98, 30 + w1 + 16 + w2 + 30, 70, 35); c.fill(); c.restore();
      kit.text(c, st.el, 54, H - 49, {size: 42, weight: 700, color: P.env});
      kit.text(c, name, 54 + w1 + 16, H - 50, {size: 36, weight: 500, color: P.ink});
    }
  }});

  // crossfade from the previous picture to the new one
  let raf = 0;
  function change(apply) {
    if (im.sem) paint(bc, st);
    apply(); say();
    cancelAnimationFrame(raf);
    if (kit.reduce || !im.sem) { st.mixFrom = null; st.u = 1; cvs.redraw(); return; }
    st.mixFrom = true; st.u = 0; const t0 = performance.now();
    const step = now => { st.u = Math.min(1, (now - t0) / 320); cvs.redraw(); if (st.u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function sync() { row2.hidden = st.view !== 'eds'; }
  function say() {
    if (st.view !== 'eds') { read.textContent = SAY[st.view]; return; }
    const name = ELS.find(e => e[0] === st.el)[1];
    read.textContent = `${name} (${st.el}), one of the seven EDS channels (256 × 256 pixels each)` + (st.over ? ', drawn in green over the electron micrograph of the same deposit.' : ', shown alone.')
      + (st.el === 'O' ? ' Oxygen takes the seventh channel because the iron salt in the recipes is below the detection limit of EDS.' : '');
  }
  sync(); say();

  Promise.all([['opt', 'dep_opt.jpg'], ['sem', 'dep_sem.jpg'], ...ELS.map(([s]) => [s, `dep_eds_${s}.png`])]
    .map(([k, f]) => kit.image(ctx.asset(f)).then(i => { im[k] = i; }).catch(() => {})))
    .then(() => { cvs.redraw(); });
}
