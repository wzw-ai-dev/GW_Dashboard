// GW 103 · Topic 2 "Try it yourself": pick a type of hypersonic missile and slide it along its flight path to see when an
// engine is running and what is happening. Encyclopaedia-level public facts; the paths are sketches, not to scale.
// Markup from _hyp_try7_html() in app.py.
const AIR = 125;   // drawn height of the top of the air
// pts: [x, height] on a 0-1000 by 0-300 sketch; on: share of the path with an engine running; ph: [from share, text]
const T = [
  { col: '#78aaff', on: 0.17, pts: [[20, 0], [32, 60], [90, 165], [260, 265], [500, 290], [740, 265], [910, 165], [968, 60], [980, 0]],
    ph: [[0, 'The rocket pushes it up through the air.'], [0.17, 'The rocket has burned out. It coasts through space, like a thrown ball.'], [0.86, 'It falls back into the air, very fast and very hot.']],
    r: ['Only at the start', 'Mostly in space', 'Up to about 1,200 km, for the longest range', 'Up to more than Mach 20', 'Very little after the rocket stops', 'Minuteman III'] },
  { col: '#c9a0ff', on: 0.17, pts: [[60, 0], [72, 55], [130, 150], [280, 225], [480, 248], [680, 222], [820, 158], [865, 112], [862, 80], [912, 60], [910, 32], [945, 0]],
    ph: [[0, 'The rocket pushes it up, just like a ballistic missile.'], [0.17, 'It coasts above the air with no engine.'], [0.8, 'Back in the air, its fins or flaps can change its path.']],
    r: ['Only at the start', 'Mostly in space', 'Often a few hundred km', 'About Mach 8 for the example', 'Yes, near the end', 'Pershing II (1983, now retired)'] },
  { col: '#8fc46a', on: 0.24, pts: [[190, 26], [215, 24], [270, 55], [360, 130], [520, 180], [690, 140], [800, 62], [835, 0]],
    ph: [[0, 'An aircraft lets it go, and its rocket lights.'], [0.24, 'The rocket has burned out, and it coasts.'], [0.72, 'It comes back down. Some types can also change their path here.']],
    r: ['Only at the start', 'Starts at an aircraft, then arcs up', 'Tens of km or more', 'About Mach 10 claimed for the example', 'Some types can', 'Kinzhal'] },
  { col: '#f5d76a', on: 0.22, pts: [[20, 0], [36, 65], [95, 130], [185, 150], [270, 126], [345, 98], [420, 108], [500, 92], [600, 97], [700, 82], [800, 74], [900, 48], [965, 0]],
    ph: [[0, 'A rocket lifts it to the edge of space.'], [0.22, 'The rocket lets go. From here it has no engine.'], [0.34, 'It glides through the upper air on lift, and can turn left or right.'], [0.9, 'It comes down at the end of its glide.']],
    r: ['Only at the start', 'Upper part of the air', 'Roughly 40 to 100 km while gliding', 'Mach 5 to more than Mach 20', 'Yes, on the way', 'Avangard'] },
  { col: '#f06050', on: 0.94, pts: [[70, 0], [88, 24], [160, 50], [250, 53], [500, 53], [740, 53], [840, 45], [905, 0]],
    ph: [[0, 'A rocket booster brings it up to scramjet speed.'], [0.17, 'The scramjet runs, using oxygen from the air around it.'], [0.94, 'It comes down at the end of its flight.']],
    r: ['Most of the way', 'Inside the air, low and level', 'Roughly 20 to 30 km', 'About Mach 5 and up', 'Yes, on the way', 'X-51A (research flights, 2010 to 2013)'] },
];
const KEYS = ['eng', 'where', 'alt', 'v', 'turn', 'ex'];

