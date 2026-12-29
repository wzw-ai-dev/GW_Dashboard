// GW 103 · Topic 4 "Try it yourself": nose shape against heating and drag. A sphere-cone (base radius 0.5 m, 10-degree
// cone) flies at a chosen Mach number and altitude. Textbook estimates only: standard atmosphere; Sutton-Graves
// stagnation-point heating q = 1.7415e-4 sqrt(rho / Rn) V^3; Billig's bow-shock stand-off for a sphere; Newtonian drag for a
// sphere-cone; and the surface temperature at which a skin with emissivity 0.85 would glow away all of that heat.
// The page markup comes from _hyp_try4_html() in app.py.
function isa(hKm) {
  const g = 9.80665, R = 287.05, h = Math.max(0, Math.min(51, hKm)) * 1000;
  const layers = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
  let L = layers[0];
  for (const l of layers) if (h >= l[0]) L = l;
  const [h0, T0, lapse, p0] = L, dh = h - h0, T = T0 + lapse * dh;
  const p = lapse === 0 ? p0 * Math.exp(-g * dh / (R * T0)) : p0 * Math.pow(T / T0, -g / (lapse * R));
  return { T, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
}
const RB = 0.5, TC = 10 * Math.PI / 180, SIG = 5.670e-8, EPS = 0.85;
const cdOf = (rn) => { const k = Math.min(1, rn / RB), s = Math.sin(TC); return (1 - s ** 4) * k * k + 2 * s * s * (1 - k * k * Math.cos(TC) ** 2); };
const rnOf = (v) => 0.005 * Math.pow(100, v / 100);   // slider 0..100 -> 0.5 cm .. 50 cm, on a log scale
function glow(c) {
  const stops = [[20, [70, 80, 90]], [500, [140, 30, 20]], [1200, [230, 90, 30]], [2200, [255, 190, 80]], [3500, [255, 245, 220]]];
  if (c <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (c <= stops[i][0]) { const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], u = (c - t0) / (t1 - t0); return c0.map((v, k) => Math.round(v + u * (c1[k] - v))); }
  return stops[stops.length - 1][1];
}

function mount(root) {
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  const cv = root.querySelector('.hyp-nose'), W = 900, H = 330;
  function update() {
    const rn = rnOf(+$('rn').value), M = +$('mach').value, h = +$('alt').value, at = isa(h), V = M * at.a;
    const q = 1.7415e-4 * Math.sqrt(at.rho / rn) * V ** 3, Tw = Math.pow(q / (EPS * SIG), 0.25) - 273.15;
    const D = rn * 0.143 * Math.exp(3.24 / (M * M)), Rc = rn * 1.143 * Math.exp(0.54 / Math.pow(M - 1, 1.2));
    const bc = Math.asin(Math.min(1, Math.sin(TC) * Math.sqrt(1.2 + 1 / (M * Math.sin(TC)) ** 2)));
    const cd = cdOf(rn), cd0 = cdOf(0);
    out('rn').textContent = rn < 0.1 ? `${(rn * 100).toFixed(1)} cm` : `${Math.round(rn * 100)} cm`; $('rn').setAttribute('aria-valuetext', out('rn').textContent);
    out('mach').textContent = `Mach ${M.toFixed(1)}`; $('mach').setAttribute('aria-valuetext', out('mach').textContent);
    out('alt').textContent = `${h} km`; $('alt').setAttribute('aria-valuetext', `${h} kilometres`);
    out('q').textContent = q >= 1e6 ? `${(q / 1e6).toFixed(q >= 1e7 ? 0 : 1)} MW per m\u00b2` : `${Math.round(q / 1e3)} kW per m\u00b2`;
    out('tw').textContent = `${Math.round(Tw).toLocaleString()} \u00b0C`;
    out('d').textContent = D < 0.01 ? `${(D * 1000).toFixed(1)} mm` : `${(D * 100).toFixed(1)} cm`;
    out('cd').textContent = `\u00d7${(cd / cd0).toFixed(2)}`;
    out('stop').textContent = `${Math.round((at.T * (1 + 0.2 * M * M) - 273.15)).toLocaleString()} \u00b0C`;

    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    const S = 220, nx = 300, ny = 175, X = (x) => nx + x * S, Y = (y) => ny - y * S;   // 1 m = 220 px
    ctx.strokeStyle = '#78aaff'; ctx.lineWidth = 2;
    for (let y = 40; y < 320; y += 46) { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(100, y); ctx.lineTo(90, y - 5); ctx.moveTo(100, y); ctx.lineTo(90, y + 5); ctx.stroke(); }
    // bow shock
    ctx.strokeStyle = '#f06050'; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = -60; i <= 60; i++) { const y = i / 60 * 0.8, x = -D + Rc / Math.tan(bc) ** 2 * (Math.sqrt(1 + y * y * Math.tan(bc) ** 2 / (Rc * Rc)) - 1); i === -60 ? ctx.moveTo(X(x), Y(y)) : ctx.lineTo(X(x), Y(y)); }
    ctx.stroke();
    // sphere-cone body with a glowing nose cap
    const a1 = Math.PI / 2 - TC, tx = rn - rn * Math.cos(a1), ty = rn * Math.sin(a1), bx = tx + (RB - ty) / Math.tan(TC);
    const [r, g, b] = glow(Tw), halo = ctx.createRadialGradient(X(rn * 0.3), ny, 4, X(rn * 0.3), ny, 40 + rn * S);
    halo.addColorStop(0, `rgba(${r},${g},${b},0.7)`); halo.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = halo; ctx.fillRect(X(-0.5), 0, 260 + rn * S, H);
    ctx.fillStyle = '#5d6c76'; ctx.beginPath(); ctx.moveTo(X(bx), Y(RB));
    ctx.lineTo(X(tx), Y(ty)); ctx.arc(X(rn), ny, rn * S, Math.PI + a1, Math.PI - a1, true); ctx.lineTo(X(bx), Y(-RB)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgb(${r},${g},${b})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(X(rn), ny, rn * S, Math.PI - Math.min(a1, 0.7), Math.PI + Math.min(a1, 0.7)); ctx.stroke();
    ctx.fillStyle = '#d9e2d6'; ctx.font = '700 20px Jost, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(`Mach ${M.toFixed(1)} \u00b7 ${h} km \u00b7 nose radius ${out('rn').textContent}`, 20, 26);
    ctx.font = '600 13px Jost, sans-serif'; ctx.fillStyle = '#8e9c93'; ctx.fillText('Same 1 m wide body; only the nose changes. Drawn to scale.', 20, 48);
  }
  ['rn', 'mach', 'alt'].forEach((k) => $(k).addEventListener('input', update));
  root.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { $('rn').value = b.dataset.r; update(); }));
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-4"]').forEach(mount);
