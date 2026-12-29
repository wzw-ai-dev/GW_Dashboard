// The VTOL plane: four lift motors to hover, one motor at the back to push it forward, and a wing to carry it.
// It hovers with the quadcopter's code in sim.js. This file adds flying on the wing and the change between the two.
// Modes, commands and speeds follow the public ArduPilot Plane "QuadPlane" documentation, simplified.
import { Drone, SLOTS, SPEED, M, isNav } from './sim.js';

const G = 9.81, RAD = Math.PI / 180, PUSH = 5.5, DRAG = PUSH / 22 ** 2;      // full push gives 22 m/s in level flight
export const AIR = { min: 12, assist: 10, fade: 5, circle: 50 };             // AIRSPEED_MIN, Q_ASSIST_SPEED, Q_TRANSITION_MS in seconds, WP_LOITER_RAD
const NEAR = AIR.circle * 1.5;      // closer to home than this, it goes back hovering
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dead = v => Math.abs(v) < 0.05 ? 0 : v;

const HOVER = ['QSTABILIZE', 'QHOVER', 'QLOITER'];
export const VTOL = {
  M: { stab: 'QSTABILIZE', hold: 'QHOVER', loiter: 'QLOITER', land: 'QLAND', takeoff: 'VTOL_TAKEOFF', landCmd: 'VTOL_LAND', modes: ['QHOVER', 'QSTABILIZE', 'QSTABILIZE', 'FBWA', 'QSTABILIZE', 'QLOITER'], keep: HOVER, keepText: 'Not saved: keep a hovering mode (QHOVER or QLOITER) in slot 1, 4 or 6.',
    wing(plan, legs, say) {       // extra plan checks for something that cannot stop or turn on the spot
      const up = plan.find(c => c.cmd === 'VTOL_TAKEOFF'); if (up && up.alt < 20) say('warn', 'Take off to at least 20 m. The drone can lose height while it changes to forward flight.');
      for (const l of legs) { const d = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]); if (d > 3 && d < 60 && plan[l.i].cmd !== 'RETURN_TO_LAUNCH') say('warn', `Row ${l.i + 1} is only ${Math.round(d)} m from the point before. The drone needs about 60 m to turn.`); }
    } },
  PILOT: HOVER, STICK: [...HOVER, 'FBWA'], HOMING: ['RTL', 'QRTL', 'QLAND'], CHOICES: ['QSTABILIZE', 'QHOVER', 'QLOITER', 'FBWA', 'GUIDED', 'AUTO', 'RTL', 'QRTL', 'QLAND'], ARM_HOLD: 3,
  SPEED: { wp: 16, hover: 6, up: 2.5, down: 1.5, land: 0.5, min: 13, max: 20, room: 15 },
  COMMANDS: {
    VTOL_TAKEOFF: { alt: true, help: 'Climb straight up to this height' }, WAYPOINT: { pos: true, alt: true, help: 'Fly through this point' }, LOITER_TIME: { pos: true, alt: true, p: 'Wait s', help: 'Circle this point' },
    DO_CHANGE_SPEED: { p: 'Speed m/s', help: 'Change flying speed' }, RETURN_TO_LAUNCH: { end: true, help: 'Fly home and land' }, VTOL_LAND: { pos: true, end: true, help: 'Fly to this point, hover and land' },
  },
};

export class Vtol extends Drone {
  reset() {
    super.reset();
    // fw: flying forward. stage: wait (gaining speed), fade (lift motors fading out), wing. hov: share of the weight on the lift motors.
    Object.assign(this, { fw: false, stage: '', hov: 0, as: 0, push: 0, slip: [0, 0], surf: [0, 0, 0], cover: true, zeroed: false, landAt: null });
  }

  /* ----- setup ----- */
  makeNew() { super.makeNew(); this.q = { on: false, live: false }; const bad = Math.floor(Math.random() * 3); this.srev = [false, false, false]; this.wired = [0, 1, 2].map(i => i === bad); this.stested = [false, false, false]; }
  makeReady(modes) { super.makeReady(modes); this.q = { on: true, live: true }; this.srev = [false, false, false]; this.wired = [false, false, false]; this.stested = [true, true, true]; }
  get modesOk() { return super.modesOk && SLOTS.some(i => this.modes[i] === 'FBWA'); }
  wrong(i) { return this.srev[i] !== this.wired[i]; }       // wired: this servo turns the other way. srev: the Reverse box is ticked to make up for it
  get surfOk() { return this.stested.every((t, i) => t && !this.wrong(i)); }
  get ready() { return super.ready && this.q.live && this.surfOk; }
  start() { super.start(); this.q.live = this.q.on; this.frame = this.q.on ? 'X' : null; this.zeroed = false; }
  writeQ(on) { if (this.armed) return 'Disarm first.'; this.q.on = on; this.say(`Q_ENABLE set to ${on ? 1 : 0}. Restart the autopilot to use it.`, on ? 'good' : 'warn'); return null; }
  reverse(i) { this.srev[i] = !this.srev[i]; this.stested[i] = false; this.say(`SERVO${this.SURF[i].n}_REVERSED set to ${this.srev[i] ? 1 : 0}`, 'info'); }
  setCover(on) { if (this.armed || !this.landed || this.crashed) return 'Not now: only touch the drone when it is disarmed.'; this.cover = on; return null; }
  zero() {
    if (this.armed || !this.landed) return 'Preflight calibration refused: disarm first.';
    if (!this.cover) return 'Put the cover on the airspeed tube first. Wind blowing into it would give a wrong zero.';
    this.zeroed = true; this.say('Airspeed 1 calibrated', 'good'); return null;
  }
  preArm() { const w = super.preArm(); return this.q.live ? w : ['Lift motors are off: set Q_ENABLE to 1 and reboot', ...w.filter(s => !/frame class/.test(s))]; }

