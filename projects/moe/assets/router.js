// router.js: one token routed to k of N experts, as a labelled schematic.
// The reader chooses one of the three configurations and routes tokens one at a time. No model output and no result file is used.
// From the repository (xiaoyanLi629/brain-moe-sparse-routing): the three configurations, scripts/s05b_multi_moe_analysis.py,
// MOE_MODELS (n_experts and top_k): 8 experts and 1 per token, 60 and 4, 64 and 6.
// Made up for the figure: the gate scores. For every token each expert gets a pseudo-random number (normal, from a seeded
// generator), and the scores are the softmax of these numbers. The k experts with the highest scores are kept, which is what
// top-k routing does with real scores. The dots only count the choices made in this figure since the last reset.
const CFG = [{id: 's', n: 8, k: 1, name: '8 experts, 1 per token'}, {id: 'q', n: 60, k: 4, name: '60 experts, 4 per token'}, {id: 'd', n: 64, k: 6, name: '64 experts, 6 per token'}];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function scoresFor(n, token) {                          // illustrative gate scores of one token: softmax of n normal numbers
  const r = rng(9001 + n * 131 + token * 7919), z = Array.from({length: n}, () => 1.5 * Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(2 * Math.PI * r()));
  const m = Math.max(...z), e = z.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / s);
}

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), W = 1000, H = 600, VIO = P.llm, PALE = '#C7B8FF', REST = '#56648A';
  const st = {id: 'q', token: 1};
  let cfg, sc, top, tally;
  const seg = kit.segmented(CFG.map(c => [c.id, c.name]), v => { st.id = v; reset(); }, {value: st.id, label: 'Model'});
  const bNext = kit.button('Route another token', () => { st.token++; route(); });
  const bReset = kit.button('Start again', () => reset());
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('');
  const leg = kit.legend([[PALE, 'experts kept for this token (the top k)'], [REST, 'experts not used for this token'], [P.ink, 'one dot each time an expert has been chosen so far']]);
  root.append(kit.controls(seg), kit.controls(bNext, bReset), host, leg, read);
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'A router and a ring of experts with the experts chosen for the current token, and the gate scores of all experts in descending order', draw});

  function draw(c) {
    c.fillStyle = P.slide; c.fillRect(0, 0, W, H);
    if (!sc) return;
    const {n, k} = cfg, mx = Math.max(...sc);
    // ---- left: the ring. Spokes carry the score of each expert; the top k are kept ----
    const CX = 250, CY = 330, R = 140, nr = n <= 8 ? 22 : 6.5;
    kit.text(c, `Token ${st.token}: experts kept`, 30, 52, {size: 38, weight: 560, color: P.mute});
    const pos = e => { const th = -Math.PI / 2 + (e + 0.5) / n * Math.PI * 2; return [CX + R * Math.cos(th), CY + R * Math.sin(th), th]; };
    for (let e = 0; e < n; e++) { const [x, y] = pos(e), u = sc[e] / mx; if (top.includes(e)) continue;
      c.save(); c.strokeStyle = kit.rgba(VIO, 0.1 + 0.3 * u); c.lineWidth = 1 + 2 * u; c.beginPath(); c.moveTo(CX, CY); c.lineTo(x, y); c.stroke(); c.restore(); }
    top.forEach(e => { const [x, y] = pos(e); c.save(); c.strokeStyle = VIO; c.lineWidth = n <= 8 ? 7 : 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(CX, CY); c.lineTo(x, y); c.stroke(); c.restore(); });
    for (let e = 0; e < n; e++) { const [x, y, th] = pos(e), on = top.includes(e);
      c.beginPath(); c.arc(x, y, nr, 0, Math.PI * 2); c.fillStyle = on ? PALE : P.slide3; c.fill(); c.lineWidth = n <= 8 ? 3 : 1.8; c.strokeStyle = on ? PALE : kit.rgba(PALE, 0.6); c.stroke();
      const cnt = Math.min(tally[e], 5), dr = n <= 8 ? 6 : 4.6, gap = 12;
      for (let q = 0; q < cnt; q++) { const d = R + nr + 11 + q * gap; c.beginPath(); c.arc(CX + d * Math.cos(th), CY + d * Math.sin(th), dr, 0, Math.PI * 2); c.fillStyle = P.ink; c.fill(); } }
    c.beginPath(); c.arc(CX, CY, 22, 0, Math.PI * 2); c.fillStyle = VIO; c.fill(); c.lineWidth = 3; c.strokeStyle = PALE; c.stroke();
    // ---- right: the scores of all experts for this token, highest first ----
    const BX = 560, BY = 96, BW = 400, BH = 280, base = BY + BH - 12, hh = BH - 36;
    kit.text(c, 'Gate scores, highest first', BX, 52, {size: 38, weight: 560, color: P.mute});
    kit.rrect(c, BX, BY, BW, BH, 6); c.fillStyle = P.slide2; c.fill(); c.strokeStyle = P.line; c.lineWidth = 2; c.stroke();
    const order = sc.map((v, e) => [v, e]).sort((a, b) => b[0] - a[0]), bw = (BW - 24) / n;
    order.forEach(([v], i) => { const h = Math.max(2, v / mx * hh); c.fillStyle = i < k ? PALE : REST; c.fillRect(BX + 12 + i * bw + bw * 0.12, base - h, bw * 0.76, h); });
    { const xk = BX + 12 + k * bw; c.save(); c.setLineDash([8, 8]); c.strokeStyle = kit.rgba(P.ink, 0.6); c.lineWidth = 2.5; c.beginPath(); c.moveTo(xk, BY + 10); c.lineTo(xk, base + 4); c.stroke(); c.restore();
      kit.text(c, `top ${k}`, xk + 14, BY + 50, {size: 38, weight: 600, color: PALE}); }
    kit.text(c, 'illustrative scores', BX, BY + BH + 46, {size: 38, color: P.dim});
    kit.text(c, `${k} of ${n}`, BX, 532, {size: 84, weight: 760, color: PALE, stretch: '90%'});
    kit.text(c, 'experts for this token', BX + 4, 576, {size: 38, color: P.mute});
  }
  function route() {
    sc = scoresFor(cfg.n, st.token);
    top = sc.map((v, e) => [v, e]).sort((a, b) => b[0] - a[0]).slice(0, cfg.k).map(q => q[1]);
    top.forEach(e => { tally[e]++; });
    const {n, k} = cfg, used = tally.filter(x => x > 0).length, pct = (100 * k / n).toFixed(1).replace(/\.0$/, '');
    cvs.redraw(); read.textContent = '';
    read.append(kit.el('b', {text: `Token ${st.token}: the router keeps ${k} of ${n} experts (${pct}%). `}),
      `The other ${n - k} do no work for this token. `,
      st.token > 1 ? `Over the ${st.token} tokens routed so far, ${used} of ${n} experts have been chosen at least once. ` : 'Route another token to see that a different token can go to different experts. ',
      'The gate scores are illustrative, not the output of a model.');
  }
  function reset() { cfg = CFG.find(c => c.id === st.id); st.token = 1; tally = new Array(cfg.n).fill(0); route(); }
  reset();
}
