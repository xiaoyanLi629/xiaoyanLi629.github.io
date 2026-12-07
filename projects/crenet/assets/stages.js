// stages.js: the feature maps of the three branches for one real deposit, layer by layer.
// The reader chooses a branch (optical, SEM, EDS) and a layer. Every map on the canvas is an activation that the network computed for
//   deposit E-19 (condition E, recipe 4, droplet 19), recorded with forward hooks from the model retrained from the released code
//   (seed 0, fold 3 of 5, deposit held out of training); pages/extract/crenet/extract.py, packed by build_assets.py into
//   stages.json (layer names, shapes, parameter counts, value ranges) and stg_<stage>.png (one sprite per layer: the root mean square over
//   the channels, then the eight channels with the largest mean absolute activation; colour map magma for values >= 0, RdBu for signed ones).
//   Layer names, output shapes and parameter counts are those of the modules in experiments/models.py. Input pictures: in_opt.jpg, in_sem.jpg, in_eds_<k>.png.
// Maps with more than 128 pixels per side are averaged down to 128 for the sprite; maps are drawn enlarged, without smoothing below 33 pixels.
const BR = {
  optical: {label: 'Optical', color: '#1F7A93', stages: ['opt0', 'opt1', 'opt2', 'opt3', 'opt4', 'opt5', 'opt6', 'opt7', 'opt8'], chips: ['[0]', '[1]', '[2]', '[3]', '[4]', '[5]', '[6]', '[7]', '[8]'],
    head: 'EfficientNet-B0, ImageNet weights, trained further together with the rest', input: 'Input 3 × 224 × 224 (the 512 × 512 picture, resized)',
    after: 'Then AdaptiveAvgPool2d and Flatten: 1,280 numbers per picture'},
  sem: {label: 'SEM', color: '#C8402C', stages: ['sem1', 'sem2', 'sem3', 'sem4', 'sem5'], chips: ['conv 1', 'conv 2', 'conv 3', 'conv 4', 'conv 5'],
    head: 'five convolutional layers, trained from scratch', input: 'Input 1 × 512 × 512',
    after: 'Then pooling to 4 × 4, Linear 4,096 → 512, Linear 512 → 256: 256 numbers'},
  eds: {label: 'EDS', color: '#C8402C', stages: ['eds1', 'eds2', 'eds3'], chips: ['conv 1', 'conv 2', 'conv 3'],
    head: 'three convolutional layers, trained from scratch', input: 'Input 7 × 256 × 256 (seven element maps)',
    after: 'Then pooling to 4 × 4, Linear 2,048 → 256, Linear 256 → 128: 128 numbers'},
};
const EL = ['C', 'Ca', 'Mg', 'Na', 'S', 'Cl', 'O'];
const INK = '#1d1d1f', GREY = '#6b6b70', LINE = '#e4e0e8', PALE = '#f4f1f6', PURPLE = '#6C2280';
const STOPS = {magma: ['#000004', '#1c1044', '#4f127b', '#812581', '#b5367a', '#e55964', '#fb8761', '#fec287', '#fcfdbf'], rdbu: ['#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#f7f7f7', '#fddbc7', '#f4a582', '#d6604d', '#b2182b']};
const N = n => n.toLocaleString('en-US');
const fv = v => Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);

