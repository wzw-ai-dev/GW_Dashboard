// Wall / plate materials and section properties per metre width.
// Dynamic increase factors (DIF) and static increase factors (SIF) after UFC 3-340-02 Ch.4 / ASCE 59-11.
// Response limits (support rotation, degrees) are approximate, after PDC-TR 06-08; editable in the UI.
// type 'metal': bending + membrane (Jones) resistance, fails when membrane strain reaches epsF.
// type 'rc' / 'urm': elastic-plastic bending, fails (blows out) past the hazardous rotation limit.
// Units: MPa, kg/m^3, m.
(function (global) {
  'use strict';

  const MATERIALS = {
    RHA: {
      name: 'Rolled homogeneous armour (RHA)', type: 'metal',
      density: 7850, E: 207000, fy: 900, epsF: 0.14, difS: 1.10, sif: 1.0,
      limits: { superficialMu: 3, moderate: 3, heavy: 6, hazardous: 12 },
    },
    MILD: {
      name: 'Mild steel plate (S275)', type: 'metal',
      density: 7850, E: 200000, fy: 275, epsF: 0.25, difS: 1.29, sif: 1.1,
      limits: { superficialMu: 3, moderate: 3, heavy: 6, hazardous: 12 },
    },
    AL5083: {
      name: 'Aluminium armour (5083)', type: 'metal',
      density: 2660, E: 70300, fy: 250, epsF: 0.10, difS: 1.0, sif: 1.0,
      limits: { superficialMu: 3, moderate: 3, heavy: 6, hazardous: 12 },
    },
    RC30: {
      name: 'Reinforced concrete wall (30 MPa)', type: 'rc',
      density: 2400, fc: 30, fy: 420, rho: 0.5, cover: 0.04, difC: 1.19, difS: 1.17, sif: 1.1,
      limits: { superficialMu: 1, moderate: 2, heavy: 5, hazardous: 10 },
    },
    RC50: {
      name: 'Reinforced concrete wall (50 MPa)', type: 'rc',
      density: 2450, fc: 50, fy: 500, rho: 0.8, cover: 0.04, difC: 1.19, difS: 1.17, sif: 1.1,
      limits: { superficialMu: 1, moderate: 2, heavy: 5, hazardous: 10 },
    },
    URM: {
      name: 'Unreinforced masonry (brick)', type: 'urm',
      density: 1900, E: 7000, fr: 0.8, difS: 1.0, sif: 1.0,
      limits: { superficialMu: 1, moderate: 0.5, heavy: 1.0, hazardous: 1.5 },
    },
  };

  // Default thickness (mm) when a material is picked.
  const DEFAULT_THICK = { metal: 20, rc: 300, urm: 230 };

  // Returns per metre width: m (kg/m^2), EI (N·m^2/m), Mp (N·m/m), plus local-damage properties:
  // tau (dynamic shear strength, Pa), ft (dynamic tensile / spall strength, Pa), c (wave speed, m/s),
  // slip (shear slip to separate a plug, as a fraction of thickness).
  function section(mat, t) {
    if (mat.type === 'rc') {
      const Ec = 4700 * Math.sqrt(mat.fc) * 1e6;  // Pa (ACI)
      const Es = 200000e6;
      const n = Es / Ec;
      const d = Math.max(t - mat.cover, 0.5 * t);
      const rho = mat.rho / 100;
      const fdy = mat.fy * mat.sif * mat.difS * 1e6;
      const fdc = mat.fc * mat.difC * 1e6;
      const As = rho * d;                     // m^2 per m width (one face, tension)
      const a = As * fdy / (0.85 * fdc);
      const Mp = As * fdy * (d - a / 2);
      const Ig = t ** 3 / 12;
      const k = Math.sqrt(2 * rho * n + (rho * n) ** 2) - rho * n;
      const Icr = d ** 3 * (k ** 3 / 3 + n * rho * (1 - k) ** 2);
      const Ia = 0.5 * (Ig + Icr);            // UFC 3-340-02 average moment of inertia
      return {
        m: mat.density * t, EI: Ec * Ia, Mp,
        tau: 0.18 * fdc,                      // UFC 3-340-02 direct shear capacity
        ft: 0.1 * mat.fc * 1e6 * 4,           // tensile ~0.1 f'c with a high-rate DIF of ~4 (spall)
        c: Math.sqrt(Ec / mat.density), slip: 0.1,
      };
    }
    if (mat.type === 'metal') {
      const fdy = mat.fy * mat.sif * mat.difS * 1e6;
      return {
        m: mat.density * t, EI: mat.E * 1e6 * t ** 3 / 12, Mp: fdy * t * t / 4, N0: fdy * t,
        tau: 0.55 * fdy, ft: 3 * fdy, c: Math.sqrt(mat.E * 1e6 / mat.density), slip: 0.3,
      };
    }
    // Unreinforced masonry: cracking moment as capacity, no arching, no rocking resistance.
    const fr = mat.fr * mat.difS * 1e6;
    return {
      m: mat.density * t, EI: mat.E * 1e6 * t ** 3 / 12, Mp: fr * t * t / 6,
      tau: 1.5 * fr, ft: 3 * fr, c: Math.sqrt(mat.E * 1e6 / mat.density), slip: 0.05,
    };
  }

  global.Materials = { MATERIALS, DEFAULT_THICK, section };
})(window);