  // Flaps as drawn: 1 is full. Aileron: right one up. Elevator: up. Rudder: right.
  flaps(dt) {
    const r = this.rc, hand = this.mode === 'FBWA'; let w = [0, 0, 0];
    if (this.batt && !this.crashed) {
      if (!this.armed && hand && r.on) { w = [dead(r.roll) - this.roll / 0.8, -dead(r.pitch) + this.pitch / 0.6, dead(r.yaw)]; [r.roll, r.pitch, r.yaw].forEach((v, i) => { if ((i === 1 ? -v : v) > 0.85) this.stested[i] = true; }); }
      else if (this.fw) w = [this.rollCmd * 2.2, clamp(this.vel[2] * 0.12 + Math.abs(this.roll) * 0.25, -0.6, 0.6), (hand ? dead(r.yaw) : 0) + this.roll * 0.25];
    }
    w.forEach((v, i) => { const t = clamp(v, -1, 1) * (this.wrong(i) ? -1 : 1); this.surf[i] += (t - this.surf[i]) * Math.min(1, dt * 9); });
  }

  /* ----- speed through the air ----- */
  along() { const w = this.windNow(), s = Math.sin(this.yaw), c = Math.cos(this.yaw); return (this.vel[0] - w[0]) * s + (this.vel[1] - w[1]) * c; }
  get airspeed() { return !this.power || this.cover ? 0 : Math.max(0, this.fw ? this.as : this.landed ? 0 : this.along()); }

  toWing() {
    if (this.fw) return; const w = this.windNow(), s = Math.sin(this.yaw), c = Math.cos(this.yaw), a = this.along();
    this.as = a; this.slip = [this.vel[0] - w[0] - a * s, this.vel[1] - w[1] - a * c]; this.fw = true; this.stage = 'wait'; this.hov = 1; this.rollCmd = 0;
    this.say(`Transition started, airspeed ${Math.max(0, a).toFixed(1)}`, 'info');
  }
  toHover() {
    if (!this.fw) return; Object.assign(this, { fw: false, stage: '', hov: 0, push: 0, I: [0, 0, 0], rollR: 0, pitchR: 0, thrust: G });
    this.say('Lift motors on, slowing to a hover', 'info');
  }

