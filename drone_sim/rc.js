// The remote controller: two sticks, a power button and the flight mode switch. Mode 2 layout, the most common one:
// left stick = throttle and turn, right stick = move. Works by mouse, touch (both sticks at once) and keyboard.
import { ARM_HOLD, DISARM_HOLD, STICK, SLOTS, M } from './sim.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CENTRE = 0.07;                         // throttle this close to the middle clicks into it
const KEYS = { KeyW: ['thr', 1], KeyS: ['thr', -1], KeyD: ['yaw', 1], KeyA: ['yaw', -1], ArrowUp: ['pitch', 1], ArrowDown: ['pitch', -1], ArrowRight: ['roll', 1], ArrowLeft: ['roll', -1] };

const SW = [1100, 1500, 1900];
// What the receiver sends the flight controller: roll, pitch, throttle, yaw, mode switch. Zero when the remote is off.
export const pwmIn = r => r.on ? [r.roll, -r.pitch, r.thr * 2 - 1, r.yaw].map(v => Math.round(1500 + v * 400)).concat(SW[r.sw]) : [0, 0, 0, 0, 0];

export function makeRemote(drone, { quality, onChange }) {
  const rc = drone.rc, held = new Set(), drag = { L: null, R: null };
  const click = () => { if (Math.abs(rc.thr - 0.5) < CENTRE) rc.thr = 0.5; };

  // ----- sticks -----
  const stick = (id, set, letGo) => {
    const g = $('gim' + id), move = e => {
      const r = g.getBoundingClientRect(), pad = r.width * 0.15, q = (v, lo, size) => clamp((v - lo - pad) / (size - 2 * pad), 0, 1) * 2 - 1;
      set(q(e.clientX, r.left, r.width), -q(e.clientY, r.top, r.height)); draw();
    };
    g.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); g.setPointerCapture(e.pointerId); drag[id] = e.pointerId; move(e); });
    g.addEventListener('pointermove', e => { if (drag[id] === e.pointerId) move(e); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) g.addEventListener(ev, e => { if (drag[id] === e.pointerId) { drag[id] = null; letGo(); draw(); } });
  };
  const near = v => Math.abs(v) < 0.08 ? 0 : v;
  stick('L', (x, y) => { rc.yaw = near(x); rc.thr = (y + 1) / 2; if (rc.thr < 0.03) rc.thr = 0; click(); }, () => { rc.yaw = 0; });      // the throttle stays where you leave it
  stick('R', (x, y) => { rc.roll = near(x); rc.pitch = near(y); }, () => { rc.roll = rc.pitch = 0; });

  // ----- keyboard -----
  const typing = () => document.activeElement && document.activeElement.matches('input:not([type=range]):not([type=checkbox]),select,textarea');
  addEventListener('keydown', e => {
    if (!KEYS[e.code] || !rc.on || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Arrow') && !drone.armed && !drone.rcCal) return;            // arrows still scroll the page until the motors are live
    e.preventDefault(); held.add(e.code);
  });
  addEventListener('keyup', e => { if (held.delete(e.code) && KEYS[e.code][0] === 'thr') click(); });
  addEventListener('blur', () => held.clear());

  function step(dt) {       // real seconds
    const want = { yaw: 0, pitch: 0, roll: 0 }; let thr = 0;
    for (const k of held) { const [a, s] = KEYS[k]; if (a === 'thr') thr += s; else want[a] += s; }
    if (thr) rc.thr = clamp(rc.thr + thr * 0.55 * dt, 0, 1);
    const go = (a, free) => { if (!free) return; const d = want[a] - rc[a], m = (want[a] ? 3.5 : 7) * dt; rc[a] = Math.abs(d) < m ? want[a] : rc[a] + Math.sign(d) * m; };
    go('yaw', drag.L == null); go('pitch', drag.R == null); go('roll', drag.R == null);
  }

  // ----- switches -----
  $('rcPower').onclick = () => { drone.setRc(!rc.on); if (!rc.on) held.clear(); onChange(); };
  const sw = [...document.querySelectorAll('[data-sw]')];
  sw.forEach((b, i) => { b.onclick = () => { drone.flipSwitch(i); onChange(); }; });
  const NAMES = { STABILIZE: 'Stabilize', ALT_HOLD: 'Alt Hold', LOITER: 'Loiter', GUIDED: 'Guided', AUTO: 'Auto', LAND: 'Land', RTL: 'RTL', QSTABILIZE: 'QStabilize', QHOVER: 'QHover', QLOITER: 'QLoiter', QLAND: 'QLand', QRTL: 'QRTL', FBWA: 'FBWA' };
  $('rcRtl').onclick = () => { drone.flipSwitch('RTL'); onChange(); };

  function draw() {
    const put = (id, x, y) => { $(id).style.left = 50 + x * 35 + '%'; $(id).style.top = 50 - y * 35 + '%'; };
    put('nubL', rc.yaw, rc.thr * 2 - 1); put('nubR', rc.roll, rc.pitch);
  }
  const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
  function render() {
    draw(); const on = rc.on, d = drone, fly = !d.landed, mine = STICK.includes(d.mode), wing = d.mode === 'FBWA', linked = on && d.power, pct = Math.round(rc.thr * 100);
    $('rcBody').classList.toggle('off', !on); $('rcPower').setAttribute('aria-pressed', on);
    sw.forEach((b, i) => { const m = d.modes[SLOTS[i]], n = `${i + 1} ${NAMES[m]}`; b.setAttribute('aria-pressed', on && rc.sw === i); if (b.textContent !== n) { b.textContent = n; b.dataset.help = 'mode:' + m; } }); $('rcRtl').setAttribute('aria-pressed', on && d.power && /RTL$/.test(d.mode));
    $('gimL').setAttribute('aria-valuenow', pct);
    text('lcd1', !on ? '' : !d.power ? 'NO DRONE' : d.mode); text('lcd2', !on ? '' : `THR ${pct}%   SIG ${linked ? Math.round(quality() * 100) : 0}%`);
    const c = d.corner, hold = c > 0 ? `ARMING ${Math.ceil(ARM_HOLD - c)}` : c < 0 ? `DISARMING ${Math.ceil(DISARM_HOLD + c)}` : '';
    text('lcd3', !on ? '' : hold || (!d.power ? '' : d.crashed ? 'CRASHED' : d.armed ? 'ARMED' : 'DISARMED')); $('lcd3').className = d.armed || c > 0 ? 'hot' : '';
    const stab = d.mode === M.stab; text('capUp', wing ? 'faster' : stab ? 'more power' : 'climb'); text('capDn', wing ? 'slower' : stab ? 'less power' : 'descend'); text('capF', wing ? 'nose down' : 'forward'); text('capB', wing ? 'nose up' : 'back');
    let hint = 'Drag the sticks, or use the keys W A S D and the arrows.';
    if (!on && d.usb) hint = 'The remote is off.';
    else if (!on) hint = 'Switch the remote on before you power the drone.';
    else if (d.rcCal) hint = 'Calibrating: move both sticks to every edge, then press switch positions 1, 2 and 3.';
    else if (d.note) hint = d.note;
    else if (d.usb) hint = 'The drone will not arm while the USB cable is in, so it is safe to move the sticks.';
    else if (d.armed && !d.props) hint = 'The motors are live, but there are no propellers. Disarm, unplug the battery and fit them.';
    else if (wing && !fly) hint = 'FBWA is for flying on the wing. Flip the switch to QLoiter to take off.';
    else if (d.power && !d.armed && mine) hint = `To arm: hold the left stick in its bottom right corner for ${ARM_HOLD} seconds (keys S and D).`;
    else if (d.armed && !fly && mine) hint = 'Push the left stick above the middle to take off. To disarm, hold it bottom left for 2 seconds.';
    else if (d.armed && !fly && d.mode === 'AUTO') hint = 'Raise the left stick to start the mission.';
    else if (wing && fly && rc.thr < 0.35) hint = 'Too slow to fly on the wing. Raise the left stick, or flip to QLoiter to hover.';
    else if (fly && !mine) hint = rc.thr < 0.4 ? 'The drone is flying itself. Put the left stick in the middle now, or it will sink when you take over.' : 'The drone is flying itself. Flip the mode switch to take over.';
    else if (fly && stab) hint = 'You control the power directly. Around the middle keeps height, but only just.';
    text('rcHint', hint); $('rcHint').classList.toggle('bad', !!(on && d.note));
  }
  return { step, render, reset() { Object.assign(rc, { on: false, sw: 0, thr: 0, yaw: 0, pitch: 0, roll: 0 }); held.clear(); } };
}

/* ---------- how the signals travel ---------- */
export function drawLinks(drone, laptopUp, q) {
  const rc = drone.rc.on && drone.power, on = (id, v) => $(id).classList.toggle('on', !!v), set = (id, s) => { if ($(id).textContent !== s) $(id).textContent = s; };
  on('lkRemote', drone.rc.on); on('lkRx', drone.power); on('lkFc', drone.power); on('lkMot', drone.armed); on('lkLap', true); on('lkTel', drone.power);
  on('wRc', rc); on('wRx', rc); on('wTel', laptopUp); on('wTf', laptopUp); on('wMot', drone.armed);
  set('qRc', rc ? Math.round(q * 100) + '%' : 'no link'); set('qTel', laptopUp ? Math.round(q * 100) + '%' : 'no link');
  (drone.push == null ? drone.motors : [...drone.motors, drone.push]).forEach((m, i) => { const h = 34 * m; $('mb' + i).setAttribute('height', h); $('mb' + i).setAttribute('y', 92 - h); });
}
