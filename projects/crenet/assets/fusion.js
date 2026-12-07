// fusion.js: where the three image streams are joined, and what each choice scored.
// Accuracies are printed in the paper (Li et al., PRICAI 2026): Table 3, five fusion strategies, all branches trained from scratch, mean and
// standard deviation over five folds; and Section 4.2 for the two variants run with ImageNet pretraining (late concatenation = CRENetEfficient,
// 88.9 +- 5.8; early fusion with an EfficientNet-B0 whose first convolution is widened to 11 channels, 91.6 +- 3.6). The other three strategies
// were not run with pretraining and the figure says so. Nothing on the canvas is a model output.
// The row of boxes is a schematic of the released implementation (experiments/models.py, camera_ready_experiments.py); it carries no numbers
// except the sizes the paper gives (11 input channels: 3 optical, 1 SEM, 7 EDS).
const S = [
  {id: 'early', name: 'Early fusion', acc: 82.7, sd: 5.0, pre: [91.6, 3.6],
    chain: ['Optical, SEM and EDS images', 'Resized and stacked into one 11-channel image', 'One CNN for the stack', 'Head: nine classes'], fuse: [1, 2],
    say: 'The three inputs are resized to one size and stacked into a single 11-channel image (3 optical, 1 SEM, 7 EDS) for one CNN.',
    sayPre: 'An EfficientNet-B0 whose first convolution is widened from 3 to 11 input channels, so that its ImageNet weights are kept.'},
  {id: 'late', name: 'Late concatenation', acc: 80.4, sd: 8.2, pre: [88.9, 5.8],
    chain: ['Optical, SEM and EDS images', 'One encoder for each kind of image', 'The three feature vectors joined end to end', 'Head: nine classes'], fuse: [2],
    say: 'Each kind of image has its own encoder. The three feature vectors are joined end to end and classified. This is the strategy the paper adopts.',
    sayPre: 'CRENetEfficient, the final model: a pretrained EfficientNet-B0 gives 1,280 optical features, joined with 256 SEM and 128 EDS features.'},
  {id: 'self', name: 'Self-attention', acc: 74.2, sd: 5.4,
    chain: ['Optical, SEM and EDS images', 'One encoder for each kind of image', 'Optical and SEM vectors: self-attention, then averaged', 'Joined with the EDS vector', 'Head: nine classes'], fuse: [2, 3],
    say: 'The optical and SEM features pass through an attention layer and are averaged; the EDS features are joined to the result.'},
  {id: 'gated', name: 'Gated fusion', acc: 55.1, sd: 13.6,
    chain: ['Optical, SEM and EDS images', 'One encoder for each kind of image', 'Optical and SEM vectors mixed by two learned weights that sum to one', 'Joined with the EDS vector', 'Head: nine classes'], fuse: [2, 3],
    say: 'A small layer sets two weights that sum to one; the optical and SEM features are mixed with them, and the EDS features are joined to the result.'},
  {id: 'cross', name: 'Cross-attention', acc: 38.7, sd: 4.8,
    chain: ['Optical, SEM and EDS images', 'One encoder for each kind of image', 'The optical vector queries the SEM vector: cross-attention', 'Joined with the EDS vector', 'Head: nine classes'], fuse: [2, 3],
    say: 'The optical features query the SEM features through an attention layer; the EDS features are joined to the result.'},
];
const INK = '#1d1d1f', GREY = '#6b6b70', MID = '#8a8590', LINE = '#e4e0e8', LIGHT = '#d9d9de', PALE = '#f4f1f6', PURPLE = '#6C2280', TEAL = '#1F7A93', CORAL = '#C8402C';

