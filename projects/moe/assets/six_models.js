// six_models.js: one text through the six mixture-of-experts models of the study. For each model, a layer by expert matrix of the
// number of tokens that chose each expert in each layer that has a router. The reader picks a text and hovers over a cell.
// Data: counts_six.json (written by pages/extract/moe/export_counts.py from the study's stored per-text routing counts, results/run_20260419_182908/
// moe_analysis/persample/persample_<model>.pkl; the same files that the study's indices are computed from) and tokens_switch.json (the text strings; built
// by pages/extract/moe/extract_switch.py). The 12 texts are the first three different texts of each of the four kinds that are not RACE.
// The number of tokens of a text is read back from a row of the matrix: the sum of the first row divided by k. Each model has its own tokenizer.
// No index, no comparison between models and no brain value is computed here; each matrix has its own colour scale.
const C = { purple: '#6C2280', teal: '#1F7A93', coral: '#C8402C', amber: '#C98A00', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6' };
const REDS = ['#fff5f0', '#fee0d2', '#fcbba1', '#fc9272', '#fb6a4a', '#ef3b2c', '#cb181d', '#a50f15', '#67000d'];
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const STOPS = REDS.map(hex);
const reds = u => { const x = Math.min(1, Math.max(0, u)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i; return `rgb(${STOPS[i].map((v, k) => Math.round(v + (STOPS[i + 1][k] - v) * f)).join(',')})`; };
const KINDS = [['social', 'Social'], ['emotional', 'Emotional'], ['mathematical', 'Mathematical'], ['risk_decision', 'Risk and decision']];

export default function mount(root, kit, ctx) {
  const W = 1000, H = 1460, st = { kind: 'social', k: 0, hover: null, six: null, texts: null };
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('Loading the counts.');
  const segKind = kit.segmented(KINDS, v => { st.kind = v; st.k = 0; segNum.set(0); update(); }, { value: st.kind, label: 'Kind of text' });
  const segNum = kit.segmented([[0, 'Text 1'], [1, 'Text 2'], [2, 'Text 3']], v => { st.k = v; update(); }, { value: 0, label: 'Text' });
  root.append(kit.controls(segKind), kit.controls(segNum), host, read);

  const GX = [30, 520], GY = [250, 660, 1070], MW = 430, MH = 290;       // two columns, three rows of matrices
  const cur = () => st.texts && st.texts.filter(t => t.category === st.kind)[st.k];
  const entry = (m, t) => m.texts.find(x => x.category === t.category && x.index === t.index);
  const tokensOf = (m, e) => Math.round(e.counts[0].reduce((a, b) => a + b, 0) / m.top_k);
  function geom(i, m) {
    const x = GX[i % 2], y = GY[Math.floor(i / 2)], L = m.n_layers, E = m.n_experts;
    return { x, y, L, E, cw: MW / E, ch: MH / L };
  }
  function paint(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    if (!st.six) { kit.text(c, 'Loading the counts', W / 2, H / 2, { size: 40, color: C.grey, align: 'center' }); return; }
    const t = cur(); if (!t) return;
    kit.text(c, t.label, 30, 48, { size: 40, weight: 700, color: C.purple });
    const words = t.text.trim(); const short = words.length > 62 ? words.slice(0, 60).trim() + ' …' : words;
    kit.text(c, short, 30, 100, { size: 30, color: C.ink });
    st.six.models.forEach((m, i) => {
      const g = geom(i, m), e = entry(m, t), mx = Math.max(1, ...e.counts.flat()), nt = tokensOf(m, e);
      kit.text(c, m.name, g.x, g.y - 52, { size: 32, weight: 700, color: i === 0 ? C.coral : C.ink });
      kit.text(c, `${m.n_experts} experts, top ${m.top_k}  ·  ${m.n_layers} layers  ·  ${nt} tokens`, g.x, g.y - 18, { size: 24, color: C.grey });
      for (let l = 0; l < g.L; l++) for (let x = 0; x < g.E; x++) {
        const v = e.counts[l][x]; c.fillStyle = reds(v / mx); c.fillRect(g.x + x * g.cw, g.y + l * g.ch, Math.max(0.6, g.cw - (g.cw > 6 ? 1 : 0.2)), Math.max(0.6, g.ch - (g.ch > 6 ? 1 : 0.2)));
        if (g.cw > 36 && g.ch > 14 && v > 0) kit.text(c, String(v), g.x + (x + 0.5) * g.cw, g.y + (l + 0.5) * g.ch, { size: Math.min(22, g.ch * 0.8), color: v / mx > 0.55 ? '#fff' : C.ink, align: 'center', base: 'middle' });
      }
      c.strokeStyle = C.mid; c.lineWidth = 1.5; c.strokeRect(g.x, g.y, MW, MH);
      kit.text(c, 'experts', g.x + MW / 2, g.y + MH + 30, { size: 22, color: C.grey, align: 'center' });
      kit.text(c, `darkest cell: ${mx}`, g.x + MW, g.y + MH + 30, { size: 22, color: C.grey, align: 'right' });
      if (st.hover && st.hover.i === i) {
        const { l, x } = st.hover; c.strokeStyle = C.purple; c.lineWidth = 3.4; c.strokeRect(g.x + x * g.cw - 0.5, g.y + l * g.ch - 0.5, Math.max(g.cw, 3) + 1, Math.max(g.ch, 3) + 1);
        c.save(); c.strokeStyle = C.purple; c.lineWidth = 1.6; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(g.x - 8, g.y + (l + 0.5) * g.ch); c.lineTo(g.x, g.y + (l + 0.5) * g.ch); c.moveTo(g.x + (x + 0.5) * g.cw, g.y + MH); c.lineTo(g.x + (x + 0.5) * g.cw, g.y + MH + 8); c.stroke(); c.restore();
      }
    });
    kit.text(c, 'Rows: the layers that have a router. Columns: the experts.', 30, H - 20, { size: 24, color: C.grey });
  }
  const cvs = kit.canvas(host, { aspect: W / H, W, draw: paint, label: 'Six layer by expert count matrices of one text, one for each model' });
  function where(x, y) {
    if (!st.six) return null;
    for (let i = 0; i < st.six.models.length; i++) { const m = st.six.models[i], g = geom(i, m);
      if (x >= g.x && x < g.x + MW && y >= g.y && y < g.y + MH) return { i, l: Math.min(g.L - 1, Math.floor((y - g.y) / g.ch)), x: Math.min(g.E - 1, Math.floor((x - g.x) / g.cw)) }; }
    return null;
  }
  function sentence() {
    const t = cur(); if (!t) return '';
    if (!st.hover) return `${t.label} text ${st.k + 1}. Hover over a cell to read it.`;
    const { i, l, x } = st.hover, m = st.six.models[i], e = entry(m, t), v = e.counts[l][x], tot = e.counts[l].reduce((a, b) => a + b, 0);
    return `${m.name}, layer ${l + 1} of ${m.n_layers}, expert ${x}: ${v} of the ${tot} selections of that layer (${v === 1 ? 'one selection' : v + ' selections'}).`;
  }
  function update() { read.textContent = sentence(); cvs.redraw(); }
  kit.pointer(cvs, { move: (x, y) => { const h = where(x, y), a = st.hover; if (!h && !a) return; if (h && a && h.i === a.i && h.l === a.l && h.x === a.x) return; st.hover = h; update(); }, leave: () => { st.hover = null; update(); } });
  Promise.all([kit.json(ctx.asset('counts_six.json')), kit.json(ctx.asset('tokens_switch.json'))]).then(([six, tok]) => { st.six = six; st.texts = tok.texts; update(); }).catch(() => { read.textContent = 'The counts could not be loaded.'; });
}
