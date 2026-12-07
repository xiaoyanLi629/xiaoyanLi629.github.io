// ablation.js: which of the three modules were switched on, and what that variant scored on the test set (the paper's printed numbers).
// Numbers: Table II of the paper (IEEE BIBM 2025), test columns as printed, two decimals: accuracy, F1, precision, recall.
// pct: the test accuracy that the text of Section IV-B gives to two decimals of a percent, for the variants where it gives one.
// These are the paper's own results; they are not outputs of the retrained model drawn in the animations. The Baseline row of
// Table II is not used on this page (see the table above the figure). The figure covers the seven variants with at least one
// module on; the state with no module on shows no value. Computed for the figure: only the place of each point (accuracy across,
// number of modules up). Key of V: feature selection, correlation-aware processing, temporal attention; 1 = on.
const V = {
  '100': { name: 'Feature selection only', v: [0.69, 0.69, 0.71, 0.69], pct: '69.33' },
  '010': { name: 'Correlation-aware only', v: [0.64, 0.64, 0.67, 0.64], pct: '64.34' },
  '001': { name: 'Temporal attention only', v: [0.78, 0.79, 0.81, 0.78], pct: '78.33' },
  '110': { name: 'Feature selection + correlation-aware', v: [0.67, 0.67, 0.68, 0.67] },
  '101': { name: 'Feature selection + temporal attention', v: [0.77, 0.78, 0.80, 0.77], pct: '77.40' },
  '011': { name: 'Correlation-aware + temporal attention', v: [0.55, 0.54, 0.60, 0.55] },
  '111': { name: 'Full CareAttenNet (all three)', v: [0.60, 0.60, 0.64, 0.60], pct: '60.00' },
};
const MODS = ['Feature selection', 'Correlation-aware processing', 'Temporal attention'];
const C = { purple: '#6C2280', coral: '#C8402C', amber: '#C98A00', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6', white: '#ffffff' };

export default function mount(root, kit, ctx) {
  const W = 1000, H = 740, st = { on: [1, 1, 1], u: 1 };
  const key = (on = st.on) => on.join('');
  const togs = MODS.map((label, i) => kit.toggle(label, !!st.on[i], on => change(() => { st.on[i] = on ? 1 : 0; })));
  togs.forEach(t => t.style.setProperty('--ac', C.purple));
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('');
  root.append(kit.controls(...togs), host, read);

  const X = a => 250 + (a - 0.50) / 0.30 * 690, TY = [0, 520, 330, 140], PW = 108, PH = 52;   // accuracy 0.50 to 0.80; tiers of one, two, three modules
  const nodes = Object.entries(V).map(([k, d]) => { const n = [...k].reduce((s, ch) => s + +ch, 0); return { k, d, n, x: X(d.v[0]), y: TY[n] }; });
  const edges = [];                                               // two variants that differ by one module
  for (const a of nodes) for (const b of nodes) if (b.n === a.n + 1) { const diff = [0, 1, 2].filter(i => a.k[i] !== b.k[i]); if (diff.length === 1) edges.push({ a, b, m: diff[0] }); }
  const near = k => { const cur = key(); return [0, 1, 2].filter(i => k[i] !== cur[i]).length === 1; };

  function paint(c) {
    const cur = key();
    c.fillStyle = C.white; c.fillRect(0, 0, W, H);
    [0.50, 0.60, 0.70, 0.80].forEach(a => { c.save(); c.strokeStyle = C.light; c.lineWidth = 2; c.beginPath(); c.moveTo(X(a), 70); c.lineTo(X(a), 596); c.stroke(); c.restore();
      kit.text(c, a.toFixed(2), X(a), 648, { size: 40, color: C.grey, align: 'center' }); });
    kit.text(c, 'test accuracy', X(0.65), 706, { size: 40, color: C.ink, align: 'center' });
    [['one on', 1], ['two on', 2], ['three on', 3]].forEach(([s, n]) => kit.text(c, s, 20, TY[n] + 14, { size: 40, color: C.grey }));
    // the links: grey unless they lead from the chosen variant
    edges.forEach(e => { const hot = e.a.k === cur || e.b.k === cur;
      c.save(); c.strokeStyle = hot ? C.purple : 'rgba(138,133,144,0.35)'; c.lineWidth = hot ? 6 : 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(e.a.x, e.a.y); c.lineTo(e.b.x, e.b.y); c.stroke(); c.restore(); });
    // the seven variants: three lamps for feature selection, correlation-aware processing, temporal attention
    nodes.forEach(nd => {
      const sel = nd.k === cur, nb = near(nd.k), a = sel || nb ? 1 : 0.55, full = nd.k === '111', best = nd.d.v[0] === 0.78;
      c.save(); kit.rrect(c, nd.x - PW / 2, nd.y - PH / 2, PW, PH, PH / 2); c.fillStyle = C.white; c.fill();
      c.globalAlpha = a; c.fillStyle = sel ? C.pale : C.white; c.fill();
      c.lineWidth = sel ? 5 : 2.5; c.strokeStyle = sel ? C.purple : C.mid; c.stroke();
      [...nd.k].forEach((ch, i) => { c.beginPath(); c.arc(nd.x + (i - 1) * 32, nd.y, 12, 0, 7); if (ch === '1') { c.fillStyle = C.ink; c.fill(); } else { c.lineWidth = 2.5; c.strokeStyle = C.mid; c.stroke(); } });
      c.restore();
      const fs = sel ? 56 : 42, tw = fs * 2.25;
      c.save(); c.fillStyle = C.white; kit.rrect(c, nd.x - tw / 2, nd.y - PH / 2 - 14 - fs * 0.86, tw, fs * 0.92, 8); c.fill(); c.restore();
      kit.text(c, nd.d.v[0].toFixed(2), nd.x, nd.y - PH / 2 - 16, { size: fs, weight: sel ? 720 : 560, color: best ? C.amber : full ? C.coral : sel || nb ? C.ink : C.grey, align: 'center' });
    });
  }
  const back = document.createElement('canvas'); back.width = W; back.height = H; const bc = back.getContext('2d');
  const cvs = kit.canvas(host, { aspect: W / H, W, label: 'The seven ablation variants of Table II, placed by test accuracy and by the number of modules switched on', draw(c) {
    paint(c); if (st.u < 1) { c.save(); c.globalAlpha = 1 - kit.smooth(st.u); c.drawImage(back, 0, 0); c.restore(); } } });
  // a variant can also be chosen on the canvas; the three switches give the same choice from the keyboard
  cvs.cv.style.cursor = 'pointer';
  kit.pointer(cvs, { down(x, y) { const nd = nodes.find(n => Math.abs(x - n.x) <= PW / 2 + 6 && y >= n.y - PH / 2 - 60 && y <= n.y + PH / 2 + 6); if (!nd || nd.k === key()) return;
    change(() => { st.on = [...nd.k].map(Number); togs.forEach((t, i) => t.set(!!st.on[i])); }); } });

  let raf = 0;
  function change(apply) {
    paint(bc); apply(); say(); cancelAnimationFrame(raf);
    if (kit.reduce) { st.u = 1; cvs.redraw(); return; }
    st.u = 0; const t0 = performance.now();
    const step = now => { st.u = Math.min(1, (now - t0) / 260); cvs.redraw(); if (st.u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function say() {
    const d = V[key()]; read.textContent = '';
    if (!d) { read.append(kit.el('b', { text: 'No module is switched on.' }), ' The figure shows the seven variants of Table II that have at least one module on, so this state has no value here. Switch a module on.'); return; }
    const [acc, f1, pr, rc] = d.v;
    read.append(kit.el('b', { text: `${d.name}: test accuracy ${acc.toFixed(2)}` }), ` (F1 ${f1.toFixed(2)}, precision ${pr.toFixed(2)}, recall ${rc.toFixed(2)}; Table II).`);
    if (d.pct) read.append(` The text of the paper gives ${d.pct}%.`);
    const nb = [0, 1, 2].map(i => { const o = st.on.slice(); o[i] = 1 - o[i]; const e = V[key(o)]; return e ? `${st.on[i] ? 'without' : 'with'} ${MODS[i].toLowerCase()}, ${e.v[0].toFixed(2)}` : null; }).filter(Boolean);
    read.append(` One switch away: ${nb.join('; ')}.`);
  }
  say();
}
