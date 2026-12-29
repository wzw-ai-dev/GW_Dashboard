// Drawings on the laptop: the head-up display, the gauges, the aerial map picture and the small screen in the 3D scene.
import { WORLD } from './sim.js';

const DEG = 180 / Math.PI, F = "'Segoe UI', system-ui, sans-serif";
export function sharp(cv, ctx) {       // match the canvas to its size on the page; returns [width, height] or null if hidden
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return null;
  const r = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * r), H = Math.round(h * r);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  ctx.setTransform(r, 0, 0, r, 0, 0); return [w, h];
}
const writer = c => (s, x, y, align, color, size, weight) => { c.font = `${weight || 600} ${size || 12}px ${F}`; c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.fillStyle = color || '#fff'; c.fillText(s, x, y); };
const speedOf = t => Math.hypot(t.vel[0], t.vel[1]), airOf = t => t.as == null ? speedOf(t) : t.as;      // a plane flies by its speed through the air

/* ---------- head-up display ---------- */
// Which part of the display is at (x, y), as fractions of its size. Used by the hover help.
export function hudPart(x, y) {
  if (y < 0.1) return 'hud:heading';
  if (y > 0.9) return x < 0.6 ? 'hud:battery' : 'hud:gps';
  if (x < 0.17) return y > 0.75 ? 'hud:gs' : 'hud:speed';
  if (x > 0.83) return y < 0.22 ? 'hud:link' : y > 0.75 ? 'hud:mode' : 'hud:alt';
  if (y > 0.76) return 'hud:ready';
  if (y < 0.3) return 'hud:roll';
  return y > 0.58 && y < 0.72 ? 'hud:armed' : 'hud:horizon';
}

