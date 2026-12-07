// gini_explorer.js: what a Gini coefficient says about a distribution over N units.
// The reader sets how many units there are, how many of them are in use and how unevenly the total is split among those,
// and sees the sorted values, the Lorenz curve and the index. Nothing here is a result of the study, and no value of the
// repository's result files is marked. The presets are reference shapes that follow from the formula alone.
// From the repository (xiaoyanLi629/brain-moe-sparse-routing):
//   - the formula, configs/config.py compute_gini_coefficient: G = 2*sum(i*x_i)/(n*sum(x)) - (n+1)/n, x sorted ascending;
//   - the unit counts offered: 8, 60 and 64 experts (scripts/s05b_multi_moe_analysis.py, MOE_MODELS n_experts) and
//     360 regions (configs/config.py);
//   - how many experts process one token: 1, 4 and 6 (MOE_MODELS top_k).
// Computed for the figure: the distribution itself. The lowest N - k units are 0; the k units in use have cumulative
// share (j/k)^(1+a), j = 1..k, where a is the "unevenness" slider (a = 0 gives equal shares).
const UNITS = [[8, '8 experts'], [60, '60 experts'], [64, '64 experts'], [360, '360 regions']];
const TOPK = {8: 1, 60: 4, 64: 6};                    // experts that process one token in the model with that many experts
const AMAX = 6;