// a smooth curve through the points, as evenly spaced samples
function curve(pts) {
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], raw = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 24; k++) {
    const u = k / 24, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    raw.push([0, 1].map((j) => { const h = 0.4; const m1 = h * (c[j] - a[j]), m2 = h * (d[j] - b[j]); return (2 * u ** 3 - 3 * u * u + 1) * b[j] + (u ** 3 - 2 * u * u + u) * m1 + (3 * u * u - 2 * u ** 3) * c[j] + (u ** 3 - u * u) * m2; }));
  }
  raw.push(pts[pts.length - 1]);
  const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const out = []; let j = 0;
  for (let i = 0; i <= 200; i++) { const s = L[L.length - 1] * i / 200; while (j < L.length - 2 && L[j + 1] < s) j++; const f = (s - L[j]) / (L[j + 1] - L[j] || 1); out.push([0, 1].map((k) => raw[j][k] + (raw[j + 1][k] - raw[j][k]) * f)); }
  return out;
}

function mount(root) {
  const out = (k) => root.querySelector(`[data-o="${k}"]`), cv = root.querySelector('.hyp-types'), cap = root.querySelector('.hyp-cap'), pos = root.querySelector('[data-k="pos"]'), W = 900, H = 330;
  const btns = [...root.querySelectorAll('[data-ty]')], paths = T.map((y) => curve(y.pts));
  const X = (x) => 20 + x * 0.86, Y = (h) => 305 - h * 0.93;
  let sel = 3;
  function line(ctx, p, a, b, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = a; i <= b; i++) ctx.lineTo(X(p[i][0]), Y(p[i][1])); ctx.stroke(); }
  function update() {
    const y = T[sel], p = paths[sel], n = Math.round(+pos.value * 2), u = n / 200;
    KEYS.forEach((k, i) => { out(k).textContent = y.r[i]; });
    const text = u >= 1 ? 'End of the flight.' : y.ph.reduce((a, c) => (u >= c[0] ? c : a))[1], burn = u < y.on;
    out('pos').textContent = u >= 1 ? 'end' : burn ? 'engine on' : 'no engine';
    if (cap.textContent !== text) cap.textContent = text;
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === sel)));

    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'), fs = cv.clientWidth < 520 ? 22 : 13; ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, Y(AIR), 0, Y(0)); g.addColorStop(0, 'rgba(91,157,255,.10)'); g.addColorStop(1, 'rgba(91,157,255,.42)');
    ctx.fillStyle = g; ctx.fillRect(0, Y(AIR), W, Y(0) - Y(AIR)); ctx.fillStyle = '#3f5f3a'; ctx.fillRect(0, Y(0), W, H - Y(0));
    ctx.font = `600 ${fs}px Jost, sans-serif`; ctx.textBaseline = 'middle'; ctx.fillStyle = '#9cc4ff'; ctx.textAlign = 'right';
    ctx.fillText('Space', W - 12, Y(AIR) - fs); ctx.fillText('Air', W - 12, Y(AIR) + fs);
    ctx.fillStyle = '#8e9c93'; ctx.textAlign = 'left'; ctx.fillText('Sketch, not to scale', 12, fs);
    ctx.lineJoin = ctx.lineCap = 'round';
    paths.forEach((q, i) => { if (i !== sel) { ctx.globalAlpha = 0.28; line(ctx, q, 0, 200, T[i].col, 2); } });
    ctx.globalAlpha = 1; const m = Math.round(y.on * 200);
    ctx.setLineDash([3, 8]); line(ctx, p, n, 200, y.col, 2.5); ctx.setLineDash([]);
    if (n > m) line(ctx, p, m, n, y.col, 5);
    if (n > 0) line(ctx, p, 0, Math.min(n, m), '#ff8a3a', 5);
    const [ax, ay] = p[Math.max(0, n - 2)], [bx, by] = p[Math.min(200, n + 2)];
    ctx.save(); ctx.translate(X(p[n][0]), Y(p[n][1])); ctx.rotate(Math.atan2(Y(by) - Y(ay), X(bx) - X(ax)));
    if (burn && n < 200) { ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-26, 0); ctx.lineTo(-9, 4); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b1014'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -8); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  btns.forEach((b) => b.addEventListener('click', () => { sel = +b.dataset.ty; update(); }));
  pos.addEventListener('input', update);
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-7"]').forEach(mount);