export function drawHud(c, w, h, t, up) {
  const text = writer(c); c.setLineDash([]);
  const pitch = t ? t.pitch * DEG : 0, ppd = h / 62, my = h * 0.5;
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  c.translate(w / 2, my); c.rotate(t ? -t.roll : 0); c.translate(0, -pitch * ppd);
  const sky = c.createLinearGradient(0, -h * 0.6, 0, 0); sky.addColorStop(0, '#1238d6'); sky.addColorStop(1, '#9cc4f5');
  const land = c.createLinearGradient(0, 0, 0, h * 0.6); land.addColorStop(0, '#9bb824'); land.addColorStop(1, '#414f07');
  c.fillStyle = sky; c.fillRect(-w * 2, -h * 3, w * 4, h * 3); c.fillStyle = land; c.fillRect(-w * 2, 0, w * 4, h * 3);
  c.fillStyle = '#fff'; c.fillRect(-w * 2, -0.75, w * 4, 1.5);
  for (let d = -40; d <= 40; d += 5) if (d) { const l = d % 10 ? 14 : 30; c.fillStyle = '#fff'; c.fillRect(-l, -d * ppd - 0.5, l * 2, 1.2); if (!(d % 10)) text(d, -l - 5, -d * ppd, 'right', '#fff', 10); }
  c.restore();
  // roll scale
  const R = h * 0.36; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
  for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const q = a / DEG, l = a % 30 ? 6 : 10, s = Math.sin(q), k = -Math.cos(q); c.beginPath(); c.moveTo(w / 2 + s * R, my + k * R); c.lineTo(w / 2 + s * (R + l), my + k * (R + l)); c.stroke(); }
  c.save(); c.translate(w / 2, my); c.rotate(t ? -t.roll : 0); c.fillStyle = '#ff2a1a'; c.beginPath(); c.moveTo(0, -R + 1); c.lineTo(-6, -R + 11); c.lineTo(6, -R + 11); c.fill(); c.restore();
  // the aircraft
  c.strokeStyle = '#ff2a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2 - 52, my); c.lineTo(w / 2 - 20, my); c.lineTo(w / 2, my + 12); c.lineTo(w / 2 + 20, my); c.lineTo(w / 2 + 52, my); c.stroke();

  // heading strip
  const box = (x, y, W, H, a) => { c.fillStyle = `rgb(0 0 0 / ${a || 0.45})`; c.fillRect(x, y, W, H); };
  box(0, 0, w, h * 0.1);
  const hd = t ? (t.yaw * DEG + 360) % 360 : 0, names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = 0; d < 360; d += 15) { const o = ((d - hd + 540) % 360) - 180; if (Math.abs(o) < 62) text(names[d] || d, w / 2 + o * w / 130, h * 0.05, 'center', '#fff', names[d] ? 13 : 10); }
  c.fillStyle = '#ff2a1a'; c.fillRect(w / 2 - 1, h * 0.075, 2, h * 0.05);

  // speed and height tapes
  const tape = (x, v, right) => {
    const W = w * 0.15, y0 = h * 0.26, y1 = h * 0.74; box(x, y0, W, y1 - y0, 0.35); c.save(); c.beginPath(); c.rect(x, y0, W, y1 - y0); c.clip();
    const k = (y1 - y0) / 22; for (let q = Math.floor(v) - 12; q <= v + 12; q++) { const y = my + (v - q) * k, five = q % 5 === 0; c.fillStyle = '#fff'; c.fillRect(right ? x : x + W - (five ? 9 : 5), y, five ? 9 : 5, 1); if (five) text(q, right ? x + 12 : x + W - 12, y, right ? 'left' : 'right', '#fff', 10); }
    c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(x, y0, W, y1 - y0);
    c.fillStyle = '#000'; c.fillRect(x, my - 10, W, 20); c.strokeRect(x, my - 10, W, 20); text(v.toFixed(v < 100 ? 1 : 0), x + W / 2, my, 'center', '#fff', 13, 700);
  };
  tape(0, t ? airOf(t) : 0, false); tape(w * 0.85, t ? t.pos[2] : 0, true);
  if (t) { const b = Math.max(-1, Math.min(1, t.vel[2] / 3)) * h * 0.2; c.fillStyle = '#4a86ff'; c.fillRect(w * 0.85 - 6, my - Math.max(0, b), 5, Math.abs(b)); }

  // text round the edge
  const top = h * 0.15, low = h * 0.8, base = h * 0.95; box(0, h * 0.9, w, h * 0.1);
  if (!t) { text('Disconnected', w / 2, h * 0.65, 'center', '#ff4a3a', 17, 700); text('Bat 0.00v 0.0 A 0%', 6, base, 'left', '#fff', 11); text('GPS: No GPS', w - 6, base, 'right', '#fff', 11); return; }
  text(up ? Math.round(t.q * 100) + '%' : '0%', w - 5, top, 'right', up ? '#fff' : '#ff4a3a', 11); text(clock(t.time), w - 5, top + 14, 'right', '#fff', 11);
  if (t.as != null) text('AS ' + t.as.toFixed(1) + 'm/s', 5, low - 14, 'left', '#fff', 11);
  text('GS ' + speedOf(t).toFixed(1) + 'm/s', 5, low, 'left', '#fff', 11);
  text(t.mode, w - 5, low, 'right', '#fff', 12, 700); text(Math.round(t.wpDist) + 'm>' + (t.started ? t.cur + 1 : 0), w - 5, low + 14, 'right', '#fff', 11);
  text(`Bat ${t.volts.toFixed(2)}v ${t.amps.toFixed(1)} A ${Math.round(t.soc * 100)}%`, 6, base, 'left', t.soc < 0.25 ? '#ff6a5a' : '#fff', 11);
  text('GPS: ' + (t.sats >= 6 ? '3D Fix' : 'No Fix'), w - 6, base, 'right', t.sats >= 6 ? '#fff' : '#ff6a5a', 11);
  const big = !up ? 'NO DATA' : t.crashed ? 'CRASHED' : t.armed ? t.time - t.armedAt < 4 ? 'ARMED' : '' : 'DISARMED';
  if (big) text(big, w / 2, h * 0.65, 'center', '#ff2a1a', 20, 700);
  if (!t.armed && !t.crashed) text(t.why.length ? 'Not Ready to Arm' : 'Ready to Arm', w / 2, h * 0.83, 'center', t.why.length ? '#ff6a5a' : '#fff', 13);
}
const clock = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- gauges ---------- */
export function drawGauges(c, w, h, t) {
  const text = writer(c); c.clearRect(0, 0, w, h);
  const s = Math.min(w, h) / 2, ox = (w - 2 * s) / 2, set = [
    ['Climb m/s', t ? t.vel[2] : 0, -4, 4, 1], ['Speed m/s', t ? airOf(t) : 0, 0, t && t.as != null ? 25 : 15, t && t.as != null ? 5 : 3], ['Height m', t ? t.pos[2] : 0, 0, 120, 20], ['Heading', t ? (t.yaw * DEG + 360) % 360 : 0, 0, 360, 90]];
  set.forEach(([name, v, lo, hi, step], i) => {
    const x = ox + s * (0.5 + i % 2), y = s * (0.5 + (i >> 1)), r = s * 0.46, full = i === 3, A = q => full ? q / 360 * 2 * Math.PI - Math.PI / 2 : Math.PI * (0.75 + 1.5 * (Math.max(lo, Math.min(hi, q)) - lo) / (hi - lo));
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#111'; c.fill(); c.strokeStyle = '#8a8c8e'; c.lineWidth = 3; c.stroke();
    for (let q = lo; q <= hi - (full ? 1 : 0); q += step) { const a = A(q); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); c.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); c.stroke(); text(full ? 'NESW'[q / 90] : q, x + Math.cos(a) * r * 0.64, y + Math.sin(a) * r * 0.64, 'center', '#fff', 10); }
    text(name, x, y + r * (full ? 0.2 : 0.45), 'center', '#c4c6c8', 10); text(v.toFixed(full ? 0 : 1), x, y + r * (full ? 0.4 : 0.72), 'center', '#fff', 12, 700);
    const a = A(v); c.strokeStyle = '#ff5a3c'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.12, y - Math.sin(a) * r * 0.12); c.lineTo(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74); c.stroke();
    c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = '#ddd'; c.fill();
  });
}

