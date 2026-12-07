// switch_tokens.js: token by token through the router of google/switch-base-8. The reader picks a text, a sparse layer and a token and sees the
// token's 8 router probabilities, the expert that receives it, the counts of the layer after the tokens so far, and the Gini coefficient of the counts.
// Data: tokens_switch.json (pages/extract/moe/extract_switch.py, build_scene_data.py): for the 12 shown texts, the tokens and, for each of the 12 sparse
// layers, the actual router probabilities (softmax of the classifier output, float32, rounded to 3 decimals) and the chosen expert (the largest probability)
// of every token. The texts are run one at a time; the counts they give are identical to the entries stored for these texts in the study's run
// (checked for all 168 texts of the four kinds that are not RACE). The decoder layers receive one token, the first token of the text.
// The Gini coefficient is computed here from the 8 counts with the formula of the repository (configs/config.py, compute_gini_coefficient):
// G = 2 sum(i x_i) / (n sum(x_i)) - (n + 1) / n, with x sorted from small to large and i from 1. It is the value of one text, not an index of the study.
const C = { purple: '#6C2280', teal: '#1F7A93', coral: '#C8402C', amber: '#C98A00', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6' };
const MAGMA = ['#000004', '#1c1044', '#4f127b', '#812581', '#b5367a', '#e55964', '#fb8761', '#fec287', '#fcfdbf'];
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const STOPS = MAGMA.map(hex);
const magma = u => { const x = Math.min(1, Math.max(0, u)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i; return `rgb(${STOPS[i].map((v, k) => Math.round(v + (STOPS[i + 1][k] - v) * f)).join(',')})`; };
const KINDS = [['social', 'Social'], ['emotional', 'Emotional'], ['mathematical', 'Mathematical'], ['risk_decision', 'Risk and decision']];
const LAYER = i => i < 6 ? `E${i + 1}` : `D${i - 5}`;
const gini = x => { const s = [...x].sort((a, b) => a - b), n = s.length, S = s.reduce((a, b) => a + b, 0); return S ? 2 * s.reduce((a, v, i) => a + (i + 1) * v, 0) / (n * S) - (n + 1) / n : 0; };
const tl = s => s.replace(/^▁/, '·');
function fit(kit, c, s, x, y, o, maxW) { const f = kit.palette().display; c.save(); c.font = `${o.weight || 500} ${o.size}px ${f}`; const w = c.measureText(s).width; c.restore(); kit.text(c, s, x, y, w > maxW ? { ...o, size: Math.floor(o.size * maxW / w) } : o); }

export default function mount(root, kit, ctx) {
  const W = 1000, H = 1050, NE = 8, st = { kind: 'social', k: 0, layer: 0, tok: 8, d: null, hover: -1 };
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('Loading the router outputs.');
  const segKind = kit.segmented(KINDS, v => { st.kind = v; st.k = 0; segNum.set(0); st.tok = Math.floor(rows() / 2); sync(); }, { value: st.kind, label: 'Kind of text' });
  const segNum = kit.segmented([[0, 'Text 1'], [1, 'Text 2'], [2, 'Text 3']], v => { st.k = v; st.tok = Math.floor(rows() / 2); sync(); }, { value: 0, label: 'Text' });
  const slLayer = kit.slider({ min: 1, max: 12, step: 1, value: 1, label: 'Sparse layer', format: v => LAYER(v - 1), onInput: v => { st.layer = v - 1; st.tok = Math.min(st.tok, rows() - 1); sync(); } });
  const slTok = kit.slider({ min: 1, max: 16, step: 1, value: 9, label: 'Token', format: v => String(v), onInput: v => { st.tok = v - 1; update(); } });
  root.append(kit.controls(segKind), kit.controls(segNum), kit.controls(slLayer, slTok), host, read);

  const text = () => st.d && st.d.texts.filter(t => t.category === st.kind)[st.k];
  const lay = () => text().layers[st.layer];
  const rows = () => lay().probs.length;
  const counts = (L, upto) => { const n = new Array(NE).fill(0); L.chosen.slice(0, upto).forEach(e => n[e]++); return n; };

  const MX = 30, MY = 226, LBL = 190, CW = 44;                                // the map of all tokens
  const RX = 640, RW = 330;                                                  // the right column
  function paint(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    if (!st.d) { kit.text(c, 'Loading the router outputs', W / 2, H / 2, { size: 40, color: C.grey, align: 'center' }); return; }
    const t = text(), L = lay(), n = L.probs.length, sel = Math.min(st.tok, n - 1), p = L.probs[sel], best = L.chosen[sel];
    kit.text(c, `${LAYER(st.layer)}  ·  ${L.name}`, 30, 44, { size: 31, weight: 700, color: C.coral });
    const w = t.text.trim(), short = w.length > 62 ? w.slice(0, 60).trim() + ' …' : w;
    kit.text(c, short, 30, 94, { size: 30, color: C.ink });
    // ---- the map: probability of each expert for every token of the layer
    kit.text(c, st.layer < 6 ? `Probabilities, all ${n} tokens` : 'Probabilities, the one token of this layer', MX, 176, { size: 28, weight: 600, color: C.ink });
    for (let e = 0; e < NE; e++) kit.text(c, String(e), MX + LBL + (e + 0.5) * CW, 214, { size: 22, color: C.grey, align: 'center' });
    kit.text(c, 'expert', MX + LBL - 8, 214, { size: 22, color: C.grey, align: 'right' });
    const rh = Math.min(34, 650 / n), showAll = rh >= 20;
    for (let r = 0; r < n; r++) {
      for (let e = 0; e < NE; e++) { c.fillStyle = magma(L.probs[r][e]); c.fillRect(MX + LBL + e * CW, MY + r * rh, CW - 1, Math.max(0.8, rh - (rh > 6 ? 1 : 0))); }
      const e = L.chosen[r]; c.beginPath(); c.arc(MX + LBL + (e + 0.5) * CW, MY + (r + 0.5) * rh, Math.min(5, rh / 3), 0, 7); c.strokeStyle = '#fff'; c.lineWidth = 1.8; c.stroke();
      const isSel = r === sel, isHov = r === st.hover;
      if (showAll || isSel || isHov) kit.text(c, `${r + 1}  ${tl(st.layer < 6 ? t.tokens[r] : t.tokens[0])}`, MX + LBL - 10, MY + (r + 0.5) * rh, { size: Math.min(24, rh * 0.8 + 2), color: isSel ? C.purple : C.ink, weight: isSel ? 700 : 500, align: 'right', base: 'middle' });
    }
    c.strokeStyle = C.mid; c.lineWidth = 1.4; c.strokeRect(MX + LBL, MY, NE * CW, n * rh);
    c.strokeStyle = C.purple; c.lineWidth = 3.4; c.strokeRect(MX + LBL - 3, MY + sel * rh - 1.5, NE * CW + 6, rh + 3);
    // ---- the selected token: its 8 probabilities
    fit(kit, c, `Token ${sel + 1}: “${tl(st.layer < 6 ? t.tokens[sel] : t.tokens[0]).replace('·', '')}”`, RX, 176, { size: 28, weight: 700, color: C.purple }, RW);
    const bh = 30, bg = 12, by = 230, vmax = Math.max(0.3, Math.ceil(Math.max(...p) * 10) / 10);
    for (let e = 0; e < NE; e++) {
      const y = by + e * (bh + bg), isBest = e === best;
      kit.text(c, String(e), RX, y + bh / 2, { size: 24, color: isBest ? C.coral : C.grey, weight: isBest ? 700 : 500, base: 'middle' });
      c.fillStyle = isBest ? C.coral : 'rgba(200,64,44,0.30)'; c.fillRect(RX + 30, y, p[e] / vmax * (RW - 120), bh);
      kit.text(c, p[e].toFixed(3), RX + 30 + p[e] / vmax * (RW - 120) + 10, y + bh / 2, { size: 23, color: isBest ? C.coral : C.grey, weight: isBest ? 700 : 500, base: 'middle' });
    }
    fit(kit, c, `Expert ${best} receives the token`, RX, by + NE * (bh + bg) + 20, { size: 25, color: C.coral, weight: 700 }, RW);
    // ---- the counts of the layer after the tokens so far
    const cy = 700, cnt = counts(L, sel + 1), fin = counts(L, n), cm = Math.max(1, ...fin), ch = 150;
    fit(kit, c, `Counts after token ${sel + 1}`, RX, cy - 8, { size: 28, weight: 600, color: C.ink }, RW);
    c.strokeStyle = C.ink; c.lineWidth = 1.3; c.beginPath(); c.moveTo(RX, cy + ch + 34); c.lineTo(RX + RW, cy + ch + 34); c.stroke();
    for (let e = 0; e < NE; e++) {
      const x = RX + e * (RW / NE) + 4, bw = RW / NE - 10, h = cnt[e] / cm * ch;
      c.fillStyle = 'rgba(200,64,44,0.18)'; c.fillRect(x, cy + 34 + ch - fin[e] / cm * ch, bw, fin[e] / cm * ch);
      c.fillStyle = C.coral; c.fillRect(x, cy + 34 + ch - h, bw, h);
      kit.text(c, String(cnt[e]), x + bw / 2, cy + 34 + ch - h - 8, { size: 22, color: C.coral, weight: 700, align: 'center' });
      kit.text(c, String(e), x + bw / 2, cy + ch + 62, { size: 22, color: e === best ? C.coral : C.grey, align: 'center' });
    }
    fit(kit, c, 'pale bars: all tokens of the layer', RX, cy + ch + 94, { size: 21, color: C.grey }, RW);
    // ---- Gini of the counts
    const gl = gini(fin), all = new Array(NE).fill(0); t.layers.forEach(Ly => counts(Ly, Ly.chosen.length).forEach((v, e) => all[e] += v));
    kit.text(c, 'Gini coefficient of the counts of this text', 30, 940, { size: 27, weight: 700, color: C.ink });
    kit.text(c, `this layer: ${gl.toFixed(3)}`, 30, 984, { size: 32, weight: 700, color: C.amber });
    kit.text(c, `all 12 layers added: ${gini(all).toFixed(3)}`, 400, 984, { size: 32, weight: 700, color: C.amber });
    kit.text(c, 'One text; the index of the study pools all texts and is not shown.', 30, 1026, { size: 22, color: C.grey });
  }
  const cvs = kit.canvas(host, { aspect: W / H, W, draw: paint, label: 'Router probabilities of Switch-8 for each token of a text, with the counts of one layer and their Gini coefficient' });
  function rowAt(x, y) {
    if (!st.d) return -1; const n = rows(), rh = Math.min(34, 650 / n);
    if (x >= MX && x < MX + LBL + NE * CW && y >= MY && y < MY + n * rh) return Math.min(n - 1, Math.floor((y - MY) / rh)); return -1;
  }
  function sentence() {
    if (!st.d) return '';
    const t = text(), L = lay(), n = L.probs.length, sel = Math.min(st.tok, n - 1), p = L.probs[sel], b = L.chosen[sel], tk = tl(st.layer < 6 ? t.tokens[sel] : t.tokens[0]).replace('·', '');
    return `Layer ${LAYER(st.layer)}, token ${sel + 1} “${tk}”: expert ${b} has the largest probability, ${p[b].toFixed(3)}, and receives the token. Counts of the layer after this token: ${counts(L, sel + 1).join(', ')}.`;
  }
  function sync() { const n = rows(); slTok.input.max = n; slTok.input.disabled = n === 1; st.tok = Math.min(st.tok, n - 1); slTok.set(st.tok + 1); update(); }
  function update() { read.textContent = sentence(); cvs.redraw(); }
  kit.pointer(cvs, { move: (x, y) => { const r = rowAt(x, y); if (r !== st.hover) { st.hover = r; cvs.redraw(); } }, leave: () => { st.hover = -1; cvs.redraw(); }, down: (x, y) => { const r = rowAt(x, y); if (r >= 0) { st.tok = r; slTok.set(r + 1); update(); } } });
  kit.json(ctx.asset('tokens_switch.json')).then(d => { st.d = d; st.tok = Math.floor(rows() / 2); sync(); }).catch(() => { read.textContent = 'The router outputs could not be loaded.'; });
}
