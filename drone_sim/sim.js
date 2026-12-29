// The practice world, the quadcopter's physics and its autopilot. No page or 3D code in here.
// Positions are metres from the launch pad: x east, y north, z up. Heading is radians clockwise from north.
// Modes, commands and failsafes follow the public ArduPilot Copter documentation, simplified.

const G = 9.81, RAD = Math.PI / 180;
const ORIGIN = { lat: -35.363262, lon: 149.165237 };      // the location ArduPilot's own simulator starts at
const M_LAT = 111320, M_LON = 111320 * Math.cos(ORIGIN.lat * RAD);
export const toLL = (x, y) => [ORIGIN.lat + y / M_LAT, ORIGIN.lon + x / M_LON];

export const LIMIT = 380;              // half-width of the practice area
export const DISARM_DELAY = 15;        // seconds on the ground, armed and idle, before the motors switch off
export const LINK_TIMEOUT = 5;         // seconds without the ground station before the failsafe
// What differs between the two drones. These are the quadcopter's; vtol.js swaps in its own with useVehicle() before anything runs.
export let M = { stab: 'STABILIZE', hold: 'ALT_HOLD', loiter: 'LOITER', land: 'LAND', takeoff: 'TAKEOFF', landCmd: 'LAND', modes: ['STABILIZE', 'STABILIZE', 'STABILIZE', 'ALT_HOLD', 'STABILIZE', 'LOITER'], keep: ['STABILIZE'], keepText: 'Not saved: keep STABILIZE in slot 1, 4 or 6.' };
export let PILOT = ['STABILIZE', 'ALT_HOLD', 'LOITER'];     // hovering modes a person flies with the sticks
export let STICK = PILOT;                                   // every mode a person flies with the sticks
export let HOMING = ['RTL', 'LAND'];                        // modes that are already bringing it down
export let CHOICES = ['STABILIZE', 'ALT_HOLD', 'LOITER', 'GUIDED', 'AUTO', 'RTL', 'LAND'];
export let ARM_HOLD = 5;                                    // seconds the left stick is held in the corner
export const DISARM_HOLD = 2;
export const SLOTS = [0, 3, 5];                               // the remote's three switch positions reach mode slots 1, 4 and 6
export const POSES = {        // how a person holds the drone during calibration
  level: { name: 'Level', roll: 0, pitch: 0, ask: 'Put the drone level.' }, right: { name: 'On its right side', roll: 90, pitch: 0, ask: 'Put the drone on its right side.' }, left: { name: 'On its left side', roll: -90, pitch: 0, ask: 'Put the drone on its left side.' },
  nosedown: { name: 'Nose down', roll: 0, pitch: 90, ask: 'Point the nose straight down.' }, noseup: { name: 'Nose up', roll: 0, pitch: -90, ask: 'Point the nose straight up.' }, back: { name: 'On its back', roll: 180, pitch: 0, ask: 'Put the drone on its back.' },
};
export let SPEED = { wp: 8, hover: 8, up: 2.5, down: 1.5, land: 0.5, min: 1, max: 12, room: 4 };      // room: metres to keep clear of an obstacle
const STICK_SPEED = 7, STICK_LEAN = 25 * RAD, STICK_TURN = 90 * RAD;     // full right stick, full right stick, full left stick
const ACC = 2.5, DRAG = 0.2, CAP = 5000;

export const WORLD = {
  // round footprints: the drone crashes if it is inside r and below h
  obstacles: [
    { kind: 'barn', name: 'Barn', x: -75, y: 90, r: 14, h: 10 },
    { kind: 'house', name: 'Farmhouse', x: -118, y: 62, r: 9, h: 8 },
    { kind: 'tower', name: 'Water tower', x: 125, y: 80, r: 6, h: 24 },
    { kind: 'mast', name: 'Radio mast', x: -190, y: -120, r: 3, h: 40 },
    { kind: 'wood', name: 'Woods', x: 40, y: 215, r: 48, h: 13 },
    { kind: 'wood', name: 'Woods', x: -235, y: 170, r: 60, h: 13 },
    { kind: 'wood', name: 'Woods', x: 215, y: -170, r: 55, h: 13 },
  ],
  river: [[-420, 300], [-250, 285], [-120, 300], [20, 310], [150, 270], [235, 180], [265, 60], [300, -40], [420, -90]],
  road: [[-420, -40], [-160, -30], [-40, -45], [120, -60], [420, -210]],
  fields: [
    { x: 35, y: 65, w: 90, h: 75, c: '#8a8a45' }, { x: -160, y: -170, w: 120, h: 110, c: '#6f8a42' },
    { x: 20, y: -170, w: 150, h: 120, c: '#9a8748' }, { x: 180, y: -20, w: 90, h: 70, c: '#73903f' },
    { x: -170, y: 10, w: 80, h: 60, c: '#a08c4c' },
  ],
};

/* ---------- mission commands ---------- */
export let COMMANDS = {
  TAKEOFF: { alt: true, help: 'Climb straight up to this height' },
  WAYPOINT: { pos: true, alt: true, p: 'Delay s', help: 'Fly in a straight line to this point' },
  LOITER_TIME: { pos: true, alt: true, p: 'Wait s', help: 'Fly to this point and hover for a set time' },
  DO_CHANGE_SPEED: { p: 'Speed m/s', help: 'Change flying speed from here on' },
  RETURN_TO_LAUNCH: { end: true, help: 'Fly home and land' },
  LAND: { end: true, help: 'Land where the drone is' },
};
export function useVehicle(v) { ({ M, PILOT, STICK, HOMING, CHOICES, ARM_HOLD, SPEED, COMMANDS } = v); }
export const isNav = c => c.cmd !== 'DO_CHANGE_SPEED';

