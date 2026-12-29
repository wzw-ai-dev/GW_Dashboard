// Single-degree-of-freedom (SDOF) flexural response of a one-way wall panel (Biggs, "Introduction to
// Structural Dynamics", 1964; UFC 3-340-02 Ch.3). Elastic-plastic resistance with elastic unloading.
// Metals add membrane action after Jones ("Structural Impact"): R/Ru = 1 + (x/t)^2 for x <= t, 2x/t beyond.
// The load is passed as cumulative impulse J(t), so very short close-in pulses are integrated exactly
// even when the time step is longer than the pulse.
(function (global) {
  'use strict';

  // Load-mass factors for a uniformly loaded one-way member.
  const SUPPORTS = {
    ss: { name: 'Simply supported (top & bottom)', kStiff: 384 / 5, ruCoef: 8, klmEl: 0.78, klmPl: 0.66 },
    ff: { name: 'Fixed (top & bottom)', kStiff: 307, ruCoef: 16, klmEl: 0.77, klmPl: 0.66 }, // 307: Biggs equivalent elastic stiffness
  };

  // sec: section per metre width; L span (m); B width (m); J(t_ms) -> N·ms; tLoad: ms
  // opt: { membrane, t (thickness m), epsF (rupture strain), failThetaDeg }
  function solve(sec, L, B, supportKey, J, tLoad, opt) {
    const s = SUPPORTS[supportKey];
    const M = sec.m * L * B;                        // kg, total panel mass
    const K = s.kStiff * sec.EI * B / L ** 3;       // N/m
    const Ru = s.ruCoef * sec.Mp * B / L;           // N
    const xel = Ru / K;
    const T = 2 * Math.PI * Math.sqrt(s.klmEl * M / K) * 1000; // ms, natural period
    const cap = (x) => {
      if (!opt.membrane) return Ru;
      const r = Math.abs(x) / opt.t;
      return Ru * (r <= 1 ? 1 + r * r : 2 * r);
    };
    const strainOf = (x) => 8 / 3 * (x / L) ** 2;  // membrane strain, parabolic deflected shape
    const thetaOf = (x) => Math.atan(Math.abs(x) / (L / 2)) * 180 / Math.PI;

    // Shortest period the solver has to resolve (membrane stiffening for metals).
    const Kmax = opt.membrane ? Math.max(K, 2 * Ru / opt.t) : K;
    const Tmin = 2 * Math.PI * Math.sqrt(s.klmPl * M / Kmax) * 1000;
    const dtLoad = Math.min(Tmin / 100, tLoad / 400);
    const dtFree = Tmin / 100;
    const tEnd = Math.min(Math.max(tLoad + 2.5 * T, 3 * T), tLoad + 400);

    let x = 0, v = 0, xp = 0, t = 0, R = 0;
    let xmax = 0, xmin = 0, vmax = 0, tMax = 0, Fpeak = 0;
    let failed = false, tFail = null, vFail = 0, xFail = 0;
    const out = { t: [0], x: [0], v: [0] };
    let lastSample = 0;
    const sampleDt = tEnd / 1500;
    let steps = 0;

    while (t < tEnd && steps < 600000) {
      const dt = t < tLoad ? dtLoad : dtFree;
      const dts = dt / 1000;
      const Fav = (J(t + dt) - J(t)) / dt;           // N, average force over the step
      if (Fav > Fpeak) Fpeak = Fav;
      if (failed) R = 0;
      else {
        R = K * (x - xp);
        const c = cap(x);
        if (R > c) { xp = x - c / K; R = c; } else if (R < -c) { xp = x + c / K; R = -c; }
      }
      const klm = failed || Math.abs(R) >= Ru ? s.klmPl : s.klmEl;
      v += (Fav - R) / (klm * M) * dts;             // semi-implicit Euler
      x += v * dts;
      t += dt; steps++;
      if (Math.abs(v) > vmax) vmax = Math.abs(v);
      // undamped elastic cycles repeat the same peak: keep the first one unless a later one is clearly larger
      if (x > xmax * 1.001 + 1e-9) { xmax = x; tMax = t; }
      if (x < xmin) xmin = x;
      if (!failed) {
        const broke = opt.membrane ? strainOf(x) >= opt.epsF : thetaOf(x) >= opt.failThetaDeg;
        if (broke) { failed = true; tFail = t; vFail = v; xFail = x; }
      }
      if (t - lastSample >= sampleDt) { out.t.push(t); out.x.push(x * 1000); out.v.push(v); lastSample = t; }
      if (failed && t > tFail + 5 && t > tLoad) break;  // panel is gone; debris is animated ballistically
    }

    const xRef = failed ? xFail : xmax;
    return {
      M, K, Ru, ru: Ru / (L * B) / 1000, xel, T, mu: xRef / xel, thetaDeg: thetaOf(xRef), strain: strainOf(xRef),
      xmax: xmax * 1000, xmin: xmin * 1000, vmax, tMax, Fpeak, history: out,
      failed, tFail, vFail, xFail: xFail * 1000,
    };
  }

  function damageLevel(res, limits) {
    if (res.failed) return { key: 'blowout', label: 'Blown apart', color: '#8f1d1d' };
    if (res.mu <= limits.superficialMu && res.thetaDeg <= limits.moderate) return { key: 'superficial', label: 'Superficial', color: '#2e9e5b' };
    if (res.thetaDeg <= limits.moderate) return { key: 'moderate', label: 'Moderate', color: '#c9a227' };
    if (res.thetaDeg <= limits.heavy) return { key: 'heavy', label: 'Heavy', color: '#e07b24' };
    if (res.thetaDeg <= limits.hazardous) return { key: 'hazardous', label: 'Hazardous', color: '#d0402b' };
    // Past the rotation limit without failing: only possible for metal plates, which fail by tearing
    // (membrane strain), not by rotation. Concrete and brick are marked failed at this limit.
    return { key: 'severe', label: 'Severe deformation', color: '#d0402b' };
  }

  global.SDOF = { SUPPORTS, solve, damageLevel };
})(window);
