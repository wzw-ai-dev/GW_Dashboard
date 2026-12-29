// GW 103 · Topic 6 "Try it yourself": a lift calculator. Choose an altitude, how steeply the flat underside is tilted, and
// how heavy the vehicle is for its wing area, and see the speed needed to hold it up. Simplified textbook model:
// International Standard Atmosphere; Newtonian flat-plate lift CL = 2 sin^2(a) cos(a) and drag CD = 2 sin^3(a) + 0.01 for
// skin friction, which is only meaningful at high speed. Markup from _hyp_try6_html() in app.py.
function isa(hKm) {
  const g = 9.80665, R = 287.05, h = Math.max(0, Math.min(51, hKm)) * 1000;
  const layers = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
  let L = layers[0];
  for (const l of layers) if (h >= l[0]) L = l;
  const [h0, T0, lapse, p0] = L, dh = h - h0, T = T0 + lapse * dh;
  const p = lapse === 0 ? p0 * Math.exp(-g * dh / (R * T0)) : p0 * Math.pow(T / T0, -g / (lapse * R));
  return { T, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
}
const D = Math.PI / 180;
const coef = (a) => ({ cl: 2 * Math.sin(a) ** 2 * Math.cos(a), cd: 2 * Math.sin(a) ** 3 + 0.01 });

function mount(root) {
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  const cv = root.querySelector('.hyp-lift'), W = 900, H = 330;
  function need(hKm, a, ws) { const at = isa(hKm), { cl } = coef(a), V = Math.sqrt(2 * ws * 9.81 / (at.rho * cl)); return { V, M: V / at.a, at }; }
  function update() {
    const h = +$('alt').value, a = +$('aoa').value * D, ws = +$('ws').value, { cl, cd } = coef(a), { V, M, at } = need(h, a, ws);
    out('alt').textContent = `${h} km`; $('alt').setAttribute('aria-valuetext', `${h} kilometres`);
    out('aoa').textContent = `${$('aoa').value}\u00b0`; $('aoa').setAttribute('aria-valuetext', `${$('aoa').value} degrees`);
    out('ws').textContent = `${ws} kg per m\u00b2`; $('ws').setAttribute('aria-valuetext', out('ws').textContent);
    const pct = at.rho / 1.225 * 100;
    out('rho').textContent = pct >= 10 ? `${Math.round(pct)}%` : pct >= 1 ? `${pct.toFixed(1)}%` : `${pct.toFixed(2)}%`;
    out('cl').textContent = cl.toFixed(3);
    out('v').textContent = `${Math.round(V).toLocaleString()} m/s`;
    out('m').textContent = M < 2 ? `Mach ${M.toFixed(1)} \u00b7 too slow for this model` : `Mach ${M.toFixed(1)}`;
    out('ld').textContent = (cl / cd).toFixed(1);

    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    // chart: speed needed (Mach) against altitude, for this tilt and loading
    const x0 = 70, x1 = 560, y0 = 290, y1 = 30, MM = 30, X = (km) => x0 + km / 50 * (x1 - x0), Y = (m) => y0 - Math.min(m, MM) / MM * (y0 - y1);
    ctx.strokeStyle = '#34434b'; ctx.lineWidth = 1; ctx.font = '600 12px Jost, sans-serif'; ctx.fillStyle = '#8e9c93'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let km = 0; km <= 50; km += 10) { ctx.beginPath(); ctx.moveTo(X(km), y0); ctx.lineTo(X(km), y1); ctx.stroke(); ctx.fillText(`${km} km`, X(km), y0 + 16); }
    ctx.textAlign = 'right'; for (let m = 0; m <= 30; m += 5) { ctx.beginPath(); ctx.moveTo(x0, Y(m)); ctx.lineTo(x1, Y(m)); ctx.stroke(); ctx.fillText(`M${m}`, x0 - 8, Y(m)); }
    ctx.fillStyle = 'rgba(227,179,74,.1)'; ctx.fillRect(x0, Y(MM), x1 - x0, Y(5) - Y(MM)); ctx.fillStyle = '#e3b34a'; ctx.textAlign = 'left'; ctx.fillText('Hypersonic', x0 + 8, Y(5) - 10);
    ctx.strokeStyle = '#f06050'; ctx.lineWidth = 3; ctx.beginPath();
    for (let km = 0; km <= 50; km += 0.5) { const m = need(km, a, ws).M; km === 0 ? ctx.moveTo(X(km), Y(m)) : ctx.lineTo(X(km), Y(m)); }
    ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(h), Y(M), 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9e2d6'; ctx.font = '700 14px Jost, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(M > MM ? `Mach ${M.toFixed(0)} (off the chart)` : `Mach ${M.toFixed(1)}`, Math.min(X(h) + 12, x1 - 120), Math.max(Y(M) - 14, 40));
    ctx.fillStyle = '#d9e2d6'; ctx.font = '700 15px Jost, sans-serif'; ctx.fillText('Speed needed to stay up', x0, 14);
    // the tilted plate with air hitting its underside
    const cx = 740, cy = 175, L = 130, ex = Math.cos(a) * L / 2, ey = Math.sin(a) * L / 2;
    ctx.strokeStyle = '#78aaff'; ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const yy = cy - ey + 4 + (k + 0.5) / 6 * 2 * ey, hit = cx + (cy - yy) / Math.tan(a), off = 4 + k * 3;
      ctx.strokeStyle = '#78aaff'; ctx.beginPath(); ctx.moveTo(W - 10, yy); ctx.lineTo(hit, yy); ctx.stroke();
      ctx.strokeStyle = '#ff8a3a'; ctx.beginPath(); ctx.moveTo(hit, yy);
      ctx.lineTo(cx - ex + off * Math.sin(a), cy + ey + off * Math.cos(a)); ctx.lineTo(cx - ex - 40 * Math.cos(a) + off * Math.sin(a), cy + ey + 40 * Math.sin(a) + off * Math.cos(a)); ctx.stroke();
    }
    ctx.strokeStyle = '#78aaff';
    for (let k = 0; k < 3; k++) { const yy = cy - ey - 22 - k * 16; ctx.beginPath(); ctx.moveTo(W - 10, yy); ctx.lineTo(cx - ex - 40, yy); ctx.stroke(); }
    ctx.strokeStyle = '#d9e2d6'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx - ex, cy + ey); ctx.lineTo(cx + ex, cy - ey); ctx.stroke();
    ctx.strokeStyle = '#8fc46a'; ctx.lineWidth = 3; const lf = Math.min(70, 600 * cl);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 20 - lf); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 7, cy - 12 - lf); ctx.lineTo(cx, cy - 22 - lf); ctx.lineTo(cx + 7, cy - 12 - lf); ctx.stroke();
    ctx.fillStyle = '#8fc46a'; ctx.font = '600 13px Jost, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('lift', cx, cy - 34 - lf);
    ctx.fillStyle = '#8e9c93'; ctx.fillText('air arrives from the right', cx, H - 22);
  }
  ['alt', 'aoa', 'ws'].forEach((k) => $(k).addEventListener('input', update));
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-6"]').forEach(mount);