function values(N, k, a) {                             // ascending
  const v = new Array(N).fill(0);
  for (let j = 1; j <= k; j++) v[N - k + j - 1] = Math.pow(j / k, 1 + a) - Math.pow((j - 1) / k, 1 + a);
  return v;
}
function gini(x) {                                     // the repository's formula; x is already ascending and non-negative
  const n = x.length; let s = 0, w = 0;
  for (let i = 0; i < n; i++) { s += x[i]; w += (i + 1) * x[i]; }
  return s > 0 ? 2 * w / (n * s) - (n + 1) / n : 0;
}

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), W = 1000, H = 668, BAR = '#C9D3E8';
  const st = {N: 60, k: 60, a: 1};
  const pct = x => (x * 100 < 9.95 ? (x * 100).toFixed(1) : Math.round(x * 100)) + '%';
  const largest = () => { const v = values(st.N, st.k, st.a); return v[st.N - 1]; };

  const segN = kit.segmented(UNITS, v => { const full = st.k === st.N; st.N = v; st.k = full ? v : Math.min(st.k, v); sync(); }, {value: st.N, label: 'Units'});
  const slK = kit.slider({min: 1, max: st.N, step: 1, value: st.k, label: 'Units in use', format: v => `${v} of ${st.N}`, onInput: v => { st.k = Math.round(v); sync(); }});
  const slA = kit.slider({min: 0, max: AMAX, step: 0.05, value: st.a, label: 'Unevenness among them', format: () => `largest unit holds ${pct(largest())}`, onInput: v => { st.a = v; sync(); }});
  const bEq = kit.button('All equal', () => { st.k = st.N; st.a = 0; sync(); });
  const bTop = kit.button('Only k of N in use', () => { if (TOPK[st.N] > 1) { st.k = TOPK[st.N]; st.a = 0; sync(); } });
  const bFew = kit.button('A few dominate', () => { st.k = st.N; st.a = 4; sync(); });
  const bOne = kit.button('One unit takes everything', () => { st.k = 1; st.a = 0; sync(); });
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('');
  const leg = kit.legend([[P.lit, 'Gini: hatched area ÷ area under the dashed line of equality']]);
  root.append(kit.controls(segN), kit.controls(slK, slA), kit.controls(bEq, bFew, bTop, bOne), host, leg, read);

  const LB = {x: 40, y: 92, w: 440, h: 392}, LZ = {x: 540, y: 92, s: 392}, SC = {x0: 60, x1: 940, y: 574};
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'Sorted values, their Lorenz curve and the Gini coefficient for the chosen distribution', draw});
  cvs.cv.style.cursor = 'crosshair';

  function draw(c) {
    const {N, k, a} = st, v = values(N, k, a), G = gini(v), vmax = v[N - 1], tot = v.reduce((p, q) => p + q, 0);
    c.fillStyle = P.slide; c.fillRect(0, 0, W, H);
    // ---- left: the values, smallest first ----
    kit.text(c, 'Units, smallest first', LB.x, LB.y - 26, {size: 38, weight: 560, color: P.mute});
    kit.rrect(c, LB.x, LB.y, LB.w, LB.h, 6); c.fillStyle = P.slide2; c.fill(); c.strokeStyle = P.line; c.lineWidth = 2; c.stroke();
    const bw = (LB.w - 24) / N, bx = i => LB.x + 12 + i * bw, top = LB.h - 34, base = LB.y + LB.h - 10;
    c.fillStyle = BAR;
    if (N <= 70) { for (let i = 0; i < N; i++) { const h = v[i] / vmax * top; if (h > 0.5) c.fillRect(bx(i) + bw * 0.12, base - h, bw * 0.76, h); } }
    else { c.beginPath(); c.moveTo(bx(0), base); for (let i = 0; i < N; i++) { const h = v[i] / vmax * top; c.lineTo(bx(i), base - h); c.lineTo(bx(i + 1), base - h); } c.lineTo(bx(N), base); c.closePath(); c.fill(); }
    // units that are not in use: a dim mark on the baseline
    if (k < N) { c.fillStyle = P.dim; const x0 = bx(0), x1 = bx(N - k) - bw * 0.12; c.fillRect(x0, base - 3, Math.max(2, x1 - x0), 3); }
    // the share every unit would have if all were equal
    { const ym = base - (tot / N) / vmax * top; c.save(); c.setLineDash([10, 9]); c.strokeStyle = kit.rgba(P.ink, 0.7); c.lineWidth = 3; c.beginPath(); c.moveTo(LB.x + 8, ym); c.lineTo(LB.x + LB.w - 8, ym); c.stroke(); c.restore(); }
    // ---- right: the Lorenz curve ----
    const X = u => LZ.x + u * LZ.s, Y = q => LZ.y + LZ.s - q * LZ.s;
    kit.text(c, 'Running share', LZ.x, LZ.y - 26, {size: 38, weight: 560, color: P.mute});
    kit.rrect(c, LZ.x, LZ.y, LZ.s, LZ.s, 6); c.fillStyle = P.slide2; c.fill(); c.strokeStyle = P.line; c.lineWidth = 2; c.stroke();
    const Lc = [0]; for (let i = 0; i < N; i++) Lc.push(Lc[i] + v[i] / tot);
    c.save(); c.beginPath(); c.moveTo(X(0), Y(0)); for (let i = 1; i <= N; i++) c.lineTo(X(i / N), Y(Lc[i])); c.closePath();
    c.fillStyle = kit.rgba(P.lit, 0.16); c.fill(); c.clip(); c.strokeStyle = kit.rgba(P.lit, 0.8); c.lineWidth = 2.2; c.beginPath();
    for (let d = 16; d < 2 * LZ.s; d += 16) { c.moveTo(X(0) + d, Y(0)); c.lineTo(X(0), Y(0) - d); } c.stroke(); c.restore();
    c.save(); c.setLineDash([10, 9]); c.strokeStyle = kit.rgba(P.ink, 0.7); c.lineWidth = 3; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(1), Y(1)); c.stroke(); c.restore();
    c.save(); c.strokeStyle = P.ink; c.lineWidth = 5; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(0), Y(0)); for (let i = 1; i <= N; i++) c.lineTo(X(i / N), Y(Lc[i])); c.stroke(); c.restore();
    kit.text(c, 'Gini', LZ.x + 26, LZ.y + 58, {size: 38, weight: 600, color: P.lit});
    kit.text(c, G.toFixed(3), LZ.x + 24, LZ.y + 136, {size: 82, weight: 760, color: P.lit, stretch: '90%'});
    // ---- bottom: where this value sits between 0 and 1 ----
    const sx = g => SC.x0 + g * (SC.x1 - SC.x0);
    c.save(); c.strokeStyle = P.line; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx(0), SC.y); c.lineTo(sx(1), SC.y); c.stroke(); c.restore();
    kit.text(c, '0  even', sx(0) - 6, SC.y + 62, {size: 38, color: P.mute}); kit.text(c, 'concentrated  1', sx(1) + 6, SC.y + 62, {size: 38, color: P.mute, align: 'right'});
    c.save(); c.fillStyle = P.lit; c.strokeStyle = P.slide; c.lineWidth = 4; c.beginPath(); c.arc(sx(G), SC.y, 15, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
  }

  function say() {
    const {N, k, a} = st, v = values(N, k, a), G = gini(v), kind = N === 360 ? 'regions' : 'experts';
    const nTop = Math.max(1, Math.round(N / 10)), tot = v.reduce((p, q) => p + q, 0); let top = 0; for (let i = N - nTop; i < N; i++) top += v[i];
    read.textContent = '';
    const head = kit.el('b', {text: `Gini ${G.toFixed(3)}. `});
    let body;
    if (k === N && a === 0) body = `All ${N} ${kind} have the same value, so the curve lies on the line of equality and the index is 0.`;
    else if (k === 1) body = `One of the ${N} ${kind} holds the whole total, so the index takes the largest value it can have with ${N} units: 1 − 1/${N}.`;
    else if (a === 0 && TOPK[N] === k) body = `Only ${k} of ${N} ${kind} are in use, with equal shares, and the rest are at zero: the index equals 1 − ${k}/${N}. A router that sent every token to the same ${k} experts would give this value; if its tokens were spread evenly over all ${N}, the index would be 0.`;
    else if (a === 0) body = `${k} of ${N} ${kind} are in use, with equal shares, and the rest are at zero: the index equals 1 − ${k}/${N}.`;
    else body = `${k === N ? `All ${N}` : `${k} of ${N}`} ${kind} are in use; the largest holds ${pct(v[N - 1] / tot)} of the total and the top ${nTop === 1 ? 'one' : nTop} hold ${pct(top / tot)}.`;
    read.append(head, body, ' Example distribution, not a measurement.');
  }
  function sync() {
    slK.input.max = st.N; slK.set(st.k); slA.set(st.a);
    const tk = TOPK[st.N] > 1 ? TOPK[st.N] : 0;                 // for 8 experts and 1 per token this preset is the same as the last one
    bTop.disabled = !tk; bTop.style.opacity = tk ? '' : '0.4';
    bTop.textContent = tk ? `Only ${tk} of ${st.N} in use` : 'Only k of N in use';
    cvs.redraw(); say();
  }
  // dragging on the curve sets the unevenness (the slider does the same from the keyboard)
  let drag = false;
  const setFrom = (x, y) => {
    const p = (x - LZ.x) / LZ.s, q = (LZ.y + LZ.s - y) / LZ.s, f = st.k / st.N, pp = (p - (1 - f)) / f;
    if (pp <= 0.03 || pp >= 0.97 || q <= 0.005 || q >= 0.995) return;
    st.a = kit.clamp(Math.round((Math.log(q) / Math.log(pp) - 1) * 20) / 20, 0, AMAX); sync();
  };
  kit.pointer(cvs, {down(x, y) { if (x >= LZ.x && x <= LZ.x + LZ.s && y >= LZ.y && y <= LZ.y + LZ.s) { drag = true; setFrom(x, y); } }, move(x, y) { if (drag) setFrom(x, y); }, up() { drag = false; }, leave() { drag = false; }});
  sync();
}
