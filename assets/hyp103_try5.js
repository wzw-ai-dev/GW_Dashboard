// GW 103 · Topic 5 "Try it yourself": an engine chooser. Pick a flight Mach number and altitude and see which engine types
// can work there, how hot the air is when it reaches the burner of a ramjet (slowed to about Mach 0.3) or a scramjet
// (slowed to about a third of the flight Mach number), and how long the air spends in a 1 m long burner.
// Simplified textbook model: International Standard Atmosphere, ideal gas with gamma = 1.4, no losses. Typical speed
// ranges from public textbooks; the scramjet range above Mach 10 has not been flown. Markup from _hyp_try5_html() in app.py.
function isa(hKm) {
  const g = 9.80665, R = 287.05, h = Math.max(0, Math.min(51, hKm)) * 1000;
  const layers = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
  let L = layers[0];
  for (const l of layers) if (h >= l[0]) L = l;
  const [h0, T0, lapse, p0] = L, dh = h - h0, T = T0 + lapse * dh;
  const p = lapse === 0 ? p0 * Math.exp(-g * dh / (R * T0)) : p0 * Math.pow(T / T0, -g / (lapse * R));
  return { T, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
}
const ENG = [['Jet engine', 0, 3, '#78aaff', 3], ['Ramjet', 2, 5, '#e3b34a', 5], ['Scramjet', 5, 15, '#f06050', 10], ['Rocket', 0, 25, '#cbbd92', 25]];
const LIMIT = 2500;   // deg C: roughly where heating the air further by burning fuel adds little (molecules start breaking apart)

function mount(root) {
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  const cv = root.querySelector('.hyp-eng'), W = 900, H = 330;
  function update() {
    const M = +$('mach').value, h = +$('alt').value, at = isa(h), T0 = at.T * (1 + 0.2 * M * M);
    const Tram = T0 / (1 + 0.2 * 0.09) - 273.15, Ms = Math.max(1.2, M / 3), Tscr = T0 / (1 + 0.2 * Ms * Ms) - 273.15;
    const Vs = Ms * Math.sqrt(1.4 * 287.05 * (Tscr + 273.15)), ms = 1000 / Vs;
    out('mach').textContent = `Mach ${M.toFixed(1)}`; $('mach').setAttribute('aria-valuetext', out('mach').textContent);
    out('alt').textContent = `${h} km`; $('alt').setAttribute('aria-valuetext', `${h} kilometres`);
    const works = ENG.filter(([, a, b]) => M >= a && M <= b).map(([n]) => n);
    out('works').textContent = works.join(', ');
    out('tram').textContent = M < 1.5 ? 'Too slow to ram air in' : `${Math.round(Tram).toLocaleString()} \u00b0C${Tram > LIMIT ? ' \u00b7 too hot' : ''}`;
    out('tscr').textContent = M < 4 ? 'Too slow for a scramjet' : `${Math.round(Tscr).toLocaleString()} \u00b0C`;
    out('vs').textContent = M < 4 ? '\u2014' : `${Math.round(Vs).toLocaleString()} m/s`;
    out('ms').textContent = M < 4 ? '\u2014' : `${ms.toFixed(2)} thousandths of a second`;

    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    const x0 = 160, x1 = W - 30, X = (m) => x0 + m / 25 * (x1 - x0);
    ctx.textBaseline = 'middle'; ctx.font = '600 12px Jost, sans-serif';
    [0, 5, 10, 15, 20, 25].forEach((m) => { ctx.fillStyle = '#26323a'; ctx.fillRect(X(m), 20, 1, 196); ctx.fillStyle = '#8e9c93'; ctx.textAlign = 'center'; ctx.fillText(`M${m}`, X(m), 228); });
    ENG.forEach(([n, a, b, col, proven], i) => {
      const y = 44 + i * 46, on = M >= a && M <= b;
      ctx.globalAlpha = on ? 1 : 0.35; ctx.textAlign = 'right'; ctx.fillStyle = '#d9e2d6'; ctx.font = '700 16px Jost, sans-serif'; ctx.fillText(n, x0 - 14, y);
      ctx.fillStyle = col; ctx.fillRect(X(a), y - 13, X(Math.min(b, proven)) - X(a), 26);
      if (proven < b) { ctx.setLineDash([7, 5]); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(X(proven), y - 13, X(b) - X(proven), 26); ctx.setLineDash([]); }
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.fillRect(X(M) - 1.5, 14, 3, 206);
    ctx.beginPath(); ctx.moveTo(X(M), 14); ctx.lineTo(X(M) - 7, 4); ctx.lineTo(X(M) + 7, 4); ctx.closePath(); ctx.fill();
    // burner-entry temperatures
    const by = 262, bx0 = 160, bx1 = W - 30, TM = 6000, BX = (c) => bx0 + Math.max(0, Math.min(1, c / TM)) * (bx1 - bx0);
    ctx.textAlign = 'right'; ctx.font = '600 13px Jost, sans-serif'; ctx.fillStyle = '#cbbd92'; ctx.fillText('Air entering', bx0 - 14, by + 8);
    ctx.fillText('the burner', bx0 - 14, by + 26);
    [['Ramjet', M >= 1.5 ? Tram : null, '#e3b34a', by], ['Scramjet', M >= 4 ? Tscr : null, '#f06050', by + 32]].forEach(([n, c, col, y]) => {
      ctx.fillStyle = '#1b252c'; ctx.fillRect(bx0, y, bx1 - bx0, 18);
      if (c !== null) { ctx.fillStyle = col; ctx.fillRect(bx0, y, BX(c) - bx0, 18); }
      ctx.textAlign = 'left'; ctx.fillStyle = '#0b1014'; ctx.font = '700 12px Jost, sans-serif'; ctx.fillText(n, bx0 + 6, y + 10);
    });
    ctx.strokeStyle = '#d9e2d6'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(BX(LIMIT), by - 6); ctx.lineTo(BX(LIMIT), by + 56); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#d9e2d6'; ctx.textAlign = 'left'; ctx.font = '600 12px Jost, sans-serif'; ctx.fillText('About here, burning fuel adds little', BX(LIMIT) + 6, by - 8);
  }
  ['mach', 'alt'].forEach((k) => $(k).addEventListener('input', update));
  root.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { $('mach').value = b.dataset.m; update(); }));
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-5"]').forEach(mount);
