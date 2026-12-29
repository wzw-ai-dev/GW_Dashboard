// The laptop: ground station screens, radio link and the step-by-step guide.
import { HELP, setExplain, explain } from './help.js';
import { makeRemote, drawLinks, pwmIn } from './rc.js';
import { makeSetup } from './setup.js';
import { sharp, hudPart, drawHud, drawGauges, drawLap, aerial, AERIAL } from './draw.js';
import { Drone, WORLD, LIMIT, COMMANDS, DISARM_DELAY, LINK_TIMEOUT, SPEED, STICK, M, CHOICES, useVehicle, toLL, planLegs, checkPlan } from './sim.js';
import { Vtol, VTOL } from './vtol.js';
import { vtolSetup, vtolLessons, SAMPLES as VSAMPLES, TICKS as VTICKS, HELP as VHELP } from './vtol_lessons.js';

const VT = document.body.dataset.kind === 'vtol';      // chosen on the first screen: index.html reads ?drone=quad or ?drone=vtol
if (VT) useVehicle(VTOL);

const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)];
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = 180 / Math.PI;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- the parts of the page that differ for the VTOL plane ---------- */
if (VT) {
  Object.assign(HELP, VHELP);
  const list = (id, names) => { $(id).textContent = ''; for (const n of names) { const o = el('option', n); if (n === M.loiter) o.selected = true; $(id).append(o); } };
  list('mode', CHOICES); $('doList').append(el('option', 'Preflight_Calibration'));
  const hover = document.querySelector('.a3 [data-mode=LOITER]'); hover.dataset.mode = 'QLOITER'; hover.textContent = 'QLoiter';
  for (const [was, now, text] of [['TAKEOFF', 'VTOL_TAKEOFF', '+ VTOL Takeoff'], ['LAND', 'VTOL_LAND', '+ VTOL Land']]) { const b = document.querySelector(`[data-add=${was}]`); b.dataset.add = now; b.dataset.help = 'add:' + now; b.textContent = text; }
  const set = (id, o) => Object.assign($(id), o); set('spd', { min: SPEED.min, max: SPEED.max, value: SPEED.wp }); set('wpRad', { min: 10, max: 60, value: 30 }); set('defAlt', { value: 40 }); set('rtlAlt', { value: 40 }); set('nalt', { value: 40 }); set('ctxAlt', { value: 40 });
  const o = $('sample').options; o[1].text = 'Big rectangle'; o[3].text = 'Circle the water tower';
  $('lkMot').lastElementChild.textContent = '5 motors'; for (let i = 0; i < 5; i++) $('mb' + i).setAttribute('x', 531 + i * 15);
}

/* ---------- state ---------- */
let world = null, simSpeed = 1, tab = 'data', subTab = 'quick', page = '', userView = false;
let conn = 'off', connT = 0, blocked = false, via = 'radio', viewNow = 'desk';      // conn: off | wait | params | on
let tel = null;                                    // last telemetry received; goes stale when the link drops
let plan = [], dirty = true, sel = -1, sending = null, trail = [];
const drone = new (VT ? Vtol : Drone)((text, level) => { if (linkUp()) log(text, level); });

const linkUp = () => conn === 'on' && (via === 'usb' ? drone.usb : !blocked && drone.power), radioUp = () => linkUp() && via !== 'usb';
const signal = () => drone.power ? clamp(1 - Math.hypot(...drone.pos) / 1100, 0.1, 1) : 0, quality = () => signal(), telQuality = () => via === 'usb' ? 1 : blocked ? 0 : signal();

function log(text, level) {
  const li = el('li', null, level || 'info'); li.append(el('time', mmss(drone.t)), text);
  $('msgs').append(li); while ($('msgs').children.length > 80) $('msgs').firstChild.remove();
  $('p-messages').scrollTop = 1e6; $('last').textContent = text; $('last').className = 'last ' + (level || 'info');
}

// Every button on the laptop goes through the radio link, so nothing works without it.
function send(fn) {
  if (!linkUp()) { log(conn === 'on' ? 'No link: the command did not reach the drone.' : 'Not connected. Press CONNECT first.', 'bad'); return false; }
  const err = fn(); if (err) log(err, 'bad'); sample(); return !err;
}

function sample() {
  const d = drone;
  tel = { pos: [...d.pos], vel: [...d.vel], roll: d.roll, pitch: d.pitch, yaw: d.yaw, mode: d.mode, armed: d.armed, landed: d.landed, sats: d.sats,
    soc: d.batt ? d.soc : 0, volts: d.volts, amps: d.amps, cur: d.cur, home: [...d.home], started: d.started, mission: d.mission, why: d.preArm(), q: telQuality(), air: d.airTime, idle: d.idle, rc: { ...d.rc }, nav: d.nav && (d.nav.b || d.nav.p), crashed: d.crashed,
    as: VT ? d.airspeed : null, push: d.push || 0, surf: VT ? [...d.surf] : null, zeroed: d.zeroed, cover: d.cover,
    time: d.t, armedAt: d.armedAt, motors: [...d.motors], hdop: d.sats ? Math.max(0.6, 7 / d.sats) : 99 };
  const n = tel.nav; tel.wpDist = n && !d.landed && !STICK.includes(d.mode) ? Math.hypot(n[0] - d.pos[0], n[1] - d.pos[1], n[2] - d.pos[2]) : 0;
}

/* ---------- connection ---------- */
function connect() {
  if (conn !== 'off') { conn = 'off'; tel = null; log('Disconnected', 'info'); return; }
  conn = 'wait'; connT = 0; via = $('port').value === 'usb' ? 'usb' : 'radio'; log(`Opening ${$('port').selectedOptions[0].text} at ${$('baud').value}`, 'info');
}
function connStep(dt) {
  if (conn !== 'wait' && conn !== 'params') return;
  connT += dt;
  if (conn === 'wait') {
    const ok = via === 'usb' ? drone.usb : drone.power && !blocked && $('port').value === 'radio' && $('baud').value === '57600';
    if (ok && connT > 1.5) { conn = 'params'; connT = 0; log(VT ? 'Heartbeat received: VTOL plane, ArduPilot Plane' : 'Heartbeat received: quadcopter, ArduPilot Copter', 'good'); }
    else if (connT > 6) {
      conn = 'off';
      log('No heartbeat. ' + (via === 'usb' ? 'The USB cable is not plugged into the drone.' : !drone.power ? 'The drone has no power.' : blocked ? 'The radio link is blocked.' : 'Check the port and baud rate: this radio uses COM5 at 57600.'), 'bad');
    }
  } else if ((blocked && via !== 'usb') || !drone.power) { conn = 'off'; log('Link lost while connecting.', 'bad'); }
  else if (connT > 2) { conn = 'on'; sample(); log('Parameters received. Connected.', 'good'); }
}

/* ---------- plan editing ---------- */
const alt = () => clamp(+$('defAlt').value || 30, 3, 120), rtl = () => clamp(+$('rtlAlt').value || 30, 5, 120), rad = () => VT ? clamp(+$('wpRad').value || 30, 10, 60) : clamp(+$('wpRad').value || 2, 1, 15);
const wp = (x, y, a, p) => ({ cmd: 'WAYPOINT', x: clamp(x, -LIMIT, LIMIT), y: clamp(y, -LIMIT, LIMIT), alt: a, p: p || 0 });
const make = cmd => cmd === M.takeoff ? { cmd, alt: alt(), p: 0 } : cmd === 'VTOL_LAND' ? { cmd, x: 0, y: 0, alt: 0, p: 0 } : cmd === 'DO_CHANGE_SPEED' ? { cmd, p: VT ? 14 : 5 } : { cmd, p: 0 };

function changed() { dirty = true; drawRows(); }
function insert(c) {     // new rows go before a closing RTL or LAND
  const end = plan.findIndex(q => COMMANDS[q.cmd].end);
  let i = end < 0 ? plan.length : end;
  if (c.cmd === M.takeoff) i = 0; else if (COMMANDS[c.cmd].end && end >= 0) { plan[end] = c; sel = end; changed(); return; }
  plan.splice(i, 0, c); sel = i; changed();
}

const SAMPLES = VT ? VSAMPLES(wp) : {
  square: () => [{ cmd: 'TAKEOFF', alt: 30, p: 0 }, wp(0, 70, 30), wp(80, 70, 30), wp(80, -40, 30), wp(0, -40, 30), { cmd: 'RETURN_TO_LAUNCH', p: 0 }],
  survey: () => { const r = [{ cmd: 'TAKEOFF', alt: 25, p: 0 }, { cmd: 'DO_CHANGE_SPEED', p: 6 }]; for (let i = 0; i < 5; i++) { const x = 45 + i * 17; const a = wp(x, 72, 25), b = wp(x, 133, 25); r.push(...(i % 2 ? [b, a] : [a, b])); } r.push({ cmd: 'RETURN_TO_LAUNCH', p: 0 }); return r; },
  tower: () => { const r = [{ cmd: 'TAKEOFF', alt: 30, p: 0 }, { cmd: 'DO_CHANGE_SPEED', p: 4 }]; for (let i = 0; i <= 8; i++) { const a = -2.6 + i * Math.PI / 4; r.push({ ...wp(125 + 22 * Math.cos(a), 80 + 22 * Math.sin(a), 30), ...(i % 4 === 0 ? { cmd: 'LOITER_TIME', p: 4 } : {}) }); } r.push({ cmd: 'RETURN_TO_LAUNCH', p: 0 }); return r; },
};

// Distance, direction and slope of each row from the point before it, like the real table.
function legInfo() {
  let at = [0, 0, 0];
  return plan.map(c => {
    const k = COMMANDS[c.cmd], to = c.cmd === M.takeoff ? [at[0], at[1], c.alt] : k.pos ? [c.x, c.y, c.alt] : c.cmd === 'RETURN_TO_LAUNCH' ? [0, 0, at[2]] : null; if (!to) return null;
    const d = [0, 1, 2].map(i => to[i] - at[i]), flat = Math.hypot(d[0], d[1]); at = to;
    return { dist: Math.hypot(flat, d[2]), az: flat > 0.5 ? (Math.atan2(d[0], d[1]) * DEG + 360) % 360 : null, grad: flat > 0.5 ? 100 * d[2] / flat : null };
  });
}

