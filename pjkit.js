/* pjkit.js: small helpers for the interactive figures on project pages (/projects/<slug>/).
   A figure is an ES module in the page's assets folder that exports default function mount(root, kit, ctx).
   root is an empty <div class="ix-body">; kit is this module; ctx.asset(name) gives the URL of a file next to the module.
   The figure sits on a dark panel (the "slide" colours). Everything here is optional; a module may use plain DOM instead. */

export const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const outCubic = x => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };
export const seg = (t, a, d) => clamp((t - a) / d);

/* colours of the dark panel and of the six research areas, read from the site's CSS variables */
export function palette(node = document.body) {
  const cs = getComputedStyle(node), v = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
  return {
    slide: v('--slide', '#070B14'), slide2: v('--slide-2', '#0D1424'), slide3: v('--slide-3', '#141D33'), line: v('--slide-line', '#222F4B'),
    ink: v('--slide-ink', '#E9EEF8'), mute: v('--slide-mute', '#93A1BD'), dim: '#5B6A88', ac: v('--ac', '#93A1BD'),
    brain: '#4C8DFF', llm: '#A184FF', cv: '#FF6477', bio: '#F277C8', env: '#37D39A', theory: '#40CFE6', lit: '#FFB547',
    display: '"Bricolage", ui-sans-serif, -apple-system, "PingFang SC", sans-serif', text: '"Newsreader", "Songti SC", Georgia, serif',
  };
}
export function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
export function mix(a, b, u) {
  const p = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }, A = p(a), B = p(b);
  return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * u)).join(',')})`;
}

/* DOM */
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

/* A canvas in logical units: width W, height W / aspect, sharp on any screen, redrawn when its box changes size.
   draw(c, W, H) is called by redraw(). Returns {cv, c, W, H, redraw, toLocal(evt) -> [x, y] in logical units}. */
export function canvas(host, { aspect = 4 / 3, W = 1000, draw, label } = {}) {
  const cv = el('canvas', { class: 'ix-canvas', role: 'img', 'aria-label': label || '' }); host.append(cv);
  const c = cv.getContext('2d'), H = Math.round(W / aspect);
  cv.style.aspectRatio = `${W} / ${H}`;
  let k = 1;
  function fit() {
    const w = cv.clientWidth || 600, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr * H / W); k = cv.width / W; redraw();
  }
  function redraw() { c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); if (draw) draw(c, W, H); }
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(cv); else window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
  fit();
  const toLocal = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  return { cv, c, W, H, redraw, toLocal, setDraw(fn) { draw = fn; redraw(); } };
}

/* Pointer on a canvas, in logical units. handlers: move(x, y, e), leave(), down(x, y, e), up(x, y, e) */
export function pointer(cvs, h) {
  const p = e => cvs.toLocal(e);
  if (h.move) cvs.cv.addEventListener('pointermove', e => h.move(...p(e), e));
  if (h.leave) cvs.cv.addEventListener('pointerleave', () => h.leave());
  if (h.down) cvs.cv.addEventListener('pointerdown', e => { cvs.cv.setPointerCapture && cvs.cv.setPointerCapture(e.pointerId); h.down(...p(e), e); });
  if (h.up) cvs.cv.addEventListener('pointerup', e => h.up(...p(e), e));
}

/* Animation clock that runs only while host is on screen. fn(t, dt) with t in seconds. With reduced motion it does not start
   unless force is true; call api.once() to draw a single frame instead. Returns {start, stop, once, running}. */
export function ticker(host, fn, { force = false } = {}) {
  let raf = 0, t0 = 0, last = 0, acc = 0, vis = false, want = false;
  const step = now => { if (!t0) { t0 = now; last = now; } const dt = (now - last) / 1000; last = now; acc += dt; fn(acc, dt); raf = requestAnimationFrame(step); };
  const run = () => { if (!raf && vis && want) { t0 = 0; raf = requestAnimationFrame(step); } };
  const halt = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; vis ? run() : halt(); }, { threshold: 0.1 }).observe(host); else vis = true;
  const api = { start() { if (reduce && !force) { fn(acc, 0); return; } want = true; run(); }, stop() { want = false; halt(); }, once() { fn(acc, 0); }, get running() { return !!raf; }, get t() { return acc; }, set t(v) { acc = v; } };
  return api;
}

/* canvas text and shapes, same conventions as the animations */
export function text(c, s, x, y, { size = 20, weight = 500, font = 'display', color = '#E9EEF8', align = 'left', base = 'alphabetic', alpha = 1, italic = false, stretch } = {}) {
  const P = palette.cache || (palette.cache = palette());
  c.save(); c.globalAlpha *= alpha; c.fillStyle = color; c.textAlign = align; c.textBaseline = base;
  c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font === 'text' ? P.text : P.display}`;
  if (stretch && 'fontStretch' in c) c.fontStretch = stretch;
  c.fillText(s, x, y); c.restore();
}
export function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* Controls. Each returns an element to append to a row made with controls(). */
export function controls(...kids) { return el('div', { class: 'ix-controls' }, ...kids); }
/* One choice out of a few. options: [label, ...] or [[value, label], ...]. onChange(value, index). */
export function segmented(options, onChange, { value, label } = {}) {
  const opts = options.map(o => Array.isArray(o) ? o : [o, o]);
  let cur = Math.max(0, opts.findIndex(o => o[0] === value));
  const box = el('div', { class: 'ix-seg', role: 'radiogroup', 'aria-label': label || '' });
  const btns = opts.map(([v, l], i) => el('button', { type: 'button', role: 'radio', 'aria-checked': i === cur ? 'true' : 'false', tabindex: i === cur ? '0' : '-1', text: l,
    onclick: () => set(i, true), onkeydown: e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); set((cur + d + opts.length) % opts.length, true); btns[cur].focus(); } } }));
  function set(i, fire) { cur = i; btns.forEach((b, j) => { b.setAttribute('aria-checked', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; }); if (fire && onChange) onChange(opts[i][0], i); }
  box.append(...btns); box.set = v => set(Math.max(0, opts.findIndex(o => o[0] === v)), false);
  return label ? el('label', { class: 'ix-field' }, el('span', { class: 'ix-lab', text: label }), box) : box;
}
/* A number on a line. onInput(value). format(value) -> text shown beside it. */
export function slider({ min = 0, max = 1, step = 0.01, value = 0, label = '', format = v => String(v), onInput } = {}) {
  const out = el('output', { class: 'ix-out', text: format(value) });
  const inp = el('input', { type: 'range', min, max, step, value, 'aria-label': label, oninput: () => { const v = parseFloat(inp.value); out.textContent = format(v); if (onInput) onInput(v); } });
  const f = el('label', { class: 'ix-field ix-range' }, el('span', { class: 'ix-lab', text: label }), inp, out);
  f.input = inp; f.set = v => { inp.value = v; out.textContent = format(v); };
  return f;
}
/* On or off. onChange(checked). */
export function toggle(label, checked, onChange) {
  const b = el('button', { type: 'button', class: 'ix-toggle', role: 'switch', 'aria-checked': checked ? 'true' : 'false', text: label,
    onclick: () => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on ? 'true' : 'false'); if (onChange) onChange(on); } });
  b.set = on => b.setAttribute('aria-checked', on ? 'true' : 'false');
  return b;
}
export function button(label, onClick) { return el('button', { type: 'button', class: 'ix-btn', text: label, onclick: onClick }); }
/* A line of text that screen readers announce when it changes: say in words what the figure shows now. */
export function readout(textNow = '') { return el('p', { class: 'ix-read', 'aria-live': 'polite', text: textNow }); }
/* legend([[colour, label], ...]) */
export function legend(items) { return el('ul', { class: 'ix-legend' }, items.map(([col, lab]) => el('li', {}, el('i', { style: { background: col } }), lab))); }

/* loading */
export function image(url) { return new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + url)); i.src = url; }); }
export function json(url) { return fetch(url).then(r => { if (!r.ok) throw new Error('fetch ' + url); return r.json(); }); }
