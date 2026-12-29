// GW University · Hypersonics: topic list, bubble field, and shared physics helpers.
(function () {
  'use strict';

  // file: null means the topic is planned but not built yet (shown as a dashed "soon" bubble)
  const TOPICS = [
    { title: 'What is hypersonic?', file: 'what.html', size: 'xl' },
    { title: 'How fast is Mach 5?', file: 'speed.html', size: 'lg' },
    { title: 'Shock waves', file: 'shocks.html', size: 'lg' },
    { title: 'How hot does it get?', file: 'heat.html', size: 'lg' },
    { title: 'A short history of going fast', file: 'history.html', size: 'md' },
    { title: 'Heat shields', file: null, size: 'md' },
    { title: 'Plasma & radio blackout', file: null, size: 'md' },
    { title: 'Scramjets', file: null, size: 'lg' },
    { title: 'Rocket vs ramjet vs scramjet', file: null, size: 'sm' },
    { title: 'Glide vs cruise vs ballistic', file: null, size: 'sm' },
    { title: 'Steering at Mach 10', file: null, size: 'md' },
    { title: 'How we test it', file: null, size: 'md' },
    { title: 'Open problems', file: null, size: 'sm' },
  ];

  function bubbles(container) {
    TOPICS.forEach((t, i) => {
      const b = document.createElement(t.file ? 'a' : 'div');
      b.className = 'bubble ' + t.size + (t.file ? '' : ' soon');
      if (t.file) b.href = t.file;
      b.style.setProperty('--d', (-(i * 0.73) % 6).toFixed(2) + 's'); // stagger the float
      const span = document.createElement('span');
      span.textContent = t.title;
      const small = document.createElement('small');
      small.textContent = t.file ? 'Explore' : 'Soon';
      span.append(small); b.append(span); container.append(b);
    });
  }

  function more(container, here) {
    TOPICS.filter((t) => t.file && t.file !== here).forEach((t) => {
      const a = document.createElement('a'); a.href = t.file; a.textContent = t.title; container.append(a);
    });
  }

  // SVG builder for the diagrams (no innerHTML).
  function svg(parent, tag, attrs, text) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }

  // International Standard Atmosphere, 0–51 km: temperature (K), pressure (Pa), density, speed of sound.
  function isa(hKm) {
    const g = 9.80665, R = 287.05, h = Math.max(0, Math.min(51, hKm)) * 1000;
    const layers = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
    let L = layers[0];
    for (const l of layers) if (h >= l[0]) L = l;
    const [h0, T0, lapse, p0] = L, dh = h - h0, T = T0 + lapse * dh;
    const p = lapse === 0 ? p0 * Math.exp(-g * dh / (R * T0)) : p0 * Math.pow(T / T0, -g / (lapse * R));
    return { T, p, rho: p / (R * T), a: Math.sqrt(1.4 * R * T) };
  }

  // Exact θ–β–M oblique-shock relation (γ = 1.4); weak-shock β in radians, or null if the shock detaches.
  function thetaOf(beta, M) {
    const s = Math.sin(beta);
    return Math.atan(2 / Math.tan(beta) * (M * M * s * s - 1) / (M * M * (1.4 + Math.cos(2 * beta)) + 2));
  }
  function weakBeta(theta, M) {
    if (M <= 1) return null;
    const mu = Math.asin(1 / M);
    let bMax = mu, tMax = 0;
    for (let b = mu; b < Math.PI / 2; b += 0.0005) { const t = thetaOf(b, M); if (t > tMax) { tMax = t; bMax = b; } }
    if (theta > tMax) return null;
    let lo = mu, hi = bMax;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (thetaOf(mid, M) < theta) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  const regime = (M) => M < 0.8 ? 'Subsonic' : M < 1.2 ? 'Transonic' : M < 5 ? 'Supersonic' : M < 10 ? 'Hypersonic' : M < 25 ? 'High hypersonic' : 'Re-entry speeds';

  window.Course = { TOPICS, bubbles, more, svg, isa, weakBeta, regime };
})();
