// Interactive figure for /projects/psoriasis/: which part of the infrared spectrum gives which of the five spectral features.
// Sources, all from the paper (Li et al., IEEE BIBM 2025, pp. 1048-1053):
//   the curve: traced from the example spectrum printed in Fig. 1 (98 points read off the embedded figure; the wavenumber
//     scale was fitted to the nine peak labels printed on that spectrum, residuals within 6 cm-1). It is one example, not a mean;
//   band positions 1637.46, 1532.01 and 528.04 cm-1: the labels "Amide Bond I", "Amide Bond II", "Disulfide Bond" in Fig. 1;
//   what is measured: Sec. II-C, "peak positions (local maxima) and areas of Amide I/II and Disulfide bands";
//   the five features and their names: Fig. 2F-J (amide I bond structure, amide I bond content, amide II bond structure,
//     amide II bond content, disulfide bonds content); "structure" is read here as peak position because the axes of
//     Fig. 2F and 2H are in wavenumbers, "content" as band area;
//   p-values (Wilcoxon test, PsA against PsO): printed in Fig. 2F-J.

// [wavenumber in cm-1, transmittance in %], traced from Fig. 1
const SPECTRUM = [[3981,96.4],[3945,96.5],[3748,96.5],[3676,96.2],[3654,95.9],[3610,94.8],[3516,91.6],[3370,87.5],[3298,84.5],[3276,83.9],[3261,84.1],[3218,85.9],[3181,86.7],[3130,88.7],[3101,89.2],[3072,89.1],[3058,89.2],[3021,90.1],[2992,90.4],[2978,89.7],[2941,86.1],[2919,81.7],[2912,81.6],[2883,87.5],[2876,87.8],[2868,87.6],[2854,86.2],[2847,86.2],[2810,91.7],[2781,92.5],[2745,93.3],[2694,93.9],[2665,94.1],[2629,94.2],[2585,94.6],[2425,95.4],[2323,95.5],[2207,95.9],[2149,95.8],[2098,95.6],[2010,95.9],[1981,95.8],[1858,95.9],[1778,95.5],[1756,95.0],[1749,94.7],[1719,92.8],[1712,91.6],[1690,86.8],[1654,73.0],[1632,69.6],[1618,71.4],[1603,77.2],[1589,79.5],[1559,76.1],[1530,69.3],[1523,69.3],[1509,71.3],[1487,77.3],[1479,77.7],[1472,77.6],[1458,76.7],[1450,76.8],[1429,78.5],[1421,78.6],[1392,78.3],[1349,81.6],[1334,81.7],[1298,80.6],[1283,80.4],[1261,79.8],[1239,78.9],[1232,78.9],[1189,81.5],[1167,81.7],[1138,82.9],[1109,82.0],[1072,81.6],[1036,81.8],[1014,82.9],[992,85.1],[963,86.6],[949,86.8],[927,86.7],[898,86.9],[869,86.6],[796,83.0],[738,78.5],[665,71.5],[614,68.0],[556,65.4],[527,64.6],[512,65.0],[469,67.9],[439,72.6],[418,88.5],[410,89.9],[403,89.9]];
const WN0 = 4000, WN1 = 400, TTOP = 112, TBOT = 60;      // plotting window; the spectrometer range is 400-4000 cm-1 (Sec. II-C)
// idx: position of the feature among the five, in the order of Fig. 2F-J
const BANDS = [
  {key: 'a1', name: 'Amide I', wn: 1637.46, pos: '1637.46', feats: [
    {idx: 0, kind: 'Peak position', paper: 'amide I bond structure', p: 'p = 0.018', panel: 'Fig. 2F'},
    {idx: 1, kind: 'Band area', paper: 'amide I bond content', p: 'p < 2.2e−16', panel: 'Fig. 2G'}]},
  {key: 'a2', name: 'Amide II', wn: 1532.01, pos: '1532.01', feats: [
    {idx: 2, kind: 'Peak position', paper: 'amide II bond structure', p: 'p = 0.017', panel: 'Fig. 2H'},
    {idx: 3, kind: 'Band area', paper: 'amide II bond content', p: 'p < 2.2e−16', panel: 'Fig. 2I'}]},
  {key: 'ss', name: 'Disulfide', wn: 528.04, pos: '528.04', feats: [
    {idx: 4, kind: 'Band area', paper: 'disulfide bonds content', p: 'p < 2.2e−16', panel: 'Fig. 2J'}]},
];
const tAt = wn => { for (let i = 1; i < SPECTRUM.length; i++) { const a = SPECTRUM[i - 1], b = SPECTRUM[i]; if (wn <= a[0] && wn >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - wn) / (a[0] - b[0] || 1); } return SPECTRUM[SPECTRUM.length - 1][1]; };

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), SPEC = P.bio;
  let sel = 0, cvs = null, narrow = null, anim = 1, raf = 0;

  const seg = kit.segmented(BANDS.map(b => [b.key, b.name]), (v, i) => { sel = i; changed(); }, {value: BANDS[sel].key, label: 'Band'});
  const segBox = seg.set ? seg : seg.querySelector('.ix-seg');      // with a label, the control is wrapped
  const read = kit.readout('');
  const host = kit.el('div', {});
  root.append(kit.controls(seg), host, read, kit.legend([[SPEC, 'example spectrum, traced from Fig. 1 of the paper'], [P.ink, 'the selected band and its features, named as in Fig. 2']]));

  function say() {
    const b = BANDS[sel], f = b.feats;
    const parts = f.map(q => `${q.kind === 'Peak position' ? 'its peak position' : 'its area'} (“${q.paper}”; PsA against PsO, ${q.p}, ${q.panel})`);
    read.textContent = `${b.name} band, labelled at ${b.pos} cm⁻¹ on the spectrum in Fig. 1. `
      + (f.length === 2 ? `Two of the five spectral features come from it: ${parts[0]} and ${parts[1]}.` : `One of the five spectral features comes from it: ${parts[0]}.`);
  }
  function changed() {
    say(); cancelAnimationFrame(raf);
    if (kit.reduce) { anim = 1; cvs && cvs.redraw(); return; }
    anim = 0; let last = 0;                        // a short settle (0.4 s) after a change; nothing moves otherwise
    const step = now => { if (!last) last = now; anim = Math.min(1, anim + (now - last) / 400); last = now; cvs && cvs.redraw(); if (anim < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  const geo = W => narrow
    ? {x0: 16, x1: W - 16, y0: 64, y1: 268, fs: 23, tick: 22, rows: 336, rh: 132, sq: 15, big: 30}
    : {x0: 40, x1: W - 40, y0: 76, y1: 340, fs: 32, tick: 30, rows: 420, rh: 78, sq: 20, big: 40};
  const perCm = (c, s, x, y, size, o) => {         // "s cm" with a raised "−1"; returns nothing, alignment left or right
    c.save(); c.font = `${o.weight || 500} ${size}px ${P.display}`; const wS = c.measureText(s + ' cm').width; c.font = `${o.weight || 500} ${size * 0.62}px ${P.display}`; const wE = c.measureText('−1').width; c.restore();
    const xl = o.align === 'right' ? x - wS - wE - 1 : (o.align === 'center' ? x - (wS + wE + 1) / 2 : x);
    kit.text(c, s + ' cm', xl, y, {...o, size, align: 'left'}); kit.text(c, '−1', xl + wS + 1, y - size * 0.36, {...o, size: size * 0.62, align: 'left'});
    return [xl, wS + wE + 1];
  };

  function draw(c, W, H) {
    const G = geo(W), e = kit.outCubic(anim), b = BANDS[sel];
    const X = wn => G.x0 + (WN0 - wn) / (WN0 - WN1) * (G.x1 - G.x0), Y = T => G.y0 + (TTOP - T) / (TTOP - TBOT) * (G.y1 - G.y0);
    // frame and wavenumber axis (reversed, as the paper prints it)
    c.strokeStyle = P.line; c.lineWidth = 2; c.beginPath(); c.moveTo(G.x0, G.y1); c.lineTo(G.x1, G.y1); c.stroke();
    (narrow ? [4000, 2000, 400] : [4000, 3000, 2000, 1000, 400]).forEach(v => { const x = X(v), ty = G.y1 + 12 + G.tick;
      c.beginPath(); c.moveTo(x, G.y1); c.lineTo(x, G.y1 + 8); c.stroke();
      if (v === 4000) perCm(c, '4000', x, ty, G.tick, {color: P.mute, align: 'left'});       // the unit once, on the first label
      else kit.text(c, String(v), x, ty, {size: G.tick, color: P.mute, align: v === 400 ? 'right' : 'center'}); });
    kit.text(c, 'transmittance', G.x0 + 4, G.y0 + G.tick + 6, {size: G.tick, color: P.dim});
    // the three bands
    const bw = narrow ? 9 : 16;
    BANDS.forEach((q, i) => { const x = X(q.wn), on = i === sel;
      c.fillStyle = on ? kit.rgba('#E9EEF8', 0.08 + 0.14 * e) : kit.rgba('#93A1BD', 0.1); c.fillRect(x - bw / 2, G.y0, bw, G.y1 - G.y0); });
    // the spectrum
    const g = c.createLinearGradient(0, G.y0, 0, G.y1); g.addColorStop(0, kit.rgba(SPEC, 0)); g.addColorStop(1, kit.rgba(SPEC, 0.22));
    c.beginPath(); SPECTRUM.forEach(([wn, T], i) => i ? c.lineTo(X(wn), Y(T)) : c.moveTo(X(wn), Y(T)));
    c.save(); c.lineTo(X(SPECTRUM[SPECTRUM.length - 1][0]), G.y1); c.lineTo(X(SPECTRUM[0][0]), G.y1); c.closePath(); c.fillStyle = g; c.fill(); c.restore();
    c.beginPath(); SPECTRUM.forEach(([wn, T], i) => i ? c.lineTo(X(wn), Y(T)) : c.moveTo(X(wn), Y(T)));
    c.lineWidth = narrow ? 2.5 : 4; c.lineJoin = 'round'; c.strokeStyle = SPEC; c.stroke();
    // the selected band: a marker on the curve and its label above the plot
    const bx = X(b.wn), by = Y(tAt(b.wn));
    c.save(); c.globalAlpha = e; c.strokeStyle = P.ink; c.lineWidth = narrow ? 2 : 3; c.beginPath(); c.moveTo(bx, G.y0 - 6); c.lineTo(bx, by - (narrow ? 10 : 16)); c.stroke();
    c.beginPath(); c.arc(bx, by, narrow ? 7 : 11, 0, Math.PI * 2); c.fillStyle = P.slide; c.fill(); c.lineWidth = narrow ? 3 : 4.5; c.stroke(); c.restore();
    const lab = `${b.name} band, ${b.pos}`;
    c.save(); c.font = `620 ${G.fs}px ${P.display}`; const lw = c.measureText(lab + ' cm−1').width; c.restore();
    const lx = Math.max(G.x0, Math.min(G.x1 - lw, bx - lw / 2));
    perCm(c, lab, lx, G.y0 - 18, G.fs, {weight: 620, color: P.ink, alpha: 0.3 + 0.7 * e});

    // the features taken from this band: which of the five, what is measured, how the two groups compare
    b.feats.forEach((f, r) => {
      const y = G.rows + r * G.rh;
      for (let k = 0; k < 5; k++) { const on = k === f.idx; kit.rrect(c, G.x0 + k * (G.sq + 5), y, G.sq, G.sq, 4);
        c.fillStyle = on ? kit.mix('#2A3A5E', '#E9EEF8', e) : '#2A3A5E'; c.fill(); }
      if (narrow) {
        kit.text(c, `${f.kind}`, G.x0 + 5 * (G.sq + 5) + 10, y + G.sq - 1, {size: 25, weight: 620, color: P.ink});
        kit.text(c, `“${f.paper}”`, G.x0, y + 52, {size: 21, color: P.mute});
        kit.text(c, f.p, G.x0, y + 94, {size: G.big, weight: 700, color: P.ink, alpha: 0.3 + 0.7 * e, stretch: '94%'});
        kit.text(c, `PsA against PsO, ${f.panel}`, G.x1, y + 94, {size: 21, color: P.mute, align: 'right'});
      } else {
        const tx = G.x0 + 5 * (G.sq + 5) + 18;
        kit.text(c, f.kind, tx, y + 20, {size: 32, weight: 620, color: P.ink});
        kit.text(c, `“${f.paper}”`, tx, y + 54, {size: 27, color: P.mute});
        kit.text(c, f.p, G.x1, y + 22, {size: G.big, weight: 700, color: P.ink, align: 'right', alpha: 0.3 + 0.7 * e, stretch: '94%'});
        kit.text(c, `PsA against PsO, ${f.panel}`, G.x1, y + 54, {size: 27, color: P.mute, align: 'right'});
      }
    });
    if (b.feats.length === 1) kit.text(c, 'Only the area of this band is among the five features.', G.x0, G.rows + G.rh + (narrow ? 30 : 34), {size: narrow ? 20 : 27, color: P.dim});
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    cvs = kit.canvas(host, narrow ? {W: 500, aspect: 500 / 604, draw} : {W: 1000, aspect: 1000 / 590, draw});
    cvs.cv.setAttribute('aria-label', 'An infrared spectrum of a fingernail, traced from Fig. 1 of the paper, with the amide I, amide II and disulfide bands marked, and below it the spectral features taken from the selected band with the p-values printed in Fig. 2.');
    cvs.cv.style.cursor = 'pointer';
    // a click in the plot selects the nearest band, like the buttons above
    kit.pointer(cvs, {down: (x, y) => { const G = geo(cvs.W); if (y > G.y1 + 40) return; const wn = WN0 - (x - G.x0) / (G.x1 - G.x0) * (WN0 - WN1);
      let best = 0; BANDS.forEach((q, i) => { if (Math.abs(q.wn - wn) < Math.abs(BANDS[best].wn - wn)) best = i; });
      if (best !== sel) { sel = best; segBox.set(BANDS[sel].key); changed(); } }});
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
