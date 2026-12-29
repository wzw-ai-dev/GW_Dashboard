// The SETUP screen: frame type, sensor and remote calibration, flight modes and the motor test.
// The drone keeps the results (sim.js). This file is the screen and the order of prompts.
import { POSES, SLOTS, CHOICES, M } from './sim.js';
import { pwmIn } from './rc.js';

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const svg = (tag, a, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; return e; };

// Test letters run clockwise from the front right motor. `cw` is the way each must turn, seen from above.
export const MOTORS = [{ l: 'A', i: 0, at: 'front right', cw: false, x: 178, y: 62 }, { l: 'B', i: 3, at: 'back right', cw: true, x: 178, y: 178 }, { l: 'C', i: 1, at: 'back left', cw: false, x: 62, y: 178 }, { l: 'D', i: 2, at: 'front left', cw: true, x: 62, y: 62 }];
const POSE_ORDER = ['level', 'right', 'left', 'nosedown', 'noseup', 'back'];
const CHAN = ['Roll', 'Pitch', 'Throttle', 'Yaw', 'Mode switch'], LO = 1130, HI = 1870;
const RANGES = ['0 to 1230', '1231 to 1360', '1361 to 1490', '1491 to 1620', '1621 to 1749', '1750 and up'];

export function makeSetup(host, { drone: d, send, log, linked, plugBattery, onOpen }) {
  const VT = !!d.q;      // the VTOL plane has a parameter list and servos, and no Frame Type screen
  let panel = 'firmware', built = '', accel = -1, radio = null, tick = () => {}, body = null;
  const NAV = [['firmware', 'Install Firmware'], ['', 'Mandatory Hardware'], VT ? ['params', 'Full Parameter List', () => d.q.live] : ['frame', 'Frame Type', () => d.frame === 'X'], ['accel', 'Accel Calibration', () => d.cal.accel], ['compass', 'Compass', () => d.cal.compass && !d.cal.reboot], ['radio', 'Radio Calibration', () => d.cal.radio],
    ['modes', 'Flight Modes', () => d.modesOk], ...(VT ? [['servo', 'Servo Output', () => d.surfOk]] : []), ['esc', 'ESC Calibration'], ['failsafe', 'FailSafe'], ['', 'Optional Hardware'], ['motor', 'Motor Test', () => d.motorsOk]];

  const btn = (text, id, help, fn) => { const b = el('button', text); b.type = 'button'; if (id) b.id = id; b.dataset.help = help; b.onclick = () => { fn(); render(); }; return b; };
  const row = (...n) => { const r = el('div', null, 'srow'); r.append(...n); return r; };
  const para = (t, cls) => el('p', t, cls);
  const hands = (text, ...n) => { const h = el('div', null, 'hands'); h.id = 'hands'; h.append(el('b', 'In your hands'), para(text), ...n); return h; };
  const stop = () => { accel = -1; radio = null; d.rcCal = false; d.mag = null; d.held = false; d.stopTest(); if (d.landed && !d.armed) d.setPose('level'); };

  function poses() {
    const r = el('div', null, 'poses'); r.id = 'poses';
    const list = POSE_ORDER.map(p => { const b = btn(POSES[p].name, 'pose-' + p, 'su:pose', () => { const e = d.setPose(p); if (e) log(e, 'bad'); }); r.append(b); return [p, b]; });
    return { r, tick: () => list.forEach(([p, b]) => { b.setAttribute('aria-pressed', d.pose === p); b.classList.toggle('did', !!(d.mag && d.mag.done[p])); }) };
  }

  const PANELS = {
    firmware() {
      body.append(para('Firmware is the autopilot software that runs on the flight controller. With a real board, you pick your type of drone here and the program loads the right version over the USB cable.'), para(`This practice drone comes with ArduPilot ${VT ? 'Plane' : 'Copter'} already loaded, so there is nothing to do here.` + (VT ? ' A VTOL plane uses the Plane firmware, not Copter.' : '')));
    },
    frame() {
      body.append(para('Tell the autopilot what shape the drone is, so it knows where each motor sits. Look at the drone: its four arms make an X when the front points forward.'));
      const r = el('div', null, 'frames');
      for (const [id, name, lines] of [['PLUS', 'Plus', [[30, 6, 30, 54], [6, 30, 54, 30]]], ['X', 'X', [[12, 12, 48, 48], [48, 12, 12, 48]]], ['H', 'H', [[12, 8, 12, 52], [48, 8, 48, 52], [12, 30, 48, 30]]]]) {
        const b = btn('', 'frame-' + id, 'su:frame', () => send(() => d.setFrame(id))), s = svg('svg', { viewBox: '0 0 60 60', 'aria-hidden': 'true' });
        for (const [a, c, e, f] of lines) s.append(svg('line', { x1: a, y1: c, x2: e, y2: f }));
        const ends = id === 'PLUS' ? [[30, 6], [54, 30], [30, 54], [6, 30]] : [[12, 10], [48, 10], [48, 50], [12, 50]]; for (const [x, y] of ends) s.append(svg('circle', { cx: x, cy: y, r: 6 }));
        b.append(s, name); b.setAttribute('aria-pressed', d.frame === id); r.append(b);
      }
      body.append(r); if (d.frame && d.frame !== 'X') body.append(para('This drone is not that shape. With the wrong frame type, it would flip over on take-off.', 'bad'));
    },
    params() {
      body.append(para('Parameters are the autopilot’s settings. The Plane firmware can also run lift motors, but that part is off until you set Q_ENABLE to 1. In the real program, this list is under CONFIG.'));
      const t = el('div', null, 'parms'), line = (n, v, about) => { const r = el('label'); r.append(el('b', n), v, el('span', about)); t.append(r); }, s = el('select'); s.id = 'qEnable'; s.dataset.help = 'su:qenable';
      for (const v of ['0', '1']) { const o = el('option', v); o.selected = v === String(+(pend == null ? d.q.on : pend)); s.append(o); } s.onchange = () => { pend = s.value === '1'; };
      line('Q_ENABLE', s, '1 turns the lift motors on. 0 is a plain aeroplane.');
      if (d.q.live) { line('Q_FRAME_CLASS', el('i', '1'), 'Quad: four lift motors.'); line('Q_FRAME_TYPE', el('i', '1'), 'X layout. It matches this drone.'); line('AIRSPEED_MIN', el('i', '12'), 'Metres per second. Below this the wing cannot carry the drone.'); line('Q_TRANSITION_MS', el('i', '5000'), 'Milliseconds the lift motors take to fade out.'); line('Q_RTL_MODE', el('i', '1'), 'Fly home on the wing, then hover and land.'); }
      body.append(t, row(btn('Write Params', 'qWrite', 'su:qwrite', () => send(() => { const e = d.writeQ(pend == null ? d.q.on : pend); pend = null; return e; })), btn('Reboot autopilot', 'qBoot', 'su:reboot', () => send(() => d.reboot()))));
      if (d.q.on && !d.q.live) body.append(para('Written. Restart the autopilot, and the rest of the lift motor settings will appear.', 'ask')); else if (d.q.live) body.append(para('The lift motors are switched on.', 'good'));
    },
    servo() {
      body.append(para('A servo is a small motor that moves a flap on the wing or tail. Check that each flap moves the right way. If one is wrong, the autopilot would push the drone further over instead of levelling it.'));
      const rows = d.SURF.map((q, i) => {
        const r = el('div', null, 'sv'), t = el('div', null, 'tr'), f = el('i'), l = el('label'), c = el('input'), st = el('em'); c.type = 'checkbox'; c.id = 'rev' + i; c.checked = d.srev[i]; c.onchange = () => { d.reverse(i); render(); };
        l.dataset.help = 'su:rev'; l.append(c, 'Reverse'); t.append(f); r.append(el('b', `${q.n} ${q.name}`), t, l, el('p', q.check), st); body.append(r); return { r, f, st };
      });
      const say = para('', 'ask'); say.setAttribute('role', 'status'); body.append(say);
      tick = () => {
        rows.forEach((r, i) => { const v = d.surf[i]; r.f.style.width = 50 + v * 45 + '%'; r.r.classList.toggle('moved', d.stested[i]); const w = Math.abs(v) < 0.25 ? '' : `Now: ${d.SURF[i].say(v)}`; if (r.st.textContent !== w) r.st.textContent = w; });
        const w = !d.batt ? 'The servos have no power yet. Plug in the battery.' : !d.rc.on ? 'Switch the remote on.' : d.mode !== 'FBWA' ? 'Flip the switch on the remote to FBWA.' : !d.stested.every(Boolean) ? 'Move the sticks as described, right to the end, and watch the flaps.' : d.surfOk ? 'All three flaps move the right way.' : 'All three tested. Did each one do what its line says? Tick Reverse on the one that did not, then test it again.';
        if (say.textContent !== w) say.textContent = w;
      };
    },
    accel() {
      const run = accel >= 0;
      body.append(para('The motion sensors must learn which way is down. You place the drone on each of its six sides and hold it still each time.'));
      if (!run) { body.append(row(btn(d.cal.accel ? 'Calibrate Accel again' : 'Calibrate Accel', 'accelGo', 'su:accel', () => send(() => { if (d.armed) return 'Disarm first.'; d.setPose('level'); d.held = true; accel = 0; return null; })), ...(d.cal.accel ? [btn('Calibrate Level', 'levelGo', 'su:level', () => send(() => { d.say('Level calibration done', 'good'); return null; }))] : []))); if (d.cal.accel) body.append(para('Calibration successful.', 'good')); return; }
      const want = POSE_ORDER[accel], p = poses();
      body.append(para(`${accel + 1} of 6. ${POSES[want].ask}`, 'ask'), hands('Turn the drone, wait until it is still, then press Click when Done.', p.r), row(btn('Click when Done', 'accelNext', 'su:done', () => {
        if (d.pose !== want) { log(`The drone is not in that position yet. ${POSES[want].ask}`, 'warn'); return; }
        if (d.moving) { log('Hold it still first, then press again.', 'warn'); return; }
        if (++accel < 6) return; accel = -1; d.held = false; d.setPose('level'); d.cal.accel = true; d.say('Accelerometer calibration successful', 'good');
      }), btn('Cancel', '', 'su:cancel', stop)));
      tick = p.tick;
    },
    compass() {
      body.append(para('The compass must learn to ignore the metal and wires on the drone itself. You turn the drone a full circle with each side facing down. Do this outside, away from cars, phones and metal tables.'));
      if (!d.mag) {
        if (d.cal.reboot) { body.append(para('Calibration successful. The new compass values are used after a restart.', 'good'), row(btn('Reboot autopilot', 'reboot', 'su:reboot', () => send(() => d.reboot())))); return; }
        body.append(row(btn(d.cal.compass ? 'Start again' : 'Start', 'magGo', 'su:mag', () => send(() => d.startMag())))); if (d.cal.compass) body.append(para('Calibration successful.', 'good')); return;
      }
      const p = poses(), bar = el('div', null, 'mbar'), i = el('i'), s = el('span'); bar.append(i, s); bar.dataset.help = 'su:magbar';
      body.append(bar, hands('Choose a side to face down. The drone then turns one full circle. Do all six.', p.r), row(btn('Cancel', '', 'su:cancel', stop)));
      tick = () => { p.tick(); if (!d.mag) return; const n = Object.keys(d.mag.done).length, k = (n + d.mag.turn) / 6; i.style.width = 100 * k + '%'; s.textContent = `Compass 1: ${Math.round(100 * k)}%, ${n} of 6 sides done`; };
    },
    radio() {
      body.append(para('The autopilot must learn how far each stick on your remote moves. The bars below move as you move the sticks. Pitch moves the opposite way to the stick, which is normal.'));
      const bars = CHAN.map((n, i) => { const r = el('div', null, 'ch'), t = el('div', null, 'tr'), f = el('i'), a = el('u'), b = el('u'), v = el('span'); r.dataset.help = 'su:ch' + i; t.append(f, a, b); r.append(el('b', n), t, v); body.append(r); return { f, a, b, v }; });
      const x = v => Math.max(0, Math.min(100, (v - 1000) / 10)) + '%';
      if (!radio) body.append(row(btn(d.cal.radio ? 'Calibrate Radio again' : 'Calibrate Radio', 'radioGo', 'su:radio', () => send(() => {
        if (!d.rc.on) return 'Switch the remote on first.'; if (d.batt) return 'Unplug the battery first, so the motors cannot start.'; if (d.props) return 'Take the propellers off first.';
        radio = { step: 1, min: pwmIn(d.rc), max: pwmIn(d.rc) }; d.rcCal = true; return null;
      }))));
      else if (radio.step === 1) body.append(para('Move both sticks slowly all the way around their edges. Then press all three positions of the mode switch. Red lines mark the ends reached.', 'ask'), row(btn('Click when Done', 'radioNext', 'su:done', () => {
        const left = CHAN.filter((n, i) => radio.min[i] > LO || radio.max[i] < HI); if (left.length) { log(`Not finished: move ${left.join(', ')} to both ends.`, 'warn'); return; } radio.step = 2;
      }), btn('Cancel', '', 'su:cancel', stop)));
      else body.append(para('Let go of the right stick and pull the left stick all the way down. Then press OK.', 'ask'), row(btn('OK', 'radioNext', 'su:done', () => {
        const r = d.rc; if (r.thr > 0.02 || Math.abs(r.yaw) + Math.abs(r.pitch) + Math.abs(r.roll) > 0.05) { log('The left stick must be all the way down and the rest centred.', 'warn'); return; }
        radio = null; d.rcCal = false; d.cal.radio = true; d.say('Radio calibration saved', 'good');
      })));
      if (d.cal.radio && !radio) body.append(para('Calibration saved.', 'good'));
      tick = () => {
        const p = pwmIn(d.rc);
        bars.forEach((b, i) => {
          b.f.style.width = p[i] ? x(p[i]) : 0; b.v.textContent = p[i] || 'off'; b.a.hidden = b.b.hidden = !radio; if (!radio) return;
          if (p[i] && radio.step === 1) { radio.min[i] = Math.min(radio.min[i], p[i]); radio.max[i] = Math.max(radio.max[i], p[i]); }
          b.a.style.left = x(radio.min[i]); b.b.style.left = x(radio.max[i]);
        });
      };
    },
    modes() {
      body.append(para('Choose which flight mode each position of the remote’s switch gives you. The switch on this remote has three positions, which use slots 1, 4 and 6. ' + (VT ? 'Modes that start with Q hover on the lift motors. FBWA flies on the wing.' : 'Keep Stabilize in one of them, because it works without GPS.')));
      const head = el('p', null, 'cur'), t = el('div', null, 'modes'), rows = [];
      for (let i = 0; i < 6; i++) {
        const pos = SLOTS.indexOf(i), l = el('label'), s = el('select'); s.id = 'slot' + (i + 1); s.dataset.help = 'mode:';
        for (const c of CHOICES) { const o = el('option', c); o.selected = c === d.modes[i]; s.append(o); }
        l.append(el('b', 'Flight Mode ' + (i + 1)), s, el('span', 'PWM ' + RANGES[i] + (pos >= 0 ? `, switch position ${pos + 1}` : ', not used here'))); t.append(l); rows.push({ l, s });
      }
      body.append(head, t, row(btn('Save Modes', 'saveModes', 'su:saveModes', () => send(() => d.saveModes(rows.map(r => r.s.value))))));
      if (d.cal.modes) body.append(para(d.modesOk ? 'Saved. The labels on the remote have changed to match.' : VT ? 'Saved, but the first flight needs both QLOITER and FBWA on the switch.' : 'Saved, but no switch position gives Loiter. The first flight needs it.', d.modesOk ? 'good' : 'bad'));
      tick = () => { const on = d.rc.on; head.textContent = on ? `Current mode: ${d.mode}. Current PWM: 5:${pwmIn(d.rc)[4]}` : 'Switch the remote on to see which slot is active.'; rows.forEach((r, i) => r.l.classList.toggle('now', on && SLOTS[d.rc.sw] === i)); };
    },
    esc() { body.append(para('An ESC is the small controller that drives each motor. This step teaches all four the same “stop” and “full power” signals, so the motors start together.'), para('How you do it depends on the ESC, and many modern ones do not need it. The ones on this practice drone do not.')); },
    failsafe() { body.append(para('Here you choose what the drone does when something goes wrong. On a real drone, check these yourself before flying. Never assume they are on.'), para('This practice drone has these fixed:'), (() => { const u = el('ul'); for (const t of ['Remote lost: fly home.', 'Laptop link lost for 5 seconds: fly home.', 'Battery under 20%: fly home. Under 7%: land straight away.']) u.append(el('li', t)); return u; })()); },
    motor() {
      body.append(para((VT ? 'This tests the four lift motors, not the one at the back that pushes. ' : '') + 'Spin one motor at a time. Check that the right one turns, and that it turns the way its arrow shows. The letters go clockwise from the front right.'));
      const s = svg('svg', { viewBox: '0 0 240 240', class: 'mdia', role: 'img', 'aria-label': 'Drone from above. A front right and C back left must turn anticlockwise. B back right and D front left must turn clockwise.' }), marks = {};
      s.append(svg('line', { x1: 62, y1: 62, x2: 178, y2: 178 }), svg('line', { x1: 178, y1: 62, x2: 62, y2: 178 }), svg('rect', { x: 96, y: 88, width: 48, height: 64, rx: 8 }), svg('path', { d: 'M120 96l9 14h-18z', class: 'nose' }), svg('text', { x: 120, y: 24 }, 'FRONT'));
      for (const m of MOTORS) {
        const g = svg('g', { transform: `translate(${m.x} ${m.y})` }), q = m.cw ? 1 : -1; g.append(svg('circle', { r: 27 }));
        g.append(svg('path', { d: `M${-q * 28} -26A38 38 0 0 1 ${q * 28} -26`.replace('0 0 1', m.cw ? '0 0 1' : '0 0 0'), class: 'arr' }), svg('path', { d: `M${q * 34} -17l${-q * 14} -3l${q * 10} -10z`, class: 'tipp' }));
        const k = svg('g', { class: 'tape' }); k.append(svg('line', { x1: -22, y1: 0, x2: 22, y2: 0 }), svg('circle', { cx: 22, cy: 0, r: 5 })); g.append(k, svg('text', { y: 6 }, m.l)); s.append(g); marks[m.i] = { k, g };
      }
      const num = (id, text, v, lo, hi, help) => { const l = el('label', text + ' ', 'nl'), n = el('input'); Object.assign(n, { type: 'number', id, value: v, min: lo, max: hi }); l.dataset.help = help; l.append(n); return l; };
      const pct = num('mtPct', 'Throttle %', opts.pct, 1, 20, 'su:pct'), dur = num('mtDur', 'Duration (s)', opts.dur, 1, 10, 'su:dur');
      const go = list => () => { opts.pct = Math.max(1, Math.min(20, +pct.lastChild.value || 10)); opts.dur = Math.max(1, Math.min(10, +dur.lastChild.value || 3)); send(() => d.testMotors(list, opts.pct, opts.dur)); };
      const bs = el('div', null, 'mbs'), one = MOTORS.map(m => { const b = btn('Test motor ' + m.l, 'mt' + m.l, 'su:mt', go([m.i])); bs.append(b); return b; });
      bs.append(btn('Test all in Sequence', 'mtAll', 'su:mtall', go(MOTORS.map(m => m.i))), btn('Stop all motors', 'mtStop', 'su:mtstop', () => d.stopTest()));
      const say = para('', 'ask'); say.setAttribute('role', 'status'); const wrap = el('div', null, 'mwrap'), rt = el('div'); rt.append(row(pct, dur), bs, say); wrap.append(s, rt); body.append(wrap);
      const bat = btn('', 'mtBatt', 'power', plugBattery), sw = MOTORS.map(m => btn('Motor ' + m.l, 'swap' + m.l, 'su:swap', () => { const e = d.swapWires(m.i); log(e || `Two wires swapped on motor ${m.l}. Test it again.`, e ? 'bad' : 'good'); }));
      body.append(hands('The motors need battery power. If one turns the wrong way, unplug the battery and swap any two of its three wires.', row(bat), el('p', 'Swap two wires on:'), row(...sw)));
      tick = () => {
        bat.textContent = d.batt ? 'Unplug battery' : 'Plug in battery';
        const now = d.test ? d.test.list[0] : -1, spin = now >= 0 && d.motors[now] > 0;
        for (const m of MOTORS) { const cw = m.cw !== d.rev[m.i], o = marks[m.i]; o.k.setAttribute('class', 'tape' + (spin && m.i === now ? cw ? ' cw' : ' ccw' : '')); o.g.setAttribute('class', m.i === now ? 'on' : ''); }
        one.forEach((b, i) => b.classList.toggle('did', d.tested[MOTORS[i].i]));
        const m = MOTORS.find(q => q.i === now), t = !m ? d.tested.every(Boolean) ? d.motorsOk ? 'All four turn the right way.' : 'All four tested. Did each one follow its arrow?' : '' : spin ? `Motor ${m.l} (${m.at}) is turning ${m.cw !== d.rev[m.i] ? 'clockwise' : 'anticlockwise'}.` : `Motor ${m.l} is not turning. Raise Throttle % to 10.`;
        if (say.textContent !== t) say.textContent = t;
      };
    },
  };
  let pend = null;      // a parameter changed on screen but not written yet
  const opts = { pct: 10, dur: 3 };

  function render() {
    const up = linked(), need = !up && panel !== 'firmware'; if (need && (accel >= 0 || radio || d.mag)) stop();
    const key = [panel, need, accel, radio && radio.step, !!d.mag, d.frame, JSON.stringify([d.cal, d.q, d.srev]), d.modes.join(), NAV.map(n => n[2] && n[2]() ? 1 : 0).join('')].join('|');
    if (key !== built) {
      const was = document.activeElement && host.contains(document.activeElement) ? document.activeElement.id : ''; built = key; tick = () => {}; host.textContent = '';
      const nav = el('div', null, 'snav'); body = el('div', null, 'sbody');
      for (const [id, name, ok] of NAV) { if (!id) { nav.append(el('span', name)); continue; } const b = btn(name, 'su-' + id, 'su:nav-' + id, () => open(id)); b.setAttribute('aria-pressed', id === panel); if (ok && ok()) { b.classList.add('ok'); b.setAttribute('aria-label', name + ', done'); } nav.append(b); }
      host.append(nav, body); body.append(el('h2', NAV.find(n => n[0] === panel)[1]));
      if (need) body.append(para('Connect to the drone first. For setup, use the USB cable: plug it in, choose COM7 at the top right, then press CONNECT.')); else PANELS[panel]();
      if (was && document.getElementById(was)) document.getElementById(was).focus({ preventScroll: true });
    }
    if (!need) tick();
  }
  function open(p) { if (p && p !== panel) { stop(); panel = p; } built = ''; render(); onOpen(panel); }
  return { open, render, stop, get panel() { return panel; } };
}
