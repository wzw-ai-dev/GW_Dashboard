// GW 103 · Topic 4 "Try it yourself": a heat calculator. Pick a Mach number and an altitude and see the stopped-air
// (stagnation) temperature at a blunt nose, what the air does at that temperature, and how the heating rate compares.
// Simplified textbook model: International Standard Atmosphere, ideal gas with gamma = 1.4, T0 = T (1 + 0.2 M^2);
// heating rate scaled as sqrt(density) x speed^3 (the usual stagnation-point rule of thumb). Air-chemistry thresholds
// after Anderson, Hypersonic and High-Temperature Gas Dynamics. Carried over from courses/hypersonics/heat.html.
// The page markup comes from _hyp_try3_html() in app.py.
function isa(hKm) {
  const g = 9.80665, R = 287.05, h = Math.max(0, Math.min(51, hKm)) * 1000;
  const layers = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
  let L = layers[0];
  for (const l of layers) if (h >= l[0]) L = l;
  const [h0, T0, lapse, p0] = L, dh = h - h0, T = T0 + lapse * dh;
  const p = lapse === 0 ? p0 * Math.exp(-g * dh / (R * T0)) : p0 * Math.pow(T / T0, -g / (lapse * R));
  return { T, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
}
const STEPS = [[500, 'Molecules vibrate'], [1700, 'Oxygen breaks apart'], [3700, 'Nitrogen breaks apart'], [9000, 'Air ionises: plasma']];
function glow(c) {   // temperature (deg C) to a glow colour: dull red, orange, yellow-white, blue-white
  const stops = [[20, [60, 70, 80]], [500, [140, 30, 20]], [1200, [230, 90, 30]], [2200, [255, 190, 80]], [3700, [255, 245, 220]], [9000, [200, 220, 255]]];
  if (c <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (c <= stops[i][0]) { const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], u = (c - t0) / (t1 - t0); return c0.map((v, k) => Math.round(v + u * (c1[k] - v))); }
  return stops[stops.length - 1][1];
}
const compare = (c) => c < 100 ? 'Warm' : c < 300 ? 'A hot kitchen oven' : c < 700 ? 'A pizza oven' : c < 1300 ? 'Molten lava' : c < 1500 ? 'Nearly melting steel' : c < 3400 ? 'Hotter than melting steel' : c < 5500 ? 'Hotter than melting tungsten' : "Hotter than the Sun's surface";
const fmt = (c) => `${Math.round(c).toLocaleString()} \u00b0C`;

function mount(root) {
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  const cv = root.querySelector('.hyp-heat'), W = 900, H = 330;
  const ref = (() => { const a = isa(25); return Math.sqrt(a.rho) * Math.pow(5 * a.a, 3); })();
  function update() {
    const M = +$('mach').value, h = +$('alt').value, at = isa(h), Tc = at.T - 273.15, T0c = at.T * (1 + 0.2 * M * M) - 273.15;
    out('mach').textContent = `Mach ${M.toFixed(1)}`; $('mach').setAttribute('aria-valuetext', `Mach ${M.toFixed(1)}`);
    out('alt').textContent = `${h} km`; $('alt').setAttribute('aria-valuetext', `${h} kilometres`);
    out('air').textContent = fmt(Tc); out('t0').textContent = fmt(T0c); out('like').textContent = compare(T0c);
    const st = STEPS.filter(([c]) => T0c > c); out('chem').textContent = st.length ? st[st.length - 1][1] : 'Ordinary air';
    const q = Math.sqrt(at.rho) * Math.pow(M * at.a, 3) / ref; out('q').textContent = q < 0.1 ? `${q.toFixed(3)}\u00d7` : q < 10 ? `${q.toFixed(2)}\u00d7` : `${Math.round(q)}\u00d7`;

    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    const [r, g, b] = glow(T0c), cx = 330, cy = 165;
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#78aaff'; ctx.lineWidth = 2;
    for (let y = 55; y < 300; y += 45) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(120, y); ctx.lineTo(110, y - 5); ctx.moveTo(120, y); ctx.lineTo(110, y + 5); ctx.stroke(); }
    const halo = ctx.createRadialGradient(cx + 40, cy, 40, cx + 40, cy, 200);
    halo.addColorStop(0, `rgba(${r},${g},${b},${Math.min(0.8, 0.15 + T0c / 3000)})`); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx + 40, cy, 200, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    if (M > 1) { ctx.strokeStyle = '#f06050'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx + 80, cy, 120 + 30 / M, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke(); }
    ctx.fillStyle = '#33424c'; ctx.beginPath(); ctx.arc(cx + 100, cy, 70, Math.PI / 2, Math.PI * 1.5); ctx.lineTo(W - 230, cy - 90); ctx.lineTo(W - 230, cy + 90); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgb(${r},${g},${b})`; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(cx + 100, cy, 70, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke();
    ctx.fillStyle = '#d9e2d6'; ctx.font = '700 22px Jost, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(`Mach ${M.toFixed(1)} \u00b7 ${h} km`, 24, 32);
    // thermometer, 0 to 10,000 deg C
    const tx = W - 110, top = 30, bot = 300, TM = 10000, Y = (c) => bot - Math.max(0, Math.min(c, TM)) / TM * (bot - top);
    ctx.fillStyle = '#151e25'; ctx.fillRect(tx - 13, top, 26, bot - top);
    ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(tx - 13, Y(T0c), 26, bot - Y(T0c));
    ctx.font = '600 12px Jost, sans-serif'; ctx.textAlign = 'right';
    STEPS.forEach(([c, l]) => { ctx.fillStyle = T0c > c ? '#e3b34a' : '#8e9c93'; ctx.fillRect(tx - 19, Y(c), 38, 1.5); ctx.fillText(l, tx - 24, Y(c) + 4); });
    ctx.textAlign = 'left'; ctx.fillStyle = '#d9e2d6'; ctx.font = '700 15px Jost, sans-serif'; ctx.fillText(fmt(T0c), tx + 20, Math.max(top + 12, Math.min(bot, Y(T0c) + 5)));
    if (T0c > TM) { ctx.fillStyle = '#e3b34a'; ctx.font = '600 12px Jost, sans-serif'; ctx.fillText('off the scale', tx + 20, top + 30); }
  }
  ['mach', 'alt'].forEach((k) => $(k).addEventListener('input', update));
  root.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { $('mach').value = b.dataset.m; $('alt').value = b.dataset.h; update(); }));
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-3"]').forEach(mount);
