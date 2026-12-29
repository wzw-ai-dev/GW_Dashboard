// Fireball and thermal radiation (indicative only: these correlations come mostly from fuel / propellant
// fireballs; a high-explosive fireball is brief and radiates comparatively little).
//
//   Fireball diameter   D = 4 W^(1/3)  (m, kg TNT): "detonation and rapid combustion" bound to measured fireball
//                       data for energetic materials (MSIAC data, Covino et al., DDESB 2018, Fig. 3).
//   Duration            td = 0.45 W^(1/3) s for W < 37 t, 2.59 W^(1/6) s above (HSE / Roberts; HSE RR1185 eq. 2-3).
//                       Fitted to fuel fireballs, so for an explosive it is an upper-end estimate.
//   Surface emissive    E: user setting, default 308 kW/m^2 (top of the 180-308 kW/m^2 range of Pritchard 1985,
//   power                  as quoted in DNV's Phast fireball theory document).
//   View factor         F = r^2 x / (x^2 + H^2)^(3/2): vertical target at horizontal distance x from the point under
//                       the fireball centre, centre height H (HSE RR1185 eq. 8, which uses H = r).
//   Transmissivity      tau = 1 (no atmospheric absorption: conservative).
//   Flux                q = E tau F (HSE RR1185 eq. 6); inside the fireball q = E.
//   Harm criteria       Onset of second-degree burns: t = 200 q^-1.46 (t s, q kW/m^2), DoDM 6055.09-M (2012 update).
//                       HSE thermal dose thresholds 500 / 1000 / 1800 tdu, flux = (dose / td)^(3/4) (RR1185 eq. 4).
//                       Spontaneous ignition of buildings: q = 25.6 + 167.6 / td^(4/3) (RR1185 eq. 5).
(function (global) {
  'use strict';

  const DEFAULT_SEP = 308; // kW/m^2

  function fireball(Wtnt) {
    const D = 4 * Math.cbrt(Wtnt);
    const td = Wtnt < 37000 ? 0.45 * Math.cbrt(Wtnt) : 2.59 * Math.pow(Wtnt, 1 / 6);
    return { D, r: D / 2, td };
  }

  // Flux (kW/m^2) on a vertical target at horizontal distance x from under the centre, centre height H.
  function fluxAt(E, r, H, x) {
    const d = Math.hypot(x, H);
    if (d <= r) return E;
    return E * r * r * x / Math.pow(x * x + H * H, 1.5);
  }

  // Largest horizontal distance at which the flux still reaches q (bisection on the falling branch).
  function radiusFor(E, r, H, q) {
    if (q > E) return 0;
    const xPeak = H / Math.SQRT2; // F peaks at x = H/sqrt(2) for a vertical target
    let lo = Math.max(xPeak, 1e-6), hi = Math.max(lo * 2, r * 2);
    if (fluxAt(E, r, H, lo) < q) return r; // reached only within the fireball itself
    while (fluxAt(E, r, H, hi) >= q) hi *= 2;
    for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi); if (fluxAt(E, r, H, mid) >= q) lo = mid; else hi = mid; }
    return lo;
  }

  // Wtnt (kg), burst centre height hc (m), wall face distance from the centre Sc (m), SEP E (kW/m^2)
  function assess(Wtnt, hc, Sc, E) {
    const fb = fireball(Wtnt);
    const H = Math.max(hc, fb.r);           // the fireball sits on or above the ground
    const qBurn = Math.pow(200 / fb.td, 1 / 1.46);  // flux for second-degree burn onset over td
    const doseFlux = (dose) => Math.pow(dose / fb.td, 0.75);
    const qBuild = 25.6 + 167.6 / Math.pow(fb.td, 4 / 3);
    // Wall: its face looks straight at the fireball, so F = (r/d)^2.
    const qWall = Sc <= fb.r ? E : E * (fb.r / Sc) ** 2;
    return {
      ...fb, E, H,
      rBurn: radiusFor(E, fb.r, H, qBurn), qBurn,
      r500: radiusFor(E, fb.r, H, doseFlux(500)),
      r1000: radiusFor(E, fb.r, H, doseFlux(1000)),
      r1800: radiusFor(E, fb.r, H, doseFlux(1800)),
      rBuild: radiusFor(E, fb.r, H, qBuild), qBuild,
      qWall, doseWall: Math.pow(qWall, 4 / 3) * fb.td, engulfed: Sc <= fb.r,
    };
  }

  global.Thermal = { DEFAULT_SEP, fireball, fluxAt, radiusFor, assess };
})(window);
