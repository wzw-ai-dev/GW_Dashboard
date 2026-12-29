// GW 103 · Topic 7 "Try it yourself": a milestone explorer. Pick a flight (a button, or a dot on the chart) to see its
// year, peak speed, and how that speed compares with everyday travel. Approximate, rounded public figures from NASA and
// other open sources. Markup from _hyp_try7_html() in app.py.
const EV = [
  [1947, 'Bell X-1', 0.31, 'Mach 1.06', 'First piloted aircraft to fly faster than sound.'],
  [1961, 'Vostok 1', 7.8, 'about 28,000 km/h', 'Yuri Gagarin, the first human in orbit. His return through the air was the first crewed hypersonic flight.'],
  [1967, 'X-15', 2.02, 'Mach 6.7', 'Still the speed record for a crewed, powered aircraft. Its skin was scorched by the heat.'],
  [1969, 'Apollo 10', 11.08, 'about 39,900 km/h', 'The fastest humans ever, on the way home from the Moon.'],
  [1981, 'Space Shuttle', 7.8, 'about Mach 25', 'The first winged spacecraft to glide home from orbit, protected by heat-shield tiles.'],
  [2004, 'X-43A', 3.1, 'Mach 9.6', 'Uncrewed research aircraft. Its scramjet burned for about 10 seconds.'],
  [2006, 'Stardust capsule', 12.9, 'about 46,000 km/h', 'Brought comet dust home, faster than any spacecraft before it.'],
  [2013, 'X-51A', 1.5, 'about Mach 5.1', 'Uncrewed research aircraft. Its scramjet burned for about three and a half minutes.'],
];
const GROUP = [0, 1, 0, 1, 1, 2, 1, 2], COL = ['#78aaff', '#8fc46a', '#f06050'];
const AIRLINER = 0.25, TRIP = 17000;   // km/s cruising airliner; London to Sydney, about 17,000 km

function mount(root) {
  const out = (k) => root.querySelector(`[data-o="${k}"]`), cv = root.querySelector('.hyp-hist'), cap = root.querySelector('.hyp-cap'), W = 900, H = 330;
  const btns = [...root.querySelectorAll('[data-ev]')];
  const x0 = 80, x1 = 860, y0 = 285, y1 = 30, lo = Math.log10(0.2), hi = Math.log10(15);
  const X = (yr) => x0 + (yr - 1940) / (2020 - 1940) * (x1 - x0), Y = (v) => y0 - (Math.log10(v) - lo) / (hi - lo) * (y0 - y1);
  let sel = 2;
  function fmtTime(h) { if (h >= 1) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${hh} h ${mm} min`; } return `${Math.round(h * 60)} min`; }
  function update() {
    const [yr, name, v, lab, txt] = EV[sel];
    out('yr').textContent = yr; out('n').textContent = name; out('v').textContent = lab;
    out('ks').textContent = `${v.toFixed(v < 1 ? 2 : 1)} km/s`;
    out('x').textContent = `${Math.round(v / AIRLINER)}\u00d7 faster`;
    out('trip').textContent = fmtTime(TRIP / v / 3600);
    cap.textContent = txt;
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === sel)));

    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(227,179,74,.12)'; ctx.fillRect(x0, y1, x1 - x0, Y(1.5) - y1);
    ctx.font = '600 12px Jost, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e3b34a'; ctx.textAlign = 'left'; ctx.fillText('Hypersonic (about Mach 5 and up)', x0 + 8, Y(1.5) - 10);
    ctx.strokeStyle = '#26323a'; ctx.lineWidth = 1; ctx.fillStyle = '#8e9c93';
    ctx.textAlign = 'center'; for (let yr = 1940; yr <= 2020; yr += 10) { ctx.beginPath(); ctx.moveTo(X(yr), y0); ctx.lineTo(X(yr), y1); ctx.stroke(); ctx.fillText(String(yr), X(yr), y0 + 16); }
    ctx.textAlign = 'right'; [0.3, 1, 3, 10].forEach((s) => { ctx.beginPath(); ctx.moveTo(x0, Y(s)); ctx.lineTo(x1, Y(s)); ctx.stroke(); ctx.fillText(`${s} km/s`, x0 - 8, Y(s)); });
    ctx.strokeStyle = '#34434b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(1940), Y(AIRLINER)); ctx.lineTo(x1, Y(AIRLINER)); ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#8e9c93'; ctx.textAlign = 'right'; ctx.fillText('airliner cruising', x1 - 4, Y(AIRLINER) - 9);
    EV.forEach(([y, n, s], i) => {
      const cx = X(y), cy = Y(s), on = i === sel;
      ctx.fillStyle = COL[GROUP[i]]; ctx.beginPath(); ctx.arc(cx, cy, on ? 10 : 7, 0, Math.PI * 2); ctx.fill();
      if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
      ctx.fillStyle = on ? '#fff' : '#d9e2d6'; ctx.font = `${on ? 700 : 600} 12px Jost, sans-serif`; ctx.textAlign = 'center';
      const up = [0, 2, 4, 6].includes(i) ? i === 4 ? 1 : -1 : 1;
      ctx.fillText(n, cx, cy + up * (i === 4 ? 22 : 20));
    });
    ctx.textAlign = 'left'; ctx.font = '600 12px Jost, sans-serif';
    [['Powered aircraft', 0], ['No engine on the way down', 1], ['Air-breathing scramjet', 2]].forEach(([l, g], k) => {
      const lx = x0 + 10 + k * 210; ctx.fillStyle = COL[g]; ctx.beginPath(); ctx.arc(lx, H - 12, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8e9c93'; ctx.fillText(l, lx + 10, H - 12);
    });
  }
  btns.forEach((b) => b.addEventListener('click', () => { sel = +b.dataset.ev; update(); }));
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * W / r.width;
    let best = -1, bd = 30;
    EV.forEach(([y, , s], i) => { const d = Math.hypot(X(y) - mx, Y(s) - my); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) { sel = best; update(); }
  });
  window.addEventListener('resize', update);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  update();
}

document.querySelectorAll('[data-try="hyp103-7"]').forEach(mount);