function pick(i) { sel = i; all('#rows tr').forEach((r, j) => r.classList.toggle('sel', j === i)); headings(); }
function headings() { const c = plan[sel]; $('thP').textContent = c && c.cmd === 'DO_CHANGE_SPEED' ? 'Speed' : c && c.cmd === 'LOITER_TIME' ? 'Time s' : 'Delay'; }

function drawRows() {
  const body = $('rows'), legs = legInfo(); body.textContent = '';
  plan.forEach((c, i) => {
    const k = COMMANDS[c.cmd], tr = el('tr'); tr.dataset.i = i; if (i === sel) tr.className = 'sel';
    const cell = (n, help) => { const td = el('td'); if (n != null) td.append(n); if (help) td.dataset.help = help; tr.append(td); return td; };
    cell(String(i + 1), 'col:n');
    const s = el('select'); s.setAttribute('aria-label', `Command ${i + 1}`); s.dataset.help = 'cmd:';
    for (const n in COMMANDS) { const o = el('option', n); o.selected = n === c.cmd; s.append(o); }
    s.onchange = () => {
      const n = COMMANDS[s.value], q = { cmd: s.value, p: s.value === 'DO_CHANGE_SPEED' ? VT ? 14 : 5 : s.value === 'LOITER_TIME' ? 5 : 0 };
      if (n.alt) q.alt = c.alt || alt(); if (n.pos) { q.x = c.x || 0; q.y = c.y != null ? c.y : n.end ? 0 : 40; if (!n.alt) q.alt = 0; }
      plan[i] = q; changed();
    };
    cell(s);
    const num = (key, min, max, label) => {
      const n = el('input'); n.type = 'number'; n.min = min; n.max = max; n.value = c[key]; n.setAttribute('aria-label', `${label}, row ${i + 1}`);
      n.onchange = () => { c[key] = clamp(+n.value || 0, min, max); changed(); }; return n;
    };
    const speed = c.cmd === 'DO_CHANGE_SPEED', p = cell(k.p ? num('p', speed ? SPEED.min : 0, speed ? SPEED.max : 120, k.p) : null, 'col:p'); if (k.p) p.append(' ' + k.p.split(' ').pop());
    const ll = k.pos ? toLL(c.x, c.y) : null; cell(ll ? ll[0].toFixed(6) : null, 'col:lat'); cell(ll ? ll[1].toFixed(6) : null, 'col:lon');
    cell(k.alt ? num('alt', 3, 120, 'Altitude in metres') : null, 'col:alt'); cell(k.alt ? 'Relative' : null, 'col:frame');
    const mv = cell(null, 'col:edit'); mv.className = 'mv';
    const btn = (t, label, fn, off) => { const b = el('button', t); b.type = 'button'; b.disabled = off; b.setAttribute('aria-label', `${label} row ${i + 1}`); b.onclick = e => { e.stopPropagation(); fn(); changed(); }; mv.append(b); };
    btn('X', 'Delete', () => { plan.splice(i, 1); sel = -1; });
    btn('↑', 'Move up', () => { [plan[i - 1], plan[i]] = [plan[i], plan[i - 1]]; sel = i - 1; }, i === 0);
    btn('↓', 'Move down', () => { [plan[i + 1], plan[i]] = [plan[i], plan[i + 1]]; sel = i + 1; }, i === plan.length - 1);
    const g = legs[i]; cell(g && g.grad != null ? g.grad.toFixed(1) : null, 'col:grad'); cell(g ? g.dist.toFixed(1) : null, 'col:dist'); cell(g && g.az != null ? g.az.toFixed(0) : null, 'col:az');
    tr.onclick = () => pick(i);
    body.append(tr);
  });
  headings(); checks();
}

let planInfo = { issues: [], bad: true };
function checks() {
  const r = checkPlan(plan, rtl()); planInfo = { ...r, bad: r.issues.some(i => i.level === 'bad') };
  const u = $('checks'); u.textContent = '';
  for (const i of r.issues) u.append(el('li', i.text, i.level));
  if (plan.length) u.append(el('li', `Path ${Math.round(r.dist)} m, about ${mmss(r.time)} in the air.` + (r.issues.length ? '' : ' No problems found.'), r.issues.length ? '' : 'good'));
  const at = sel >= 0 && plan[sel] && COMMANDS[plan[sel].cmd].pos ? sel : plan.reduce((m, c, i) => COMMANDS[c.cmd].pos ? i : m, -1), g = at >= 0 && legInfo()[at];
  $('info').textContent = g ? `Distance: ${(r.dist / 1000).toFixed(4)} km\nPrev: ${g.dist.toFixed(1)} m  AZ: ${g.az == null ? 0 : g.az.toFixed(0)}\nHome: ${Math.hypot(plan[at].x, plan[at].y).toFixed(1)} m` : '';
  planState();
}
function planState() {
  const s = $('planState');
  s.textContent = sending ? 'Sending the plan over the radio…' : !plan.length ? 'Click the map to add waypoints, or pick a ready-made mission under Auto WP.' : dirty ? 'Not on the drone yet. Press Write to send it.' : 'This plan is on the drone.';
  s.className = 'state ' + (plan.length && !sending ? dirty ? 'warn' : 'good' : '');
}

function write() {
  if (sending) return;
  if (!plan.length) { log('Nothing to write: the plan is empty.', 'bad'); return; }
  send(() => { sending = { n: plan.length, t: 0, list: plan.map(c => ({ ...c })), rtl: rtl(), rad: rad() }; dirty = false; planState(); return null; });
}
function sendStep(dt) {
  if (!sending) return;
  if (!linkUp()) { sending = null; dirty = true; log('Upload failed: link lost. The drone keeps its old plan.', 'bad'); $('prog').hidden = true; planState(); return; }
  sending.t += dt; const k = Math.min(sending.n, Math.floor(sending.t / 0.3));
  $('prog').hidden = false; $('prog').firstElementChild.style.width = 100 * k / sending.n + '%'; $('prog').lastElementChild.textContent = `Command ${k} of ${sending.n} received by the drone`;
  if (sending.t > sending.n * 0.3 + 0.5) {
    const s = sending; sending = null; $('prog').hidden = true; drone.loadMission(s.list, s.rtl, s.rad); fillWps(); showMission(); sample(); planState();
  }
}
function fillWps() {
  const s = $('wpList'), was = s.value; s.textContent = '';
  if (!drone.mission.length) s.append(el('option', 'No mission')); drone.mission.forEach((c, i) => { const o = el('option', `${i + 1} ${c.cmd}`); o.value = i; s.append(o); }); if (drone.mission[was]) s.value = was;
}

/* ----- mission files, in the plain-text "QGC WPL 110" format Mission Planner saves ----- */
const IDS = { WAYPOINT: 16, LOITER_TIME: 19, RETURN_TO_LAUNCH: 20, LAND: 21, TAKEOFF: 22, VTOL_TAKEOFF: 84, VTOL_LAND: 85, DO_CHANGE_SPEED: 178 }, LL0 = toLL(0, 0), LL1 = toLL(1, 1);
function saveFile() {
  if (!plan.length) { log('Nothing to save: the plan is empty.', 'bad'); return; }
  const row = (i, frame, id, p1, p2, la, lo, a) => [i, i ? 0 : 1, frame, id, p1, p2, 0, 0, la.toFixed(8), lo.toFixed(8), a.toFixed(2), 1].join('\t');
  const out = ['QGC WPL 110', row(0, 0, 16, 0, 0, LL0[0], LL0[1], 0)];
  plan.forEach((c, i) => { const ll = COMMANDS[c.cmd].pos ? toLL(c.x, c.y) : [0, 0], s = c.cmd === 'DO_CHANGE_SPEED'; out.push(row(i + 1, 3, IDS[c.cmd], s ? 1 : c.p || 0, s ? c.p : 0, ll[0], ll[1], c.alt || 0)); });
  const a = el('a'); a.href = URL.createObjectURL(new Blob([out.join('\n') + '\n'], { type: 'text/plain' })); a.download = 'practice-mission.waypoints'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  log('Mission saved to your computer', 'good');
}
function readFile(text) {
  const rows = text.split(/\r?\n/).map(r => r.trim()); if (!/^QGC WPL/.test(rows[0])) { log('Load failed: that is not a waypoint file.', 'bad'); return; }
  const list = []; let skipped = 0;
  for (const r of rows.slice(1, 400)) {
    const v = r.split(/\s+/).map(Number); if (v.length < 12 || v[0] === 0) continue;
    const cmd = Object.keys(IDS).find(k => IDS[k] === v[3]), k = COMMANDS[cmd]; if (!k || v.some(q => !isFinite(q))) { skipped++; continue; }
    const c = { cmd, p: cmd === 'DO_CHANGE_SPEED' ? clamp(v[5], SPEED.min, SPEED.max) : k.p ? clamp(v[4], 0, 120) : 0 }; if (k.alt) c.alt = clamp(v[10], 3, 120); else if (k.pos) c.alt = 0;
    if (k.pos) { c.x = (v[9] - LL0[1]) / (LL1[1] - LL0[1]); c.y = (v[8] - LL0[0]) / (LL1[0] - LL0[0]); if (Math.abs(c.x) > LIMIT || Math.abs(c.y) > LIMIT) { skipped++; continue; } }
    list.push(c);
  }
  if (!list.length) { log('Load failed: nothing in that file fits this practice field.', 'bad'); return; }
  plan = list; sel = -1; changed(); fit(); log(`Loaded ${list.length} commands` + (skipped ? `. Left out ${skipped} that this simulator cannot use or that are outside the field.` : ''), skipped ? 'warn' : 'good');
}

function showMission() {
  if (!world) return;
  const m = drone.mission;
  world.setMission(planLegs(m, drone.rtlAlt).legs, m.map((c, i) => ({ ...c, label: String(i + 1) })).filter(c => COMMANDS[c.cmd].pos));
}