  /* ----- modes and commands ----- */
  setMode(m) {
    if (m === this.mode) return null;
    if (m === 'FBWA') {
      if (!this.landed && !this.rc.on) return 'FBWA needs a pilot on the remote controller.';
      this.mode = m; this.note = ''; this.nav = null; this.say('Mode FBWA', 'info'); if (!this.landed) this.toWing(); return null;
    }
    const e = super.setMode(m); if (e) return e;
    if (this.landed) return m === 'AUTO' && this.armed ? this.missionStart() : null;      // an armed VTOL plane takes off as soon as it is in Auto
    if (this.fw && (HOVER.includes(m) || m === 'QLAND')) this.toHover();
    if (this.fw && m === 'GUIDED') this.wingTo([...this.pos], Infinity);
    return null;
  }
  flyTo(x, y, alt) {
    if (this.landed) return 'Fly to here refused: take off first.';
    if (this.mode !== 'GUIDED') { const e = this.setMode('GUIDED'); if (e) return e; }
    this.wingTo([x, y, Math.max(20, alt)], Infinity); this.say(`Guided target set, ${Math.round(Math.max(20, alt))} m. It will circle there.`, 'info'); return null;
  }
  changeSpeed(v) { this.speed = v; this.say(`Airspeed set to ${v} m/s`, 'info'); return null; }
  abortLanding() {
    if (this.landed || !this.nav || this.nav.type !== 'land') return 'Abort refused: the drone is not landing.';
    this.flyTo(this.pos[0], this.pos[1], 30); this.say('Landing aborted, climbing', 'warn'); return null;
  }
  // Fly on the wing to a point. secs: circle it for that long; leave it out to fly straight through.
  wingTo(to, secs) { this.toWing(); this.nav = { type: 'wing', a: [...this.pos], b: [...to], circle: secs != null, left: secs || 0 }; }
  away() { return Math.hypot(this.pos[0] - this.landAt[0], this.pos[1] - this.landAt[1]); }
  approach(z) {        // go back to where it will land, on the wing if that is far
    if (this.away() > NEAR) { this.wingTo([this.landAt[0], this.landAt[1], z]); this.nav.rtl = 'wing'; } else this.brake([this.landAt[0], this.landAt[1], z]);
  }
  brake(to) {
    const v = this.fw ? Math.hypot(this.vel[0], this.vel[1]) : 0; this.toHover(); if (this.mode === 'RTL') { this.mode = 'QRTL'; this.say('Mode QRTL', 'info'); }
    this.leg(this.pos, to, Math.max(v, SPEED.hover), 0, v); this.nav.rtl = 'home';
  }
  startRtl() {
    this.landAt = [this.home[0], this.home[1]]; const z = Math.max(this.pos[2], this.rtlAlt);
    if (this.fw) this.approach(z); else super.startRtl();       // hovering: climb first
  }
  arrived() { const n = this.nav; if (n.rtl === 'climb') this.approach(n.b[2]); else super.arrived(); }
  startCmd(i) {
    const m = this.mission;
    while (i < m.length && !isNav(m[i])) { if (m[i].p > 0) this.changeSpeed(m[i].p); i++; }
    this.cur = Math.min(i, m.length);
    if (i >= m.length) { this.finished = true; this.say('Mission complete, changing mode to RTL', 'warn'); this.mode = 'RTL'; this.startRtl(); return; }
    const c = m[i];
    if (c.cmd === M.takeoff) { if (this.landed) this.startTakeoff(c.alt); else if (this.fw || this.pos[2] > c.alt - 1) this.startCmd(i + 1); else this.leg(this.pos, [this.pos[0], this.pos[1], c.alt], SPEED.up, 0); }
    else if (c.cmd === 'VTOL_LAND') { this.landAt = [c.x, c.y]; this.approach(Math.max(20, this.pos[2])); }
    else if (c.cmd === 'RETURN_TO_LAUNCH') this.startRtl();
    else this.wingTo([c.x, c.y, c.alt], c.cmd === 'LOITER_TIME' ? c.p : undefined);
  }

  // The autopilot's steering on the wing: follow the line to the next point, or circle it.
  steer(dt) {
    const n = this.nav, p = this.pos, b = n.b, d = Math.hypot(b[0] - p[0], b[1] - p[1]), gs = Math.hypot(this.vel[0], this.vel[1]), course = gs > 3 ? Math.atan2(this.vel[0], this.vel[1]) : this.yaw;
    let want, lean = 0, z = b[2];
    if (n.circle && d < AIR.circle * 2) {
      const R = AIR.circle; want = Math.atan2(p[0] - b[0], p[1] - b[1]) + Math.PI / 2 + clamp((d - R) / R * 1.5, -1, 1) * 1.25; lean = Math.atan(gs * gs / (G * R)) * clamp(2 - Math.abs(d - R) / 15, 0, 1);
      if (d < R * 1.3 && (n.left -= dt) <= 0) { this.say(`Reached command #${this.cur + 1}`, 'info'); this.startCmd(this.cur + 1); }
    } else {
      const L = Math.hypot(b[0] - n.a[0], b[1] - n.a[1]) || 1, u = [(b[0] - n.a[0]) / L, (b[1] - n.a[1]) / L], s = (p[0] - n.a[0]) * u[0] + (p[1] - n.a[1]) * u[1], k = Math.min(L, Math.max(0, s) + 40);
      want = d < 40 && !n.rtl ? Math.atan2(u[0], u[1]) : Math.atan2(n.a[0] + u[0] * k - p[0], n.a[1] + u[1] * k - p[1]); z = n.a[2] + (b[2] - n.a[2]) * clamp(s / L * 1.3, 0, 1);
      if (n.rtl) { if (d < gs * gs / 4 + 14) this.brake(b); }
      else if (!n.circle && (d < this.wpRadius || s >= L)) { this.say(`Reached command #${this.cur + 1}`, 'info'); this.startCmd(this.cur + 1); }
    }
    const climb = clamp(0.6 * (z - p[2]), -2.5, 3), off = wrap(want - this.yaw);
    if (this.hov > 0.5 && this.as < 6) return { roll: 0, climb, turn: clamp(1.5 * off, -1, 1), thr: Math.abs(off) > 0.35 ? 0 : 0.95 };      // turn on the spot first, then go
    const as = Math.max(8, this.as);
    return { roll: clamp(Math.atan(gs * 1.1 * wrap(want - course) / G) + lean, -40 * RAD, 40 * RAD), climb, turn: 0, thr: this.stage === 'wait' ? 0.95 : clamp((DRAG * as * as + G * climb / as) / PUSH + 0.25 * (this.speed - this.as), 0, 1) };
  }

