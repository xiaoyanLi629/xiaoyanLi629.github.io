// Interactive figure for /projects/psoriasis/: which band of the infrared spectrum gives which of the five spectral features.
// Everything on the canvas is a crop of the paper's own figures or text the paper prints (Li et al., IEEE BIBM 2025, pp. 1048-1053):
//   the spectrum    fig1_spectrum.png: crop of the example spectrum printed in Fig. 1 (no traced curve); which patient it belongs to is not stated
//   band positions  the labels "Amide Bond I" 1637.46, "Amide Bond II" 1532.01 and "Disulfide Bond" 528.04 cm-1 printed on that spectrum
//   the markers     pixel positions on the crop, measured by pages/extract/psoriasis/figures.py (lowest point of the printed curve next to each label)
//   the panels      fig2_F.png ... fig2_J.png: the five panels of Fig. 2F-J, cut apart, with the p values printed on them
//                   (Wilcoxon rank-sum test, PsA against PsO, Sec. II-H); feature names from the caption of Fig. 2
// Reading, not printed in the paper: "structure" is taken as the peak position and "content" as the band area, because Sec. II-C says peak
// positions and areas were quantified and the axes of Fig. 2F and 2H are in wavenumbers. The figure says so.
// The order of the five features s1..s5 is the order of the panels F to J; the paper does not give the order of the entries of s.

const CROP = {w: 527, h: 337};            // size of fig1_spectrum.png
const BANDS = [
  {key: 'a1', name: 'Amide I',   printed: 'Amide Bond I',   wn: '1637.46', x: 352, y: 225, feats: [
    {idx: 0, img: 'fig2_F.png', name: 'amide I bond structure',  as: '(peak position)', p: 'p = 0.018',    strong: false, panel: 'Fig. 2F'},
    {idx: 1, img: 'fig2_G.png', name: 'amide I bond content',    as: '(band area)',     p: 'p < 2.2e−16', strong: true,  panel: 'Fig. 2G'}]},
  {key: 'a2', name: 'Amide II',  printed: 'Amide Bond II',  wn: '1532.01', x: 367, y: 229, feats: [
    {idx: 2, img: 'fig2_H.png', name: 'amide II bond structure', as: '(peak position)', p: 'p = 0.017',    strong: false, panel: 'Fig. 2H'},
    {idx: 3, img: 'fig2_I.png', name: 'amide II bond content',   as: '(band area)',     p: 'p < 2.2e−16', strong: true,  panel: 'Fig. 2I'}]},
  {key: 'ss', name: 'Disulfide', printed: 'Disulfide Bond', wn: '528.04',  x: 504, y: 259, feats: [
    {idx: 4, img: 'fig2_J.png', name: 'disulfide bonds content', as: '(band area)',     p: 'p < 2.2e−16', strong: true,  panel: 'Fig. 2J'}]},
];
const INK = '#1d1d1f', GREY = '#6b6b70', AMBER = '#C98A00', LINE = '#e4e0e8', PALE = '#f4f1f6', PURPLE = '#6C2280';

