// deposit.js: one deposit, nine pictures. The reader chooses the optical photograph, the electron micrograph or one of the seven
// EDS element maps, and switches between the original file and the picture as the released loader hands it to the network.
// Everything drawn is one deposit of the public data record (condition E, recipe 4, droplet 19; the deposit followed in the main animation):
//   original files   dep_opt.jpg, dep_sem.jpg (reduced copies of Image_19.jpg, SEM_19.jpg), dep_eds_<element>.png (the seven element maps of the
//                    record, each scaled to the maximum of its own file and coloured with magma; the oxygen map x 0.5 as the loader does)
//   network input    in_opt.jpg, in_sem.jpg, in_eds_<k>.png: the tensors that experiments/ml_framework.py builds from these files
//                    (optical 3 x 512 x 512 and SEM 1 x 512 x 512, standardised per image and blurred with sigma 1; EDS 7 x 256 x 256, file value / 255)
//   numbers          deposit.json: file sizes, tensor shapes and value ranges, measured on the files and tensors themselves
// Provenance: pages/crenet.md. Colours: purple marks the picture in focus, grey everything else.
const ELS = [['C', 'Carbon'], ['Ca', 'Calcium'], ['Mg', 'Magnesium'], ['Na', 'Sodium'], ['S', 'Sulfur'], ['Cl', 'Chlorine'], ['O', 'Oxygen']];
const KEYS = ['opt', 'sem', ...ELS.map(e => e[0])];
const INK = '#1d1d1f', GREY = '#6b6b70', LINE = '#e4e0e8', PALE = '#f4f1f6', PURPLE = '#6C2280';
const N = n => n.toLocaleString('en-US');
const f2 = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);