// Walks through a plan as straight legs, for the checks and the time estimate.
export function planLegs(plan, rtlAlt) {
  const legs = [];
  let at = [0, 0, 0], v = SPEED.wp, wait = 0;
  const go = (to, i, vert) => { legs.push({ a: at, b: to, i, v: vert || v }); at = to; };
  for (let i = 0; i < plan.length; i++) {
    const c = plan[i];
    if (c.cmd === M.takeoff) go([at[0], at[1], Math.max(at[2], c.alt)], i, SPEED.up);
    else if (c.cmd === 'VTOL_LAND') { go([c.x, c.y, at[2]], i); go([c.x, c.y, 0], i, SPEED.land * 1.6); break; }
    else if (COMMANDS[c.cmd].pos) { go([c.x, c.y, c.alt], i); wait += c.p || 0; }
    else if (c.cmd === 'DO_CHANGE_SPEED') { if (c.p > 0) v = c.p; }
    else if (c.cmd === 'LAND') { go([at[0], at[1], 0], i, SPEED.land * 1.6); break; }
    else {
      const z = Math.max(at[2], rtlAlt);
      go([at[0], at[1], z], i, SPEED.up); go([0, 0, z], i); go([0, 0, 0], i, SPEED.land * 1.6); wait += 5; break;
    }
  }
  return { legs, wait };
}

export function checkPlan(plan, rtlAlt) {
  const issues = [], say = (level, text) => issues.push({ level, text });
  const { legs, wait } = planLegs(plan, rtlAlt);
  const len = l => Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]);
  const dist = legs.reduce((s, l) => s + len(l), 0);
  const time = legs.reduce((s, l) => { const d = len(l); return s + (d ? d / l.v + 2 : 0); }, wait);
  if (!plan.length) say('bad', 'The plan is empty. Add a ' + M.takeoff + ' first.');
  else {
    const first = plan.find(isNav);
    if (!first || first.cmd !== M.takeoff) say('bad', 'The first flying command must be ' + M.takeoff + ', or the mission will not start.');
    if (!plan.some(c => COMMANDS[c.cmd].pos && !COMMANDS[c.cmd].end)) say('warn', 'No waypoints yet. Click the map to add some.');
    const end = plan.findIndex(c => COMMANDS[c.cmd].end);
    if (end < 0) say('warn', `No RETURN_TO_LAUNCH or ${M.landCmd} at the end. ` + (M.wing ? 'The drone would switch to RTL and fly home by itself.' : 'The drone would hover at the last point until you act.'));
    else if (end < plan.length - 1) say('warn', `Commands after ${plan[end].cmd} (row ${end + 1}) will not run.`);
  }
  if (M.wing) M.wing(plan, legs, say);
  const seen = new Set();
  for (const l of legs) {
    const n = Math.max(1, Math.ceil(len(l) / 2));
    for (const o of WORLD.obstacles) for (let k = 0; k <= n; k++) {
      const p = [0, 1, 2].map(j => l.a[j] + (l.b[j] - l.a[j]) * k / n), key = o.name + l.i;
      if (Math.hypot(p[0] - o.x, p[1] - o.y) < o.r + SPEED.room && p[2] < o.h + 3 && !seen.has(key)) {
        seen.add(key);
        say('bad', `Row ${l.i + 1} passes too close to the ${o.name.toLowerCase()} (${o.h} m tall). Go higher or around it.`);
      }
    }
  }
  if (time > 11 * 60) say('warn', 'This is long for one battery (about 15 minutes in the air). Shorten it.');
  return { issues, dist, time };
}