  wing(dt) {
    const p = this.pos, v = this.vel, r = this.rc, hand = this.mode === 'FBWA'; if (!hand && !this.nav) { this.wingTo([...p], Infinity); }
    const c = hand ? { roll: dead(r.roll) * 45 * RAD, thr: r.thr, turn: dead(r.yaw) } : this.steer(dt); if (!this.fw) return;

    // the change from lift motors to wing. The autopilot only trusts the airspeed sensor, so a covered tube means it never finishes.
    const read = this.airspeed;
    if (this.stage === 'wait') { this.hov = Math.min(1, this.hov + dt * 2); if (read >= AIR.min) { this.stage = 'fade'; this.say(`Transition airspeed reached ${read.toFixed(1)}`, 'info'); } }
    else if (this.stage === 'fade') { this.hov = Math.max(0, this.hov - dt / AIR.fade); if (read < AIR.assist) this.stage = 'wait'; else if (!this.hov) { this.stage = 'wing'; this.say('Transition done', 'good'); } }
    else if (read < AIR.assist) { this.stage = 'wait'; this.say('Too slow for the wing, lift motors helping', 'warn'); }
    const h = this.hov, w = 1 - h, wind = this.windNow(), as = this.as;
    if (this.srev.some((s, i) => this.wrong(i)) && h < 0.6) { this.say('Lost control: a flap moves the wrong way', 'bad'); this.fw = false; this.crash('ground'); return; }

    this.rollCmd = c.roll * (1 - 0.5 * h) - this.roll; this.roll += clamp(this.rollCmd * 4, -1.4, 1.4) * dt;
    const nose = -dead(r.pitch) * 20 * RAD;       // by hand: pull back for nose up
    const vz = !hand ? c.climb : h * -dead(r.pitch) * 2 + w * (as * Math.sin(nose) + (as - 14.5) * 0.2 - (1 / Math.cos(this.roll) - 1) * 3);
    v[2] += clamp(vz - v[2], -4 * dt, 4 * dt);
    this.pitch += clamp(((hand ? -nose * (1 - 0.6 * h) : -Math.atan2(v[2], Math.max(as, 8))) - this.pitch) * 3, -1, 1) * dt;      // nose down is positive, as in sim.js
    this.push += (c.thr - this.push) * Math.min(1, dt / 0.3);
    this.as += (PUSH * this.push - DRAG * as * Math.abs(as) - w * G * v[2] / Math.max(as, 9) - h * 0.05 * as) * dt;
    this.yaw = wrap(this.yaw + (G * Math.tan(this.roll) / Math.max(as, 9) + c.turn * (0.1 + 1.1 * h)) * dt);
    const k = Math.exp(-dt * 0.9); this.slip[0] *= k; this.slip[1] *= k;
    v[0] = Math.sin(this.yaw) * this.as + this.slip[0] + wind[0]; v[1] = Math.cos(this.yaw) * this.as + this.slip[1] + wind[1];
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    const m = 0.5 * h, t = this.rollCmd * 0.1 * h; this.motors = [m - t, m + t, m + t, m - t].map(q => clamp(q, 0, 1)); this.thrust = G * h;
    this.amps = 1 + this.hoverA * h + 14 * this.push; this.used += this.amps * dt / 3.6; this.airTime += dt;

    if (p[2] <= 0.02) {
      const soft = as < 3 && v[2] > -2.5; p[2] = 0; this.landed = true; this.fw = false; this.stage = ''; this.push = this.hov = 0; this.vel = [0, 0, 0]; this.roll = this.pitch = 0; if (!soft) this.crash('ground'); return;
    }
    this.bump();
  }

  step(dt, link) { super.step(dt, link); if (!this.armed) this.push = 0; if (!this.fw) this.hov = 0; this.flaps(dt); }
}
Vtol.prototype.hoverA = 30; Vtol.prototype.heldAt = 2.3;
Vtol.prototype.SURF = [
  { n: 1, name: 'Aileron', check: 'Push the right stick to the right. The right aileron should go up, and the left one down.', say: v => `the right aileron is ${v > 0 ? 'up' : 'down'}` },
  { n: 2, name: 'Elevator', check: 'Pull the right stick back. The elevator on the tail should go up.', say: v => `the elevator is ${v > 0 ? 'up' : 'down'}` },
  { n: 4, name: 'Rudder', check: 'Push the left stick to the right. The rudders on the tail should swing to the right.', say: v => `the rudders point ${v > 0 ? 'right' : 'left'}` },
];