/* ---------- map ---------- */
const cv = $('map'), cx = cv.getContext('2d'), view = { x: 0, y: 40, k: 1 };
let mw = 0, mh = 0;
const px = (x, y) => [mw / 2 + (x - view.x) * view.k, mh / 2 - (y - view.y) * view.k];
const un = (a, b) => [view.x + (a - mw / 2) / view.k, view.y - (b - mh / 2) / view.k];
function fit() {      // show the whole plan and the pad, or the middle of the field if there is no plan
  const pts = plan.filter(c => COMMANDS[c.cmd].pos).map(c => [c.x, c.y]);
  if (!pts.length) { view.x = 0; view.y = 30; view.k = Math.min(mw, mh * 1.35) / 520; return; }
  pts.push([0, 0]); const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y);
  view.x = (a + b) / 2; view.y = (c + d) / 2; view.k = clamp(Math.min((mw - 130) / Math.max(40, b - a), (mh - 90) / Math.max(40, d - c)), 0.3, 4); view.y += 12 / view.k;
}
function sizeMap() {
  const w = $('mapbox').clientWidth, h = $('mapbox').clientHeight; if (!w || (w === mw && h === mh)) return;
  const r = Math.min(devicePixelRatio || 1, 2); mw = w; mh = h; cv.width = w * r; cv.height = h * r; cx.setTransform(r, 0, 0, r, 0, 0); fit();
}
function zoomBy(f, at) {
  const a = at || [mw / 2, mh / 2], b = un(...a); view.k = clamp(view.k * f, 0.3, 8); const c = un(...a);
  view.x = clamp(view.x + b[0] - c[0], -LIMIT, LIMIT); view.y = clamp(view.y + b[1] - c[1], -LIMIT, LIMIT);
}
const line = (pts, color, w, dash) => { if (pts.length < 2) return; cx.beginPath(); pts.forEach((p, i) => { const q = px(p[0], p[1]); i ? cx.lineTo(...q) : cx.moveTo(...q); }); cx.strokeStyle = color; cx.lineWidth = w; cx.setLineDash(dash || []); cx.stroke(); cx.setLineDash([]); };
const label = (t, x, y, c, f) => { cx.font = f || '600 11px Segoe UI, system-ui, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = c; cx.fillText(t, x, y); };

const shade = (t, x, y, c, f) => { cx.shadowColor = '#000'; cx.shadowBlur = 4; label(t, x, y, c, f); label(t, x, y, c, f); cx.shadowBlur = 0; };
function pin(x, y, n, on, small) {      // the green teardrop marker
  const r = small ? 8 : 10, cy = y - r * 1.9; cx.beginPath(); cx.moveTo(x, y); cx.bezierCurveTo(x - 2, y - r * 0.8, x - r, y - r, x - r, cy); cx.arc(x, cy, r, Math.PI, 0); cx.bezierCurveTo(x + r, y - r, x + 2, y - r * 0.8, x, y);
  cx.fillStyle = on ? '#ff5a45' : '#7ed321'; cx.fill(); cx.strokeStyle = '#173005'; cx.lineWidth = 1.3; cx.stroke(); label(n, x, cy + 0.5, '#0c1a02', `700 ${small ? 10 : 12}px Segoe UI, system-ui, sans-serif`);
}
function drawMap() {
  sizeMap(); if (!mw) return;
  if (tab === 'data' && $('autopan').checked && tel && !grab) { view.x += (tel.pos[0] - view.x) * 0.3; view.y += (tel.pos[1] - view.y) * 0.3; }
  if (!AERIAL.cv) aerial();
  cx.fillStyle = '#5a6638'; cx.fillRect(0, 0, mw, mh); const H = AERIAL.HALF, a0 = px(-H, H); cx.drawImage(AERIAL.cv, a0[0], a0[1], H * 2 * view.k, H * 2 * view.k);
  for (const o of WORLD.obstacles) {
    const p = px(o.x, o.y), r = Math.max(5, o.r * view.k); if (o.kind !== 'wood') { cx.beginPath(); cx.arc(...p, r, 0, 7); cx.strokeStyle = '#ff6a55'; cx.lineWidth = 1.5; cx.stroke(); }
    shade(`${o.name} ${o.h} m`, p[0], o.kind === 'wood' ? p[1] : p[1] + r + 9, '#fff');
  }
  const a = px(-LIMIT, LIMIT), b = px(LIMIT, -LIMIT); cx.strokeStyle = 'rgb(255 255 255 / .5)'; cx.lineWidth = 1; cx.setLineDash([4, 6]); cx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); cx.setLineDash([]);

  const planning = tab === 'plan', list = planning ? plan : (tel && tel.mission) || [], legs = planLegs(list, planning ? rtl() : drone.rtlAlt).legs, home = px(0, 0);
  const route = (back, dash) => line([].concat(...legs.filter(l => (list[l.i].cmd === 'RETURN_TO_LAUNCH') === back).map(l => [l.a, l.b])), '#ffee2b', back ? 2 : 2.8, dash);
  route(false); route(true, [6, 5]); line(trail, '#c54fff', 2.8);
  const R = (planning ? rad() : drone.wpRadius) * view.k;
  if (R > 3) for (const c of list) if (COMMANDS[c.cmd].pos) { cx.beginPath(); cx.arc(...px(c.x, c.y), R, 0, 7); cx.strokeStyle = 'rgb(255 255 255 / .8)'; cx.lineWidth = 1; cx.setLineDash([3, 3]); cx.stroke(); cx.setLineDash([]); }
  pin(home[0], home[1], 'H', false);
  const small = view.k < 1.2 && list.length > 7;
  list.forEach((c, i) => {
    if (!COMMANDS[c.cmd].pos) return;
    const p = px(c.x, c.y), on = planning ? i === sel : tel && tel.started && tel.cur === i; pin(p[0], p[1], i + 1, on, small);
    if (view.k > 2 || list.length < 8 || on) shade(c.alt ? c.alt + ' m' : 'Land', p[0], p[1] + 9, '#fff');
  });
  if (tel) {
    const p = px(tel.pos[0], tel.pos[1]), ray = (ang, color, len) => { cx.beginPath(); cx.moveTo(...p); cx.lineTo(p[0] + Math.sin(ang) * len, p[1] - Math.cos(ang) * len); cx.strokeStyle = color; cx.lineWidth = 2.2; cx.stroke(); };
    if (tel.mode === 'GUIDED' && tel.nav && !tel.landed) { const g = px(tel.nav[0], tel.nav[1]); pin(g[0], g[1], 'G', true); shade('Guided', g[0], g[1] + 9, '#fff'); }
    cx.globalAlpha = linkUp() ? 1 : 0.5;
    if (!tel.landed && tel.nav && !STICK.includes(tel.mode) && Math.hypot(tel.nav[0] - tel.pos[0], tel.nav[1] - tel.pos[1]) > 1) ray(Math.atan2(tel.nav[0] - tel.pos[0], tel.nav[1] - tel.pos[1]), '#ffa42e', 70);
    if (Math.hypot(tel.vel[0], tel.vel[1]) > 0.5) ray(Math.atan2(tel.vel[0], tel.vel[1]), '#000', 58);
    ray(tel.yaw, '#ff3020', 46);
    cx.save(); cx.translate(...p); cx.rotate(tel.yaw);
    if (VT) { cx.beginPath(); cx.moveTo(0, -15); cx.lineTo(3, -6); cx.lineTo(19, -3); cx.lineTo(19, 2); cx.lineTo(3, 3); cx.lineTo(2, 11); cx.lineTo(8, 13); cx.lineTo(8, 16); cx.lineTo(-8, 16); cx.lineTo(-8, 13); cx.lineTo(-2, 11); cx.lineTo(-3, 3); cx.lineTo(-19, 2); cx.lineTo(-19, -3); cx.lineTo(-3, -6); cx.closePath(); cx.fillStyle = '#ff5140'; cx.fill(); cx.strokeStyle = '#111'; cx.lineWidth = 1.5; cx.stroke(); }
    else { cx.strokeStyle = '#111'; cx.lineWidth = 3.5; cx.beginPath(); cx.moveTo(-8, -8); cx.lineTo(8, 8); cx.moveTo(8, -8); cx.lineTo(-8, 8); cx.stroke();
    for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { cx.beginPath(); cx.arc(x, y, 5, 0, 7); cx.fillStyle = y < 0 ? '#ff5140' : '#e6e8e9'; cx.fill(); cx.lineWidth = 1.5; cx.stroke(); } }
    cx.restore(); cx.globalAlpha = 1;
  }
  const m = [200, 100, 50, 20, 10].find(q => q * view.k < 110) || 10; cx.fillStyle = 'rgb(0 0 0 / .65)'; cx.fillRect(8, mh - 28, m * view.k + 16, 20); cx.fillStyle = '#fff'; cx.fillRect(16, mh - 13, m * view.k, 2); label(m + ' m', 16 + m * view.k / 2, mh - 20, '#fff'); shade('N ↑', 20, 14, '#fff', '700 13px Segoe UI, system-ui, sans-serif');
}