/* ---------- the drone ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Drone {
  constructor(onMessage) {
    this.say = onMessage; this.mission = []; this.rtlAlt = 30; this.wpRadius = 2; this.wind = { speed: 0, from: 270 * RAD };
    // the remote controller: throttle 0 to 1, the rest -1 to 1 (right, forward and clockwise are positive)
    this.rc = { on: false, sw: 0, thr: 0, yaw: 0, pitch: 0, roll: 0 };
    this.makeReady(); this.reset();
  }

  // Back on the pad, switched off. The stored mission stays, as it does on a real flight controller.
  reset() {
    Object.assign(this, {
      t: 0, power: false, batt: false, usb: false, props: true, pose: 'level', lift: 0, moving: false, held: false, mag: null, test: null, rcCal: false, boot: 0, sats: 0, armed: false, mode: M.stab, crashed: null, flown: false, landed: true,
      pos: [0, 0, 0], vel: [0, 0, 0], roll: 0, pitch: 0, yaw: 0, rollR: 0, pitchR: 0, thrust: 0, motors: [0, 0, 0, 0],
      I: [0, 0, 0], used: 0, amps: 0, home: [0, 0, 0], nav: null, yawT: 0, idle: 0, cur: 0, started: false, finished: false,
      speed: SPEED.wp, linkSeen: false, linkLost: 0, linkFs: false, lowFs: false, critFs: false, wasReady: false, armedAt: 0, airTime: 0,
      rcSeen: false, rcFs: false, corner: 0, cornerDone: false, startTry: false, fence: false, note: '',
    });
  }

  setPower(on) {       // the flight battery
    if (!on && !this.landed) return 'It is still flying.';
    if (!on && this.armed) return 'Disarm first.';
    if (this.crashed && on) return 'Reset the flight first.';
    this.batt = on; if (!on) this.stopTest(); this.wake(); return null;
  }
  setUsb(on) {
    if (!this.landed || this.armed) return 'Land and disarm first.';
    if (this.crashed && on) return 'Reset the flight first.';
    this.usb = on; this.wake(); return null;
  }
  setProps(on) {
    if (this.batt) return 'Unplug the battery before you touch the propellers.';
    if (!this.landed || this.crashed) return 'Not now.';
    this.props = on; return null;
  }
  wake() {             // USB alone runs the flight controller and the radios, but not the motors
    const on = this.batt || this.usb; if (on === this.power) return;
    this.power = on; if (!on) { this.mag = null; this.rcCal = false; this.held = false; this.pose = 'level'; } this.start();
  }
  start() {
    this.boot = 0; this.sats = 0; this.wasReady = false; this.linkSeen = false; this.rcSeen = false; this.note = ''; this.cal.reboot = false;
    this.mode = this.rc.on && STICK.includes(this.swMode) ? this.swMode : M.stab;
  }
  reboot() {
    if (this.armed) return 'Reboot refused: disarm first.';
    this.start(); this.say('Autopilot restarting', 'warn'); return null;
  }

  /* ----- first-time setup. The results stay on the flight controller through a reset. ----- */
  makeNew() {
    this.cal = { accel: false, compass: false, reboot: false, radio: false, modes: false }; this.frame = null; this.modes = Array(6).fill(M.stab); this.tested = [false, false, false, false];
    const bad = Math.floor(Math.random() * 4); this.rev = [0, 1, 2, 3].map(i => i === bad);      // one motor is wired the wrong way, for the learner to find
  }
  makeReady(modes) {
    this.cal = { accel: true, compass: true, reboot: false, radio: true, modes: true }; this.frame = 'X'; this.modes = modes || [...M.modes];
    this.tested = [true, true, true, true]; this.rev = [false, false, false, false];
  }
  get swMode() { return this.modes[SLOTS[this.rc.sw]]; }
  get modesOk() { return this.cal.modes && SLOTS.some(i => this.modes[i] === M.loiter); }
  get motorsOk() { return this.tested.every(Boolean) && !this.rev.some(Boolean); }
  get ready() { const c = this.cal; return this.frame === 'X' && c.accel && c.compass && !c.reboot && c.radio && this.modesOk && this.motorsOk; }
  setFrame(f) { if (this.armed) return 'Disarm first.'; this.frame = f; this.say('Frame type set to ' + f, f === 'X' ? 'good' : 'warn'); return null; }
  saveModes(list) {
    if (!SLOTS.some(i => M.keep.includes(list[i]))) return M.keepText;
    this.modes = [...list]; this.cal.modes = true; if (this.rc.on && !this.armed && STICK.includes(this.swMode)) this.mode = this.swMode;
    this.say('Flight modes saved', 'good'); return null;
  }
  setPose(p) {
    if (this.armed || !this.landed || this.crashed) return 'Only pick up the drone when it is on the ground and disarmed.';
    if (p !== this.pose && this.mag) { this.mag.turn = 0; this.yaw = this.mag.yaw; }
    this.pose = p; this.moving = true; return null;
  }
  startMag() { if (this.armed || !this.landed) return 'Disarm first.'; this.setPose('level'); this.mag = { done: {}, turn: 0, yaw: this.yaw }; this.say('Compass calibration started', 'info'); return null; }
  testMotors(list, pct, secs) {
    if (this.armed) return 'Motor test refused: disarm first.';
    if (this.props) return 'Motor test refused: take the propellers off first.';
    if (!this.batt) return 'Motor test: the motors have no power. Plug in the battery.';
    this.test = { list: [...list], pct, secs, left: secs }; return null;
  }
  stopTest() { this.test = null; }
  swapWires(i) { if (this.batt) return 'Unplug the battery before you touch the wires.'; this.rev[i] = !this.rev[i]; this.tested[i] = false; return null; }
  bench(dt) {          // the drone on the ground, or in someone's hands
    if (this.crashed || this.pos[2] > 0) return;
    const P = POSES[this.pose], to = (v, w, r) => Math.abs(w - v) <= r * dt ? w : v + Math.sign(w - v) * r * dt, up = this.pose !== 'level' || this.mag || this.held ? this.heldAt : 0;
    this.roll = to(this.roll, P.roll * RAD, 2.6); this.pitch = to(this.pitch, P.pitch * RAD, 2.6); this.lift = to(this.lift, up, 1.8);
    this.moving = this.roll !== P.roll * RAD || this.pitch !== P.pitch * RAD || this.lift !== up;
    const m = this.mag;
    if (m && !this.moving && !m.done[this.pose]) {
      m.turn += dt / 2.5; this.yaw = wrap(m.yaw + 2 * Math.PI * m.turn);
      if (m.turn >= 1) { m.done[this.pose] = true; m.turn = 0; this.yaw = m.yaw; if (Object.keys(m.done).length === 6) { this.mag = null; this.pose = 'level'; this.cal.compass = this.cal.reboot = true; this.say('Compass calibration successful. Restart the autopilot.', 'good'); } }
    }
    const t = this.test;
    if (t) {
      const i = t.list[0], turns = t.pct >= 7; this.motors[i] = turns ? t.pct / 100 : 0; this.amps += turns ? 0.8 : 0;
      if ((t.left -= dt) <= 0) { if (turns) this.tested[i] = true; t.list.shift(); t.left = t.secs; if (!t.list.length) this.test = null; }
    }
  }

  /* ----- the remote controller ----- */
  setRc(on) {
    this.rc.on = on;
    if (on && this.power && !this.armed && STICK.includes(this.swMode)) this.mode = this.swMode;      // in the air, the pilot has to move the switch to take back control
  }
  flipSwitch(p) {      // the flight mode switch (position 0, 1 or 2), or 'RTL'
    if (p !== 'RTL') this.rc.sw = p; const m = p === 'RTL' ? p : this.swMode;
    if (!this.rc.on || !this.power) return null;
    const err = this.setMode(m); if (err) this.refuse(err); return err;
  }
  refuse(text) { this.note = text; this.say(text, 'bad'); }

  // Left stick held in a bottom corner arms or disarms, with no laptop needed.
  corners(dt) {
    if (this.rcCal || (this.usb && !this.batt)) return;
    const r = this.rc, low = r.on && r.thr < 0.05, way = low && r.yaw > 0.9 ? 1 : low && r.yaw < -0.9 ? -1 : 0;
    if (r.thr < 0.05) this.startTry = false;
    if (!way) { this.corner = 0; this.cornerDone = false; return; }
    if (this.cornerDone || (way > 0) === this.armed) return;
    this.corner += way * dt;
    if (this.corner >= ARM_HOLD) { const e = this.arm(); if (e) this.refuse(e); this.corner = 0; this.cornerDone = true; }
    else if (this.corner <= -DISARM_HOLD) { if (this.landed) this.disarm('remote'); this.corner = 0; this.cornerDone = true; }
  }

  get soc() { return clamp(1 - this.used / CAP, 0, 1); }
  get volts() { return this.batt ? 4 * (3.45 + 0.7 * this.soc) - this.amps * 0.018 : 0; }
  drainTo(soc) { this.used = Math.max(this.used, CAP * (1 - soc)); }

  preArm() {   // reasons it will not arm, in the autopilot's wording
    const w = [], c = this.cal;
    if (!this.frame) w.push('Motors: Check frame class and type');
    if (!c.accel) w.push('3D Accel calibration needed');
    if (!c.compass) w.push('Compass not calibrated'); else if (c.reboot) w.push('Compass calibrated requires reboot');
    if (!c.radio) w.push('RC not calibrated');
    if (this.pose !== 'level' || this.lift > 0.01) w.push('Leaning, put the drone down level');
    if (!this.rc.on) w.push('RC not found, switch on the remote');
    if (this.boot < 4) w.push('Gyros calibrating, keep still');
    if (this.sats < 10) w.push('Waiting for GPS 3D fix');
    else if (this.boot < 13) w.push('Need position estimate');
    if (!this.batt || this.soc < 0.2) w.push('Battery below minimum arming voltage');
    if (this.usb) w.push('Unplug the USB cable first');
    return w;
  }

  /* ----- commands sent by the ground station. Each returns null, or the reason it was refused. ----- */
  arm() {
    if (this.crashed) return 'Vehicle has crashed. Reset the flight.';
    if (this.armed) return null;
    const why = this.preArm();
    if (why.length) return 'PreArm: ' + why[0];
    if (![...PILOT, 'GUIDED'].includes(this.mode)) return `Arm: ${this.mode} mode is not armable. Switch to ${M.loiter} first.`;
    if (this.rc.thr > 0.1) return 'Arm: Throttle too high. Pull the left stick all the way down.';
    this.note = ''; this.stopTest();
    this.armed = true; this.home = [this.pos[0], this.pos[1], 0]; this.idle = 0; this.nav = null; this.armedAt = this.t;
    this.cur = 0; this.started = false; this.finished = false; this.speed = SPEED.wp;
    this.say('Arming motors', 'good');
    return null;
  }

  disarm(auto) {
    if (!this.landed && !this.crashed) return 'Refused: the drone is in the air. Land it first.';
    if (this.armed) this.say('Disarming motors' + (auto ? ' (' + auto + ')' : ''), 'info');
    this.armed = false; this.nav = null; this.started = false;
    return null;
  }

  setMode(m) {
    if (m === this.mode) return null;
    if ((m === M.stab || m === M.hold) && !this.landed && !this.rc.on) return `${m} needs a pilot on the remote controller.`;
    if (['AUTO', 'RTL', 'QRTL', 'GUIDED'].includes(m) && this.preArm().some(w => /GPS|position/.test(w))) return `Mode change to ${m} failed: requires position`;
    if (m === 'AUTO' && !this.mission.length) return 'Mode change to AUTO failed: no mission on the drone';
    this.mode = m; this.note = ''; this.say('Mode ' + m, 'info');
    if (this.landed) { this.nav = null; if (this.armed && HOMING.includes(m)) this.disarm('already on the ground'); return null; }
    if (m === 'AUTO') { this.started = true; this.startCmd(this.cur); }
    else if (m === 'RTL' || m === 'QRTL') this.startRtl();
    else if (m === M.land) this.startLand();
    else if (PILOT.includes(m) && this.rc.on) this.startPilot();
    else this.hold(this.stopPoint());
    return null;
  }

  missionStart() {
    if (!this.armed) return 'Mission start refused: the drone is not armed.';
    const first = this.mission.find(isNav);
    if (!first) return 'Mission start refused: no mission on the drone.';
    if (this.landed && first.cmd !== M.takeoff) return 'Auto: Missing Takeoff Cmd';
    if (this.landed) this.cur = 0;
    const err = this.mode !== 'AUTO' ? this.setMode('AUTO') : null;
    if (err) return err;
    if (!this.started || this.landed) { this.started = true; this.say('Mission started', 'good'); this.startCmd(this.cur); }
    return null;
  }

  restartMission() {
    if (!this.mission.length) return 'No mission on the drone.';
    this.cur = 0; this.finished = false; this.say('Mission set back to command #1', 'info');
    if (this.mode === 'AUTO' && !this.landed) this.startCmd(0);
    return null;
  }

  takeoff(alt) {
    if (this.mode !== 'GUIDED') return 'Takeoff refused: switch to GUIDED first.';
    if (!this.armed) return 'Takeoff refused: the drone is not armed.';
    if (!this.landed) return 'Takeoff refused: already flying.';
    this.startTakeoff(alt); return null;
  }

  flyTo(x, y, alt) {
    if (this.landed) return 'Fly to here refused: take off first.';
    if (this.mode !== 'GUIDED') { const e = this.setMode('GUIDED'); if (e) return e; }
    this.leg(this.pos, [x, y, alt], SPEED.wp, 0); this.say(`Guided target set, ${Math.round(alt)} m`, 'info'); return null;
  }

  setWp(i) {           // jump to a command in the stored mission
    if (!this.mission[i]) return 'Set WP failed: that command is not on the drone.';
    this.cur = i; this.finished = false; this.say(`Current command set to #${i + 1}`, 'info');
    if (this.mode === 'AUTO' && !this.landed) this.startCmd(i);
    return null;
  }

  resumeMission() {
    if (this.landed) return 'Resume refused: the drone is on the ground. Use Mission_Start.';
    if (!this.mission.length) return 'No mission on the drone.';
    this.cur = Math.max(0, Math.min(this.cur, this.mission.length) - 1); this.finished = false;
    if (this.mode !== 'AUTO') return this.setMode('AUTO');
    this.startCmd(this.cur); return null;
  }

  changeSpeed(v) {
    this.speed = v; const n = this.nav;
    if (n && n.type === 'leg' && Math.hypot(n.dir[0], n.dir[1]) > 0.3) n.v = Math.min(v, n.cap);
    this.say(`Speed set to ${v} m/s`, 'info'); return null;
  }

  abortLanding() {
    if (this.landed || !this.nav || this.nav.type !== 'land') return 'Abort refused: the drone is not landing.';
    const up = Math.max(10, this.pos[2]), p = this.pos;
    this.flyTo(p[0], p[1], up); this.say('Landing aborted, climbing', 'warn'); return null;
  }

  loadMission(list, rtlAlt, wpRadius) {
    this.mission = list.map(c => ({ ...c })); this.rtlAlt = rtlAlt; if (wpRadius) this.wpRadius = wpRadius;
    if (this.cur >= list.length) this.cur = 0;
    this.say(`Mission: ${list.length} commands stored`, 'good');
    if (this.mode === 'AUTO' && !this.landed) this.startCmd(this.cur);
  }

  /* ----- what the autopilot is doing now ----- */
  stopPoint() {
    const v = Math.hypot(this.vel[0], this.vel[1]), k = v / (2 * ACC);
    return [this.pos[0] + this.vel[0] * k, this.pos[1] + this.vel[1] * k, Math.max(2, this.pos[2] + this.vel[2] * 0.4)];
  }
  startPilot() { this.nav = { type: 'pilot', p: [...this.pos], u: this.landed ? [0, 0, 0] : [...this.vel], spool: 0.8 }; this.yawT = this.yaw; }
  // What the left stick asks for in Loiter and Altitude Hold: nothing in the middle fifth, climb above it, descend below it.
  get stickClimb() { const h = this.rc.thr; return h > 0.6 ? (h - 0.6) / 0.4 * SPEED.up : h < 0.4 ? (h - 0.4) / 0.4 * SPEED.down : 0; }
  pilot(dt, n) {
    const climb = this.stickClimb, dead = v => Math.abs(v) < 0.05 ? 0 : v;
    if (this.landed) {
      if (climb <= 0) { n.p = [...this.pos]; n.u = [0, 0, 0]; n.spool = 0.8; return null; }
      if ((n.spool -= dt) > 0) return null;
    }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = dead(this.rc.pitch) * STICK_SPEED, r = dead(this.rc.roll) * STICK_SPEED;
    const want = [f * s + r * c, f * c - r * s, climb], was = [...n.u], d = [want[0] - n.u[0], want[1] - n.u[1]], m = Math.hypot(...d), k = m ? Math.min(1, ACC * 1.3 * dt / m) : 0;
    n.u[0] += d[0] * k; n.u[1] += d[1] * k; n.u[2] += clamp(want[2] - n.u[2], -ACC * dt, ACC * dt);
    for (let i = 0; i < 3; i++) { const reach = i < 2 ? 4 : 1.5; n.p[i] = clamp(n.p[i] + n.u[i] * dt, this.pos[i] - reach, this.pos[i] + reach); }
    return { p: n.p, v: n.u, a: [(n.u[0] - was[0]) / dt, (n.u[1] - was[1]) / dt, 0] };
  }
  hold(p, secs) { this.nav = { type: 'hold', p: [...p], left: secs == null ? Infinity : secs }; }
  startTakeoff(alt) { this.nav = { type: 'takeoff', alt, z: 0, u: 0, spool: 1.5, xy: [this.pos[0], this.pos[1]] }; this.say(`Takeoff to ${alt} m`, 'info'); }
  startLand(xy) { this.nav = { type: 'land', xy: xy || this.stopPoint(), z: this.pos[2] }; }
  startRtl() {
    const z = Math.max(this.pos[2], this.rtlAlt), p = this.stopPoint();
    this.nav = null; this.leg(p, [p[0], p[1], z], SPEED.up, 0); this.nav.rtl = 'climb';
  }
  leg(a, b, v, vEnd, u0) {
    const d = [0, 1, 2].map(i => b[i] - a[i]), L = Math.hypot(...d), dir = L > 1e-6 ? d.map(q => q / L) : [0, 0, 0];
    const vz = Math.abs(dir[2]), cap = vz > 0.01 ? (dir[2] > 0 ? SPEED.up : SPEED.down) / vz : Infinity;
    this.nav = { type: 'leg', a: [...a], b: [...b], dir, L, s: 0, u: u0 || 0, v: Math.min(v, cap), cap, vEnd };
    if (Math.hypot(d[0], d[1]) > 3) this.yawT = Math.atan2(d[0], d[1]);
  }

  startCmd(i, u0) {
    const m = this.mission;
    while (i < m.length && !isNav(m[i])) {
      if (m[i].p > 0) { this.speed = m[i].p; this.say(`Speed set to ${m[i].p} m/s`, 'info'); }
      i++;
    }
    this.cur = Math.min(i, m.length);
    if (i >= m.length) {
      this.finished = true; this.cur = m.length; this.hold(this.stopPoint());
      this.say('Mission complete. No RTL or LAND, so holding here.', 'warn'); return;
    }
    const c = m[i];
    if (c.cmd === 'TAKEOFF') {
      if (this.landed) this.startTakeoff(c.alt);
      else this.leg(this.pos, [this.pos[0], this.pos[1], Math.max(c.alt, this.pos[2])], SPEED.up, 0);
    } else if (c.cmd === 'LAND') this.startLand();
    else if (c.cmd === 'RETURN_TO_LAUNCH') this.startRtl();
    else {
      const from = u0 && this.nav && this.nav.at ? this.nav.at : this.pos, to = [c.x, c.y, c.alt];
      let vEnd = 0;     // carry speed through a gentle corner, stop for a sharp one or a delay
      const n = m[i + 1];
      if (n && COMMANDS[n.cmd].pos && !c.p) {
        const p = [to[0] - from[0], to[1] - from[1]], q = [n.x - to[0], n.y - to[1]], k = Math.hypot(...p) * Math.hypot(...q);
        vEnd = Math.max(1.2, k ? this.speed * (p[0] * q[0] + p[1] * q[1]) / k * 0.9 : 0);
      }
      this.leg(from, to, this.speed, vEnd, u0);
    }
  }

  arrived() {        // the current leg, takeoff or timed hover has finished
    const n = this.nav;
    if (n.rtl) {
      if (n.rtl === 'climb') { const z = n.b[2]; this.leg(n.b, [this.home[0], this.home[1], z], SPEED.hover, 0); this.nav.rtl = 'home'; }
      else if (n.rtl === 'home') { this.hold(n.b, 5); this.nav.rtl = 'wait'; }
      else this.startLand(this.landAt || this.home);
      return;
    }
    if (this.mode === 'AUTO') {
      const c = this.mission[this.cur];
      if (n.type === 'leg' && c && c.p > 0 && COMMANDS[c.cmd].pos) { this.say(`Reached command #${this.cur + 1}, waiting ${c.p} s`, 'info'); this.hold(n.b, c.p); return; }
      if (n.type !== 'hold') this.say(`Reached command #${this.cur + 1}`, 'info');
      this.startCmd(this.cur + 1, n.type === 'leg' ? n.vEnd : 0); return;
    }
    this.hold(n.b || [n.xy[0], n.xy[1], n.alt]);
  }

  // Returns the point to track and its velocity, or null for motors idling on the ground.
  guide(dt) {
    const n = this.nav, z0 = [0, 0, 0];
    if (!n) return null;
    if (n.type === 'pilot') return this.pilot(dt, n);
    if (n.type === 'takeoff') {
      if ((n.spool -= dt) > 0) return null;
      n.u = Math.min(n.u + ACC * 0.6 * dt, SPEED.up, Math.sqrt(2 * ACC * 0.5 * Math.max(0, n.alt - n.z)) + 0.05);
      n.z = Math.min(n.alt, n.z + n.u * dt);
      if (this.pos[2] > n.alt - 0.4) this.arrived();
      return { p: [n.xy[0], n.xy[1], n.z], v: [0, 0, n.u] };
    }
    if (n.type === 'hold') { if ((n.left -= dt) <= 0) this.arrived(); return { p: n.p || n.b, v: z0 }; }
    if (n.type === 'land') {
      const off = Math.hypot(this.pos[0] - n.xy[0], this.pos[1] - n.xy[1]);
      const u = off > 3 ? 0 : this.pos[2] > 10 ? SPEED.down : SPEED.land;
      n.z -= u * dt;
      return { p: [n.xy[0], n.xy[1], Math.max(n.z, this.pos[2] - 1.5)], v: [0, 0, -u] };
    }
    const at = n.a.map((q, i) => q + n.dir[i] * n.s);
    const u0 = n.u, lag = Math.hypot(at[0] - this.pos[0], at[1] - this.pos[1], at[2] - this.pos[2]);
    if (lag < 8) {
      n.u = Math.min(n.u + ACC * 0.8 * dt, n.v, Math.sqrt(n.vEnd ** 2 + 2 * ACC * 0.8 * Math.max(0, n.L - n.s)) + 0.03);
      n.s = Math.min(n.L, n.s + n.u * dt);
    } else n.u = Math.max(0, n.u - ACC * dt);
    const p = n.a.map((q, i) => q + n.dir[i] * n.s), left = Math.hypot(...n.b.map((q, i) => q - this.pos[i]));
    const v = n.s < n.L ? n.dir.map(q => q * n.u) : z0;
    n.at = p;       // a plain waypoint counts as reached inside the WP radius; a stop has to be exact
    if (n.vEnd ? left < this.wpRadius : n.s >= n.L && left < 0.8) this.arrived();
    const push = clamp((n.u - u0) / dt, -ACC, ACC);     // planned acceleration, so the drone leans early instead of catching up
    return { p, v, a: n.dir.map(q => q * push) };
  }

  failsafes(dt, link) {
    if (link) { this.linkSeen = true; this.linkLost = 0; this.linkFs = false; }
    else if (this.linkSeen) this.linkLost += dt;
    if (this.linkSeen && this.linkLost > LINK_TIMEOUT && !this.linkFs) {
      this.linkFs = true;
      if (this.armed && this.landed) this.disarm('ground station lost');
      else if (this.armed && !HOMING.includes(this.mode)) { this.say('GCS Failsafe - RTL', 'bad'); this.setMode('RTL'); }
    }
    if (this.rc.on) { this.rcSeen = true; this.rcFs = false; }
    else if (this.rcSeen && !this.rcFs) {
      this.rcFs = true;
      if (this.armed && this.landed) this.disarm('remote lost');
      else if (this.armed && !HOMING.includes(this.mode)) { this.say('Radio Failsafe - RTL', 'bad'); this.setMode('RTL'); }
    }
    if (!this.armed || this.landed) return;
    const out = Math.max(Math.abs(this.pos[0]), Math.abs(this.pos[1])) > LIMIT + 30 || this.pos[2] > 128;
    if (out && !this.fence) { this.say('Fence breached - RTL', 'bad'); this.note = 'Fence breached, flying home'; if (!HOMING.includes(this.mode)) this.setMode('RTL'); }
    this.fence = out;
    if (this.soc < 0.2 && !this.lowFs) {
      this.lowFs = true; this.say(`Battery 1 is low ${this.volts.toFixed(1)} V, failsafe - RTL`, 'bad');
      if (!HOMING.includes(this.mode)) this.setMode('RTL');
    }
    if (this.soc < 0.07 && !this.critFs) { this.critFs = true; this.say('Battery 1 is critical, failsafe - ' + M.land, 'bad'); this.setMode(M.land); }
  }

  windNow() { const w = this.wind.speed * (1 + 0.2 * Math.sin(this.t * 0.7) + 0.12 * Math.sin(this.t * 1.9 + 1)); return [-Math.sin(this.wind.from) * w, -Math.cos(this.wind.from) * w, 0]; }

  crash(what) {
    this.crashed = what; this.armed = false; this.nav = null; this.motors = [0, 0, 0, 0]; this.thrust = 0;
    this.vel = [this.vel[0] * -0.2, this.vel[1] * -0.2, this.vel[2] * 0.3];
    this.say(`Crash: Disarming (hit the ${what})`, 'bad');
  }

  step(dt, link) {
    this.t += dt;
    if (this.power) {
      this.boot += dt; this.sats = Math.min(15, Math.floor(Math.max(0, this.boot - 2) * 1.5));
      const ready = !this.preArm().length;
      if (ready && !this.wasReady) this.say('EKF3 is using GPS. Ready to arm.', 'good');
      this.wasReady = ready;
      this.corners(dt); this.failsafes(dt, link);
    }
    const p = this.pos, v = this.vel;
    if (!this.armed) {
      this.motors = [0, 0, 0, 0]; this.thrust = 0; this.amps = this.batt ? 0.4 : 0; this.bench(dt); this.used += this.amps * dt / 3.6;
      if (p[2] > 0) {     // falling after a crash
        v[2] -= G * dt; for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
        this.roll += 3 * dt; this.pitch += 2 * dt;
        if (p[2] <= 0) { p[2] = 0; this.vel = [0, 0, 0]; this.landed = true; }
      }
      return;
    }

    if (this.fw) { this.wing(dt); return; }      // flying on the wing: see vtol.js
    if (this.rc.on && PILOT.includes(this.mode) && !this.nav) this.startPilot();
    const flown = this.nav && this.nav.type === 'pilot', stab = flown && this.mode === M.stab, thr = this.rc.thr;
    const g = !this.props ? null : stab ? (this.landed && thr < 0.53 ? null : { p: [...p], v: [...v] }) : this.guide(dt), wind = this.windNow();
    if (!g && this.landed) {
      const spin = stab ? Math.max(0.12, thr * 0.9) : 0.12;
      this.motors = [spin, spin, spin, spin]; this.thrust = 1; this.amps = 2; this.used += this.amps * dt / 3.6;
      if (this.mode === 'AUTO' && !this.nav && this.rc.on && thr > 0.15 && !this.startTry) { this.startTry = true; const e = this.missionStart(); if (e) this.refuse(e); }     // raising the throttle starts the mission
      this.idle = !this.props || !this.nav || (flown && (stab ? thr < 0.1 : this.stickClimb <= 0)) ? this.idle + dt : 0;
      if (this.idle > DISARM_DELAY) this.disarm(`no takeoff for ${DISARM_DELAY} s`);
      return;
    }
    if (!g) { this.hold(this.stopPoint()); return; }
    const byLean = flown && this.mode !== M.loiter;       // the right stick sets the lean itself, so wind pushes the drone away
    if (byLean) this.I[0] = this.I[1] = 0; if (stab) this.I[2] = 0;

    // position error -> wanted velocity -> wanted acceleration -> lean angle and thrust
    const ex = g.p[0] - p[0], ey = g.p[1] - p[1], eh = Math.hypot(ex, ey), k = eh > 5 ? 5 / eh : 1;
    const vt = [g.v[0] + ex * k * 0.7, g.v[1] + ey * k * 0.7, clamp(g.v[2] + 1.2 * (g.p[2] - p[2]), -SPEED.down * 1.3, SPEED.up * 1.3)];
    const a = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const e = vt[i] - v[i];
      if (!this.landed) this.I[i] = clamp(this.I[i] + 0.4 * e * dt, -4, 4);
      a[i] = 2 * e + this.I[i] + (g.a ? g.a[i] : 0);
    }
    const ah = Math.hypot(a[0], a[1]), lim = G * Math.tan(25 * RAD);
    if (ah > lim) { a[0] *= lim / ah; a[1] *= lim / ah; }
    a[2] = clamp(a[2], -4, 5);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const fwd = a[0] * s + a[1] * c, right = a[0] * c - a[1] * s;
    const pT = this.landed ? 0 : byLean ? this.rc.pitch * STICK_LEAN : Math.atan2(fwd, G), rT = this.landed ? 0 : byLean ? this.rc.roll * STICK_LEAN : Math.atan2(right, G);   // pitch: nose down is positive
    const pA = 70 * (pT - this.pitch) - 13 * this.pitchR, rA = 70 * (rT - this.roll) - 13 * this.rollR;
    this.pitchR += pA * dt; this.rollR += rA * dt; this.pitch += this.pitchR * dt; this.roll += this.rollR * dt;
    const yawR = flown ? (this.landed || Math.abs(this.rc.yaw) < 0.05 ? 0 : this.rc.yaw * STICK_TURN) : this.pos[2] > 2 ? clamp(2 * wrap(this.yawT - this.yaw), -60 * RAD, 60 * RAD) : 0;
    this.yaw = wrap(this.yaw + yawR * dt);
    const tilt = Math.cos(this.pitch) * Math.cos(this.roll);
    const power = stab ? G * (thr < 0.5 ? 0.1 + thr * 1.8 : 1 + (thr - 0.5) * 1.6) : (G + a[2]) / tilt;     // Stabilize: the left stick is the motor power
    this.thrust += (clamp(power, 1, 2 * G) - this.thrust) * Math.min(1, dt / 0.06);

    // X frame, ArduPilot numbering: 1 front right, 2 back left, 3 front left, 4 back right
    const base = this.thrust / (2 * G), pm = clamp(pA * 0.004, -0.15, 0.15), rm = clamp(rA * 0.004, -0.15, 0.15), ym = yawR * 0.03;
    this.motors = [base - pm - rm + ym, base + pm + rm + ym, base - pm + rm - ym, base + pm - rm - ym].map(m => clamp(m, 0.05, 1));

    const T = this.thrust, ff = T * Math.sin(this.pitch), rr = T * Math.sin(this.roll);
    v[0] += (ff * s + rr * c - DRAG * (v[0] - wind[0])) * dt;
    v[1] += (ff * c - rr * s - DRAG * (v[1] - wind[1])) * dt;
    v[2] += (T * tilt - G - DRAG * v[2]) * dt;
    if (this.landed) { v[0] = v[1] = 0; if (v[2] < 0) v[2] = 0; }
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    this.amps = 1 + this.hoverA * Math.pow(T / G, 1.5); this.used += this.amps * dt / 3.6;

    if (p[2] > 0.15 && this.landed && (this.frame !== 'X' || this.rev.some(Boolean))) { this.crash('ground'); return; }     // wrong wiring or frame: it flips straight over
    if (p[2] > 0.15) { this.landed = false; this.flown = true; this.airTime += dt; }
    if (!this.landed && p[2] <= 0.02) {
      const hit = v[2], slide = Math.hypot(v[0], v[1]);
      p[2] = 0; this.vel = [0, 0, 0]; this.I = [0, 0, 0]; this.roll = this.pitch = this.rollR = this.pitchR = 0; this.landed = true;
      if (hit < -3 || (flown && slide > 3)) this.crash('ground');
      else if (flown) { this.say('Touched down', 'info'); this.startPilot(); }
      else { if (this.mode === 'AUTO') { this.finished = true; this.say('Mission complete', 'good'); } this.disarm('landed'); }
      return;
    }
    this.bump();
  }
  bump() { const p = this.pos; for (const o of WORLD.obstacles) if (p[2] < o.h && Math.hypot(p[0] - o.x, p[1] - o.y) < o.r + 0.4) { this.crash(o.name.toLowerCase()); return; } }
}
Drone.prototype.hoverA = 18;       // amps to hover
Drone.prototype.heldAt = 1.1;      // metres off the pad while someone holds it
