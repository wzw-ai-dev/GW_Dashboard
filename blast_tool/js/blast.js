// Free-field airblast model: Kingery-Bulmash, hemispherical TNT surface burst, sea level.
//   Coefficients: SI rows of DDESB TP-20 (Blast Effects Computer, 11 June 2018) Tables 2-3 to 2-8,
//   from Swisdak, "Simplified Kingery Airblast Calculations" (1994).
//   Standard form S(Z) = exp(A + B ln Z + C ln^2 Z + ... + G ln^6 Z).
//   A free-air (spherical) burst of W is treated as a hemispherical burst of W / 1.8.
//   Outside each fit's Z range the curve is extended linearly in log-log space from the end of the range
//   (flagged as extrapolated).
//   Oblique reflection: Pr(a) = Pr cos^2 a + Ps (1 + cos a - 2 cos^2 a), same blend for impulse
//   (Randers-Pehrson & Bannister 1997, as used in ConWep / LS-DYNA *LOAD_BLAST).
//   Waveform: modified Friedlander, decay coefficient fitted to the impulse.
// Units: kg, m, ms, kPa.
(function (global) {
  'use strict';

  const P0 = 101.325;   // ambient pressure, kPa
  const C0 = 340.3;     // ambient sound speed, m/s
  const FREE_AIR_FACTOR = 1.8; // hemispherical surface burst ≈ free-air burst of 1.8 W

  // TNT equivalence (single factor, approximate; verify against UFC 3-340-02 Table 2-1 for your use)
  // and typical cast/pressed fill density (kg/m^3), used only to size the warhead body.
  const EXPLOSIVES = {
    TNT: { name: 'TNT', tnt: 1.00, rho: 1650 },
    COMPB: { name: 'Composition B', tnt: 1.11, rho: 1720 },
    C4: { name: 'C-4', tnt: 1.37, rho: 1600 },
    PETN: { name: 'PETN', tnt: 1.27, rho: 1770 },
    RDX: { name: 'RDX', tnt: 1.185, rho: 1800 },
    H6: { name: 'H-6', tnt: 1.38, rho: 1760 },
    TRITONAL: { name: 'Tritonal', tnt: 1.07, rho: 1720 },
    ANFO: { name: 'ANFO', tnt: 0.82, rho: 850 },
  };

  // Mass units for payload input / TNT-equivalent display.
  const MASS_UNITS = { kg: 1, t: 1e3, kt: 1e6, Mt: 1e9 };

  // Kingery-Bulmash SI segments: [Zmin, Zmax, [A, B, C, D, E, F, G]]
  const KB = {
    // Table 2-3, scaled time of arrival (ms/kg^1/3); beyond Z = 40: 2.2495832 Z^1.0478 (Eq. 2-25)
    ta: [
      [0.06, 1.50, [-0.76102, 1.80448, 0.13258, -0.04187, -0.03617, -0.00862, 0]],
      [1.50, 40, [-0.74020, 1.66382, 0.45234, -0.36834, 0.09271, -0.00816, 0]],
    ],
    // Table 2-4, incident overpressure (kPa)
    ps: [
      [0.2, 2.9, [7.21060, -2.10690, -0.32290, 0.11170, 0.06850, 0, 0]],
      [2.9, 23.8, [7.59345, -3.05133, 0.40908, 0.02633, -0.01270, 0, 0]],
      [23.8, 198.5, [6.05360, -1.40660, 0, 0, 0, 0, 0]],
    ],
    // Table 2-5, normally reflected pressure (kPa); beyond Z = 40: 2 Ps (Eq. 2-32)
    pr: [
      [0.06, 2.00, [9.00178, -2.68104, -0.54254, 0.14121, 0.15765, 0.00414, -0.01180]],
      [2.00, 40, [8.94402, -2.14524, -2.05822, 1.89885, -0.68439, 0.11795, -0.00818]],
    ],
    // Table 2-6, scaled positive phase duration (ms/kg^1/3)
    td: [
      [0.2, 1.02, [0.55208, 3.43680, -0.62621, -4.28609, -2.86846, -0.60800, 0]],
      [1.02, 2.80, [0.55250, 2.32380, -7.34364, 8.77005, -4.24959, 0.88170, 0]],
      [2.80, 40, [-1.91410, 5.86454, -4.44451, 1.76090, -0.34340, 0.02624, 0]],
      [40, 198.5, [0.66760, 0.45860, -0.02895, 0, 0, 0, 0]],
    ],
    // Table 2-7, scaled incident impulse (kPa·ms/kg^1/3)
    is: [
      [0.2, 0.96, [5.52181, 1.11663, 0.59998, -0.29175, -0.08700, 0, 0]],
      [0.96, 2.38, [5.46527, -0.30760, -1.46449, 1.36232, -0.43200, 0, 0]],
      [2.38, 33.7, [5.27482, -0.46744, -0.25006, 0.05881, -0.00554, 0, 0]],
      [33.7, 396.7, [5.98260, -1.06200, 0, 0, 0, 0, 0]],
    ],
    // Table 2-8, scaled normally reflected impulse (kPa·ms/kg^1/3)
    ir: [
      [0.06, 238, [6.78536, -1.34654, 0.10105, -0.01123, 0, 0, 0]],
    ],
  };

  function poly(c, x) {
    const L = Math.log(x);
    let s = 0, p = 1;
    for (let k = 0; k < c.length; k++) { s += c[k] * p; p *= L; }
    return s;
  }
  function slope(c, x) { // d(ln S)/d(ln Z)
    const L = Math.log(x);
    let s = 0, p = 1;
    for (let k = 1; k < c.length; k++) { s += k * c[k] * p; p *= L; }
    return s;
  }
  // Evaluate a fit; outside its range extend linearly in log-log space from the nearest end.
  function kb(segs, Z) {
    const lo = segs[0], hi = segs[segs.length - 1];
    if (Z < lo[0]) {
      const m = Math.min(0, Math.max(-4, slope(lo[2], lo[0])));
      return { v: Math.exp(poly(lo[2], lo[0]) + m * Math.log(Z / lo[0])), ext: true };
    }
    if (Z > hi[1]) {
      const m = slope(hi[2], hi[1]);
      return { v: Math.exp(poly(hi[2], hi[1]) + m * Math.log(Z / hi[1])), ext: true };
    }
    for (const s of segs) if (Z < s[1]) return { v: Math.exp(poly(s[2], Z)), ext: false };
    return { v: Math.exp(poly(hi[2], Z)), ext: false };
  }

  function scaledDistance(R, W) { return R / Math.cbrt(W); }
  function incidentPressureZ(Z) { return kb(KB.ps, Z).v; }
  function scaledArrivalZ(Z) {
    if (Z > 40) return 2.2495832 * Math.pow(Z, 1.0478);
    if (Z < 0.06) return kb(KB.ta, 0.06).v * Math.pow(Z / 0.06, 1.5); // fast near-field shock
    return kb(KB.ta, Z).v;
  }
  function reflectedPressureZ(Z) { return Z > 40 ? 2 * incidentPressureZ(Z) : kb(KB.pr, Z).v; }

  // Shock radius (scaled) at a scaled time: invert the arrival-time fit by bisection.
  function shockRadiusZ(tScaled) {
    if (tScaled <= 0) return 0;
    let lo = 1e-4, hi = 1000;
    for (let i = 0; i < 60; i++) {
      const mid = Math.sqrt(lo * hi);
      if (scaledArrivalZ(mid) < tScaled) lo = mid; else hi = mid;
    }
    return Math.sqrt(lo * hi);
  }

  function shockVelocity(Ps) { return C0 * Math.sqrt(1 + 6 * Ps / (7 * P0)); }
  // Air behind the shock front (Rankine-Hugoniot, gamma = 1.4).
  function particleVelocity(Ps) { return C0 * (5 * Ps / (7 * P0)) / Math.sqrt(1 + 6 * Ps / (7 * P0)); }
  function dynamicPressure(Ps) { return 2.5 * Ps * Ps / (7 * P0 + Ps); }

  function obliqueBlend(side, normal, alpha) {
    const c = Math.cos(alpha);
    if (c <= 0) return side;
    return normal * c * c + side * (1 + c - 2 * c * c);
  }

  // Friedlander impulse shape factor g(b) = I / (P td).
  function friedlanderShape(b) {
    if (b < 1e-4) return 0.5 - b / 6;
    return 1 / b - (1 - Math.exp(-b)) / (b * b);
  }

  function fitDecay(ratio) {
    if (ratio >= 0.4999) return 1e-4;
    let lo = 1e-4, hi = 60;
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (lo + hi);
      if (friedlanderShape(mid) > ratio) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  // Pulse with peak P and impulse I: keep td where it fits, otherwise stretch or shorten it.
  const B_MAX = 20;
  function fitPulse(P, I, td) {
    const r = I / (P * td);
    if (r >= 0.5) return { td: 2 * I / P, b: 1e-4 };
    if (r < friedlanderShape(B_MAX)) return { td: I / (P * friedlanderShape(B_MAX)), b: B_MAX };
    return { td, b: fitDecay(r) };
  }

  function friedlander(P, td, b, tau) {
    if (tau < 0 || tau > td) return 0;
    const x = tau / td;
    return P * (1 - x) * Math.exp(-b * x);
  }

  function tntMass(massKg, explosiveKey, tntFactor) {
    return massKg * (explosiveKey === 'CUSTOM' ? tntFactor : EXPLOSIVES[explosiveKey].tnt);
  }
  // Charge mass to use with the hemispherical Kingery-Bulmash curves.
  function effectiveMass(massKg, explosiveKey, tntFactor, surfaceBurst) {
    return tntMass(massKg, explosiveKey, tntFactor) / (surfaceBurst ? 1 : FREE_AIR_FACTOR);
  }

  // Full free-field + reflected parameters at range R (m) and angle of incidence alpha (rad).
  // W is the hemispherical-equivalent TNT mass (effectiveMass).
  function blastAt(W, R, alpha) {
    const W3 = Math.cbrt(W);
    const Z = Math.max(R / W3, 1e-3);
    const ps = kb(KB.ps, Z), is = kb(KB.is, Z), td0 = kb(KB.td, Z), ir = kb(KB.ir, Z);
    const Ps = ps.v;
    const Is = is.v * W3;
    const PrN = reflectedPressureZ(Z);
    const IrN = (Z > 238 ? 2 * is.v : ir.v) * W3;
    const ta = scaledArrivalZ(Z) * W3;
    const inc = fitPulse(Ps, Is, td0.v * W3);
    const Pr = obliqueBlend(Ps, PrN, alpha || 0);
    const Ir = obliqueBlend(Is, IrN, alpha || 0);
    const ref = fitPulse(Pr, Ir, inc.td);
    return {
      Z, Ps, Is, td: inc.td, b: inc.b, ta, PrN, Pr, IrN, Ir, tdr: ref.td, br: ref.b,
      Us: shockVelocity(Ps), u: particleVelocity(Ps), q: dynamicPressure(Ps),
      extrapolated: ps.ext || is.ext || ir.ext || Z < 0.06,
    };
  }

  global.Blast = {
    P0, C0, EXPLOSIVES, MASS_UNITS, FREE_AIR_FACTOR, KB, kb,
    scaledDistance, incidentPressureZ, reflectedPressureZ, scaledArrivalZ, shockRadiusZ,
    particleVelocity, dynamicPressure, friedlander, friedlanderShape, fitDecay, tntMass, effectiveMass, blastAt,
  };
})(window);