let grab = null; const fingers = new Map();
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => {
  if (e.button) return;
  const p = at(e); cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, p); $('ctx').hidden = true;
  if (fingers.size > 1) { grab = null; return; }
  let hit = -1; if (tab === 'plan') plan.forEach((c, i) => { if (COMMANDS[c.cmd].pos) { const q = px(c.x, c.y); if (Math.hypot(q[0] - p[0], q[1] - 12 - p[1]) < 18) hit = i; } });
  grab = { p, last: p, hit, moved: false }; if (hit >= 0) { pick(hit); checks(); }
});
cv.addEventListener('pointermove', e => {
  const m = un(...at(e)), g = toLL(...m); $('coords').textContent = `Lat ${g[0].toFixed(6)}\nLong ${g[1].toFixed(6)}`;
  if (!fingers.has(e.pointerId)) return;
  const p = at(e);
  if (fingers.size === 2) {
    const o = [...fingers].find(f => f[0] !== e.pointerId)[1], q = fingers.get(e.pointerId), was = Math.hypot(q[0] - o[0], q[1] - o[1]);
    if (was > 5) zoomBy(Math.hypot(p[0] - o[0], p[1] - o[1]) / was, [(p[0] + o[0]) / 2, (p[1] + o[1]) / 2]);
  }
  fingers.set(e.pointerId, p); if (!grab) return;
  if (Math.hypot(p[0] - grab.p[0], p[1] - grab.p[1]) > 5) grab.moved = true;
  if (grab.moved) {
    if (grab.hit >= 0) { const w = un(...p), c = plan[grab.hit]; c.x = clamp(w[0], -LIMIT, LIMIT); c.y = clamp(w[1], -LIMIT, LIMIT); dirty = true; }
    else { view.x = clamp(view.x - (p[0] - grab.last[0]) / view.k, -LIMIT, LIMIT); view.y = clamp(view.y + (p[1] - grab.last[1]) / view.k, -LIMIT, LIMIT); }
  }
  grab.last = p;
});
cv.addEventListener('pointerup', e => {
  fingers.delete(e.pointerId); const g = grab; grab = null; if (!g) return;
  if (g.moved) { if (g.hit >= 0) changed(); return; }
  if (tab === 'data') menu(g.p); else if (g.hit < 0) { const w = un(...g.p); insert(wp(w[0], w[1], alt())); }
});
cv.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); grab = null; });
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (tab === 'data') menu(at(e)); });
cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, at(e)); }, { passive: false });
$('zin').onclick = () => zoomBy(1.4); $('zout').onclick = () => zoomBy(1 / 1.4); $('zfit').onclick = fit;

let target = [0, 0];
function menu(p) {      // Mission Planner's right-click menu; a plain click or tap opens it here too
  target = un(...p).map(v => clamp(v, -LIMIT, LIMIT));
  const c = $('ctx'); c.hidden = false; $('ctxFly').hidden = !tel || tel.landed; $('ctxTo').hidden = !!tel && !tel.landed;
  c.style.left = clamp(p[0] + 8, 4, mw - 170) + 'px'; c.style.top = clamp(p[1] + 8, 4, mh - c.offsetHeight - 4) + 'px';
}
$('ctxX').onclick = () => { $('ctx').hidden = true; };
$('ctx').onsubmit = e => {
  e.preventDefault(); $('ctx').hidden = true; const h = +$('ctxAlt').value;
  send(() => tel && !tel.landed ? drone.flyTo(target[0], target[1], h) : drone.takeoff(h));
};