/* ---------- aerial picture ---------- */
// The practice field from above, drawn once. Covers -HALF..HALF metres.
export const AERIAL = { HALF: 480, PX: 1.7, cv: null };
export function aerial() {
  const { HALF, PX } = AERIAL, n = HALF * 2 * PX, cv = AERIAL.cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.scale(PX, PX); c.translate(HALF, HALF); c.scale(1, -1);      // now x east, y north, in metres
  c.fillStyle = '#5a6638'; c.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  for (let i = 0; i < 500; i++) { const g = rnd(); c.fillStyle = g < 0.5 ? 'rgb(120 118 70 / .1)' : 'rgb(38 52 24 / .12)'; c.beginPath(); c.ellipse((rnd() - 0.5) * 960, (rnd() - 0.5) * 960, 10 + rnd() * 60, 8 + rnd() * 34, rnd() * 3, 0, 7); c.fill(); }
  for (const f of WORLD.fields) {
    c.fillStyle = f.c; c.fillRect(f.x, f.y, f.w, f.h);
    for (let x = 1.5; x < f.w; x += 3) { c.fillStyle = rnd() < 0.5 ? 'rgb(40 45 15 / .22)' : 'rgb(235 220 150 / .1)'; c.fillRect(f.x + x, f.y, 1.1, f.h); }
    c.strokeStyle = 'rgb(35 45 20 / .6)'; c.lineWidth = 1.2; c.strokeRect(f.x, f.y, f.w, f.h);
  }
  const way = (p, w, col) => { c.beginPath(); c.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); c.lineTo(...p[p.length - 1]); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  way(WORLD.river, 32, '#46542f'); way(WORLD.river, 26, '#3c5a5c'); way(WORLD.river, 14, '#466a6c');
  way(WORLD.road, 10, '#6e6a50'); way(WORLD.road, 6.5, '#8f8c85');
  const tree = (x, y, r) => { c.fillStyle = 'rgb(10 18 8 / .45)'; c.beginPath(); c.arc(x + r * 0.5, y - r * 0.5, r, 0, 7); c.fill(); c.fillStyle = `hsl(${92 + rnd() * 22} 30% ${17 + rnd() * 9}%)`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = 'rgb(190 205 130 / .13)'; c.beginPath(); c.arc(x - r * 0.3, y + r * 0.3, r * 0.5, 0, 7); c.fill(); };
  for (const o of WORLD.obstacles) {
    if (o.kind === 'wood') for (let i = 0; i < 330; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * (o.r - 3); tree(o.x + Math.cos(a) * q, o.y + Math.sin(a) * q, 2.4 + rnd() * 1.6); }
    else if (o.kind === 'barn' || o.kind === 'house') {
      const w = o.kind === 'barn' ? 21 : 13, d = o.kind === 'barn' ? 15 : 11; c.fillStyle = '#8b8465'; c.fillRect(o.x - w, o.y - d, w * 2, d * 2); c.fillStyle = 'rgb(0 0 0 / .4)'; c.fillRect(o.x - w / 2 + 4, o.y - d / 2 - 4, w, d);
      c.fillStyle = o.kind === 'barn' ? '#8a8e92' : '#9a5f47'; c.fillRect(o.x - w / 2, o.y, w, d / 2); c.fillStyle = o.kind === 'barn' ? '#6c7074' : '#7a4836'; c.fillRect(o.x - w / 2, o.y - d / 2, w, d / 2);
    } else { c.fillStyle = 'rgb(0 0 0 / .4)'; c.save(); c.translate(o.x, o.y); c.rotate(-0.8); c.fillRect(0, -o.r * 0.5, o.h * 0.9, o.r); c.restore(); c.fillStyle = o.kind === 'tower' ? '#a9b1b5' : '#c8442f'; c.beginPath(); c.arc(o.x, o.y, o.kind === 'tower' ? 5.4 : 2, 0, 7); c.fill(); }
  }
  c.fillStyle = '#26333c'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
}