export default function mount(root, kit, ctx) {
  const st = {br: 'optical', i: 0};
  let S = null, narrow = null, cvs = null;
  const IM = {}, want = {};
  const get = (name) => IM[name] || (want[name] || (want[name] = kit.image(ctx.asset(name)).then(i => { IM[name] = i; cvs && cvs.redraw(); }).catch(() => {})), null);
  kit.json(ctx.asset('stages.json')).then(d => { S = d; say(); cvs && cvs.redraw(); }).catch(() => {});

  const box = e => e.set ? e : e.querySelector('.ix-seg');
  const seg = kit.segmented(Object.entries(BR).map(([k, b]) => [k, b.label]), v => { st.br = v; st.i = 0; sync(); }, {value: 'optical', label: 'Branch'});
  const sl = kit.slider({min: 0, max: BR.optical.stages.length, step: 1, value: 0, label: 'Layer', format: v => v === 0 ? 'input' : BR[st.br].chips[v - 1], onInput: v => { st.i = v; sync(true); }});
  const read = kit.readout(''), host = kit.el('div', {class: 'ix-stage'});
  root.append(kit.controls(seg, sl), host, read);
  function sync(fromSlider) {
    const b = BR[st.br]; sl.input.max = b.stages.length;
    if (!fromSlider) { sl.set(st.i); box(seg).set(st.br); }
    sl.querySelector('.ix-out').textContent = st.i === 0 ? 'input' : b.chips[st.i - 1];
    say(); cvs && cvs.redraw();
  }
  const stg = () => S && st.i > 0 ? S.stages[BR[st.br].stages[st.i - 1]] : null;
  function say() {
    const b = BR[st.br], d = stg();
    read.textContent = !S ? 'Loading the maps.' : !d ? `${b.label} branch, ${b.head}. ${b.input}.`
      : `${b.label} branch, ${d.module}: ${d.what}. Output ${d.shape.join(' × ')}, ${N(d.params)} parameters. The maps are what this layer computed for the followed deposit.`;
  }
  function gradient(c, x, y, w, h, name, flip) {
    const g = c.createLinearGradient(x, 0, x + w, 0); STOPS[name].forEach((s, i, a) => g.addColorStop(i / (a.length - 1), s));
    c.fillStyle = g; c.fillRect(x, y, w, h); c.strokeStyle = LINE; c.strokeRect(x, y, w, h);
  }
  const drawTile = (c, im, k, ts, x, y, size) => {
    c.save(); c.imageSmoothingEnabled = ts > 32; c.drawImage(im, k * ts, 0, ts, ts, x, y, size, size); c.restore();
    c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, y, size, size);
  };

  const geo = nw => nw ? {W: 440, H: 1010, fs: 19, small: 19} : {W: 1000, H: 700, fs: 22, small: 18};
  function draw(c, W, H) {
    const G = geo(narrow), b = BR[st.br], d = stg(), n = b.stages.length;
    c.save(); kit.rrect(c, 0, 0, W, H, 8); c.fillStyle = '#fff'; c.fill(); c.clip();
    const txt = (s, x, y, o) => kit.text(c, s, x, y, {color: INK, ...o});
    if (!S) { txt('Loading the maps', W / 2, H / 2, {size: 28, color: GREY, align: 'center'}); c.restore(); return; }
    // layer chips
    const cw = narrow ? 90 : 84, chh = narrow ? 36 : 38, gap = 8, per = narrow ? 4 : 10, labels = ['input', ...b.chips];
    labels.forEach((lab, i) => {
      const r = Math.floor(i / per), x = 24 + (i % per) * (cw + gap), y = 22 + r * (chh + 8), on = i === st.i;
      kit.rrect(c, x, y, cw, chh, 6); c.fillStyle = on ? PURPLE : '#fff'; c.fill(); c.strokeStyle = on ? PURPLE : LINE; c.lineWidth = 1.6; c.stroke();
      txt(lab, x + cw / 2, y + chh / 2 + 1, {size: G.small, align: 'center', base: 'middle', color: on ? '#fff' : INK, weight: on ? 650 : 500});
    });
    const rows = Math.ceil(labels.length / per), y0 = 22 + rows * (chh + 8) + 14;
    const ts = d ? d.tile : 0;
    if (!d) {                                       // the input of the branch
            if (st.br === 'eds') {
        const t = narrow ? 90 : 150, g = narrow ? 10 : 14;
        EL.forEach((e, k) => { const im = get(`in_eds_${k}.png`), x = 24 + (k % 4) * (t + g), y = y0 + Math.floor(k / 4) * (t + 40);
          c.fillStyle = PALE; c.fillRect(x, y, t, t); if (im) c.drawImage(im, x, y, t, t); c.strokeStyle = LINE; c.strokeRect(x, y, t, t);
          txt(e + (e === 'O' ? ' × 0.5' : ''), x + t / 2, y + t + 20, {size: G.small, align: 'center', color: GREY}); });
      } else {
        const im = get(st.br === 'optical' ? 'in_opt.jpg' : 'in_sem.jpg'), sz = narrow ? 392 : 330, x = 24;
        c.fillStyle = PALE; c.fillRect(x, y0, sz, sz); if (im) c.drawImage(im, x, y0, sz, sz); c.strokeStyle = LINE; c.strokeRect(x, y0, sz, sz);
      }
      const tx = narrow ? 24 : (st.br === 'eds' ? 24 : 380), ty = narrow ? y0 + (st.br === 'eds' ? 2 * (90 + 40) + 34 : 392 + 34) : (st.br === 'eds' ? y0 + 2 * (150 + 40) + 36 : y0 + 24);
      const lines = [b.input + '.', 'Standardised per image and blurred with σ = 1 (optical and SEM); the seven element maps divided by 255.', 'Drag the layer slider or click a layer to see what each one computes for this deposit.'];
      let yy = ty; lines.forEach(s => { const words = s.split(' '), maxw = narrow ? 392 : (st.br === 'eds' ? 940 : 560); let line = ''; const rowsT = [];
        c.save(); c.font = `500 ${G.fs}px sans-serif`; words.forEach(w => { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxw && line) { rowsT.push(line); line = w; } else line = t; }); rowsT.push(line); c.restore();
        rowsT.forEach(r => { txt(r, tx, yy, {size: G.fs, color: GREY}); yy += G.fs * 1.4; }); yy += 8; });
    } else {
      const rms = narrow ? 190 : 262, im = get(`stg_${b.stages[st.i - 1]}.png`);
      // the root mean square map
      c.fillStyle = PALE; c.fillRect(24, y0, rms, rms); if (im) drawTile(c, im, 0, ts, 24, y0, rms);
      if (narrow) { ['Root mean square', 'over the channels', `0 … ${fv(d.rms_max)}`].forEach((l, j) => txt(l, 24 + rms + 16, y0 + 40 + j * 26, {size: G.small, color: j < 2 ? INK : GREY, weight: j < 2 ? 600 : 500})); }
      else { ['Root mean square', 'over the channels', `0 … ${fv(d.rms_max)}`].forEach((l, j) => txt(l, 24, y0 + rms + 22 + j * 24, {size: G.small, color: j < 2 ? INK : GREY, weight: j < 2 ? 600 : 500})); }
      // eight channels
      const t = narrow ? 90 : 150, g = narrow ? 10 : 12, cx = narrow ? 24 : 24 + rms + 30, cy = narrow ? y0 + rms + 86 : y0;
      d.channels.forEach((ch, k) => {
        const x = cx + (k % 4) * (t + g), y = cy + Math.floor(k / 4) * (t + (narrow ? 58 : 50));
        c.fillStyle = PALE; c.fillRect(x, y, t, t); if (im) drawTile(c, im, k + 1, ts, x, y, t);
        const r = d.ranges[k];
        txt((narrow ? 'ch ' : 'channel ') + ch, x, y + t + 20, {size: G.small, color: INK, weight: 600});
        txt(d.signed ? `±${fv(r[1])}` : (narrow ? fv(r[1]) : `0 … ${fv(r[1])}`), x, y + t + (narrow ? 44 : 40), {size: narrow ? G.small : G.small - 1, color: GREY});
      });
      if (!narrow) txt('Eight channels with the largest mean absolute activation, each to its own range', cx, y0 + 2 * (t + 50) + 16, {size: G.small, color: GREY});
      else { txt('The eight channels with the largest mean', 24, cy - 40, {size: G.small, color: INK, weight: 600}); txt('absolute activation; each to its own range', 24, cy - 16, {size: G.small, color: GREY}); }
      // the details of the layer
      const ty = narrow ? cy + 2 * (t + 58) + 22 : y0 + 2 * (t + 50) + 58, mono = `"SF Mono", Menlo, monospace`;
      c.save(); c.font = `500 ${G.fs - 2}px ${mono}`; c.fillStyle = INK; c.textBaseline = 'middle'; c.fillText(d.module, 24, ty); c.restore();
      txt(`${d.what}`, 24, ty + G.fs * 1.5, {size: G.fs, color: GREY});
      if (narrow) { txt(`Output ${d.shape.join(' × ')}`, 24, ty + G.fs * 3, {size: G.fs, color: INK, weight: 600}); txt(`${N(d.params)} parameters`, 24, ty + G.fs * 4.3, {size: G.fs, color: INK, weight: 600}); }
      else txt(`Output ${d.shape.join(' × ')}   ·   ${N(d.params)} parameters`, 24, ty + G.fs * 3, {size: G.fs, color: INK, weight: 600});
      const lx = narrow ? 24 : 560, ly = narrow ? ty + G.fs * 5.6 : ty - 6;
      gradient(c, lx, ly, narrow ? 120 : 220, 14, d.signed ? 'rdbu' : 'magma');
      txt(d.signed ? (narrow ? 'blue below zero, red above' : 'signed values: blue below zero, red above') : (narrow ? '0 to the range under a map' : 'values from 0 to the range under each map'), narrow ? lx + 134 : lx, narrow ? ly + 8 : ly + 34, {size: narrow ? G.small : G.small - 1, color: GREY});
      if (st.i === n) { const words = (b.after + '.').split(' '), maxw = narrow ? 392 : 900; let line = '', yy = ty + G.fs * (narrow ? 7.3 : 4.8); c.save(); c.font = `500 ${G.small}px sans-serif`;
        const rowsT = []; words.forEach(w => { const t2 = line ? line + ' ' + w : w; if (c.measureText(t2).width > maxw && line) { rowsT.push(line); line = w; } else line = t2; }); rowsT.push(line); c.restore();
        rowsT.forEach(r => { txt(r, 24, yy, {size: G.small, color: GREY}); yy += G.small * 1.35; }); }
    }
    c.restore();
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    const G = geo(nw);
    cvs = kit.canvas(host, {W: G.W, aspect: G.W / G.H, draw});
    cvs.cv.setAttribute('aria-label', 'Feature maps computed by the chosen layer of the chosen branch for one real deposit: the root mean square over the channels and eight individual channels, with the layer name, output shape and parameter count.');
    cvs.cv.style.cursor = 'pointer';
    kit.pointer(cvs, {down: (x, y) => {
      const b = BR[st.br], per = narrow ? 4 : 10, cw = narrow ? 90 : 84, gap = 8, chh = narrow ? 36 : 38, r = Math.floor((y - 22) / (chh + 8)), col = Math.floor((x - 24) / (cw + gap));
      if (y < 22 || col < 0 || col >= per || (x - 24) - col * (cw + gap) > cw) return;
      const i = r * per + col; if (i >= 0 && i <= b.stages.length) { st.i = i; sync(); }
    }});
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
