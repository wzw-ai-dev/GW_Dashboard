// Warhead types and sizing. The body is a cylinder of the given outer radius whose length holds the
// explosive fill. A fragmentation warhead has a steel casing of thickness caseT, so the fill sits inside
// radius - caseT; a blast warhead's casing is ignored.
(function (global) {
  'use strict';

  const TYPES = {
    BLAST: { name: 'Blast', enabled: true },
    FRAG: { name: 'Fragmentation', enabled: true },
  };

  function size(massKg, explosiveKey, radius, caseT) {
    const e = Blast.EXPLOSIVES[explosiveKey];
    const rho = e ? e.rho : 1650;
    const ri = Math.max(radius - (caseT || 0), 1e-4); // fill radius
    const V = massKg / rho;
    let L = V / (Math.PI * ri * ri);
    const fillFrac = L < 2 * radius ? L / (2 * radius) : 1;
    L = Math.max(L, 2 * radius); // never shorter than its diameter
    return { V, L, rho, ri, fillFrac, aspect: L / (2 * radius), noseToCentre: L / 2 };
  }

  function formatMass(kg) {
    if (kg >= 1e9) return `${(kg / 1e9).toPrecision(3)} Mt`;
    if (kg >= 1e6) return `${(kg / 1e6).toPrecision(3)} kt`;
    if (kg >= 1e3) return `${(kg / 1e3).toPrecision(3)} t`;
    return `${kg.toPrecision(3)} kg`;
  }

  global.Warhead = { TYPES, size, formatMass };
})(window);