/* ---------- the laptop screen in the 3D scene ---------- */
export function drawLap(cv, tab, map, hud, t, quick, rows) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, text = writer(c), fit = (img, x, y, w, h) => { if (img.width && img.height) { const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k; c.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h); } };
  c.fillStyle = '#262728'; c.fillRect(0, 0, W, H); c.fillStyle = '#151617'; c.fillRect(0, 0, W, 44);
  ['DATA', 'PLAN', 'SETUP', 'CONFIG', 'HELP'].forEach((n, i) => { const on = n.toLowerCase() === tab; if (on) { c.fillStyle = '#4a4c4e'; c.fillRect(6 + i * 78, 3, 74, 38); } text(n, 43 + i * 78, 23, 'center', on ? '#b9dc50' : '#ddd', 15, 700); });
  c.fillStyle = t ? '#9ccc2c' : '#a33a2c'; c.fillRect(W - 128, 8, 120, 28); text(t ? 'CONNECTED' : 'CONNECT', W - 68, 23, 'center', t ? '#1c2a02' : '#fff', 14, 700);
  if (tab === 'plan') {
    fit(map, 0, 46, W - 120, H - 190); for (let i = 0; i < 6; i++) { c.fillStyle = '#a5cc3f'; c.fillRect(W - 110, 58 + i * 38, 100, 26); }
    rows.slice(0, 5).forEach((r, i) => { c.fillStyle = i % 2 ? '#3a3c3e' : '#434546'; c.fillRect(0, H - 140 + i * 28, W, 27); text(i + 1 + '    ' + r, 12, H - 126 + i * 28, 'left', '#fff', 15); });
  } else {
    fit(map, 300, 46, W - 300, H - 46); if (tab === 'data') fit(hud, 0, 46, 298, 220);
    quick.forEach(([n, v, col], i) => { const x = 8 + (i % 2) * 146, y = 284 + (i >> 1) * 66; text(n, x, y, 'left', '#ccc', 12); text(v, x, y + 28, 'left', col, 28, 700); });
  }
}
