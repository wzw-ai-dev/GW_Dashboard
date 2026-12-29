// Local (close-in) damage at the point of the wall nearest the charge.
//
// Reinforced concrete: UFC 3-340-02 (5 Dec 2008, as restored by Change 2), Section 4-55.
//   Spall threshold  h/R = 1 / (a + b Ψ^2.5 + c Ψ^0.5)   a = -0.02511, b = 0.01004,  c = 0.13613   (Eq. 4-178)
//   Breach threshold h/R = 1 / (a + b Ψ + c Ψ^2)         a = 0.028205, b = 0.144308, c = 0.049265  (Eq. 4-179)
//   Standoff: Ψ = R^0.926 f'c^0.266 Wadj^-0.353 (Wadj / (Wadj + Wc))^0.333                          (Eq. 4-180a)
//   Contact:  Ψ = 0.527 R^0.972 f'c^0.308 Wadj^-0.341                                               (Eq. 4-180b)
//   Wadj = Bf Cf W; Bf = 1.0 surface burst, 0.5 free air; Cf from Eq. 4-181b for side-on cylinders.
//   US units inside the equations: h, R in ft (R from slab face to charge centre), f'c in psi, W in lb TNT.
//   Valid for 0.5 <= Ψ <= 14 (held at 0.5 below, extended above 14 and flagged).
//   The curves are upper bounds to the test data (conservative).
//   Spall / breach area: the thresholds applied across the face, each point at the normal-incidence range
//   that gives the same reflected impulse (UFC gives no area; this extension is ours).
//   Fragment velocity: v = i_b / m_u (Eq. 4-185, element initial velocity as the upper limit).
//
// Metal plates and masonry (no UFC curve): a plug pushed by the local reflected impulse and held back by
// dynamic shear round its edge; screening-level, uncalibrated.
(function (global) {
  'use strict';

  const FT = 0.3048, LB = 0.45359237, PSI = 6894.757;

  function psi(Rft, fcPsi, Wadj, Wc, contact) {
    if (contact) return 0.527 * Math.pow(Rft, 0.972) * Math.pow(fcPsi, 0.308) * Math.pow(Wadj, -0.341);
    return Math.pow(Rft, 0.926) * Math.pow(fcPsi, 0.266) * Math.pow(Wadj, -0.353) * Math.pow(Wadj / (Wadj + Wc), 0.333);
  }
  const spallH = (Rft, P) => Rft / (-0.02511 + 0.01004 * Math.pow(P, 2.5) + 0.13613 * Math.sqrt(P));
  const breachH = (Rft, P) => Rft / (0.028205 + 0.144308 * P + 0.049265 * P * P);

  // Cylindrical charge factor, Eq. 4-181b (side-on cylinder, L > D, R/W^0.333 < 2 ft/lb^1/3).
  function cylFactor(Lft, Dft, Rft, Wlb) {
    if (!(Lft > Dft) || Rft / Math.cbrt(Wlb) >= 2) return 1;
    const cf = 1 + 2 * (Lft * Dft / (Math.PI * Math.pow(3 * Lft * Dft * Dft / 16, 0.667)) - 1) * (1 - Rft / (2 * Math.cbrt(Wlb)));
    return Math.max(1, cf);
  }

  // q: { Wh (hemispherical-equivalent kg for airblast), Wtnt (kg), surface, sideOn, L, D (m), Sc (m, centre to face),
  //      dy (m, vertical offset to nearest point), contact, sec, mat, t (m), maxR (m) }
  function assess(q) {
    return q.mat.type === 'rc' ? assessUFC(q) : assessPlug(q);
  }

  function assessUFC(q) {
    const { Wtnt, surface, sideOn, L, D, Sc, dy, contact, mat, t, maxR, Wh } = q;
    const Wlb = Wtnt / LB, fc = mat.fc * 1e6 / PSI, hft = t / FT;
    const Wc = 0; // bare charge (casing not modelled yet)
    const Bf = surface ? 1.0 : 0.5;
    // Off-axis points are loaded obliquely. Use the normal-incidence range that gives the same reflected
    // impulse (Kingery-Bulmash + oblique blend), so the UFC normal-incidence thresholds still apply.
    const R0 = Math.hypot(Sc, dy);
    const eqRange = (r) => {
      if (r === 0) return R0;
      const R = Math.hypot(Sc, dy, r);
      const target = Blast.blastAt(Wh, R, Math.acos(Sc / R)).Ir;
      let lo = R0, hi = 1000 * R0;
      for (let i = 0; i < 50; i++) { const mid = Math.sqrt(lo * hi); if (Blast.blastAt(Wh, mid, 0).Ir > target) lo = mid; else hi = mid; }
      return Math.sqrt(lo * hi);
    };
    const at = (r) => {
      const Rft = eqRange(r) / FT;
      const Cf = sideOn ? cylFactor(L / FT, D / FT, Rft, Wlb) : 1;
      const Wadj = Bf * Cf * Wlb;
      const P = psi(Rft, fc, Wadj, Wc, contact && r === 0);
      // Below 0.5 the spall curve's denominator heads to zero, so hold it there. Above 14 the curves keep
      // falling smoothly, so they are extended rather than held (holding them would make damage grow with range).
      const Pc = Math.max(0.5, P);
      return { Rft, P, Cf, Wadj, hSpall: spallH(Rft, Pc), hBreach: breachH(Rft, Pc) };
    };
    const c0 = at(0);
    const breach = hft < c0.hBreach;
    const spall = !breach && hft < c0.hSpall;
    const reach = (key) => {
      let r = 0;
      for (let k = 1; k <= 300; k++) { const rr = maxR * k / 300; if (hft < at(rr)[key]) r = rr; else break; }
      return r;
    };
    const rBreach = breach ? Math.max(reach('hBreach'), 0.5 * t) : 0;
    const rSpall = spall ? Math.max(reach('hSpall'), 0.5 * t) : breach ? Math.max(reach('hSpall'), rBreach) : 0;

    // Average reflected impulse over the damaged patch -> fragment velocity (Eq. 4-185).
    const rPatch = breach ? rBreach : Math.max(rSpall, 0.5 * t);
    const iAvg = patchImpulse(Wh, Sc, dy, rPatch) / (Math.PI * rPatch * rPatch); // Pa·s
    const mu = mat.density * t;
    const vFrag = iAvg / mu;
    const plugMass = mat.density * t * Math.PI * rBreach * rBreach;
    return {
      method: 'UFC 3-340-02 Eq. 4-178 to 4-181',
      psi: c0.P, psiOutOfRange: c0.P < 0.5 || c0.P > 14, Cf: c0.Cf, Wadj: c0.Wadj * LB,
      hSpall: c0.hSpall * FT, hBreach: c0.hBreach * FT,
      breach, spall, holeDiameter: 2 * rBreach, spallDiameter: 2 * rSpall,
      vResidual: breach ? vFrag : 0, vSpall: spall ? vFrag : 0, mPlug: plugMass,
      spallDepth: spall ? 0.25 * t : 0, // display only; UFC gives no spall depth
      patchRadius: rPatch, Ipatch: iAvg * Math.PI * rPatch * rPatch, v0: vFrag,
    };
  }

  function patchImpulse(W, Sc, dy, a) { // N·s over a disc of radius a round the nearest point
    let I = 0; const n = 120;
    for (let k = 0; k < n; k++) {
      const r = a * (k + 0.5) / n, R = Math.hypot(Sc, dy, r);
      I += Blast.blastAt(W, R, Math.acos(Sc / R)).Ir * 2 * Math.PI * r * (a / n);
    }
    return I;
  }

  function assessPlug(q) {
    const { Wh: W, Sc, dy, sec, mat, t, maxR } = q;
    const Ir = (r) => { const R = Math.hypot(Sc, dy, r); return Blast.blastAt(W, R, Math.acos(Sc / R)).Ir; };
    const I0 = Ir(0);
    // Loaded patch: radius at which the reflected impulse falls to half its peak.
    let a = maxR;
    for (let k = 1; k <= 400; k++) { const r = maxR * k / 400; if (Ir(r) < 0.5 * I0) { a = r; break; } }
    a = Math.min(Math.max(a, mat.type === 'metal' ? t : 0.5 * t), maxR);
    const b = Math.min(mat.type === 'metal' ? a : a + t, maxR); // masonry punches a 45° cone
    const Ipatch = patchImpulse(W, Sc, dy, a);
    const near = Blast.blastAt(W, Math.hypot(Sc, dy), Math.atan2(Math.abs(dy), Sc));
    const mPlug = mat.density * t * Math.PI * (a * a + a * b + b * b) / 3;
    const Fs = sec.tau * Math.PI * (a + b) * t;
    const tEff = 2 * near.Ir / near.Pr;                        // ms, equivalent triangular duration
    const pNet = Math.max(0, Ipatch - 0.5 * Fs * tEff / 1000);
    const v0 = pNet / mPlug;
    const slipNeeded = mPlug * v0 * v0 / (2 * Fs);
    const breach = slipNeeded > sec.slip * t;
    const vResidual = breach ? Math.sqrt(Math.max(0, v0 * v0 - 2 * Fs * sec.slip * t / mPlug)) : 0;
    // Spall: rear-face tension = drop of the face pulse over the round trip 2t/c, spread through the thickness.
    const tension = (r) => {
      const R = Math.hypot(Sc, dy, r), bl = Blast.blastAt(W, R, Math.acos(Sc / R));
      const x = 2 * t / sec.c * 1000 / bl.tdr;
      const drop = x >= 1 ? 1 : 1 - (1 - x) * Math.exp(-bl.br * x);
      return bl.Pr * 1000 * (R / (R + t)) ** 2 * drop;
    };
    const sigRear = tension(0);
    const spall = !breach && sigRear > sec.ft;
    let spallR = 0;
    if (spall) { spallR = maxR; for (let k = 1; k <= 200; k++) { const r = maxR * k / 200; if (tension(r) < sec.ft) { spallR = r; break; } } }
    return {
      method: 'Plug-shear / stress-wave estimate (uncalibrated)',
      breach, spall, holeDiameter: breach ? 2 * b : 0, spallDiameter: 2 * spallR,
      vResidual, vSpall: spall ? near.Ir / (0.66 * mat.density * t) : 0, mPlug,
      spallDepth: spall ? 0.25 * t : 0, patchRadius: a, Ipatch, v0, sigRear, ft: sec.ft,
    };
  }

  global.Local = { assess };
})(window);
