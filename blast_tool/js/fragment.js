// Primary fragments from a cased cylindrical charge and their effect on the wall.
// All equations from UFC 3-340-02 (5 Dec 2008), which uses US units internally (in, ft, oz, fps, psi):
//   Initial velocity  v0 = (2E')^1/2 [ (W/Wc) / (1 + 0.5 W/Wc) ]^1/2, W = 1.2 W_actual     (Eq. 2-32, 2-33)
//   Mott distribution MA = B tc^5/6 di^1/3 (1 + tc/di)                                     (Eq. 2-37)
//                     NT = 8 Wc/MA^2 (Wc in lb), average 2 MA^2 oz                         (Eq. 2-39, 2-40)
//                     design fragment Wf = MA^2 ln^2(1 - CL), Nf = NT (1 - CL)             (Eq. 2-42, 2-44)
//                     largest fragment Wf = [MA ln(8 Wc/MA^2)]^2                           (Eq. 2-38)
//   Velocity decay    vs = v0 exp(-0.004 Rf / Wf^1/3)  (Rf ft, Wf oz)                       (Eq. 2-48)
//   Standard fragment caliber density 0.186 lb/in^3 = 2.976 oz/in^3, so d = (Wf/2.976)^1/3 (Fig. 2-245)
//   Concrete          Xf = 1.92e-3 Wf^0.37 vs^0.9 (Xf <= 2d); 1.32e-6 Wf^0.4 vs^1.8 + 0.695 Wf^0.33 (Xf > 2d)
//                     X'f = k Xf (4000/f'c)^1/2, k = 0.70 mild steel                       (Eq. 4-200 to 4-203)
//                     Tpf = 1.13 X'f d^0.1 + 1.311 d ; Tsp = 1.215 X'f d^0.1 + 2.12 d       (Eq. 4-204, 4-207)
//                     vr/vs = (1 - (Tc/Tpf)^2)^0.555 (Xf <= 2d) or (1 - Tc/Tpf)^0.555        (Eq. 4-205, 4-206)
//   Steel plate       x = 0.21 Wf^0.33 Vs^1.22 (mild steel fragment; in, oz, kfps)          (Eq. 5-65)
//                     Vr/Vs = [1 - (Vx/Vs)^2]^1/2 / (1 + t/d)                              (Eq. 5-66)
// Checked against UFC Examples 2A-13, 4A-10 and 4A-11.
(function (global) {
  'use strict';

  const OZ = 0.028349523125, LB = 0.45359237, IN = 0.0254, FT = 0.3048, PSI = 6894.757;
  const CASE_DENSITY = 7850; // mild steel, kg/m^3 (UFC Mott constants are for mild steel casings)
  const STD_CALIBER_DENSITY = 2.976; // oz/in^3, standard primary fragment

  // Gurney constants (2E')^1/2, ft/s (Table 2-5) and Mott B, oz^1/2 in^-7/6 (Table 2-7).
  // Explosives missing from a table fall back to the TNT value and are flagged.
  const GURNEY = { TNT: 8000, COMPB: 9100, RDX: 9600, PETN: 9600, TRITONAL: 7600 };
  const MOTT_B = { TNT: 0.312, COMPB: 0.222, RDX: 0.212, H6: 0.276 };

  // q: { explosive, massKg (actual fill), r (outer radius m), tc (casing m), L (charge length m), CL }
  function design(q) {
    const ri = q.r - q.tc;
    const gurneyListed = q.explosive in GURNEY, mottListed = q.explosive in MOTT_B;
    const G = GURNEY[q.explosive] || GURNEY.TNT;
    const B = MOTT_B[q.explosive] || MOTT_B.TNT;
    const Wc = CASE_DENSITY * Math.PI * (q.r * q.r - ri * ri) * q.L;  // kg, side wall only
    const WcLb = Wc / LB;
    const tcIn = q.tc / IN, diIn = 2 * ri / IN;
    const MA = B * Math.pow(tcIn, 5 / 6) * Math.cbrt(diIn) * (1 + tcIn / diIn);
    const NT = 8 * WcLb / (MA * MA);
    const avgOz = 2 * MA * MA;
    const CL = Math.min(q.CL, 0.9999);
    const WfOz = MA * MA * Math.log(1 - CL) ** 2;
    const Nf = NT * (1 - CL);
    const largestOz = NT > 1 ? (MA * Math.log(NT)) ** 2 : WfOz;
    const ratio = 1.2 * q.massKg / Wc;           // design charge weight includes the UFC 20 % factor
    const v0fps = G * Math.sqrt(ratio / (1 + 0.5 * ratio));
    const dIn = Math.cbrt(WfOz / STD_CALIBER_DENSITY);
    return {
      Wc, ratio, v0: v0fps * FT, v0fps, MA, NT, Nf, CL,
      avgMass: avgOz * OZ, WfOz, Wf: WfOz * OZ, d: dIn * IN, dIn, largest: largestOz * OZ,
      gurneyListed, mottListed, alpha: 0.004 / (FT * Math.cbrt(WfOz)), // decay per metre
    };
  }

  // Speed (m/s) after flying R metres, and flight time (ms) to get there.
  function speedAt(fr, R) { return fr.v0 * Math.exp(-fr.alpha * R); }
  function timeTo(fr, R) { return (Math.exp(fr.alpha * R) - 1) / (fr.alpha * fr.v0) * 1000; }
  function distanceAt(fr, tMs) { return Math.log(1 + fr.alpha * fr.v0 * tMs / 1000) / fr.alpha; }

  // Effect of one design fragment striking the wall normally at vs (m/s).
  function impact(fr, mat, t, vs) {
    const W = fr.WfOz, d = fr.dIn, v = vs / FT, tIn = t / IN;
    if (mat.type === 'metal') {
      const x = 0.21 * Math.pow(W, 0.33) * Math.pow(v / 1000, 1.22);
      const perforated = x >= tIn;
      const Vx = 1000 * Math.pow(tIn / (0.21 * Math.pow(W, 0.33)), 1 / 1.22);
      const vr = perforated ? v * Math.sqrt(Math.max(0, 1 - (Vx / v) ** 2)) / (1 + tIn / d) : 0;
      return {
        method: 'UFC 3-340-02 Eq. 5-65, 5-66 (mild-steel fragment into steel plate)',
        depth: Math.min(x, tIn) * IN, depthFree: x * IN, perforated, spall: false,
        tPerf: x * IN, vCrit: Vx * FT, vr: vr * FT, applicable: mat.name.indexOf('Aluminium') < 0,
      };
    }
    // Concrete (and, without a UFC curve, brick treated as weak concrete)
    const fcPsi = (mat.type === 'rc' ? mat.fc : 10) * 1e6 / PSI;
    let X = 1.92e-3 * Math.pow(W, 0.37) * Math.pow(v, 0.9);
    const deep = X > 2 * d;
    if (deep) X = 1.32e-6 * Math.pow(W, 0.4) * Math.pow(v, 1.8) + 0.695 * Math.pow(W, 0.33);
    const Xp = 0.70 * X * Math.sqrt(4000 / fcPsi);
    const Tpf = 1.13 * Xp * Math.pow(d, 0.1) + 1.311 * d;
    const Tsp = 1.215 * Xp * Math.pow(d, 0.1) + 2.12 * d;
    const perforated = tIn < Tpf;
    const ratio = Math.min(1, tIn / Tpf);
    const vr = perforated ? v * Math.pow(1 - (deep ? ratio : ratio * ratio), 0.555) : 0;
    return {
      method: mat.type === 'rc' ? 'UFC 3-340-02 Eq. 4-200 to 4-207 (fragment into concrete)' : 'UFC concrete equations with f\'c = 10 MPa (no UFC curve for brick)',
      depth: Math.min(Xp, tIn) * IN, depthFree: Xp * IN, perforated, spall: !perforated && tIn < Tsp,
      tPerf: Tpf * IN, tSpall: Tsp * IN, vr: vr * FT, applicable: mat.type === 'rc',
    };
  }

  // Fragments that reach the wall. The casing side breaks into a radial spray perpendicular to the charge axis.
  // Side-on (axis horizontal, parallel to the wall): the spray fans in the vertical plane facing the wall and
  // covers a strip as long as the charge. Nose-on (axis pointing at the wall): the spray is parallel to the wall
  // and misses it; the nose and tail caps are not modelled.
  function hits(fr, q) {
    if (!q.sideOn) return { n: 0, nDesign: 0, perM2: 0, frac: 0, strip: 0, yLo: 0, yHi: 0 };
    const lo = Math.atan2(-q.hc, q.Sc), hi = Math.atan2(q.H - q.hc, q.Sc);
    const frac = (hi - lo) / (2 * Math.PI) * Math.min(1, q.Bw / q.L);
    const strip = Math.min(q.L, q.Bw);
    return { n: fr.NT * frac, nDesign: fr.Nf * frac, perM2: fr.NT * frac / (strip * q.H), frac, strip, yLo: 0, yHi: q.H };
  }

  global.Fragment = { CASE_DENSITY, design, speedAt, timeTo, distanceAt, impact, hits };
})(window);