export default function mount(root, kit, ctx) {
  const st = {key: 'opt', el: 'Ca', net: false, prev: null, u: 1};
  let D = null, narrow = null, cvs = null, raf = 0;
  const IM = {};
  const load = (k, url) => kit.image(ctx.asset(url)).then(i => { IM[k] = i; });
  Promise.all([kit.json(ctx.asset('deposit.json')).then(d => { D = d; }),
    load('o:opt', 'dep_opt.jpg'), load('o:sem', 'dep_sem.jpg'), load('n:opt', 'in_opt.jpg'), load('n:sem', 'in_sem.jpg'),
    ...ELS.map(([e], k) => load('o:' + e, `dep_eds_${e}.png`)), ...ELS.map(([e], k) => load('n:' + e, `in_eds_${k}.png`))])
    .then(() => { say(); cvs && cvs.redraw(); }).catch(() => {});

  const imgOf = (key, net) => IM[(net ? 'n:' : 'o:') + key];
  const box = e => e.set ? e : e.querySelector('.ix-seg');
  const seg = kit.segmented([['opt', 'Optical'], ['sem', 'SEM'], ['eds', 'EDS element map']], v => go(v === 'eds' ? st.el : v, st.net), {value: 'opt', label: 'Image'});
  const elSeg = kit.segmented(ELS.map(([s]) => [s, s]), v => go(v, st.net), {value: 'Ca', label: 'Element'});
  const tog = kit.toggle('As the network receives it', false, on => go(st.key, on));
  const read = kit.readout('');
  const host = kit.el('div', {class: 'ix-stage'});
  root.append(kit.controls(seg, elSeg), kit.controls(tog), host, read);

  function go(key, net) {
    st.prev = {key: st.key, net: st.net}; st.key = key; st.net = net; if (ELS.some(e => e[0] === key)) st.el = key;
    box(seg).set(key === 'opt' || key === 'sem' ? key : 'eds'); box(elSeg).set(st.el); tog.set(net); say(); cancelAnimationFrame(raf);
    if (kit.reduce) { st.u = 1; cvs && cvs.redraw(); return; }
    st.u = 0; const t0 = performance.now();
    const step = now => { st.u = Math.min(1, (now - t0) / 280); cvs && cvs.redraw(); if (st.u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  // the facts about the picture in focus, one line each; all measured on the files and tensors listed at the top
  function facts(key, net) {
    if (!D) return {title: '', lines: []};
    const S = D.input_stats, sh = D.input_shapes, os = D.original_sizes;
    if (key === 'opt') return net
      ? {title: 'Optical input', lines: [`Tensor ${sh.optical.join(' × ')}`, 'Resized to a square, standardised per image, blurred with σ = 1', `Values ${f2(S.optical_tensor[0])} … ${f2(S.optical_tensor[1])}`, 'The optical branch resizes it again to 3 × 224 × 224']}
      : {title: 'Optical photograph', lines: [`File ${N(os.optical[0])} × ${N(os.optical[1])} pixels`, '3 colour channels', 'Drawn here at its own proportions']};
    if (key === 'sem') return net
      ? {title: 'SEM input', lines: [`Tensor ${sh.sem.join(' × ')}`, 'Resized to a square, standardised per image, blurred with σ = 1', `Values ${f2(S.sem_tensor[0])} … ${f2(S.sem_tensor[1])}`]}
      : {title: 'Scanning electron micrograph', lines: [`File ${N(os.sem[0])} × ${N(os.sem[1])} pixels`, '1 grey channel', 'Drawn here at its own proportions']};
    const k = ELS.findIndex(e => e[0] === key), d = D.eds[k], nm = ELS[k][1];
    return net
      ? {title: `${nm} map, network input`, lines: [`Channel ${k + 1} of ${sh.eds.join(' × ')}`, 'Resized to 256 × 256, file value / 255' + (key === 'O' ? ', × 0.5' : ''), `Largest value ${d.max.toFixed(3)}, mean ${d.mean.toFixed(3)}`, 'Colour: 0 to its own largest value']}
      : {title: `${nm} map (${key} Kα)`, lines: [`File ${N(d.size_original[0])} × ${N(d.size_original[1])} pixels`, `Largest value ${d.max_file.toFixed(3)} of full scale` + (key === 'O' ? ' (after × 0.5)' : ''), 'Colour: 0 to its own largest value']};
  }
  function say() {
    const f = facts(st.key, st.net);
    read.textContent = D ? `${f.title}. ${f.lines.join('. ')}.` : 'Loading the images.';
  }

  // layout in logical units
  const geo = nw => nw
    ? {W: 440, H: 735, box: {x: 24, y: 24, w: 392, h: 294}, tx: 24, ty: 348, fs: 19, tl: 25, th: {x: 25, y: 646, w: 38, h: 29, gap: 6, fs: 19, lab: 702}}
    : {W: 1000, H: 640, box: {x: 24, y: 24, w: 580, h: 435}, tx: 640, ty: 52, fs: 23, tl: 31, th: {x: 24, y: 500, w: 88, h: 66, gap: 10, fs: 20, lab: 598}};
  const thumbX = (G, i) => G.th.x + i * (G.th.w + G.th.gap);

  function paintImage(c, G, key, net, alpha) {
    const im = imgOf(key, net); if (!im) return;
    const b = G.box, ar = im.naturalWidth / im.naturalHeight; let w = b.w, h = b.h;
    if (ar > b.w / b.h) h = b.w / ar; else w = b.h * ar;
    const x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2;
    c.save(); c.globalAlpha = alpha; c.imageSmoothingEnabled = true; c.drawImage(im, x, y, w, h); c.restore();
  }
  function draw(c, W, H) {
    const G = geo(narrow), b = G.box;
    c.save(); kit.rrect(c, 0, 0, W, H, 8); c.fillStyle = '#fff'; c.fill(); c.clip();
    const txt = (s, x, y, o) => kit.text(c, s, x, y, {color: INK, ...o});
    c.fillStyle = PALE; c.fillRect(b.x, b.y, b.w, b.h);
    if (!D || !IM['o:opt']) { txt('Loading the images', W / 2, H / 2, {size: 28, color: GREY, align: 'center'}); c.restore(); return; }
    if (st.prev && st.u < 1) paintImage(c, G, st.prev.key, st.prev.net, 1);
    paintImage(c, G, st.key, st.net, st.prev ? kit.smooth(st.u) : 1);
    c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(b.x, b.y, b.w, b.h);
    // facts
    const f = facts(st.key, st.net);
    let y = G.ty;
    { const tw = []; let line = ''; c.save(); c.font = `640 ${G.fs + 3}px sans-serif`; f.title.split(' ').forEach(w => { const t2 = line ? line + ' ' + w : w; if (c.measureText(t2).width > (narrow ? 372 : 318) && line) { tw.push(line); line = w; } else line = t2; }); tw.push(line); c.restore();
      tw.forEach(r => { txt(r, G.tx, y, {size: G.fs + 3, weight: 640, base: 'middle'}); y += G.tl; }); y += 4; }                    // the lines wrap to the width of the text column
    f.lines.forEach(s => {
      const words = s.split(' '), maxw = narrow ? 372 : 318, rows = []; let line = '';
      c.save(); c.font = `500 ${G.fs}px sans-serif`;
      words.forEach(w => { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxw && line) { rows.push(line); line = w; } else line = t; }); rows.push(line); c.restore();
      rows.forEach(r => { txt(r, G.tx, y, {size: G.fs, color: GREY, base: 'middle'}); y += G.tl; });
      y += narrow ? 4 : 10;
    });
    // the nine thumbnails; the one in focus is framed in purple
    KEYS.forEach((k, i) => {
      const x = thumbX(G, i), y = G.th.y, on = k === st.key, im = imgOf(k, false);
      if (im) { const ar = im.naturalWidth / im.naturalHeight; let w = G.th.w, h = G.th.h; if (ar > w / h) h = w / ar; else w = h * ar; c.drawImage(im, x + (G.th.w - w) / 2, y + (G.th.h - h) / 2, w, h); }
      c.lineWidth = on ? 4 : 1.5; c.strokeStyle = on ? PURPLE : LINE; c.strokeRect(x, y, G.th.w, G.th.h);
      txt(k === 'opt' ? (narrow ? 'Opt' : 'Optical') : k === 'sem' ? 'SEM' : k, x + G.th.w / 2, G.th.lab, {size: G.th.fs, align: 'center', color: on ? PURPLE : GREY, weight: on ? 700 : 500});
    });
    txt(narrow ? 'Click a picture' : 'The nine pictures of this deposit; click one', G.th.x, G.th.y - 16, {size: narrow ? 19 : 20, color: GREY});
    c.restore();
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    const G = geo(nw);
    cvs = kit.canvas(host, {W: G.W, aspect: G.W / G.H, draw});
    cvs.cv.setAttribute('aria-label', 'One deposit of condition E in nine pictures: the optical photograph, the electron micrograph and seven element maps, each as an original file or as the network receives it.');
    cvs.cv.style.cursor = 'pointer';
    kit.pointer(cvs, {down: (x, y) => {
      const g = geo(narrow); if (y < g.th.y || y > g.th.y + g.th.h + 8) return;
      const i = Math.floor((x - g.th.x) / (g.th.w + g.th.gap)); if (i >= 0 && i < KEYS.length && x - thumbX(g, i) <= g.th.w) go(KEYS[i], st.net);
    }});
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