/* ---------- readouts ---------- */
const hv = $('hud'), hx = hv.getContext('2d'), gv = $('gauges'), gx = gv.getContext('2d'), lap = el('canvas'); lap.width = 800; lap.height = 490;
hv.helpAt = e => { const r = hv.getBoundingClientRect(); return hudPart((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
const gs = t => Math.hypot(t.vel[0], t.vel[1]), far = t => Math.hypot(t.pos[0] - t.home[0], t.pos[1] - t.home[1]), hdg = t => (t.yaw * DEG + 360) % 360;
const Q = [['Altitude (m)', t => t.pos[2].toFixed(2), '#d9a0ff'], ['GroundSpeed (m/s)', gs, '#ffa42e'], ['Dist to WP (m)', t => t.wpDist.toFixed(2), '#ff8c9c'], ['Yaw (deg)', t => hdg(t).toFixed(2), '#8fe05a'], ['Vertical Speed (m/s)', t => t.vel[2].toFixed(2), '#f5e14a'], ['DistToHome (m)', t => far(t).toFixed(2), '#6fdcf0']];
Q[1][1] = t => gs(t).toFixed(2); if (VT) Q[3] = ['AirSpeed (m/s)', t => t.as.toFixed(2), '#8fe05a'];
const readout = (box, name, help, color) => { const d = el('div'), v = el('dd', '0.00'); if (color) v.style.color = color; d.dataset.help = help; d.append(el('dt', name), v); $(box).append(d); return v; };
const qd = Q.map(([n, , c], i) => readout('quick', n, 'q:' + i, c));

const ST = [   // name, value, meaning
  ['mode', t => t.mode, 'The flight mode the drone is in.'], ['armed', t => t.armed ? 'True' : 'False', 'True when the motors are live.'], ['landed', t => t.landed ? 'True' : 'False', 'True when the drone thinks it is on the ground.'],
  ['alt', t => t.pos[2].toFixed(2), 'Height above home in metres.'], ['climbrate', t => t.vel[2].toFixed(2), 'Climb speed in metres per second. Negative means going down.'], ['groundspeed', t => gs(t).toFixed(2), 'Speed over the ground in metres per second.'],
  ['groundcourse', t => gs(t) > 0.3 ? ((Math.atan2(t.vel[0], t.vel[1]) * DEG + 360) % 360).toFixed(0) : '0', 'The direction the drone is really moving. It can differ from yaw, ' + (VT ? 'because wind pushes the drone sideways.' : 'because a quadcopter can fly sideways.')],
  ['roll', t => (t.roll * DEG).toFixed(1), 'Lean to the side in degrees. Positive is right side down.'], ['pitch', t => (-t.pitch * DEG).toFixed(1), 'Lean forward or back in degrees. Negative is nose down, which moves it forward.'], ['yaw', t => hdg(t).toFixed(1), 'Compass direction of the nose in degrees.'],
  ['lat', t => toLL(...t.pos)[0].toFixed(6), 'Latitude from GPS.'], ['lng', t => toLL(...t.pos)[1].toFixed(6), 'Longitude from GPS.'], ['satcount', t => t.sats, 'GPS satellites in use. More is better.'], ['gpshdop', t => t.hdop > 50 ? '99' : t.hdop.toFixed(2), 'How good the satellite spread is. Lower is better, and under 1 is very good.'],
  ['battery_voltage', t => t.volts.toFixed(2), 'Battery voltage. It falls as the battery empties and dips when the motors work hard.'], ['current', t => t.amps.toFixed(1), 'Amps being drawn. Climbing uses more than hovering.'], ['battery_remaining', t => Math.round(t.soc * 100), 'Battery left in percent.'],
  ['ch1in', t => pwmIn(t.rc)[0], 'Right stick, left and right (roll). 1500 is the middle, about 1100 and 1900 are the ends.'], ['ch2in', t => pwmIn(t.rc)[1], 'Right stick, forward and back (pitch). 1500 is the middle. Forward gives a lower number.'], ['ch3in', t => pwmIn(t.rc)[2], 'Left stick, up and down (throttle). About 1100 is the bottom and 1900 is the top.'], ['ch4in', t => pwmIn(t.rc)[3], 'Left stick, left and right (yaw). 1500 is the middle.'], ['ch5in', t => pwmIn(t.rc)[4], 'The mode switch. About 1100, 1500 and 1900 are its three positions.'],
  ['ch1out', t => pwm(t, 0), 'Signal to motor 1, front right. 1000 is stopped and 2000 is full power.'], ['ch2out', t => pwm(t, 1), 'Signal to motor 2, back left. 1000 is stopped and 2000 is full power.'], ['ch3out', t => pwm(t, 2), 'Signal to motor 3, front left. 1000 is stopped and 2000 is full power.'], ['ch4out', t => pwm(t, 3), 'Signal to motor 4, back right. 1000 is stopped and 2000 is full power.'],
  ['wpno', t => t.started ? t.cur + 1 : 0, 'The mission command being flown.'], ['wp_dist', t => t.wpDist.toFixed(1), 'Metres to the point it is flying to.'], ['DistToHome', t => far(t).toFixed(1), 'Metres back to home.'], ['linkqualitygcs', t => Math.round(t.q * 100), 'How well the laptop hears the drone, in percent.'], ['timeInAir', t => Math.round(t.air), 'Seconds in the air on this flight.']];
if (VT) {
  ST.splice(ST.findIndex(s => s[0] === 'ch1out'), 4, ...[['ch1out', 0, 'aileron'], ['ch2out', 1, 'elevator'], ['ch4out', 2, 'rudder']].map(([n, i, w]) => [n, t => Math.round(1500 + 400 * t.surf[i]), `Signal to the ${w} servo. 1500 is the middle.`]), ['ch3out', t => Math.round(1000 + 1000 * t.push), 'Signal to the push motor at the back. 1000 is stopped and 2000 is full power.'],
    ...['front right', 'back left', 'front left', 'back right'].map((w, i) => [`ch${i + 5}out`, t => pwm(t, i), `Signal to lift motor ${i + 1}, ${w}. 1000 is stopped and 2000 is full power.`]));
  ST.splice(ST.findIndex(s => s[0] === 'groundspeed'), 0, ['airspeed', t => t.as.toFixed(2), 'Speed through the air in metres per second, from the tube on the nose.']);
}
const pwm = (t, i) => Math.round(1000 + t.motors[i] * 1000);
const sd = ST.map(([n, , m]) => { HELP['st:' + n] = [n, m]; return readout('stat', n, 'st:' + n); });

const PF = [   // name, good?, value, meaning
  ['Remote control', t => t.rc.on && t.rc.thr < 0.1, t => !t.rc.on ? 'Off' : t.rc.thr < 0.1 ? 'On, throttle low' : 'Throttle not low', 'The remote must be on, with the left stick all the way down, before the drone will arm.'], ['Telemetry signal', t => linkUp() && t.q > 0.5, t => Math.round(t.q * 100) + '%', 'The laptop must hear the drone clearly, or you cannot command it.'], ['GPS satellites', t => t.sats >= 10, t => t.sats, 'Wait for at least 10, so the drone holds its position well.'], ['GPS hdop', t => t.hdop < 1, t => t.hdop > 50 ? '–' : t.hdop.toFixed(2), 'Below 1 means the satellites are well spread and the position is accurate.'],
  ['Battery level', t => t.soc > 0.8, t => Math.round(t.soc * 100) + '%', 'Start each flight with a full battery.'], ['Self-checks passed', t => !t.why.length, t => t.why.length ? t.why[0] : 'Yes', 'The drone’s own pre-arm checks. It refuses to arm until these pass.'],
  ['Mission on the drone', t => t.mission.length > 0, t => t.mission.length + ' commands', 'You must press Write in PLAN, or Auto mode has nothing to fly.'], ['Mode for arming', t => t.armed || [M.loiter, 'GUIDED'].includes(t.mode), t => t.mode, (VT ? 'QLoiter' : 'Loiter') + ' is a good mode to arm in, because it holds position.'],
  ...(VT ? [['Airspeed sensor', t => t.zeroed && !t.cover, t => !t.zeroed ? 'Not zeroed' : t.cover ? 'Cover still on' : 'Ready', 'Zero it with the cover on the tube, then take the cover off.']] : [])];
const pd = PF.map(([n, , , m]) => { HELP['pf:' + n] = [n, m]; const li = el('li'), v = el('span', '–'); li.dataset.help = 'pf:' + n; li.append(el('span', n), v); $('pf').append(li); return { li, v }; });

function readouts() {
  const t = tel; Q.forEach(([, f], i) => { qd[i].textContent = t ? f(t) : '0.00'; });
  if (tab !== 'data') return;
  if (subTab === 'status') ST.forEach(([, f], i) => { sd[i].textContent = t ? f(t) : '0'; });
  if (subTab === 'preflight') PF.forEach(([, ok, f], i) => { const g = !!t && ok(t); pd[i].li.className = g ? 'ok' : ''; pd[i].v.textContent = (t ? f(t) : 'Not connected'); });
  $('sats').textContent = t ? `hdop: ${t.hdop > 50 ? 99 : t.hdop.toFixed(1)}  Sats: ${t.sats}` : 'hdop: 0  Sats: 0';
}
function drawScreens() {
  let s = sharp(hv, hx); if (s) drawHud(hx, s[0], s[1], tel, linkUp());
  if (subTab === 'gauges' && (s = sharp(gv, gx))) drawGauges(gx, s[0], s[1], tel);
  drawMap(); drawLap(lap, tab, cv, hv, conn === 'on' ? tel : null, Q.map(([n, f, c]) => [n, tel ? f(tel) : '0.00', c]), plan.map(c => c.cmd + (c.alt ? '    ' + c.alt + ' m' : '')));
}

/* ---------- guide ---------- */
const TICKS = VT ? VTICKS : ['Propellers tight, and the right way round', 'Battery charged and strapped down', 'People and pets well clear of the drone', 'Wind and weather are fine', 'I am allowed to fly here'];
const ticks = TICKS.map(t => { const l = el('label'), c = el('input'); c.type = 'checkbox'; l.append(c, t); return { l, c }; });
const tickBox = el('div', null, 'ticks'); tickBox.append(...ticks.map(t => t.l));

const rc = drone.rc;
const LOOK = { view: 'bench', t: 'Look the drone over', d: 'Walk to the launch pad and check these before any power goes on.', see: 'Most accidents are prevented here, not in the software.', box: tickBox, done: () => drone.power || rc.on || ticks.every(t => t.c.checked) };
const RCON = { n: 'rc', view: 'desk', t: 'Switch on the remote', d: 'Press Power on the remote and check that the left stick is all the way down. The remote always goes on before the drone.', see: 'You should see: its screen light up. It says NO DRONE, because the drone has no power yet.', q: 'rcPower', done: () => rc.on };
const BATT = { n: 'rc links', t: 'Plug in the drone’s battery', d: 'Then step back and leave the drone still for a few seconds. Its motion sensors are finding level.', see: 'You should see: lights blink on the drone, and pink dots travel from the remote to it. That is the remote’s own radio link.', q: 'power', done: () => drone.batt };
const CONN = { n: 'lap', t: 'Connect the laptop', d: 'In the planner, choose COM5 and 57600, then press CONNECT at the top right. This is a second, separate radio.', see: 'You should see: a green link line in the field, and the head-up display come alive.', q: 'connect', done: () => conn === 'on' };
const GPSW = { n: 'lap', t: 'Wait for GPS', d: 'The drone will not arm until it knows where it is. Outdoors this can take a minute; here it takes a few seconds.', see: 'You should see: “Ready to Arm” on the head-up display, and 10 or more satellites under the map.', q: 'hud', tab: 'data', done: () => tel && !tel.why.length };
const LOIT = { n: 'rc', t: 'Choose Loiter mode', d: 'Move the switch on the remote to the position marked Loiter. The drone then holds its own height and position whenever you let go.', see: 'You should see: LOITER on the remote’s screen.', q: 'rcMode', done: () => drone.armed || drone.mode === 'LOITER' };
const ARMS = { n: 'rc', t: 'Arm the motors', d: 'Check that everyone is clear. Hold the left stick in its bottom right corner for 5 seconds, or hold the keys S and D.', see: 'You should see: a countdown on the remote, then the propellers spin slowly.', q: 'gimL', done: () => drone.armed };
const UNPL = { id: 'end', t: 'Unplug the drone’s battery', d: 'The motors are off. Only walk up to the drone once the propellers have stopped.', see: 'You should see: the lights go out.', q: 'power', done: () => !drone.batt };
const RCOF = { n: 'rc', t: 'Switch off the remote', d: 'The remote goes off last, after the drone has no power. That way the drone never loses its pilot while it is live.', see: '', q: 'rcPower', done: () => !rc.on };
const down = () => drone.landed && !drone.armed, up = () => !drone.landed;

const boxOf = (...b) => { const d = el('div', null, 'rr'); d.style.marginBottom = '8px'; for (const [text, fn, main] of b) { const n = el('button', text, main ? 'b' : 'b ghost'); n.type = 'button'; n.onclick = () => { fn(); ui(); }; d.append(n); } return d; };
const newDrone = () => { drone.makeNew(); $('reset').onclick(); setLesson('setup'); sstage = 0; try { localStorage.removeItem(STORE); } catch { /* storage is off */ } };
const SCONN = { n: 'lap', view: 'desk', t: 'Connect the laptop by USB', d: 'At the top right of the planner, choose COM7 Drone by USB cable and 115200. Then press CONNECT.', see: 'You should see: a green bar that says Connected. It also names the first job still to do.', q: 'connect', done: () => conn === 'on' };
const PROPSOFF = { t: 'Take the propellers off', d: 'Setup is done with no propellers, so a motor that starts by surprise cannot hurt anyone.', see: 'You should see: bare motors with a strip of orange tape on each. The tape will show which way they turn.', q: 'props', done: () => !drone.props };
const PROPSON = { t: 'Fit the propellers', d: 'Each propeller only works on motors that turn its way, so match them carefully. Then tighten them.', see: 'You should see: four propellers on the drone.', q: 'props', done: () => drone.props };
let SETUP = [PROPSOFF,
  { t: 'Plug in the USB cable', d: 'Join the drone to the laptop with a USB cable. Leave the battery unplugged.', see: 'You should see: lights on the drone. The cable powers its flight controller, but not the motors.', q: 'usb', done: () => drone.usb }, SCONN,
  { n: 'lap', t: 'Choose the frame type', d: 'Open SETUP and press Frame Type. Pick the shape that matches this drone: X.', see: 'You should see: a tick beside Frame Type.', su: 'frame', q: 'frame-X', done: () => drone.frame === 'X' },
  { n: 'lap', t: 'Calibrate the motion sensors', d: 'Press Accel Calibration, then Calibrate Accel. Turn the drone the way it asks, wait until it is still, and press Click when Done. There are six positions.', see: 'You should see: the drone turn in the 3D view, then “Calibration successful”.', su: 'accel', q: () => $('poses') ? 'poses' : 'accelGo', done: () => drone.cal.accel },
  { n: 'lap', t: 'Calibrate the compass', d: 'Press Compass, then Start. Choose each side in turn. The drone makes one full circle on each.', see: 'You should see: the green bar reach 100%.', su: 'compass', q: () => $('poses') ? 'poses' : 'magGo', done: () => drone.cal.compass },
  { n: 'lap', t: 'Restart the autopilot', d: 'Press Reboot autopilot. The new compass values are only used after a restart.', see: 'You should see: a tick beside Compass.', su: 'compass', q: 'reboot', done: () => drone.cal.compass && !drone.cal.reboot },
  { n: 'lap rc', t: 'Switch on the remote', d: 'Press Power on the remote. The battery is still unplugged, so the motors cannot start.', see: 'You should see: the remote’s screen light up, and pink dots travel to the drone.', q: 'rcPower', done: () => rc.on },
  { n: 'lap rc', t: 'Calibrate the remote', d: 'Press Radio Calibration, then Calibrate Radio. Move both sticks all the way around, and press switch positions 1, 2 and 3. Then follow the prompts.', see: 'You should see: green bars follow the sticks, with red lines at both ends.', su: 'radio', q: () => $('radioNext') ? 'rcBody' : 'radioGo', done: () => drone.cal.radio },
  { n: 'lap rc', t: 'Set the flight modes', d: 'Press Flight Modes. Set slot 1 to STABILIZE, slot 4 to ALT_HOLD and slot 6 to LOITER. Then press Save Modes.', see: 'You should see: the switch labels on the remote change to match.', su: 'modes', q: () => drone.cal.modes ? 'slot6' : 'slot4', done: () => drone.modesOk },
  { n: 'lap', t: 'Plug in the battery', d: 'The motor test needs battery power. Check that the propellers are off and keep your fingers away.', see: 'You should see: the battery voltage appear in DATA.', q: 'power', done: () => drone.batt },
  { n: 'lap', t: 'Test each motor', d: 'Press Motor Test, then test A, B, C and D. Watch the orange tape and compare it with the green arrow.', see: 'You should see: one motor turn at a time. The Close-up camera shows it too.', su: 'motor', q: 'mtA', conn: true, done: () => drone.tested.every(Boolean) || drone.motorsOk },
  { n: 'lap', t: 'Fix the motor that turns the wrong way', d: 'One motor does not follow its arrow. Unplug the battery, swap two wires on that motor, plug the battery back in and test it again.', see: 'You should see: “All four turn the right way”. If you are not sure which one it was, test them again.', su: 'motor', q: 'hands', conn: true, done: () => drone.motorsOk },
  { t: 'Unplug everything', d: 'Unplug the battery and the USB cable.', see: 'You should see: the drone’s lights go out.', q: () => drone.batt ? 'power' : 'usb', done: () => !drone.batt && !drone.usb },
  { n: 'rc', t: 'Switch off the remote', d: 'The remote always goes off last, after the drone has no power.', see: '', q: 'rcPower', done: () => !rc.on }, PROPSON];
if (VT) SETUP = vtolSetup(SETUP)(drone);
let sstage = -1; const STORE = VT ? 'droneSim.vtol' : 'droneSim.setup';
const SETUPDONE = { t: 'Setup complete', d: 'The drone is calibrated, its motors turn the right way and the remote’s switch is set. This page remembers it, so you only do it once. You are ready for the first flight.', see: '', box: boxOf(['Start Flight 1', () => setLesson('hand'), true], ['Do setup again', newDrone]) };
const HAVESETUP = { t: 'This drone is already set up', d: 'You can fly it now, or practise setup from the beginning on a new drone.', see: '', box: boxOf(['Set up a new drone', newDrone, true], ['Go to Flight 1', () => setLesson('hand')]) };
const NEEDSETUP = { t: 'Set up the drone first', d: 'This drone is new and will not arm until it has been calibrated. Do that first, or skip it and use one that is ready to fly.', see: '', box: boxOf(['Go to Setup', () => setLesson('setup'), true], ['Skip: use a ready drone', () => { drone.makeReady(); sstage = -1; hit = false; }]) };
const USBOUT = { t: 'Unplug the USB cable', d: 'The drone cannot fly while it is joined to the laptop. For flying, connect by radio on COM5 instead.', see: '', q: 'usb' };
function setupStep() {
  if (sstage < 0 && drone.ready) return [-1, HAVESETUP];
  if (sstage < 0) sstage = 0;
  const s = SETUP[sstage]; if (!s) return [-1, SETUPDONE];
  return [sstage, !hit && (s.su || s.conn) && conn !== 'on' ? drone.usb ? SCONN : SETUP[1] : s];
}

let mark = null;      // where the drone was when the current in-air step began
const PLAN = { n: 'lap', t: 'Plan the flight', d: 'Open PLAN. Press + Takeoff, click the map for each waypoint, then press + RTL to come home. Or pick a ready-made mission under Auto WP. Drag a point to move it.', see: 'You should see: a yellow path on the map and no red warnings under the table.', q: () => tab === 'plan' ? 'sample' : 'tPlan', done: () => plan.length > 2 && !planInfo.bad };
const WRITE = { n: 'lap', t: 'Write the plan to the drone', d: 'Until you press Write, the plan is only on your laptop. If you change it later, write it again.', see: 'You should see: gold dots travel along the laptop’s radio link, then the path appear in the field.', q: 'write', tab: 'plan', done: () => !dirty && !sending && drone.mission.length > 0 };
const LESSONS = VT ? vtolLessons({ drone, rc, mark: () => mark, up, down, steps: { LOOK, RCON, BATT, CONN, GPSW, LOIT, ARMS, UNPL, RCOF, PLAN, WRITE } }) : {
  hand: {
    before: [LOOK, RCON, BATT, CONN, GPSW, LOIT, ARMS,
      { n: 'rc', t: 'Take off', d: 'Push the left stick up past the middle, gently, or hold W. It stays where you leave it.', see: 'You should see: the drone lift off. The higher the stick, the faster it climbs. To stop and read, put the stick back in the middle.', q: 'gimL', done: () => drone.flown }],
    air: 3, flown: [
      { n: 'rc', t: 'Stop the climb', d: 'Let it rise above 5 m. Then bring the left stick back to the middle, where it clicks into place.', see: 'You should see: the drone hover by itself. In Loiter, the middle means “stay at this height”.', q: 'gimL', done: () => up() && drone.pos[2] > 4.5 && drone.stickClimb === 0 && Math.abs(drone.vel[2]) < 0.5 },
      { n: 'rc', t: 'Fly forward', d: 'Push the right stick up, or hold the up arrow, and go about 15 m. Then let go.', see: 'You should see: the nose dip as it speeds up. When you let go, it levels and stops.', q: 'gimR', done: () => Math.hypot(drone.pos[0] - mark[0], drone.pos[1] - mark[1]) > 14 && Math.hypot(rc.pitch, rc.roll) < 0.1 },
      { n: 'rc', t: 'Turn around', d: 'Hold the left stick to one side, or hold A or D, until the drone has made a half turn. Keep it at middle height.', see: 'You should see: the drone turn on the spot. Its red propellers mark the front. Forward on the right stick now takes you back the other way.', q: 'gimL', done: () => Math.abs(Math.atan2(Math.sin(drone.yaw - mark[3]), Math.cos(drone.yaw - mark[3]))) > 2.5 },
      { n: 'rc', t: 'Come back and land', d: 'Fly back over the pad with the right stick. The Above camera helps. Then pull the left stick just below the middle and wait.', see: 'You should see: a slow descent. The lower the stick, the faster it drops, so be gentle. If you get lost, press RTL.', q: 'gimL', done: () => drone.landed },
      { n: 'rc', t: 'Disarm', d: 'Pull the left stick to the bottom left corner and hold it for 2 seconds, or hold S and A.', see: 'You should see: the propellers stop. If you forget, they stop by themselves after a while.', q: 'gimL', done: down }, UNPL, RCOF],
    end: 'You have flown by hand from start to finish. Next, try Flight 2. To practise freely, with wind if you like, press All controls at the top.',
  },
  auto: {
    before: [LOOK, RCON, BATT, CONN, GPSW,
      PLAN, WRITE,
      { ...LOIT, n: 'lap rc' }, { ...ARMS, n: 'lap rc' },
      { n: 'lap rc', t: 'Start the mission', d: 'On the laptop, press Auto in the Actions tab. Then raise the left stick on the remote to the middle. With no hands on the remote, choose Mission_Start and press Do Action instead.', see: 'You should see: the drone lift off and follow your path.', q: () => drone.mode === 'AUTO' ? 'gimL' : 'autoBtn', tab: 'data', sub: 'actions', done: () => drone.flown }],
    air: 1, flown: [
      { n: 'lap rc', t: 'Centre the left stick', d: 'The drone ignores the sticks in Auto. But if you take over while the left stick is low, the drone will sink. Put it in the middle now, so you are ready.', see: 'You should see: THR 50% on the remote.', q: 'gimL', done: () => Math.abs(rc.thr - 0.5) < 0.1 || down() },
      { n: 'lap rc speed', t: 'Watch the flight', d: 'Watch height, battery and both radio links. To step in, flip the remote’s switch to Loiter and fly it yourself. Press Auto on the laptop to carry on, or RTL to bring it home.', see: 'The green row in PLAN is the command being flown. Click the map in DATA for “Fly to here”.', q: 'rcMode', done: down }, UNPL, RCOF],
    end: 'That is a full mission, from checks to landing. Press Reset flight to go again. To try wind or a blocked radio, press All controls at the top.',
  },
};
LESSONS.hand.box = boxOf(['Start Flight 2', () => setLesson('auto'), true]);
let wantPanel = 'firmware', lesson = 'hand', stepNo = 0, hit = false, shown = '', kept = false;      // kept: the plan is left over from the last flight. stepNo: the step on show. hit: it has been completed, so Next step is lit
const go = n => { stepNo = n; hit = false; mark = [...drone.pos, drone.yaw]; }, endOf = L => L.before.length + L.flown.findIndex(f => f.id === 'end');
function setLesson(l) {      // a different lesson starts from the beginning, with the drone back on the pad
  const other = l !== lesson; lesson = l; all('[data-flight]').forEach(b => b.setAttribute('aria-pressed', b.dataset.flight === l)); if (other) { $('reset').onclick(); plan = []; drone.mission = []; sel = -1; changed(); fillWps(); showMission(); fit(); kept = false; } go(0); shown = '';
}
function nextStep() {
  if (lesson === 'setup') { sstage++; hit = false; return; }
  const L = LESSONS[lesson], B = L.before.length, end = endOf(L);
  if (drone.flown && down() && stepNo < end) go(end); else go(drone.flown && stepNo < B ? B : stepNo + 1);
}
function guide() {
  const L = LESSONS[lesson] || { before: SETUP, flown: [] }, steps = [...L.before, ...L.flown], total = steps.length, B = L.before.length; let i, s, bad = false, note = '', pre = false, ok = null;      // ok: is this step completed? null: no Next button
  if (drone.crashed) { s = { t: 'The drone crashed', d: `It hit the ${drone.crashed}. ` + (VT && !drone.surfOk ? 'A flap moves the wrong way, so the autopilot tipped it over. Do Setup before you fly.' : !drone.motorsOk || drone.frame !== 'X' ? 'It flipped over because a motor turns the wrong way or the frame type is wrong. Do Setup before you fly.' : drone.crashed === 'ground' ? 'Come down more slowly, and stop moving sideways before you touch down.' : 'Check your height and path.') + ' Press Reset flight to try again. Your plan is kept.', see: '', q: 'reset' }; i = -1; bad = true; }
  else if (lesson === 'setup') { [i, s] = setupStep(); if (i >= 0) ok = hit = hit || (s === SETUP[i] && !!s.done()); }
  else if (!drone.flown && !drone.armed && (!drone.ready || !drone.props || drone.usb)) { i = -1; pre = true; s = !drone.ready ? NEEDSETUP : drone.usb ? USBOUT : PROPSON; }
  else {
    const end = endOf(L);
    if (!drone.flown) { if (stepNo >= B) go(0); const k = steps.findIndex((f, n) => n < stepNo && !f.done()); if (k >= 0) go(k); }      // something was undone, such as the battery: go back to it
    else if (drone.armed && stepNo >= end) go(B + L.air);
    i = stepNo; s = steps[stepNo];
    if (!s) { i = -1; s = { t: 'Flight complete', d: L.end, see: '', q: 'reset', box: L.box }; }
    else if (up() && drone.rcFs) { s = { n: 'rc', t: 'The remote is lost', d: 'The drone stopped hearing the remote, so it switched itself to RTL and is flying home.', see: 'Switch the remote back on, then flip the mode switch to take over again.', q: 'rcPower' }; bad = true; }
    else if (up() && blocked) { s = { n: 'lap rc', t: 'The laptop radio is blocked', d: `The laptop shows old data and its buttons do nothing. After ${LINK_TIMEOUT} seconds, the drone switches itself to RTL and flies home.`, see: 'The remote uses a different radio, so it still works. Flip its mode switch to take over.', q: 'cut' }; bad = true; }
    else ok = hit = stepNo < B ? drone.flown || !!s.done() : hit || !!s.done() || (down() && stepNo < end);
    if (!drone.flown && drone.armed && drone.idle > 0) note = ` Motors switch off in ${Math.max(0, Math.ceil(DISARM_DELAY - drone.idle))} s.`;
  }
  if (kept && plan.length && s.t === PLAN.t) note = ' Your plan from the last flight is still here. Use it again, or press Clear Mission to make a new one.';
  const nx = $('next'); $('nextBox').hidden = ok == null; if (nx.disabled !== !ok) nx.disabled = !ok; nx.textContent = i === total - 1 ? 'Finish' : 'Next step'; $('coach').classList.toggle('hit', !!ok);
  aim(ok ? {} : s);
  const id = i + s.t, key = id + note; if (key === shown) return; const fresh = !shown.startsWith(id); shown = key;
  $('cd').textContent = s.d + note; if (!fresh) return;
  $('ct').textContent = s.t; $('cs').textContent = s.see; $('cs').hidden = !s.see; if (s.sub && tab === 'data' && conn === 'on') setSub(s.sub); if (s.su) { wantPanel = s.su; if (page === 'setup') setup.open(s.su); }
  const over = i < 0 && !bad && !pre, head = i >= 0 ? `Step ${i + 1} of ${total}` : bad ? 'What happened' : pre ? 'Before you start' : 'Done';
  $('coach').classList.toggle('bad', bad); $('coach').classList.toggle('done', over); $('cn').textContent = head; $('num').textContent = i >= 0 ? i + 1 : over ? '✓' : '!'; $('mini').textContent = `${head}: ${s.t}`;
  $('cx').textContent = ''; if (s.box) $('cx').append(s.box);
  const C = document.body.classList; for (const n of ['lap', 'rc', 'links', 'speed']) C.toggle('n-' + n, (s.n || '').split(' ').includes(n));
  if (C.contains('focus') && !drone.flown && drone.landed) setView(s.view || (lesson === 'setup' ? 'bench' : 'desk'));
  $('show').onclick = () => {
    if (s.tab) setTab(s.tab); if (s.sub) setSub(s.sub); if (s.su) { if (page !== 'setup') setTab('setup'); if (setup.panel !== s.su) setup.open(s.su); } const e = $(typeof s.q === 'function' ? s.q() : s.q) || $('page'); all('.point').forEach(p => p.classList.remove('point'));
    void e.offsetWidth; e.classList.add('point'); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); setTimeout(() => e.classList.remove('point'), 4500);
  };
  const bar = $('dots'), list = $('steps'); bar.textContent = list.textContent = '';
  [...L.before, ...L.flown].forEach((f, k) => { const c = i < 0 ? (over ? 'ok' : '') : k < i ? 'ok' : k === i ? 'now' : ''; bar.append(el('i', null, c)); list.append(el('li', f.t, c)); });
}
// Things done by hand at the drone get a button in the step card. Anything else is outlined where it is.
const BYHAND = ['props', 'usb', 'power', 'cover', 'reset'];
let lit = null;
function aim(s) {
  let q = typeof s.q === 'function' ? s.q() : s.q; const hand = BYHAND.includes(q), go = $('go');
  go.hidden = !hand; $('show').hidden = !q || hand;
  if (hand) { const b = $(q); if (go.textContent !== b.textContent) go.textContent = b.textContent; go.disabled = b.disabled; go.dataset.help = q; go.onclick = () => { b.onclick(); ui(); }; q = ''; }
  else if (s.su) q = page !== 'setup' ? 'tSetup' : setup.panel !== s.su ? 'su-' + s.su : q;
  else if (s.tab && (page || tab !== s.tab)) q = s.tab === 'plan' ? 'tPlan' : 'tData';
  else if (s.sub && q !== 'gimL' && subTab !== s.sub) q = 'sActions';
  if (q === 'connect' && conn === 'off') { const usb = lesson === 'setup'; if ($('port').value !== (usb ? 'usb' : 'radio')) q = 'port'; else if ($('baud').value !== (usb ? '115200' : '57600')) q = 'baud'; }
  const e = q ? $(q) : null; if (e === lit) return; if (lit) lit.classList.remove('next'); lit = e; if (e) { e.classList.add('next'); if (innerWidth > 900 && e.closest('.sp,.sbody,.grid,.snav,.side')) e.scrollIntoView({ block: 'nearest' }); }
}

/* ---------- buttons ---------- */
const PAGES = {
  setup: ['SETUP', '', []],
  config: ['CONFIG', 'This screen changes how the drone behaves. The values are called parameters. This practice drone uses these fixed ones:', VT ? [['AIRSPEED_MIN', 'Slowest safe airspeed: 12 m/s. The lift motors hand over to the wing above this.'], ['AIRSPEED_CRUISE', `Airspeed between waypoints: ${SPEED.wp} m/s.`], ['ROLL_LIMIT_DEG', 'Steepest bank in FBWA: 45 degrees.'], ['Q_ENABLE', '1. The lift motors are in use.'], ['Q_TRANSITION_MS', 'The lift motors fade out over 5 seconds.'], ['Q_ASSIST_SPEED', 'Below 10 m/s, the lift motors come back to help.'], ['Q_RTL_MODE', '1. Fly home on the wing, then hover and land. The usual default is 0, which only circles over home.'], ['WP_LOITER_RAD', 'Circles are 50 m in radius.'], ['Q_OPTIONS', 'Set so that a lost remote sends the drone home. The usual default is to land where it is if it is hovering.'], ['BATT_FS_LOW_ACT', 'Battery under 20%: fly home. Under 7%: land straight away.']] : [['WP_SPD', `Speed between waypoints: ${SPEED.wp} m/s.`], ['WP_SPD_UP', `Climbing speed: ${SPEED.up} m/s.`], ['WP_SPD_DN', `Descending speed: ${SPEED.down} m/s.`], ['LAND_SPD_MS', `Speed for the last part of a landing: ${SPEED.land} m/s.`], ['RTL_ALT_M', 'Lowest height for flying home. You can change it in PLAN, as RTL Alt.'], ['FS_GCS_ENABLE', `Lost laptop link: fly home after ${LINK_TIMEOUT} seconds.`], ['BATT_FS_LOW_ACT', 'Battery under 20%: fly home. Under 7%: land straight away.'], ['DISARM_DELAY', `Motors switch off after ${DISARM_DELAY} seconds on the ground.`]]],
  sim: ['SIMULATION', 'In the real program, this screen runs a pretend drone on your computer so you can practise safely. It is called SITL, short for “software in the loop”. This page already does that job: the drone in the field is your simulated drone.', []],
};
function setTab(t) {
  page = PAGES[t] ? t : ''; if (!page) tab = t; $('ctx').hidden = true; $('laptop').dataset.scr = page ? 'page' : t; $('page').hidden = !page;
  all('.mi [data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  $('page').classList.toggle('su', page === 'setup'); if (page !== 'setup') setup.stop();
  if (page === 'setup') setup.open(lesson === 'setup' ? wantPanel : ''); else if (viewNow === 'bench' && !userView) setView('desk');
  if (page && page !== 'setup') { const [h, d, l] = PAGES[t], dl = el('dl'); for (const [a, b] of l) dl.append(el('dt', a), el('dd', b)); $('page').textContent = ''; $('page').append(el('h2', h), el('p', d), dl); }
}
function setSub(s) { subTab = s; all('[data-sub]').forEach(b => b.setAttribute('aria-selected', b.dataset.sub === s)); all('.sp').forEach(p => { p.hidden = p.id !== 'p-' + s; }); $('p-messages').scrollTop = 1e6; readouts(); }
function setView(v) { viewNow = v; all('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v)); if (world) world.setView(v, STICK.includes(drone.mode)); }
document.querySelector('.sw').id = 'rcMode';
const remote = makeRemote(drone, { quality, onChange: () => ui() });
const setup = makeSetup($('page'), { drone, send, log, linked: linkUp, plugBattery: () => $('power').onclick(), onOpen: p => { if (!userView && drone.landed && ['accel', 'compass', 'motor', 'frame', 'servo'].includes(p) && viewNow !== 'bench') setView('bench'); } });
all('[data-flight]').forEach(b => { b.onclick = () => { setLesson(b.dataset.flight); ui(); }; });
function setAll(on) { document.body.classList.toggle('focus', !on); $('allBtn').setAttribute('aria-pressed', on); $('allBtn').textContent = on ? 'One step at a time' : 'All controls'; }
$('allBtn').onclick = () => setAll(document.body.classList.contains('focus'));
$('listBtn').onclick = () => { const l = $('steps'); l.hidden = !l.hidden; $('listBtn').setAttribute('aria-expanded', !l.hidden); $('listBtn').textContent = l.hidden ? 'See all steps' : 'Hide steps'; };
$('next').onclick = () => { nextStep(); ui(); };
$('mini').onclick = () => $('coach').scrollIntoView({ behavior: 'smooth' });
setAll(false);
// The space left under the step card. style.css uses it to fit the 3D view, the remote and the laptop on one screen.
const room = () => document.documentElement.style.setProperty('--room', Math.floor(innerHeight - document.querySelector('.lay').getBoundingClientRect().top - scrollY - 10) + 'px');
new ResizeObserver(room).observe($('coach')); addEventListener('resize', room); room();
new IntersectionObserver(e => document.body.classList.toggle('away', !e[e.length - 1].isIntersecting)).observe($('ct'));      // the step name moves onto the 3D view when the card is out of sight
all('[data-tab]').forEach(b => { b.onclick = () => setTab(b.dataset.tab); });
all('[data-sub]').forEach(b => { b.onclick = () => setSub(b.dataset.sub); });
document.querySelector('.a3 [data-mode=AUTO]').id = 'autoBtn';
$('help').onclick = () => { setExplain(!explain); $('help').setAttribute('aria-pressed', explain); };
document.addEventListener('keydown', () => $('help').setAttribute('aria-pressed', explain));
all('[data-view]').forEach(b => { b.onclick = () => { userView = true; setView(b.dataset.view); }; });
all('[data-speed]').forEach(b => { b.onclick = () => { simSpeed = +b.dataset.speed; all('[data-speed]').forEach(q => q.classList.toggle('on', q === b)); }; });
all('[data-mode]').forEach(b => { b.onclick = () => send(() => drone.setMode(b.dataset.mode)); });
all('[data-add]').forEach(b => { b.onclick = () => insert(make(b.dataset.add)); });
$('connect').onclick = connect;
$('setMode').onclick = () => send(() => drone.setMode($('mode').value));
$('arm').onclick = () => send(() => drone.armed ? drone.disarm() : drone.arm());
const ACTIONS = {
  Mission_Start: () => drone.missionStart(), Loiter_Unlim: () => drone.setMode(M.loiter), Return_To_Launch: () => drone.setMode('RTL'),
  Preflight_Reboot: () => drone.reboot(), Preflight_Calibration: () => drone.zero(),
};
$('doAct').onclick = () => send(ACTIONS[$('doList').value]);
$('setWp').onclick = () => send(() => drone.setWp(+$('wpList').value));
$('resume').onclick = () => send(() => drone.resumeMission());
$('abort').onclick = () => send(() => drone.abortLanding());
$('setSpeed').onclick = () => { const v = $('spd').value = clamp(+$('spd').value || SPEED.wp, SPEED.min, SPEED.max); send(() => drone.changeSpeed(v)); };
$('setAlt').onclick = () => { const v = $('nalt').value = clamp(+$('nalt').value || 30, 3, 120); send(() => drone.landed ? 'Change Alt refused: take off first.' : drone.flyTo(drone.pos[0], drone.pos[1], v)); };
$('clearTrack').onclick = () => { trail = []; if (world) world.clearTrail(); };
$('joystick').onclick = () => log('No joystick is plugged into the laptop. Use the remote controller on the left.', 'info');
$('saveFile').onclick = saveFile; $('loadFile').onclick = () => $('file').click();
$('file').onchange = async e => { const f = e.target.files[0]; if (f) readFile(await f.text()); e.target.value = ''; };
$('wpRad').onchange = () => { $('wpRad').value = rad(); dirty = true; checks(); };
$('restart').onclick = () => send(() => drone.restartMission());
$('write').onclick = write;
$('read').onclick = () => { if (!send(() => drone.mission.length ? null : 'No mission on the drone.')) return; plan = drone.mission.map(c => ({ ...c })); $('rtlAlt').value = drone.rtlAlt; $('wpRad').value = drone.wpRadius; sel = -1; drawRows(); dirty = false; planState(); log(`Read ${plan.length} commands from the drone`, 'good'); };
$('clear').onclick = () => { kept = false; plan = []; sel = -1; changed(); };
$('rtlAlt').onchange = () => { $('rtlAlt').value = rtl(); dirty = true; checks(); };
$('defAlt').onchange = () => { $('defAlt').value = alt(); };
$('sample').onchange = e => { const s = SAMPLES[e.target.value]; e.target.value = ''; if (s) { plan = s(); sel = -1; changed(); fit(); } };
$('power').onclick = () => { const e = drone.setPower(!drone.batt); if (e) log(e, 'bad'); else if (!drone.power && conn !== 'off') { conn = 'off'; tel = null; log('Drone switched off. Disconnected.', 'info'); setSub('quick'); } };
$('usb').onclick = () => {
  const e = drone.setUsb(!drone.usb); if (e) { log(e, 'bad'); return; }
  if (!drone.usb && conn !== 'off' && (via === 'usb' || !drone.power)) { conn = 'off'; tel = null; log('USB cable unplugged. Disconnected.', 'info'); setSub('quick'); }
};
$('props').onclick = () => { const e = drone.setProps(!drone.props); if (e) log(e, 'bad'); else if (!userView && drone.landed) setView('bench'); };
$('cover').onclick = () => { const e = drone.setCover(!drone.cover); if (e) log(e, 'bad'); else if (!userView) setView('bench'); };
$('cut').onclick = () => { blocked = !blocked; if (conn === 'on') log(blocked ? 'Telemetry lost' : 'Telemetry back', blocked ? 'bad' : 'good'); };
$('drain').onclick = () => { drone.drainTo(0.21); };
$('wind').oninput = e => { drone.wind.speed = +e.target.value; $('windv').textContent = e.target.value + ' m/s'; };
$('reset').onclick = () => {
  setup.stop(); drone.reset(); remote.reset(); go(0); sstage = drone.ready ? -1 : 0; ticks.forEach(t => { t.c.checked = false; }); kept = plan.length > 0; conn = 'off'; tel = null; blocked = false; sending = null; trail = []; userView = false; $('prog').hidden = true; $('msgs').textContent = ''; $('last').textContent = ''; setSub('quick');
  if (world) world.clearTrail(); setView('desk'); planState(); shown = '';
};

/* ---------- main loop ---------- */
let telT = 0, uiT = 0, wasFlying = false;
function advance(dt) {       // dt in simulated seconds
  for (let left = dt; left > 1e-6; left -= 0.01) drone.step(Math.min(0.01, left), linkUp());
  connStep(dt); sendStep(dt);
  if (linkUp() && (telT += dt) > 0.1) {
    telT = 0; sample();
    const l = trail[trail.length - 1]; if (!tel.landed && (!l || Math.hypot(l[0] - tel.pos[0], l[1] - tel.pos[1]) > 1)) trail.push(tel.pos.slice(0, 2));
  }
  const flying = !drone.landed; if (flying && !wasFlying && !userView) setView('chase'); wasFlying = flying;
}
function ui() {
  const t = tel, up = linkUp();
  readouts();
  $('lk').textContent = conn === 'off' ? 'Not connected' : conn === 'wait' ? 'Waiting for a heartbeat from the drone…' : conn === 'params' ? `Getting parameters… ${Math.min(100, Math.round(connT * 50))}%` : up ? `Connected. ${!t.why.length || t.armed ? '' : 'PreArm: ' + t.why[0] + '.'}` : `No telemetry for ${Math.floor(drone.linkLost)} s. The numbers below are old.`;
  $('lk').className = 'lk ' + (conn === 'on' ? up ? 'good' : 'bad' : '');
  $('connT').textContent = conn === 'off' ? 'CONNECT' : 'DISCONNECT'; $('connect').classList.toggle('on', conn === 'on'); $('port').disabled = $('baud').disabled = conn !== 'off';
  document.body.classList.toggle('fly', !drone.landed); if (page === 'setup') setup.render();
  if (drone.ready && saved !== drone.modes.join()) { saved = drone.modes.join(); try { localStorage.setItem(STORE, saved); } catch { /* storage is off */ } }
  $('usb').textContent = drone.usb ? 'Unplug USB cable' : 'Plug in USB cable'; $('usb').disabled = drone.armed || !drone.landed || (!!drone.crashed && !drone.usb);
  $('props').textContent = drone.props ? 'Take propellers off' : 'Fit propellers'; $('props').disabled = drone.batt || drone.armed || !drone.landed || !!drone.crashed;
  $('power').textContent = drone.batt ? 'Unplug battery' : 'Plug in battery'; $('power').disabled = drone.armed || !drone.landed || !!drone.crashed;
  if (VT) { $('cover').textContent = drone.cover ? 'Take the tube cover off' : 'Put the tube cover on'; $('cover').disabled = drone.armed || !drone.landed || !!drone.crashed; }
  $('cut').textContent = blocked ? 'Unblock the laptop radio' : 'Block the laptop radio'; $('cut').setAttribute('aria-pressed', blocked); $('drain').disabled = !drone.batt || drone.soc <= 0.21;
  all('#rows tr').forEach((r, i) => r.classList.toggle('run', !!t && !dirty && t.started && t.cur === i));
  $('truth').textContent = drone.crashed ? 'Crashed' : !drone.power ? 'Drone is off' : drone.landed ? drone.armed ? 'On the pad, propellers spinning' : 'On the ground' : `${Math.round(drone.pos[2])} m up, ${Math.round(Math.hypot(drone.pos[0], drone.pos[1]))} m from the pad` + (VT ? `, airspeed ${Math.round(drone.airspeed)} m/s` : '');
  remote.render(); drawLinks(drone, radioUp(), signal()); const kd = $('key').children; kd[0].classList.toggle('on', rc.on && drone.power); kd[1].classList.toggle('on', radioUp());
  guide();
}
let last = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  remote.step(dt); advance(dt * simSpeed);
  if ((uiT += dt) > 0.1) { uiT = 0; ui(); drawScreens(); if (world) world.screen.needsUpdate = true; }
  if (world) world.frame(drone, dt, { linked: radioUp() || (conn === 'params' && !blocked && via !== 'usb'), quality: telQuality(), burst: !!sending, remote: rc.on && drone.power });
  requestAnimationFrame(loop);
}

$('homeLL').textContent = `Lat ${LL0[0].toFixed(5)}\nLong ${LL0[1].toFixed(5)}`; $('coords').textContent = 'Move over the map';
let saved = ''; try { saved = localStorage.getItem(STORE) || ''; } catch { /* storage is off */ }
const okModes = saved.split(','); if (okModes.length === 6 && okModes.every(m => HELP['mode:' + m])) { drone.makeReady(okModes); if (!drone.modesOk) drone.makeReady(); } else drone.makeNew();
setLesson(drone.ready ? 'hand' : 'setup'); setTab('data'); setSub('quick'); fillWps(); drawRows(); ui(); drawScreens();
window.droneSim = { drone, advance, ui, get plan() { return plan; } };     // for testing from the browser console
import('./world.js').then(m => { world = new m.World($('world'), lap, VT); setView(viewNow); showMission(); }).catch(e => { console.error(e); $('nogl').hidden = false; });
document.fonts.ready.then(drawMap);
requestAnimationFrame(loop);