export default function mount(root, kit, ctx) {
  const st = {id: 'late', pre: false};
  let narrow = null, cvs = null, raf = 0, u = 1, prev = null;
  const box = e => e.set ? e : e.querySelector('.ix-seg');
  const seg = kit.segmented(S.map(s => [s.id, s.name]), v => change(() => { st.id = v; }), {value: st.id, label: 'Fusion'});
  const tog = kit.toggle('With ImageNet pretraining', st.pre, on => change(() => { st.pre = on; }));
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('');
  root.append(kit.controls(seg), kit.controls(tog), host, read);
  const cur = () => S.find(s => s.id === st.id);

  function say() {
    const s = cur(), sc = `${s.acc.toFixed(1)} ± ${s.sd.toFixed(1)}%`; read.textContent = '';
    if (st.pre && s.pre) read.append(kit.el('b', {text: `${s.name} with pretraining: ${s.pre[0].toFixed(1)} ± ${s.pre[1].toFixed(1)}%`}), ` (from scratch: ${sc}). ${s.sayPre}`);
    else if (st.pre) read.append(kit.el('b', {text: `${s.name} with pretraining: not reported.`}), ` From scratch it reaches ${sc}. ${s.say}`);
    else read.append(kit.el('b', {text: `${s.name}, trained from scratch: ${sc}`}), ` (accuracy, mean ± standard deviation over five folds). ${s.say}`);
  }
  function change(apply) {
    prev = cur().id; apply(); say(); cancelAnimationFrame(raf);
    if (kit.reduce) { u = 1; cvs && cvs.redraw(); return; }
    u = 0; const t0 = performance.now();
    const step = now => { u = Math.min(1, (now - t0) / 300); cvs && cvs.redraw(); if (u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  const geo = nw => nw ? {W: 440, H: 1010, fs: 19, small: 19, ax: 24, aw: 290, rowY: 452, pitch: 84}
                       : {W: 1000, H: 600, fs: 21, small: 18, ax: 250, aw: 560, rowY: 240, pitch: 60};
  function wrap(c, s, maxw, size) { c.save(); c.font = `500 ${size}px sans-serif`; const out = []; let line = ''; s.split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxw && line) { out.push(line); line = w; } else line = t; }); out.push(line); c.restore(); return out; }
  function draw(c, W, H) {
    const G = geo(narrow), s = cur(), e = kit.smooth(u);
    c.save(); kit.rrect(c, 0, 0, W, H, 8); c.fillStyle = '#fff'; c.fill(); c.clip();
    const txt = (t, x, y, o) => kit.text(c, t, x, y, {color: INK, ...o});
    // the schematic: one box per step, the steps that join the streams outlined in coral
    txt('Schematic of the strategy', 24, 28, {size: G.small, color: GREY, weight: 600});
    const n = s.chain.length;
    if (!narrow) {
      const gap = 26, bw = (W - 48 - gap * (n - 1)) / n, y = 44, h = 118;
      s.chain.forEach((lab, i) => {
        const x = 24 + i * (bw + gap), fuse = s.fuse.includes(i);
        kit.rrect(c, x, y, bw, h, 8); c.fillStyle = fuse ? 'rgba(200,64,44,0.07)' : PALE; c.fill(); c.lineWidth = fuse ? 2.4 : 1.4; c.strokeStyle = fuse ? CORAL : LINE; c.stroke();
        wrap(c, lab, bw - 32, G.fs - 2).forEach((r, j, a) => txt(r, x + bw / 2, y + h / 2 + (j - (a.length - 1) / 2) * (G.fs + 3), {size: G.fs - 2, align: 'center', base: 'middle'}));
        if (i < n - 1) { c.strokeStyle = MID; c.fillStyle = MID; c.lineWidth = 2; c.beginPath(); c.moveTo(x + bw + 4, y + h / 2); c.lineTo(x + bw + gap - 4, y + h / 2); c.stroke();
          c.beginPath(); c.moveTo(x + bw + gap - 4, y + h / 2); c.lineTo(x + bw + gap - 12, y + h / 2 - 5); c.lineTo(x + bw + gap - 12, y + h / 2 + 5); c.closePath(); c.fill(); }
      });
    } else {
      let y = 44; const bw = 392;
      s.chain.forEach((lab, i) => {
        const fuse = s.fuse.includes(i), rows = wrap(c, lab, bw - 44, G.fs), h = 14 + rows.length * (G.fs + 3);
        kit.rrect(c, 24, y, bw, h, 8); c.fillStyle = fuse ? 'rgba(200,64,44,0.07)' : PALE; c.fill(); c.lineWidth = fuse ? 2.4 : 1.4; c.strokeStyle = fuse ? CORAL : LINE; c.stroke();
        rows.forEach((r, j) => txt(r, 24 + bw / 2, y + 7 + (j + 0.5) * (G.fs + 3), {size: G.fs, align: 'center', base: 'middle'}));
        y += h; if (i < n - 1) { c.fillStyle = MID; c.beginPath(); c.moveTo(220 - 6, y + 3); c.lineTo(220 + 6, y + 3); c.lineTo(220, y + 11); c.closePath(); c.fill(); y += 14; }
      });
    }
    // the accuracies of all five, the chosen one in purple
    const y0 = G.rowY, X = v => G.ax + v / 100 * G.aw;
    if (!narrow) txt('Accuracy over five folds, mean ± standard deviation (paper, Table 3 and Section 4.2)', 24, y0 - 28, {size: G.small, color: GREY, weight: 600});
    else { txt('Accuracy over five folds, mean ± standard', 24, y0 - 60, {size: G.small, color: GREY, weight: 600}); txt('deviation (paper, Table 3, Section 4.2)', 24, y0 - 36, {size: G.small, color: GREY, weight: 600}); }
    const rowH = G.pitch, ax0 = y0 - 8, ax1 = y0 + 5 * rowH - (narrow ? 10 : 14);
    c.strokeStyle = LINE; c.lineWidth = 1.2;
    [0, 25, 50, 75, 100].forEach(v => { c.beginPath(); c.moveTo(X(v), ax0); c.lineTo(X(v), ax1); c.stroke(); txt(String(v), X(v), ax1 + 16, {size: G.small - 1, align: 'center', color: GREY}); });
    txt('accuracy (%)', X(50), ax1 + 42, {size: G.small - 1, align: 'center', color: GREY});
    S.forEach((q, i) => {
      const on = q.id === st.id, h = narrow ? 24 : 28, yTop = y0 + i * rowH;
      const y = narrow ? yTop + 36 : yTop + 14, lx = narrow ? 24 : G.ax - 14;
      txt(q.name, lx, narrow ? yTop + 10 : y, {size: narrow ? G.small : G.small + 1, align: narrow ? 'left' : 'right', base: 'middle', weight: on ? 700 : 500, color: on ? PURPLE : INK});
      c.fillStyle = on ? PURPLE : LIGHT; c.fillRect(X(0), y - h / 2, (X(q.acc) - X(0)) * (on && prev !== q.id ? 0.55 + 0.45 * e : 1), h);
      const x0 = X(Math.max(0, q.acc - q.sd)), x1 = X(Math.min(100, q.acc + q.sd));
      c.strokeStyle = on ? '#2b0a35' : INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.moveTo(x0, y - 6); c.lineTo(x0, y + 6); c.moveTo(x1, y - 6); c.lineTo(x1, y + 6); c.stroke();
      txt(`${q.acc.toFixed(1)} ± ${q.sd.toFixed(1)}`, x1 + 10, y, {size: G.small, color: on ? PURPLE : GREY, weight: on ? 700 : 500, base: 'middle'});
      if (st.pre) {
        const py = y + (narrow ? 26 : 22);
        if (q.pre) {
          const p0 = X(q.pre[0] - q.pre[1]), p1 = X(Math.min(100, q.pre[0] + q.pre[1]));
          c.strokeStyle = TEAL; c.lineWidth = 3; c.beginPath(); c.moveTo(p0, py); c.lineTo(p1, py); c.stroke();
          c.fillStyle = TEAL; c.beginPath(); c.arc(X(q.pre[0]), py, 6, 0, 7); c.fill();
          txt(narrow ? `${q.pre[0].toFixed(1)} ± ${q.pre[1].toFixed(1)}` : `${q.pre[0].toFixed(1)} ± ${q.pre[1].toFixed(1)} with pretraining`, p1 + 10, py, {size: narrow ? G.small : G.small - 1, color: TEAL, weight: 600, base: 'middle'});
        } else txt('not run with pretraining', narrow ? 24 : X(q.acc) + 10, py, {size: G.small - 1, color: MID, base: 'middle', italic: true});
      }
    });
    if (!narrow) txt('Grey and purple: trained from scratch. Teal: ImageNet weights for the optical branch.', 24, H - 16, {size: G.small - 1, color: GREY});
    else ['Grey and purple: trained from scratch.', 'Teal: ImageNet weights, optical branch.'].forEach((l, j) => txt(l, 24, H - 50 + j * 26, {size: G.small, color: GREY}));
    c.restore();
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    const G = geo(nw);
    cvs = kit.canvas(host, {W: G.W, aspect: G.W / G.H, draw});
    cvs.cv.setAttribute('aria-label', 'A schematic of the chosen fusion strategy and the accuracy of all five strategies printed in the paper, with the pretrained variants where the paper reports them.');
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