export default function mount(root, kit, ctx) {
  let sel = 0, cvs = null, narrow = null, anim = 1, raf = 0;
  const IMG = {};
  const need = ['fig1_spectrum.png', 'fig2_F.png', 'fig2_G.png', 'fig2_H.png', 'fig2_I.png', 'fig2_J.png'];
  Promise.all(need.map(n => kit.image(ctx.asset(n)).then(i => { IMG[n] = i; }))).then(() => cvs && cvs.redraw()).catch(() => {});

  const seg = kit.segmented(BANDS.map(b => [b.key, b.name]), (v, i) => { sel = i; changed(); }, {value: BANDS[sel].key, label: 'Band'});
  const segBox = seg.set ? seg : seg.querySelector('.ix-seg');
  const read = kit.readout('');
  const host = kit.el('div', {});
  root.append(kit.controls(seg), host, read);

  function say() {
    const b = BANDS[sel], f = b.feats, q = x => `“${x.name}” (read as the ${x.as.slice(1,-1)}; PsA against PsO, ${x.p}, ${x.panel})`;
    read.textContent = `${b.name} band, labelled “${b.printed}” at ${b.wn} cm⁻¹ on the example spectrum of Fig. 1. `
      + (f.length === 2 ? `Two of the five spectral features come from it: ${q(f[0])} and ${q(f[1])}.` : `One of the five spectral features comes from it: ${q(f[0])}. The paper’s five features include no peak position for this band.`);
  }
  function changed() {
    say(); cancelAnimationFrame(raf);
    if (kit.reduce) { anim = 1; cvs && cvs.redraw(); return; }
    anim = 0; let last = 0;                        // a short settle (0.4 s) after a change; nothing moves otherwise
    const step = now => { if (!last) last = now; anim = Math.min(1, anim + (now - last) / 400); last = now; cvs && cvs.redraw(); if (anim < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  // layout in logical units; the spectrum crop and the panels keep their own aspect ratios
  const geo = W => {
    if (narrow) { const sw = W - 28, sh = sw * CROP.h / CROP.w; return {sp: {x: 14, y: 52, w: sw, h: sh}, fs: 21, big: 32, sq: 22, ySq: 52 + sh + 62, pan: {x: 14, y: 52 + sh + 62 + 112, w: 226, gap: 20}, H: 0}; }
    const sw = 500, sh = sw * CROP.h / CROP.w; return {sp: {x: 24, y: 58, w: sw, h: sh}, fs: 22, big: 36, sq: 26, ySq: 58 + sh + 52, pan: {x: 560, y: 74, w: 200, gap: 20}, H: 0};
  };
  const panelH = (w) => w * 644 / 458;                      // the five panels are 430-474 px wide and 644 px high; drawn with their own ratio below

  function draw(c, W, H) {
    const G = geo(W), e = kit.outCubic(anim), b = BANDS[sel];
    c.save(); kit.rrect(c, 0, 0, W, H, 8); c.fillStyle = '#fff'; c.fill(); c.clip();
    const txt = (s, x, y, o) => kit.text(c, s, x, y, {color: INK, ...o});
    // the spectrum as printed, with a marker on each labelled band
    const S = G.sp, im = IMG['fig1_spectrum.png'], sc = S.w / CROP.w;
    txt(narrow ? 'Example spectrum printed in Fig. 1' : 'Example spectrum printed in Fig. 1 of the paper', S.x, S.y - 18, {size: G.fs, color: GREY, weight: 500});
    if (im) c.drawImage(im, S.x, S.y, S.w, S.h);
    c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(S.x, S.y, S.w, S.h);
    BANDS.forEach((q, i) => {
      const X = S.x + q.x * sc, Y = S.y + q.y * sc, on = i === sel, r = on ? 11 : 9;
      c.save(); c.globalAlpha = on ? 1 : 0.55;
      if (on) { c.fillStyle = 'rgba(201,138,0,' + (0.10 + 0.08 * e) + ')'; c.fillRect(X - 9, S.y + 1, 18, S.h - 2); }
      c.strokeStyle = AMBER; c.lineWidth = on ? 3 : 2; c.beginPath(); c.arc(X, Y, r, 0, Math.PI * 2); c.stroke();
      if (on) { c.beginPath(); c.moveTo(X, S.y + 1); c.lineTo(X, Y - r); c.stroke(); }
      c.restore();
    });
    // which of the five features come from this band
    const yS = G.ySq;
    txt('the five spectral features', S.x, yS - 24, {size: G.fs, color: GREY});
    for (let k = 0; k < 5; k++) {
      const on = b.feats.some(f => f.idx === k), x = S.x + k * (G.sq + 12);
      kit.rrect(c, x, yS - 4, G.sq, G.sq, 4); c.fillStyle = on ? kit.mix('#ffffff', AMBER, e) : '#fff'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = on ? AMBER : '#b8b4bf'; c.stroke();
      txt('s' + '₁₂₃₄₅'[k], x + G.sq / 2, yS + G.sq + 26, {size: narrow ? 21 : 20, align: 'center', color: on ? INK : GREY});
    }
    // the Fig. 2 panels of this band's features, with the p values printed on them
    const Pn = G.pan, ph = panelH(Pn.w);
    b.feats.forEach((f, r) => {
      const x = narrow ? Pn.x + r * (Pn.w + Pn.gap) : Pn.x + r * (Pn.w + Pn.gap), y = Pn.y, img = IMG[f.img];
      c.save(); c.globalAlpha = 0.25 + 0.75 * e;
      if (img) { const h = Pn.w * img.height / img.width; c.drawImage(img, x, y, Pn.w, h); c.strokeStyle = LINE; c.strokeRect(x, y, Pn.w, h); }
      c.restore();
      const hh = img ? Pn.w * img.height / img.width : ph;
      const [n1, n2] = f.name.split(/ (?=bond|bonds)/), n2b = f.name.slice(n1.length + 1);
      txt(n1, x, y + hh + (narrow ? 28 : 30), {size: 21, weight: 640});
      txt(n2b, x, y + hh + (narrow ? 54 : 56), {size: 21, weight: 640});
      txt(f.as, x, y + hh + (narrow ? 82 : 84), {size: narrow ? 20 : 19, color: GREY, italic: true});
      txt(f.p, x, y + hh + (narrow ? 126 : 130), {size: G.big, weight: 700, color: f.strong ? AMBER : INK, alpha: 0.3 + 0.7 * e});
      txt(`${f.panel}, as printed`, x, y + hh + (narrow ? 152 : 156), {size: narrow ? 20 : 18, color: GREY});
    });
    txt(narrow ? 'Features from this band' : 'Features taken from this band', Pn.x, Pn.y - 18, {size: G.fs, color: GREY, weight: 500});
    if (b.feats.length === 1) {
      const x = Pn.x + (Pn.w + Pn.gap), y = Pn.y + 30;
      const lines = narrow ? ['Only the area of', 'this band is among', 'the five features.'] : ['Only the area of this', 'band is among the', 'five features.'];
      lines.forEach((s, i) => txt(s, x, y + i * (narrow ? 28 : 30), {size: narrow ? 21 : 22, color: GREY}));
    }
    c.restore();
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    cvs = kit.canvas(host, narrow ? {W: 500, aspect: 500 / 1030, draw} : {W: 1000, aspect: 1000 / 570, draw});
    cvs.cv.setAttribute('aria-label', 'The example spectrum printed in Fig. 1 of the paper with the amide I, amide II and disulfide bands marked, and the panels of Fig. 2 for the spectral features taken from the selected band, with the p values printed on them.');
    cvs.cv.style.cursor = 'pointer';
    // a click in the plot selects the nearest band, like the buttons above
    kit.pointer(cvs, {down: (x, y) => { const G = geo(cvs.W), S = G.sp; if (x < S.x || x > S.x + S.w || y < S.y || y > S.y + S.h) return;
      const px = (x - S.x) / S.w * CROP.w; let best = 0; BANDS.forEach((q, i) => { if (Math.abs(q.x - px) < Math.abs(BANDS[best].x - px)) best = i; });
      if (best !== sel) { sel = best; segBox.set(BANDS[sel].key); changed(); } }});
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
