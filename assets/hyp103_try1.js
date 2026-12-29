// GW 103 · Topic 1 "Try it yourself": pick a Mach number and an altitude, see the Mach cone and the speed band, then race
// an airliner and Concorde over a real route. Simplified textbook model: International Standard Atmosphere, gamma = 1.4,
// cruise at constant Mach. Carried over from the earlier course pages (courses/hypersonics/what.html and speed.html).
// The page markup comes from _hyp_try1_html() in app.py.

// International Standard Atmosphere, 0–51 km: temperature (K), density (kg/m3), speed of sound (m/s)
function isa(hKm) {
  const g = 9.80665, R = 287.05, h = Math.max(0, Math.min(51, hKm)) * 1000;
  const layers = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
  let L = layers[0];
  for (const l of layers) if (h >= l[0]) L = l;
  const [h0, T0, lapse, p0] = L, dh = h - h0, T = T0 + lapse * dh;
  const p = lapse === 0 ? p0 * Math.exp(-g * dh / (R * T0)) : p0 * Math.pow(T / T0, -g / (lapse * R));
  return { T, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
}
const regime = (M) => M < 0.8 ? 'Subsonic' : M < 1.2 ? 'Transonic' : M < 5 ? 'Supersonic' : M < 10 ? 'Hypersonic' : M < 25 ? 'High hypersonic' : 'Re-entry speeds';
const BANDS = [[0.3, 0.8, '#78aaff', 'Subsonic'], [0.8, 1.2, '#9cb8e8', 'Transonic'], [1.2, 5, '#6f9be0', 'Supersonic'], [5, 10, '#e3b34a', 'Hypersonic'], [10, 25, '#e0763c', 'High hypersonic'], [25, 40, '#c0392b', 'Re-entry']];
const fmtT = (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${m} min` : `${m} min`; };

function mount(root) {
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  const cone = root.querySelector('.hyp-cone'), race = root.querySelector('.hyp-race');
  const cx = cone.getContext('2d'), rx = race.getContext('2d');
  const W = 900, CHT = 330, RHT = 250;
  let raf = 0;
  function fit(cv, h) {   // sharp drawing on any screen: the canvas is drawn at 900 wide, scaled to its real size
    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, cv.clientWidth) * pr;
    if (cv.width !== Math.round(w)) { cv.width = Math.round(w); cv.height = Math.round(w * h / W); }
    const c = cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); return c;
  }

  function drawCone() {
    const M = +$('mach').value, h = +$('alt').value, at = isa(h), mu = M > 1 ? Math.asin(1 / M) : null, ctx = fit(cone, CHT);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, CHT);
    const nx = 640, ny = 120;
    if (mu) {   // disturbances can only be felt inside the Mach cone
      const L = 600, tn = Math.tan(mu);
      const g = ctx.createLinearGradient(nx - L, 0, nx, 0); g.addColorStop(0, 'rgba(240,96,80,0.02)'); g.addColorStop(1, 'rgba(240,96,80,0.25)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - L, ny - L * tn); ctx.lineTo(nx - L, ny + L * tn); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f06050'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(nx - L, ny - L * tn); ctx.lineTo(nx, ny); ctx.lineTo(nx - L, ny + L * tn); ctx.stroke();
    } else {    // below Mach 1 the waves run ahead in circles
      ctx.strokeStyle = 'rgba(120,170,255,0.5)'; ctx.lineWidth = 1.5;
      for (let k = 1; k <= 5; k++) { ctx.beginPath(); ctx.arc(nx - k * 40 * M, ny, k * 40, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.fillStyle = '#cbbd92'; ctx.beginPath(); ctx.moveTo(nx + 40, ny); ctx.lineTo(nx - 60, ny - 9); ctx.lineTo(nx - 60, ny + 9); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#d9e2d6'; ctx.font = '700 30px Jost, sans-serif'; ctx.fillText(regime(M), 24, 46);
    ctx.font = '600 14px Jost, sans-serif'; ctx.fillStyle = '#8e9c93'; ctx.fillText(mu ? 'Mach cone: the faster you go, the narrower it gets' : 'Below Mach 1, the waves run ahead of you', 24, 70);
    const x0 = 30, x1 = W - 30, lo = Math.log10(0.3), hi = Math.log10(40), X = (m) => x0 + (Math.log10(m) - lo) / (hi - lo) * (x1 - x0), y = 262;
    BANDS.forEach(([a, b, c, l]) => { ctx.fillStyle = c; ctx.fillRect(X(a), y, X(b) - X(a), 22); ctx.fillStyle = '#0b1014'; ctx.font = '600 11px Jost, sans-serif'; ctx.textAlign = 'center'; if (X(b) - X(a) > 60) ctx.fillText(l, (X(a) + X(b)) / 2, y + 15); });
    const mx = X(Math.min(39.9, Math.max(0.3, M)));
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(mx, y - 4); ctx.lineTo(mx - 8, y - 18); ctx.lineTo(mx + 8, y - 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8e9c93'; ctx.font = '600 12px Jost, sans-serif'; ctx.textAlign = 'center';
    [0.5, 1, 2, 5, 10, 20, 30].forEach((m) => ctx.fillText('M' + m, X(m), y + 40)); ctx.textAlign = 'left';
    return { M, at, mu };
  }

  function racers() {
    const d = +$('route').value * 1000, M = +$('mach').value, h = +$('alt').value, a1 = isa(11), a2 = isa(17), a3 = isa(h);
    return { d, list: [
      { name: 'Airliner \u00b7 Mach 0.85', V: 0.85 * a1.a, col: '#cbbd92' },
      { name: 'Concorde \u00b7 Mach 2', V: 2 * a2.a, col: '#e3b34a' },
      { name: `You \u00b7 Mach ${M.toFixed(1)}`, V: M * a3.a, col: '#f06050' },
    ] };
  }
  function drawRace(fr, elapsed) {
    const ctx = fit(race, RHT), { list, d } = racers();
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, RHT); ctx.font = '600 14px Jost, sans-serif';
    list.forEach((r, i) => {
      const y = 70 + i * 62, x0 = 30, x1 = W - 40;
      ctx.strokeStyle = '#34434b'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'left'; ctx.fillStyle = '#8e9c93'; ctx.fillText(r.name, x0, y - 14);
      ctx.fillStyle = r.col; ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * fr[i], y, 9, 0, Math.PI * 2); ctx.fill();
      if (fr[i] >= 1) { ctx.textAlign = 'right'; ctx.fillText('\u2713 ' + fmtT(d / r.V), x1, y - 14); }
    });
    ctx.textAlign = 'right'; ctx.fillStyle = '#e3b34a'; ctx.fillText('Flight clock ' + fmtT(elapsed), W - 40, 28); ctx.textAlign = 'left';
  }
  function update() {
    cancelAnimationFrame(raf);
    const { M, at, mu } = drawCone(), h = +$('alt').value;
    const set = (k, txt) => { out(k).textContent = txt; const el = $(k); if (el && el.type === 'range') el.setAttribute('aria-valuetext', txt); };
    set('mach', `Mach ${M.toFixed(1)}`); set('alt', `${h} km`);
    out('reg').textContent = regime(M);
    out('v').textContent = `${Math.round(M * at.a * 3.6).toLocaleString()} km/h`;
    out('a').textContent = `${Math.round(at.a)} m/s`;
    out('mu').textContent = mu ? `${(mu * 180 / Math.PI).toFixed(1)}\u00b0` : 'No cone below Mach 1';
    out('min').textContent = `${Math.round(M * at.a * 60 / 1000).toLocaleString()} km`;
    const { d, list } = racers(), [airl, , you] = list;
    out('time').textContent = fmtT(d / you.V);
    const saved = d / airl.V - d / you.V;
    out('saved').textContent = saved > 0 ? fmtT(saved) : 'Slower than the airliner';
    drawRace([0, 0, 0], 0);
  }
  function go() {
    cancelAnimationFrame(raf);
    const { d, list } = racers(), slowest = Math.max(...list.map((r) => d / r.V)), t0 = performance.now();
    const step = (now) => {   // the slowest racer finishes in 10 real seconds
      const flight = (now - t0) / 10000 * slowest, fr = list.map((r) => Math.min(1, flight / (d / r.V)));
      drawRace(fr, Math.min(flight, slowest)); if (Math.min(...fr) < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  ['mach', 'alt', 'route'].forEach((k) => $(k).addEventListener('input', update));
  $('go').addEventListener('click', go);
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-1"]').forEach(mount);
