// UI, scenario assembly, simulation playback and charts. All page text is set with textContent.
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const G = 9.81;

  // ---------- controls ----------
  const pairs = {};
  document.querySelectorAll('.pair').forEach((box) => {
    const d = box.dataset;
    const min = +d.min, max = +d.max, isLog = d.log === '1';
    const lmin = isLog && min <= 0 ? 0.01 : min; // log sliders need a positive floor; the box still takes 0
    const head = el('div', 'head');
    const lab = el('span', null, `${d.label} (${d.unit})`);
    const num = el('input'); num.type = 'number'; num.min = d.min; num.max = d.max; num.step = d.step; num.value = d.value; num.id = d.id;
    const rng = el('input'); rng.type = 'range'; rng.min = 0; rng.max = 1000; rng.setAttribute('aria-label', d.label);
    const toPos = (v) => isLog ? 1000 * Math.log(Math.max(v, lmin) / lmin) / Math.log(max / lmin) : 1000 * (v - min) / (max - min);
    const fromPos = (p) => isLog ? lmin * Math.pow(max / lmin, p / 1000) : min + (max - min) * p / 1000;
    rng.value = toPos(+d.value);
    head.append(lab, num); box.append(head, rng);
    const step = +d.step;
    rng.addEventListener('input', () => { const v = +rng.value === 0 && min === 0 ? 0 : Math.round(fromPos(+rng.value) / step) * step; num.value = +v.toFixed(4); changed(); });
    num.addEventListener('input', () => { rng.value = toPos(Math.min(max, Math.max(min, +num.value))); changed(); });
    pairs[d.id] = { num, rng, box, set(v) { num.value = v; rng.value = toPos(v); } };
  });
  const val = (id) => Math.max(0, +pairs[id].num.value || 0);

  // Nothing is preselected: each choice starts on an empty placeholder so the steps unlock in order.
  const placeholder = (sel, text) => { const o = new Option(text, ''); o.disabled = true; sel.append(o); sel.value = ''; };
  const typeSel = $('whType');
  placeholder(typeSel, 'Choose…');
  Object.entries(Warhead.TYPES).forEach(([k, t]) => { const o = new Option(t.name, k); o.disabled = !t.enabled; typeSel.append(o); });
  typeSel.value = '';
  const expSel = $('explosive');
  placeholder(expSel, 'Choose an explosive…');
  Object.entries(Blast.EXPLOSIVES).forEach(([k, e]) => expSel.append(new Option(`${e.name} (×${e.tnt} TNT)`, k)));
  expSel.append(new Option('Custom TNT factor', 'CUSTOM'));
  expSel.value = '';
  const unitSel = $('massUnit');
  Object.keys(Blast.MASS_UNITS).forEach((u) => unitSel.append(new Option(u, u)));
  const matSel = $('material');
  placeholder(matSel, 'Choose…');
  Object.entries(Materials.MATERIALS).forEach(([k, m]) => matSel.append(new Option(m.name, k)));
  matSel.value = '';
  // Supports are fixed in this draft (simply supported, top and bottom).
  const supSel = $('support');
  Object.entries(SDOF.SUPPORTS).forEach(([k, s]) => supSel.append(new Option(s.name, k)));
  supSel.value = 'ss';
  const WALL_H = 3, WALL_W = 4; // m, fixed wall panel in this draft

  const MAT_FIELDS = {
    rc: [['fc', "f'c (MPa)"], ['fy', 'fy rebar (MPa)'], ['rho', 'Steel ratio ρ (%)'], ['coverMm', 'Cover to bar (mm)'], ['density', 'Density (kg/m³)']],
    metal: [['fy', 'Yield fy (MPa)'], ['epsF', 'Rupture strain'], ['E', 'E (MPa)'], ['density', 'Density (kg/m³)']],
    urm: [['fr', 'Flexural tension (MPa)'], ['E', 'E (MPa)'], ['density', 'Density (kg/m³)']],
  };
  const LIMIT_FIELDS = [['superficialMu', 'Superficial: ductility μ ≤'], ['moderate', 'Moderate: θ ≤ (°)'], ['heavy', 'Heavy: θ ≤ (°)'], ['hazardous', 'Hazardous: θ ≤ (°), beyond = blown apart']];
  let mat = null;

  function numberField(parent, label, value, onChange) {
    const l = el('label', null, label);
    const i = el('input'); i.type = 'number'; i.step = 'any'; i.value = value;
    i.addEventListener('input', () => { if (i.value !== '' && isFinite(+i.value)) { onChange(+i.value); changed(); } });
    l.append(i); parent.append(l);
  }

  function loadMaterial(resetThickness) {
    if (!matSel.value) { mat = null; return; }
    mat = JSON.parse(JSON.stringify(Materials.MATERIALS[matSel.value]));
    if (mat.type === 'rc') mat.coverMm = mat.cover * 1000;
    const mp = $('matProps'); mp.replaceChildren();
    MAT_FIELDS[mat.type].forEach(([k, label]) => numberField(mp, label, mat[k], (v) => { mat[k] = v; if (k === 'coverMm') mat.cover = v / 1000; }));
    const lp = $('limitProps'); lp.replaceChildren();
    LIMIT_FIELDS.forEach(([k, label]) => numberField(lp, label, mat.limits[k], (v) => { mat.limits[k] = v; }));
    if (resetThickness) pairs.thick.set(Materials.DEFAULT_THICK[mat.type]);
  }

  expSel.addEventListener('change', () => { $('customTntRow').hidden = expSel.value !== 'CUSTOM'; changed(); });
  ['customTnt', 'mass'].forEach((id) => $(id).addEventListener('input', changed));
  unitSel.addEventListener('change', changed);
  $('burst').addEventListener('change', () => { pairs.height.box.hidden = $('burst').value === 'surface'; changed(); });
  $('orient').addEventListener('change', changed);
  $('sep').addEventListener('input', changed);
  $('cl').addEventListener('change', changed);
  matSel.addEventListener('change', () => { loadMaterial(true); changed(); });
  supSel.addEventListener('change', changed);
  typeSel.addEventListener('change', changed);
  $('focusWall').addEventListener('change', () => drawScene());

  // ---------- game-style loadout controls (they drive the hidden selects above) ----------
  const TYPE_ICONS = { BLAST: '✸', FRAG: '✺' };
  const MAT_SHORT = { RHA: 'RHA armour', MILD: 'Mild steel', AL5083: 'Aluminium 5083', RC30: 'Concrete 30 MPa', RC50: 'Concrete 50 MPa', URM: 'Brick masonry' };
  const MAT_TILE = { // swatch colour per material (display only)
    RHA: 'linear-gradient(90deg,#4d5d70,#a9bacd 50%,#4d5d70)',
    MILD: 'linear-gradient(90deg,#55606b,#8c98a4 50%,#55606b)',
    AL5083: 'linear-gradient(90deg,#8d9aa6,#dfe7ee 50%,#8d9aa6)',
    RC30: '#85857f',
    RC50: '#a3a39c',
    URM: '#a85d45',
  };
  const SEG_NAMES = { nose: 'Nose-on', side: 'Side-on', air: 'Free air', surface: 'On the ground' };

  function tileSet(container, select, build) {
    const tiles = [...select.options].filter((o) => o.value).map((o) => {
      const b = el('button', 'tile'); b.type = 'button'; b.disabled = o.disabled;
      build(b, o);
      b.addEventListener('click', () => { if (select.value !== o.value) { select.value = o.value; select.dispatchEvent(new Event('change')); } });
      container.append(b);
      return [b, o.value];
    });
    const sync = () => tiles.forEach(([b, v]) => b.classList.toggle('on', v === select.value));
    select.addEventListener('change', sync); sync();
  }
  tileSet($('typeTiles'), typeSel, (b, o) => {
    b.append(el('span', 'ico', TYPE_ICONS[o.value]), el('span', null, Warhead.TYPES[o.value].name.replace(/ \(.*\)/, '')));
    if (o.disabled) b.append(el('span', 'lock', 'LOCKED'));
  });
  tileSet($('matTiles'), matSel, (b, o) => {
    const s = el('span', 'swatch'); s.style.background = MAT_TILE[o.value];
    b.append(s, el('span', null, MAT_SHORT[o.value]));
  });
  document.querySelectorAll('.seg').forEach((seg) => {
    const sel = $(seg.dataset.for);
    const btns = [...sel.options].map((o) => {
      const b = el('button', null, SEG_NAMES[o.value] || o.text); b.type = 'button';
      b.addEventListener('click', () => { sel.value = o.value; sel.dispatchEvent(new Event('change')); });
      seg.append(b);
      return [b, o.value];
    });
    const sync = () => btns.forEach(([b, v]) => b.classList.toggle('on', v === sel.value));
    sel.addEventListener('change', sync); sync();
  });

  // Settings snapshot (presets, test log). Order matters: material resets the thickness.
  const SETTING_IDS = ['whType', 'explosive', 'customTnt', 'massUnit', 'mass', 'radius', 'caseT', 'cl', 'material', 'thick', 'standoff', 'orient', 'burst', 'height', 'sep'];
  function captureSettings() {
    const s = {};
    SETTING_IDS.forEach((id) => { s[id] = pairs[id] ? +pairs[id].num.value : $(id).value; });
    return s;
  }
  function applySettings(s) {
    SETTING_IDS.forEach((id) => {
      if (s[id] == null) return;
      if (pairs[id]) { pairs[id].set(+s[id]); return; }
      const e = $(id);
      e.value = s[id];
      e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input'));
    });
    changed();
  }

  // Sound toggle (remembered per browser).
  let soundOn = true;
  try { soundOn = localStorage.getItem('blastlab.sound') !== 'off'; } catch (e) { /* storage blocked */ }
  const soundBtn = $('sound');
  const syncSound = () => { soundBtn.textContent = soundOn ? '🔊' : '🔇'; soundBtn.title = soundOn ? 'Sound on' : 'Sound off'; };
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; syncSound();
    try { localStorage.setItem('blastlab.sound', soundOn ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
  });
  syncSound();

  // ---------- inputs -> setup ----------
  function readSetup() {
    const massKg = (+$('mass').value || 0) * Blast.MASS_UNITS[unitSel.value];
    const r = Math.max(val('radius'), 0.005);
    const ex = expSel.value || 'TNT'; // preview stand-in until an explosive is chosen
    const isFrag = typeSel.value === 'FRAG';
    const caseT = isFrag ? Math.min(val('caseT') / 1000, 0.9 * r) : 0;
    const geo = Warhead.size(Math.max(massKg, 1e-6), ex, r, caseT);
    const surface = $('burst').value === 'surface';
    const sideOn = $('orient').value === 'side';
    const tf = +$('customTnt').value || 1;
    const W = Blast.effectiveMass(Math.max(massKg, 1e-6), ex, tf, surface); // hemispherical-equivalent
    const Wtnt = Blast.tntMass(Math.max(massKg, 1e-6), ex, tf);
    const hc = surface ? r : Math.max(val('height'), r); // centre can't be below the ground
    const standoff = val('standoff');
    const centreOff = sideOn ? r : geo.noseToCentre;      // warhead surface facing the wall -> centre
    return {
      massKg, r, geo, surface, sideOn, centreOff, W, Wtnt, hc, standoff, Sc: standoff + centreOff, isFrag, caseT,
      H: WALL_H, Bw: WALL_W, t: Math.max(val('thick'), 1) / 1000,
    };
  }

  const tntUnits = (kg) => `${fmt(kg / 1e3)} t = ${fmt(kg / 1e6)} kt = ${fmt(kg / 1e9)} Mt`;

  function updateDerived(su) {
    const hasMass = su.massKg > 0 && expSel.value;
    $('massConv').textContent = hasMass ? `TNT equivalent: ${fmt(su.Wtnt)} kg = ${tntUnits(su.Wtnt)}` : '';
    const g = su.geo;
    $('whGeom').textContent = hasMass ? `Body: Ø ${fmt(2 * su.r)} m × ${fmt(g.L)} m long, fill ${fmt(g.V * 1000)} L` +
      (g.aspect > 6 ? '. Too long for this radius: increase the radius.' : '') : '';
    $('whGeom').style.color = g.aspect > 6 ? '#f06050' : '';
    // fragmentation: preview casing mass and fragment speed while the user sizes the casing
    $('fragField').hidden = !su.isFrag;
    if (su.isFrag && hasMass) {
      const fr = Fragment.design({ explosive: expSel.value, massKg: su.massKg, r: su.r, tc: su.caseT, L: g.L, CL: +$('cl').value });
      $('fragInfo').textContent = `Casing ${fmt(fr.Wc)} kg · charge/casing ${fmt(su.massKg / fr.Wc)} · fragments ≈ ${fmt(fr.NT, 2)} at ${fmt(fr.v0)} m/s · design fragment ${fmt(fr.Wf * 1000)} g`;
    } else $('fragInfo').textContent = '';
  }

  // ---------- step gating: each step (and field) unlocks only when the one before it is done ----------
  function stepState() {
    const s1 = !!typeSel.value;
    const hasExp = s1 && !!expSel.value;
    const hasMass = hasExp && (+$('mass').value || 0) > 0;
    const caseOk = typeSel.value !== 'FRAG' || (val('caseT') > 0 && val('caseT') / 1000 < 0.9 * val('radius'));
    const s2 = hasMass && caseOk;
    const s3 = s2 && !!matSel.value;
    const s4 = s3;
    return { s1, hasExp, hasMass, s2, s3, s4, ready: s4 };
  }
  function updateSteps() {
    const st = stepState();
    const steps = [['step1', true, st.s1], ['step2', st.s1, st.s2], ['step3', st.s2, st.s3], ['step4', st.s3, st.s4]];
    let activeSet = false;
    steps.forEach(([id, open, done]) => {
      const f = $(id);
      f.disabled = !open;
      f.classList.toggle('done', open && done && id !== 'step4');
      const active = open && !activeSet && (!done || id === 'step4');
      f.classList.toggle('active', active);
      if (active) activeSet = true;
    });
    $('massField').disabled = !st.hasExp;
    $('radiusField').disabled = !st.hasMass;
    $('thickField').disabled = !st.s3;
    // one-line summaries of the finished steps
    $('sum1').textContent = st.s1 ? Warhead.TYPES[typeSel.value].name : '';
    $('sum2').textContent = st.s2 ? `${fmt(+$('mass').value)} ${unitSel.value} ${Blast.EXPLOSIVES[expSel.value] ? Blast.EXPLOSIVES[expSel.value].name : 'custom'}` : '';
    $('sum3').textContent = st.s3 ? `${MAT_SHORT[matSel.value]} · ${fmt(val('thick'))} mm` : '';
    $('sum4').textContent = st.s4 ? `${fmt(val('standoff'))} m` : '';
    const doneCount = [st.s1, st.s2, st.s3].filter(Boolean).length + (st.s4 ? 1 : 0);
    $('progress').textContent = `${doneCount} / 4`;
    const run = $('run');
    run.disabled = !st.ready;
    $('runText').textContent = st.ready ? 'DETONATE' : `Complete step ${!st.s1 ? 1 : !st.s2 ? 2 : 3} to continue`;
  }

  // ---------- simulation ----------
  let S = null;        // last solution
  let setup = null;    // current setup (for preview)
  let tNow = 0;

  // Cumulative Friedlander impulse up to tau (kPa·ms).
  function cumImpulse(P, td, b, tau) {
    if (tau <= 0) return 0;
    const x = Math.min(tau / td, 1), bx = b * x;
    return P * td * ((1 - Math.exp(-bx)) / b - (1 - Math.exp(-bx) * (1 + bx)) / (b * b));
  }

  function simulate() {
    const su = readSetup();
    const { W, hc, Sc, H, Bw, t } = su;

    // Wall face cells: each gets its own range, incidence angle, arrival time and pulse.
    const ny = 24, nz = 24, dy = H / ny, dz = Bw / nz, dA = dy * dz;
    const cells = [];
    let t0 = Infinity, tLast = 0, PrMax = 0, PrMin = Infinity;
    for (let i = 0; i < ny; i++) {
      for (let j = 0; j < nz; j++) {
        const y = (i + 0.5) * dy, z = -Bw / 2 + (j + 0.5) * dz;
        const R = Math.hypot(Sc, y - hc, z);
        const b = Blast.blastAt(W, R, Math.acos(Sc / R));
        cells.push({ i, j, y, z, R, ...b, Ifull: cumImpulse(b.Pr, b.tdr, b.br, b.tdr) });
        t0 = Math.min(t0, b.ta); tLast = Math.max(tLast, b.ta + b.tdr);
        PrMax = Math.max(PrMax, b.Pr); PrMin = Math.min(PrMin, b.Pr);
      }
    }
    // Cumulative panel impulse J(t) in N·ms, tabulated exactly at grid points, then interpolated.
    const tLoad = tLast - t0;
    const NF = 20000, dtF = tLoad / (NF - 1);
    const Jg = new Float64Array(NF), after = new Float64Array(NF + 1);
    for (const c of cells) {
      const k0 = Math.max(0, Math.ceil((c.ta - t0) / dtF)), k1 = Math.min(NF - 1, Math.floor((c.ta + c.tdr - t0) / dtF));
      for (let k = k0; k <= k1; k++) Jg[k] += dA * 1000 * cumImpulse(c.Pr, c.tdr, c.br, k * dtF + t0 - c.ta);
      after[k1 + 1] += dA * 1000 * c.Ifull;
    }
    let run = 0;
    for (let k = 0; k < NF; k++) { run += after[k]; Jg[k] += run; }
    const Jtot = Jg[NF - 1];
    const J = (tt) => {
      if (tt <= 0) return 0;
      if (tt >= tLoad) return Jtot;
      const f = tt / dtF, k = Math.floor(f);
      return Jg[k] + (f - k) * (Jg[k + 1] - Jg[k]);
    };
    const forceAt = (tt) => (J(tt + dtF) - J(tt)) / dtF; // N

    // Nearest point on the wall.
    const yN = Math.min(H, Math.max(0, hc)), dyN = hc - yN;
    const near = Blast.blastAt(W, Math.hypot(Sc, dyN), Math.atan2(Math.abs(dyN), Sc));

    const sec = Materials.section(mat, t);
    const res = SDOF.solve(sec, H, Bw, supSel.value, J, tLoad,
      { membrane: mat.type === 'metal', t, epsF: mat.epsF, failThetaDeg: mat.limits.hazardous });
    const dmg = SDOF.damageLevel(res, mat.limits);
    const loc = Local.assess({
      Wh: W, Wtnt: su.Wtnt, surface: su.surface, sideOn: su.sideOn, L: su.geo.L, D: 2 * su.r,
      Sc, dy: dyN, contact: su.standoff <= 1e-6, sec, mat, t, maxR: Math.min(H, Bw) / 2,
    });

    const th = Thermal.assess(su.Wtnt, hc, Sc, Math.max(+$('sep').value || Thermal.DEFAULT_SEP, 1));

    // Primary fragments (fragmentation warhead only). The design fragment strikes the nearest point of the wall.
    let frag = null;
    if (su.isFrag) {
      const fr = Fragment.design({ explosive: expSel.value, massKg: su.massKg, r: su.r, tc: su.caseT, L: su.geo.L, CL: +$('cl').value });
      const Rhit = Math.hypot(Sc, dyN);
      const vs = Fragment.speedAt(fr, Rhit);
      const hitInfo = Fragment.hits(fr, { sideOn: su.sideOn, hc, Sc, H, Bw, L: su.geo.L });
      const imp = Fragment.impact(fr, mat, t, vs);
      frag = { fr, vs, Rhit, hits: hitInfo, imp, tArrive: Fragment.timeTo(fr, Rhit), strikes: su.sideOn && hitInfo.n >= 1 };
    }

    S = { ...su, ny, nz, cells, t0, tLoad, PrMax, PrMin, near, yN, J, Jtot, forceAt, sec, res, dmg, loc, th, frag, support: supSel.value, mat: { ...mat } };
    S.shape = S.support === 'ss' ? (y) => Math.sin(Math.PI * y / H) : (y) => 0.5 * (1 - Math.cos(2 * Math.PI * y / H));
    S.debris = makeDebris(S);
    S.fx = makeFx();
    // Display exaggeration: intact walls are exaggerated so the bending is visible; broken walls are true scale.
    S.exag = res.failed ? 1 : Math.min(200, Math.max(1, 0.12 * H / Math.max(res.xmax / 1000, 1e-6)));
    const tResp = t0 + Math.min(res.history.t[res.history.t.length - 1], Math.max(4 * res.tMax, 30));
    const tDeb = S.debris.length ? Math.max(...S.debris.map((d) => d.t0)) + 250 : 0;
    const tFrag = frag ? 3 * frag.tArrive + 20 : 0; // let fragments cross the scene
    S.tEnd = Math.max(tResp, tDeb, tFrag, t0 * 1.3);
    return S;
  }

  // Deterministic pseudo-random so a scenario always plays the same.
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function makeDebris(S) {
    const out = [];
    const rand = rng(12345);
    const { res, loc, H, t, Sc, yN, near, mat } = S;
    const color = MAT_COLORS[mat.type];
    if (res.failed) {
      const n = 16;
      for (let i = 0; i < n; i++) {
        const y = H * (i + 0.5) / n;
        const sh = S.shape(y);
        const vx = Math.max(res.vFail, 1) * Math.max(sh, 0.15) * (0.85 + 0.3 * rand());
        out.push({ x0: Sc + res.xFail / 1000 * sh, y0: y, vx, vy: (rand() - 0.4) * 0.25 * vx, w: t, h: H / n * (0.8 + 0.3 * rand()),
          rot: 0, om: (rand() - 0.5) * 30, t0: S.t0 + res.tFail, color });
      }
    }
    if (loc.breach) {
      const n = 12, rh = loc.holeDiameter / 2;
      for (let i = 0; i < n; i++) {
        const vx = Math.max(loc.vResidual, 2) * (0.8 + 0.4 * rand());
        const s = Math.min(t, rh) * (0.25 + 0.35 * rand());
        out.push({ x0: Sc + t / 2, y0: yN + (rand() - 0.5) * 1.6 * rh, vx, vy: (rand() - 0.5) * 0.6 * vx, w: s, h: s * (0.6 + 0.8 * rand()),
          rot: rand() * 6, om: (rand() - 0.5) * 60, t0: near.ta, color });
      }
    }
    if (loc.spall) {
      const n = 10, rs = loc.spallDiameter / 2;
      const tArr = near.ta + t / S.sec.c * 1000;
      for (let i = 0; i < n; i++) {
        const vx = Math.max(loc.vSpall, 1) * (0.7 + 0.6 * rand());
        const s = Math.max(loc.spallDepth, 0.01) * (0.5 + rand());
        out.push({ x0: Sc + t, y0: yN + (rand() - 0.5) * 1.6 * rs, vx, vy: (rand() - 0.5) * 0.5 * vx, w: s, h: s * (0.6 + rand()),
          rot: rand() * 6, om: (rand() - 0.5) * 40, t0: tArr, color });
      }
    }
    // ballistic flight with a stop on the ground
    out.forEach((d) => {
      const hmin = Math.max(d.w, d.h) / 2;
      const disc = d.vy * d.vy + 2 * G * Math.max(d.y0 - hmin, 0);
      d.tLand = (d.vy + Math.sqrt(disc)) / G * 1000; // ms after launch
    });
    return out;
  }

  // Visual-only particles: embers thrown from the fireball and dust where the wall is hit.
  function makeFx() {
    const rand = rng(777);
    return {
      embers: Array.from({ length: 70 }, () => ({ a: rand() * 2 * Math.PI, sp: 0.35 + 0.65 * rand(), s: 1 + 2.5 * rand() })),
      dust: Array.from({ length: 18 }, () => ({ dy: rand() - 0.5, dx: rand(), s: 0.4 + 0.6 * rand(), d: rand() })),
    };
  }

  function debrisPos(d, tAbs) {
    const tt = Math.min(Math.max(tAbs - d.t0, 0), d.tLand) / 1000;
    const hmin = Math.max(d.w, d.h) / 2;
    return { x: d.x0 + d.vx * tt, y: Math.max(hmin, d.y0 + d.vy * tt - 0.5 * G * tt * tt), rot: d.rot + d.om * tt };
  }

  // ---------- formatting ----------
  function fmt(v, sig = 3) {
    if (!isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e6 || (a > 0 && a < 1e-3)) return v.toExponential(2);
    return (+v.toPrecision(sig)).toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  function pressure(kPa) { return kPa >= 1e6 ? [fmt(kPa / 1e6), 'GPa'] : kPa >= 1000 ? [fmt(kPa / 1000), 'MPa'] : [fmt(kPa), 'kPa']; }
  const dist = (m) => m < 1 ? [fmt(m * 1000), 'mm'] : [fmt(m), 'm'];

  function headline() { return blastHeadline() + fragSentence(); }

  // One sentence on what the casing fragments do to the wall (fragmentation warhead only).
  function fragSentence() {
    const f = S.frag;
    if (!f) return '';
    if (!S.sideOn) return ' Fragments: nose-on, the casing\'s side spray flies parallel to the wall and misses it (nose and tail fragments are not modelled).';
    const who = f.hits.n >= 1 ? `about ${fmt(f.hits.n, 2)} fragments strike the wall` : 'fewer than one fragment is expected to strike the wall';
    const df = `the ${fmt(f.fr.Wf * 1000)} g design fragment hits at ${fmt(f.vs)} m/s`;
    if (f.imp.perforated) return ` Fragments: ${who}; ${df} and perforates, exiting at ${fmt(f.imp.vr)} m/s.`;
    return ` Fragments: ${who}; ${df} and penetrates ${dist(f.imp.depth).join(' ')}${f.imp.spall ? ', spalling the rear face' : ''} without perforating.`;
  }

  function blastHeadline() {
    const { res, loc, dmg } = S;
    if (res.failed && loc.breach) return `Wall blown apart. A ${dist(loc.holeDiameter).join(' ')} hole punched first, then the whole panel failed. Debris up to ${fmt(Math.max(res.vFail, loc.vResidual))} m/s.`;
    if (res.failed) return `Wall blown apart at ${fmt(res.tFail)} ms after the blast arrived. Debris launched at up to ${fmt(res.vFail)} m/s.`;
    if (loc.breach) return `Wall breached: a ${dist(loc.holeDiameter).join(' ')} hole, with the plug thrown out at ${fmt(loc.vResidual)} m/s. Rest of the panel: ${dmg.label.toLowerCase()} damage.`;
    if (loc.spall) return `No breach, but the rear face spalls (${dist(loc.spallDiameter).join(' ')} wide) with fragments at ${fmt(loc.vSpall)} m/s. Panel: ${dmg.label.toLowerCase()} damage.`;
    if (dmg.key === 'severe') {
      return `Plate does not tear, but deforms severely: peak deflection ${fmt(res.xmax)} mm, support rotation ${fmt(res.thetaDeg)}° (past the ${fmt(S.mat.limits.hazardous)}° limit), stretch ${fmt(res.strain * 100)}% of ${fmt(S.mat.epsF * 100)}% needed to tear.` +
        (res.mu < 1 ? ' It stays elastic in this model, so it would spring back.' : '');
    }
    return `Wall survives with ${dmg.label.toLowerCase()} damage: peak deflection ${fmt(res.xmax)} mm, support rotation ${fmt(res.thetaDeg)}°.`;
  }

  // Outcome tier for the badge, banner and test log.
  const TIERS = {
    superficial: ['1', 'Superficial', '#8fc46a', 'WALL HOLDS'],
    moderate: ['2', 'Moderate', '#c9c45a', 'WALL HOLDS'],
    heavy: ['3', 'Heavy', '#e3b34a', 'HEAVY DAMAGE'],
    hazardous: ['4', 'Hazardous', '#e8894a', 'SEVERE DAMAGE'],
    severe: ['4', 'Severe deformation', '#e8894a', 'SEVERE DEFORMATION'],
    spall: ['4', 'Spalled', '#e8894a', 'SPALL!'],
    breach: ['5', 'Breached', '#f06050', 'BREACH!'],
    perforated: ['5', 'Perforated by fragments', '#f06050', 'PERFORATED!'],
    blowout: ['6', 'Blown apart', '#d9364a', 'WALL DESTROYED'],
  };
  const fragStrike = () => S.frag && S.frag.strikes;
  function outcome() {
    const { res, loc, dmg } = S;
    const minor = ['superficial', 'moderate', 'heavy'].includes(dmg.key);
    const fragPerf = fragStrike() && S.frag.imp.perforated, fragSpall = fragStrike() && S.frag.imp.spall;
    const key = res.failed ? 'blowout' : loc.breach ? 'breach' : fragPerf ? 'perforated'
      : ((loc.spall || fragSpall) && minor) ? 'spall' : dmg.key;
    const [tier, label, color, title] = TIERS[key];
    return { key, tier, label, color, title };
  }

  // Overall damage 0..1 (drives the integrity bar): flexure up to 0.75, plus local damage; failure = 1.
  function damageParts() {
    const { res, loc } = S;
    if (res.failed) return { flex: 1, local: 0 };
    const flex = Math.min(0.75, 0.75 * res.thetaDeg / S.mat.limits.hazardous);
    const fragLocal = !fragStrike() ? 0 : S.frag.imp.perforated ? 0.4 : S.frag.imp.spall ? 0.15 : 0.05;
    const local = Math.max(loc.breach ? 0.55 : loc.spall ? 0.2 : 0, fragLocal);
    return { flex, local: Math.min(local, 0.97 - flex) };
  }
  function integrityAt(t) {
    if (!S) return 1;
    const { res, near } = S, d = damageParts();
    if (res.failed) {
      if (t >= S.t0 + res.tFail) return 0;
      return 1 - 0.9 * Math.min(1, Math.max(0, dispAt(t) / Math.max(res.xFail, 1e-9)));
    }
    const pf = t >= S.t0 + res.tMax ? 1 : Math.min(1, Math.max(0, dispAt(t) / Math.max(res.xmax, 1e-9)));
    return Math.max(0, 1 - d.flex * pf - (t >= near.ta ? d.local : 0));
  }
  function setHP(f) {
    const pct = Math.round(f * 100);
    const fill = $('hpFill');
    fill.style.width = `${pct}%`;
    fill.style.background = f > 0.6 ? '#8fc46a' : f > 0.3 ? '#e3b34a' : '#f06050';
    $('hpGhost').style.width = `${pct}%`;
    $('hpText').textContent = `${pct}%`;
  }

  function renderMeters() {
    const { res, near, loc } = S;
    const box = $('meters'); box.replaceChildren();
    const meter = (k, value, unit, frac, color, note) => {
      const m = el('div', 'meter');
      const mv = el('div', 'mv', value); if (unit) mv.append(el('small', null, unit));
      const bar = el('div', 'bar'), fill = el('i'); fill.style.setProperty('--c', color); bar.append(fill);
      m.append(el('div', 'mk', k), mv, bar, el('div', 'mn', note || ''));
      box.append(m);
      requestAnimationFrame(() => { fill.style.width = `${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%`; });
    };
    const fP = Math.log10(Math.max(near.Pr, 1)) / 6;
    meter('PEAK PRESSURE', ...pressure(near.Pr), fP, fP > 0.66 ? '#f06050' : fP > 0.4 ? '#e3b34a' : '#78aaff', 'reflected, nearest point');
    const fR = res.thetaDeg / S.mat.limits.hazardous;
    meter('WALL ROTATION', fmt(res.thetaDeg), '°', fR, fR >= 1 ? '#d9364a' : fR > 0.5 ? '#e3b34a' : '#8fc46a',
      S.mat.type === 'metal' ? `limit ${fmt(S.mat.limits.hazardous)}° (plates fail by tearing)` : `failure at ${fmt(S.mat.limits.hazardous)}°`);
    if (loc.hBreach != null) {
      const m = S.t / loc.hBreach;
      meter('BREACH MARGIN', fmt(m * 100), '%', Math.min(m, 2) / 2, m >= 1 ? '#8fc46a' : '#f06050', `wall ${dist(S.t).join(' ')} vs ${dist(loc.hBreach).join(' ')} needed`);
    } else if (S.mat.type === 'metal') {
      const f = res.strain / S.mat.epsF;
      meter('PLATE STRETCH', fmt(res.strain * 100), '%', f, f >= 1 ? '#d9364a' : f > 0.5 ? '#e3b34a' : '#8fc46a', `tears at ${fmt(S.mat.epsF * 100)}%`);
    } else {
      meter('PLUG SPEED', fmt(loc.v0), 'm/s', loc.v0 / 100, loc.breach ? '#f06050' : '#78aaff', loc.breach ? 'punched through' : 'held by shear');
    }
    if (S.frag) {
      const m = S.t / S.frag.imp.tPerf;
      if (S.sideOn) meter('FRAGMENT MARGIN', fmt(m * 100), '%', Math.min(m, 2) / 2, m >= 1 ? '#8fc46a' : '#f06050',
        `wall ${dist(S.t).join(' ')} vs ${dist(S.frag.imp.tPerf).join(' ')} to stop the design fragment`);
      else meter('FRAGMENT MARGIN', '—', '', 0, '#8fc46a', `nose-on: side spray misses the wall (would need ${dist(S.frag.imp.tPerf).join(' ')})`);
    }
    meter('BURN RADIUS', ...dist(S.th.rBurn), S.th.rBurn / 50, '#e8894a', `2nd-degree burns (bar 0–50 m) · fireball Ø ${dist(S.th.D).join(' ')}`);
    const vDeb = S.debris.length ? Math.max(...S.debris.map((d) => d.vx)) : 0;
    meter('FASTEST DEBRIS', vDeb ? fmt(vDeb) : '—', vDeb ? 'm/s' : '', vDeb / 300, '#d9364a', vDeb ? 'fragment launch speed' : 'no debris');
  }

  function renderResults() {
    const { res, near, loc, geo } = S;
    const o = outcome();
    const v = $('verdict'); v.replaceChildren();
    const rank = el('span', 'rank'); rank.style.setProperty('--b', o.color);
    rank.append(el('span', 'tier', o.tier), el('span', null, o.label));
    v.append(rank, el('span', 'headline', headline()));
    renderMeters();

    const box = $('results'); box.replaceChildren();
    const group = (tx) => box.append(el('div', 'stat group', tx));
    const stat = (k, value, unit, hot) => { const s = el('div', hot ? 'stat hot' : 'stat'); s.append(el('div', 'k', k)); const vv = el('div', 'v', value); if (unit) vv.append(el('span', 'u', unit)); s.append(vv); box.append(s); };

    group('Warhead');
    stat('Type', 'Blast');
    stat('Payload', fmt(S.massKg), 'kg');
    stat('TNT equivalent', fmt(S.Wtnt), 'kg');
    stat('TNT equivalent', tntUnits(S.Wtnt));
    stat('Diameter × length', `${fmt(2 * S.r)} × ${fmt(geo.L)}`, 'm');
    stat('Centre to wall face', fmt(S.Sc), 'm');
    stat('Scaled distance Z (K-B hemispherical)', fmt(near.Z), 'm/kg^⅓');

    group('Blast arriving at the wall (nearest point)');
    stat('Arrival time', fmt(near.ta), 'ms');
    stat('Shock front velocity', fmt(near.Us), `m/s (Mach ${fmt(near.Us / Blast.C0)})`);
    stat('Air velocity behind shock', fmt(near.u), 'm/s');
    stat('Incident overpressure', ...pressure(near.Ps));
    stat('Reflected pressure on wall', ...pressure(near.Pr), true);
    stat('Dynamic (wind) pressure', ...pressure(near.q));
    stat('Reflected impulse', fmt(near.Ir), 'kPa·ms');
    stat('Load duration on wall', fmt(near.tdr), 'ms');

    group('Whole wall response');
    stat(res.failed ? 'Deflection at failure' : 'Peak deflection', fmt(res.failed ? res.xFail : res.xmax), 'mm', res.failed);
    stat('Peak wall velocity', fmt(res.vmax), 'm/s');
    stat('Support rotation', fmt(res.thetaDeg), '°');
    stat('Ductility μ', fmt(res.mu));
    if (S.mat.type === 'metal') stat('Membrane strain / rupture', `${fmt(res.strain * 100)} / ${fmt(S.mat.epsF * 100)}`, '%');
    stat('Peak panel load', ...pressure(res.Fpeak / (S.H * S.Bw) / 1000));
    stat('Wall natural period', fmt(res.T), 'ms');
    stat('Wall resistance', ...pressure(res.ru));

    group(`Local damage (nearest point): ${loc.method}`);
    if (loc.psi != null) {
      stat('Spall parameter Ψ', fmt(loc.psi), loc.psiOutOfRange ? '(outside 0.5–14)' : null, loc.psiOutOfRange);
      stat('Adjusted charge Wadj', fmt(loc.Wadj), 'kg');
      stat('Thickness to prevent spall', ...dist(loc.hSpall));
      stat('Thickness to prevent breach', ...dist(loc.hBreach));
      stat('Wall thickness', ...dist(S.t));
    } else {
      stat('Loaded patch diameter', ...dist(2 * loc.patchRadius));
      stat('Patch impulse', fmt(loc.Ipatch), 'N·s');
      stat('Plug launch velocity', fmt(loc.v0), 'm/s');
      stat('Rear-face stress / tensile strength', `${fmt(loc.sigRear / 1e6)} / ${fmt(loc.ft / 1e6)}`, 'MPa');
    }
    stat('Breach', loc.breach ? 'Yes' : 'No', null, loc.breach);
    if (loc.breach) { stat('Hole diameter', ...dist(loc.holeDiameter), true); stat('Plug / debris velocity', fmt(loc.vResidual), 'm/s', true); }
    stat('Spall', loc.spall ? 'Yes' : 'No', null, loc.spall);
    if (loc.spall) { stat('Spall area diameter', ...dist(loc.spallDiameter)); stat('Spall fragment velocity', fmt(loc.vSpall), 'm/s', true); }

    if (S.frag) {
      const { fr, vs, hits: hi, imp } = S.frag;
      group('Fragments (UFC 3-340-02)');
      stat('Steel casing mass', fmt(fr.Wc), 'kg');
      stat('Charge / casing mass', fmt(S.massKg / fr.Wc));
      stat('Initial fragment speed', fmt(fr.v0), 'm/s');
      stat('Total fragments', fmt(fr.NT, 3));
      stat('Average fragment', fmt(fr.avgMass * 1000), 'g');
      stat(`Design fragment (${Math.round(fr.CL * 100)}%)`, fmt(fr.Wf * 1000), 'g', true);
      stat('Design fragment diameter', fmt(fr.d * 1000), 'mm');
      stat('Largest expected fragment', fmt(fr.largest * 1000), 'g');
      stat('Speed at the wall', fmt(vs), 'm/s', true);
      stat('Arrival at the wall', fmt(S.frag.tArrive), 'ms');
      stat('Fragments striking the wall', S.sideOn ? fmt(hi.n, 3) : '0 (nose-on)');
      if (S.sideOn) { stat('Design-size or larger strikes', fmt(hi.nDesign, 2)); stat('Strike density', fmt(hi.perM2, 2), 'per m²'); }
      stat('Penetration depth', ...dist(imp.depth));
      stat('Thickness to stop perforation', ...dist(imp.tPerf));
      if (imp.tSpall != null) stat('Thickness to stop rear spall', ...dist(imp.tSpall));
      stat('Perforates the wall', imp.perforated ? 'Yes' : 'No', null, imp.perforated);
      if (imp.perforated) stat('Exit speed', fmt(imp.vr), 'm/s', true);
    }

    const th = S.th;
    group('Fireball & thermal radiation (indicative)');
    stat('Fireball diameter', ...dist(th.D));
    stat('Fireball duration (upper estimate)', fmt(th.td), 's');
    stat('Surface emissive power (assumed)', fmt(th.E), 'kW/m²');
    stat('Heat flux on the wall face', fmt(th.qWall), 'kW/m²', th.engulfed);
    stat('Thermal dose on the wall face', fmt(th.doseWall), 'tdu');
    stat('Wall inside the fireball', th.engulfed ? 'Yes' : 'No', null, th.engulfed);
    stat('2nd-degree burn radius (DoD)', ...dist(th.rBurn), true);
    stat('Flux for burn onset', fmt(th.qBurn), 'kW/m²');
    stat('Radius to 500 tdu (HSE)', ...dist(th.r500));
    stat('Radius to 1000 tdu (HSE)', ...dist(th.r1000));
    stat('Radius to 1800 tdu (HSE)', ...dist(th.r1800));
    stat('Building ignition radius (HSE)', ...dist(th.rBuild));

    if (S.debris.length) {
      group('Debris');
      const vmax = Math.max(...S.debris.map((d) => d.vx));
      const mDeb = (res.failed ? res.M : 0) + (loc.breach ? loc.mPlug : 0);
      const vRep = res.failed ? res.vFail : loc.breach ? loc.vResidual : loc.vSpall;
      stat('Fastest fragment (shown)', fmt(vmax), 'm/s', true);
      if (mDeb > 0) { stat('Debris mass', fmt(mDeb), 'kg'); stat('Debris kinetic energy', fmt(0.5 * mDeb * vRep * vRep / 1000), 'kJ'); }
    }

    const w = $('warnings'); w.replaceChildren();
    const warn = (tx) => w.append(el('li', null, tx));
    if (near.extrapolated) warn(`Scaled distance Z = ${fmt(near.Z)} is outside the Kingery-Bulmash fit range at the nearest point, so the airblast values there are extrapolated.`);
    if (loc.psiOutOfRange) warn(`Spall parameter Ψ = ${fmt(loc.psi)} is outside the UFC data range (0.5–14). ${loc.psi > 14 ? 'The curves are extended beyond the test data.' : 'The thresholds are held at Ψ = 0.5.'}`);
    if (loc.psi != null) warn('UFC spall and breach curves are upper bounds to the test data, so they lean conservative (they predict damage a little early).');
    if (S.mat.type !== 'rc') warn('No UFC spall / breach curve exists for this material. Local damage uses an uncalibrated plug-shear estimate.');
    if (S.Wtnt >= 1e6) warn('Kiloton-scale yield: only chemical-explosive airblast scaling is used. Nuclear thermal, radiation and fireball effects are not modelled.');
    if (S.geo.aspect > 6 && !S.sideOn) warn(`Long payload (length ${fmt(S.geo.aspect)}× its diameter): the point-source blast assumption is poor close in.`);
    if (!S.surface && S.hc / Math.cbrt(S.W) < 1.5) warn('Low air burst: ground reflection is ignored. "On the ground" may be closer to reality.');
    if (S.mat.type === 'urm' && res.mu > 1) warn('Unreinforced masonry past cracking: real behaviour is brittle (rocking or arching), so the response is only indicative.');
    if (S.frag) {
      const { fr, imp } = S.frag;
      if (!fr.gurneyListed || !fr.mottListed) warn(`${Blast.EXPLOSIVES[expSel.value] ? Blast.EXPLOSIVES[expSel.value].name : 'This explosive'} is missing from UFC Table 2-5 and/or 2-7, so the TNT fragment constants are used.`);
      if (!imp.applicable) warn(S.mat.type === 'urm' ? 'UFC has no fragment-penetration curve for brick: the concrete equations are used with f\'c = 10 MPa (uncalibrated).' : 'UFC steel-plate fragment equations are for mild and harder steels; for aluminium they under-predict penetration.');
      if (S.mat.type === 'metal' && imp.applicable) warn('UFC steel-plate equations are written for mild steel targets and are conservative for harder plates such as RHA.');
      warn('Fragment results follow UFC 3-340-02: bare-charge blast (casing energy loss not deducted, so blast is conservative), 20% charge-weight factor on fragment speed, normal impact of a standard-shape mild-steel fragment, and fragments thrown only from the casing side wall.');
    }
    warn('Fireball and thermal results are indicative. The size comes from measured explosive fireballs, but the duration and heat output come from fuel-fireball models. Explosive fireballs are brief, so heat usually matters less than blast. Radii are for open ground with no shielding or atmospheric absorption.');
    if (S.sideOn && loc.Cf > 1) warn(`Side-on cylinder close in: UFC charge-shape factor Cf = ${fmt(loc.Cf)} applied to spall and breach. The airblast itself is still treated as spherical.`);
    warn(`Not modelled: ${S.frag ? '' : 'casing and fragments (choose the Fragmentation warhead for those), '}negative phase, clearing at the wall edges, other reflecting surfaces, and two-way panel action.`);
  }

  // ---------- drawing helpers ----------
  const MAT_COLORS = { metal: '#7f93a8', rc: '#9a9a94', urm: '#a85d45', none: '#34434b' };
  const STOPS = [[0, [13, 8, 135]], [0.25, [126, 3, 168]], [0.5, [204, 71, 120]], [0.75, [248, 149, 64]], [1, [240, 249, 33]]];
  function cmap(f) {
    f = Math.min(1, Math.max(0, f));
    for (let k = 1; k < STOPS.length; k++) {
      if (f <= STOPS[k][0]) {
        const [f0, c0] = STOPS[k - 1], [f1, c1] = STOPS[k], u = (f - f0) / (f1 - f0);
        return `rgb(${c0.map((c, i) => Math.round(c + u * (c1[i] - c))).join(',')})`;
      }
    }
    return 'rgb(240,249,33)';
  }
  const logFrac = (p, lo, hi) => hi > lo ? Math.log(p / lo) / Math.log(hi / lo) : 1;

  function fitCanvas(c) {
    const dpr = window.devicePixelRatio || 1;
    if (!c.dataset.h) c.dataset.h = c.getAttribute('height'); // the attribute changes once we set c.height
    const w = c.clientWidth, h = +c.dataset.h;
    c.style.height = h + 'px';
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function dispAt(tAbs) {
    const h = S.res.history, tt = tAbs - S.t0;
    if (tt <= 0) return 0;
    const n = h.t.length - 1;
    if (tt >= h.t[n]) return h.x[n];
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (h.t[m] <= tt) lo = m; else hi = m; }
    return h.x[lo] + (tt - h.t[lo]) / (h.t[hi] - h.t[lo]) * (h.x[hi] - h.x[lo]);
  }

  function drawWarhead(ctx, cx, cy, r, L, sc, sideOn) {
    const half = L / 2 * sc, rr = r * sc;
    if (rr < 2.5) { // too small to see at this scale: marker
      ctx.fillStyle = '#d7dde5'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 2 * Math.PI); ctx.fill();
      return;
    }
    if (sideOn) { // axis runs into the page: we see the round end
      const g = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.3, rr * 0.1, cx, cy, rr);
      g.addColorStop(0, '#c9d1db'); g.addColorStop(1, '#3c4550');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#d9e2d6'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#f08c2e'; ctx.beginPath(); ctx.arc(cx, cy, rr * 0.55, 0, 2 * Math.PI); ctx.stroke();
      return;
    }
    const nose = Math.min(2 * rr, half);
    ctx.beginPath();
    ctx.moveTo(cx - half, cy - rr);
    ctx.lineTo(cx + half - nose, cy - rr);
    ctx.quadraticCurveTo(cx + half, cy - rr * 0.6, cx + half, cy);
    ctx.quadraticCurveTo(cx + half, cy + rr * 0.6, cx + half - nose, cy + rr);
    ctx.lineTo(cx - half, cy + rr);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - rr, 0, cy + rr);
    g.addColorStop(0, '#c9d1db'); g.addColorStop(0.45, '#6f7c8a'); g.addColorStop(1, '#3c4550');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#d9e2d6'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#f08c2e'; ctx.fillRect(cx - half + 0.15 * half, cy - rr, Math.max(2, 0.06 * half), 2 * rr); // fill band
  }

  // ---------- scene ----------
  function drawScene() {
    const src = S || setup;
    if (!src) return;
    const { ctx, w, h } = fitCanvas($('scene'));
    const sim = S && src === S;
    const t = sim ? tNow : -1;
    const { Sc, H, hc, r, geo } = src, th = src.t;

    // camera
    const focus = $('focusWall').checked;
    let xMin, xMax;
    if (focus) { xMin = Sc - Math.max(1.2 * H, 0.6); xMax = Sc + th + Math.max(1.6 * H, 0.8); }
    else { xMin = -Math.max(geo.L / 2 + 0.3, 0.12 * Sc); xMax = Sc + th + Math.max(0.6, 0.35 * Sc, 1.2 * H); }
    const yMax = Math.max(H, hc + r) * 1.35 + 0.3;
    const pad = 26;
    const sc = Math.min((w - 2 * pad) / (xMax - xMin), (h - 2 * pad) / yMax);
    const gx = (x) => pad + (x - xMin) * sc, gy = (y) => h - pad - y * sc;

    // sky + ground
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0d1216'); sky.addColorStop(1, '#142029');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // range grid (1 m, or 10 m when zoomed out)
    const gStep = (xMax - xMin) > 40 ? 10 : 1;
    ctx.strokeStyle = 'rgba(203,189,146,0.06)'; ctx.lineWidth = 1;
    for (let gxm = Math.ceil(xMin / gStep) * gStep; gxm <= xMax; gxm += gStep) { ctx.beginPath(); ctx.moveTo(gx(gxm), 0); ctx.lineTo(gx(gxm), gy(0)); ctx.stroke(); }
    for (let gym = gStep; gym <= yMax; gym += gStep) { ctx.beginPath(); ctx.moveTo(0, gy(gym)); ctx.lineTo(w, gy(gym)); ctx.stroke(); }
    const ground = ctx.createLinearGradient(0, gy(0), 0, h);
    ground.addColorStop(0, '#1b2420'); ground.addColorStop(1, '#0d1216');
    ctx.fillStyle = ground; ctx.fillRect(0, gy(0), w, h - gy(0));
    ctx.strokeStyle = 'rgba(203,189,146,0.45)'; ctx.beginPath(); ctx.moveTo(0, gy(0)); ctx.lineTo(w, gy(0)); ctx.stroke();
    const fl = $('flash'); // where the detonation flash is centred
    fl.style.setProperty('--fx', `${(gx(0) / w * 100).toFixed(1)}%`); fl.style.setProperty('--fy', `${(gy(hc) / h * 100).toFixed(1)}%`);

    const W3 = Math.cbrt(src.W);
    const rs = t > 0 ? Blast.shockRadiusZ(t / W3) * W3 : 0;

    // fireball: grows with the shock up to the model diameter (DDESB/MSIAC D = 4 W^1/3), then fades.
    // The fade is shortened for display; the report gives the modelled duration.
    if (t > 0) {
      const rFb = S.th.r;
      const rf = Math.min(rs, rFb);
      const tFb = Blast.scaledArrivalZ(rFb / W3) * W3;
      const fadeSpan = Math.min(S.th.td * 1000, 0.6 * S.tEnd);
      const fade = Math.max(0, 1 - Math.max(0, t - tFb) / Math.max(fadeSpan, 1));
      const clipFront = !(S.loc.breach || S.res.failed) || t < S.near.ta;
      if (fade > 0) {
        const g = ctx.createRadialGradient(gx(0), gy(hc), 0, gx(0), gy(hc), rf * sc);
        g.addColorStop(0, `rgba(255,250,210,${0.9 * fade})`); g.addColorStop(0.5, `rgba(255,165,55,${0.6 * fade})`);
        g.addColorStop(1, `rgba(170,60,20,${0.12 * fade})`);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, clipFront ? gx(Sc) : w, gy(0)); ctx.clip();
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx(0), gy(hc), rf * sc, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
      }
      if (fade < 1) { // smoke
        ctx.fillStyle = `rgba(90,90,90,${0.3 * (1 - fade) * Math.max(0, 1 - (t - tFb) / (S.tEnd + 1))})`;
        ctx.beginPath(); ctx.arc(gx(0), gy(hc + rf * 0.3 * (1 - fade)), rf * sc * (1 + 0.3 * (1 - fade)), 0, 2 * Math.PI); ctx.fill();
      }
      drawThermalRing(ctx, gx, gy, sc, w, h, t);
    }

    // shock fronts (incident + wall-reflected image source), in front of the wall
    if (t > 0 && rs < 4 * (xMax - xMin)) {
      const Ps = Blast.incidentPressureZ(Math.max(rs / W3, 0.05));
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, gx(Sc), gy(0)); ctx.clip();
      ctx.strokeStyle = cmap(0.35 + 0.65 * logFrac(Ps, 1, 1e5)); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(gx(0), gy(hc), rs * sc, 0, 2 * Math.PI); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,140,46,0.25)'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(gx(0), gy(hc), Math.max(rs * sc - 6, 0), 0, 2 * Math.PI); ctx.stroke();
      if (rs > Sc) { ctx.strokeStyle = 'rgba(120,170,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx(2 * Sc), gy(hc), rs * sc, 0, 2 * Math.PI); ctx.stroke(); }
      ctx.restore();
      // transmitted shock through a breach / behind a failed wall
      if (sim && (S.loc.breach || S.res.failed) && rs > Sc + th) {
        ctx.save(); ctx.beginPath(); ctx.rect(gx(Sc + th), 0, w, gy(0)); ctx.clip();
        ctx.strokeStyle = 'rgba(240,140,46,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(gx(0), gy(hc), rs * sc, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
      }
      if (rs < Sc * 1.02) {
        const [pv, pu] = pressure(Ps);
        ctx.fillStyle = '#d9e2d6'; ctx.font = '12px Jost, system-ui'; ctx.textAlign = 'right';
        ctx.fillText(`${pv} ${pu}`, Math.min(gx(rs) - 6, w - 8), Math.max(14, gy(hc) - 8));
      }
    }

    // warhead (before detonation; in the preview only once a warhead type is chosen)
    if (t <= 0 && (sim || typeSel.value)) {
      drawWarhead(ctx, gx(0), gy(hc), r, geo.L, sc, src.sideOn);
      ctx.fillStyle = '#d9e2d6'; ctx.font = '12px Jost, system-ui';
      const label = `Blast warhead, ${Warhead.formatMass(src.Wtnt)} TNT eq.`;
      const lx = gx(0) + Math.max(src.centreOff * sc, 4) + 6, ly = gy(hc) - Math.max(r * sc, 4) - 6;
      const fits = lx + ctx.measureText(label).width < gx(Sc) - 4;
      ctx.textAlign = fits ? 'left' : 'right';
      ctx.fillText(label, fits ? lx : Math.max(gx(0) - 6, ctx.measureText(label).width + 4), ly);
    } else if (t < 0.02 * (S ? S.t0 : 1) + 0.01) {
      ctx.fillStyle = 'rgba(255,255,230,0.9)'; ctx.beginPath(); ctx.arc(gx(0), gy(hc), Math.max(r * sc * 3, 10), 0, 2 * Math.PI); ctx.fill();
    }

    // wall
    drawWall(ctx, gx, gy, sc, t, src);

    // debris
    if (sim) {
      for (const d of S.debris) {
        if (t < d.t0) continue;
        const p = debrisPos(d, t);
        ctx.save(); ctx.translate(gx(p.x), gy(p.y)); ctx.rotate(p.rot);
        ctx.fillStyle = d.color; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        const ww = Math.max(d.w * sc, 2), hh = Math.max(d.h * sc, 2);
        ctx.fillRect(-ww / 2, -hh / 2, ww, hh); ctx.strokeRect(-ww / 2, -hh / 2, ww, hh);
        ctx.restore();
      }
      // velocity tag on the lead fragment
      const flying = S.debris.filter((d) => t >= d.t0 && t - d.t0 < d.tLand);
      if (flying.length) {
        const lead = flying.reduce((a, b) => (b.vx > a.vx ? b : a));
        const p = debrisPos(lead, t);
        ctx.fillStyle = '#d9364a'; ctx.font = '700 13px Jost, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(`${fmt(lead.vx)} m/s ➜`, Math.min(gx(p.x) + 8, w - 96), Math.max(gy(p.y) - 8, 14));
      }
      drawFx(ctx, gx, gy, sc, t);
      drawFragments(ctx, gx, gy, sc, t);
    }

    // standoff dimension (nose to wall)
    const xn = src.centreOff;
    const yd = gy(0) + 15;
    if (gx(xn) > 0) {
      ctx.strokeStyle = '#8e9c93'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx(xn), yd); ctx.lineTo(gx(Sc), yd); ctx.stroke();
      [gx(xn), gx(Sc)].forEach((px) => { ctx.beginPath(); ctx.moveTo(px, yd - 4); ctx.lineTo(px, yd + 4); ctx.stroke(); });
      ctx.fillStyle = '#8e9c93'; ctx.font = '11px Jost, system-ui'; ctx.textAlign = 'center';
      ctx.fillText(`${fmt(src.standoff)} m`, (gx(xn) + gx(Sc)) / 2, yd - 3);
    }

    // HUD: corner brackets, target reticle, phase and live readouts
    ctx.strokeStyle = 'rgba(203,189,146,0.7)'; ctx.lineWidth = 2;
    const cb = 16;
    [[4, 4, 1, 1], [w - 4, 4, -1, 1], [4, h - 4, 1, -1], [w - 4, h - 4, -1, -1]].forEach(([x, y, sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(x + sx * cb, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * cb); ctx.stroke();
    });
    const yT = Math.min(H, Math.max(0, hc));
    const rx = gx(Sc) - 1, ry = gy(yT), pulse = 6 + 2 * Math.sin(performance.now() / 180);
    ctx.strokeStyle = sim && t >= S.near.ta ? 'rgba(240,96,80,0.9)' : 'rgba(227,179,74,0.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(rx, ry, pulse, 0, 2 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - pulse - 5, ry); ctx.lineTo(rx - pulse + 2, ry); ctx.moveTo(rx + pulse - 2, ry); ctx.lineTo(rx + pulse + 5, ry); ctx.stroke();

    ctx.textAlign = 'left'; ctx.font = '600 13px Jost, sans-serif';
    const st = stepState();
    const phase = !sim ? (!st.s1 ? 'STEP 1 · CHOOSE A WARHEAD TYPE' : !st.s2 ? 'STEP 2 · SET THE PAYLOAD' : !st.s3 ? 'STEP 3 · CHOOSE THE TARGET' : 'READY · SET PLACEMENT, THEN DETONATE') : t <= 0 ? 'ARMED' : t < S.t0 ? 'SHOCK INBOUND' : t < S.t0 + S.tLoad ? 'IMPACT · WALL LOADING' : 'WALL RESPONSE';
    ctx.fillStyle = !sim ? '#8e9c93' : t <= 0 ? '#e3b34a' : t < S.t0 ? '#78aaff' : '#f06050';
    ctx.fillText(phase, 14, 24);
    if (sim) {
      const stamp = stampAt(t);
      if (stamp) { ctx.fillStyle = '#d9364a'; ctx.font = '700 12px Jost, sans-serif'; ctx.fillText(stamp, 14, 42); }
      // readout panel
      const lines = [
        ['T+', `${t.toFixed(2)} ms`],
        ['SHOCK R', `${fmt(rs)} m`],
        ['WALL Δ', `${fmt(dispAt(t))} mm`],
      ];
      if (!S.res.failed && S.exag > 1.05 && t > S.t0) lines.push(['BEND ×', fmt(S.exag, 2)]);
      ctx.font = '600 11px Jost, sans-serif';
      const bw = 150, bh = 10 + lines.length * 15;
      ctx.fillStyle = 'rgba(5,8,13,0.7)'; ctx.fillRect(w - bw - 10, 10, bw, bh);
      ctx.strokeStyle = 'rgba(203,189,146,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(w - bw - 10, 10, bw, bh);
      lines.forEach(([k, v], i) => {
        ctx.textAlign = 'left'; ctx.fillStyle = '#8e9c93'; ctx.fillText(k, w - bw - 2, 24 + i * 15);
        ctx.textAlign = 'right'; ctx.fillStyle = '#78aaff'; ctx.fillText(v, w - 16, 24 + i * 15);
      });
    }
    if (t <= 0 && (sim || st.s2)) drawInset(ctx, w, h, src); // sizing inset only before firing, once a payload exists
    else if (sim) drawDamageInset(ctx, w, h, t, gx(Sc));      // after impact: what happened inside the wall
  }

  // Casing fragments as streaks, moving at the UFC decaying speed. Side-on, the side spray fans out in the
  // plane of this view towards the wall; nose-on it goes up and down, parallel to the wall.
  // The 72 display rays: direction, where each stops (wall face or ground), and its height on the wall.
  function fragRays() {
    if (S.fragRays) return S.fragRays;
    const { hc, Sc, H } = S, n = 72, out = [];
    for (let i = 0; i < n; i++) {
      const a = S.sideOn ? (i + 0.5) / n * 2 * Math.PI
        : (i < n / 2 ? Math.PI / 2 : -Math.PI / 2) + ((i % (n / 2)) / (n / 2) - 0.5) * 0.35;
      const cx = Math.cos(a), cy = Math.sin(a);
      let stop = Infinity, yw = 0, onWall = false;
      if (cx > 0) { const Rw = Sc / cx; yw = hc + Rw * cy; if (yw >= 0 && yw <= H) { stop = Rw; onWall = true; } }
      if (cy < 0) stop = Math.min(stop, hc / -cy);
      out.push({ cx, cy, stop, onWall, yw });
    }
    return (S.fragRays = out);
  }

  function drawFragments(ctx, gx, gy, sc, t) {
    const f = S.frag;
    if (!f || t <= 0) return;
    const { hc, Sc } = S, th = S.t;
    const R = Fragment.distanceAt(f.fr, t);
    const tail = Math.min(1.5, Math.max(0.3, 0.1 * Sc)); // streak length, m (display only)
    ctx.save(); ctx.lineCap = 'round';
    for (const { cx, cy, stop, onWall, yw } of fragRays()) {
      ctx.strokeStyle = 'rgba(255,236,190,0.9)'; ctx.lineWidth = 1.6;
      if (R < stop) { // still in flight: draw its streak; once stopped only the pit remains
        const r0 = Math.max(0, R - tail);
        ctx.beginPath(); ctx.moveTo(gx(r0 * cx), gy(hc + r0 * cy)); ctx.lineTo(gx(R * cx), gy(hc + R * cy)); ctx.stroke();
      }
      if (onWall && R >= stop) { // impact flash on the front face (the channel itself is drawn with the wall)
        ctx.strokeStyle = f.imp.perforated ? 'rgba(240,96,80,0.95)' : 'rgba(255,236,190,0.9)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(gx(Sc), gy(yw), 3.5, 0, 2 * Math.PI); ctx.stroke();
        if (f.imp.perforated) { // continues behind the wall at the exit speed
          const beyond = (R - stop) * f.imp.vr / Math.max(f.vs, 1);
          const b1 = Math.min(beyond, 50), b0 = Math.max(0, b1 - tail);
          const ex = Sc + th;
          ctx.strokeStyle = 'rgba(240,96,80,0.95)'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(gx(ex + b0 * cx), gy(yw + b0 * cy)); ctx.lineTo(gx(ex + b1 * cx), gy(yw + b1 * cy)); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // Second-degree-burn radius: a dashed arc round the fireball centre that meets the ground at ±rBurn.
  function drawThermalRing(ctx, gx, gy, sc, w, h, t) {
    const th = S.th;
    if (!(th.rBurn > 0)) return;
    const R = Math.hypot(th.rBurn, S.hc);
    const a = Math.min(1, t / Math.max(S.t0, 0.5)); // eases in as the fireball forms
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, gy(0)); ctx.clip();
    ctx.strokeStyle = `rgba(232,137,74,${0.75 * a})`; ctx.lineWidth = 1.5; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(gx(0), gy(S.hc), R * sc, 0, 2 * Math.PI); ctx.stroke();
    ctx.restore();
    // label where the ring meets the ground (or at the edge, pointing out of view)
    ctx.font = '600 12px Jost, system-ui'; ctx.fillStyle = `rgba(232,137,74,${a})`;
    const label = `2nd-degree burn radius ${dist(th.rBurn).join(' ')}`;
    const xg = gx(th.rBurn);
    if (xg < w - 10) { ctx.textAlign = 'center'; ctx.fillText(label, Math.min(Math.max(xg, 90), w - 90), gy(0) - 6); ctx.fillRect(xg - 1, gy(0) - 4, 2, 8); }
    else { ctx.textAlign = 'right'; ctx.fillText(`${label} →`, w - 14, gy(0) - 6); }
  }

  // Embers from the fireball and dust where the wall is struck (visual only, deterministic in time).
  function drawFx(ctx, gx, gy, sc, t) {
    if (t <= 0) return;
    const { hc, Sc, near, res, loc, yN } = S, th = S.t;
    const rFb = 0.75 * S.th.r;
    const tau = Math.max(0.4 * S.t0, 0.04 * S.tEnd);
    const life = 0.55 * S.tEnd;
    const fade = Math.max(0, 1 - t / life);
    if (fade > 0) {
      const reach = 1.5 * rFb * (1 - Math.exp(-t / tau));
      const drop = 0.25 * rFb * (t / life) ** 2;
      ctx.save();
      if (!res.failed) { ctx.beginPath(); ctx.rect(0, 0, gx(Sc), gy(0)); ctx.clip(); }
      for (const e of S.fx.embers) {
        const R = reach * e.sp;
        const x = gx(R * Math.cos(e.a)), y = gy(Math.max(0, hc + R * Math.sin(e.a) - drop * e.sp));
        ctx.fillStyle = `rgba(255,${150 + Math.round(90 * e.sp)},60,${0.9 * fade})`;
        ctx.shadowColor = 'rgba(255,140,40,0.9)'; ctx.shadowBlur = 6;
        ctx.beginPath(); ctx.arc(x, y, e.s * (0.6 + 0.6 * fade), 0, 2 * Math.PI); ctx.fill();
      }
      ctx.restore();
    }
    // dust burst where the shock hits; bigger when the wall is damaged
    if (t >= near.ta) {
      const hit = res.failed || loc.breach ? 1 : loc.spall ? 0.7 : Math.min(0.5, 0.15 + res.thetaDeg / 10);
      const age = (t - near.ta) / Math.max(S.tEnd - near.ta, 1);
      const a = Math.max(0, 0.5 * hit * (1 - age));
      if (a > 0) {
        const spread = Math.max(0.3, Math.min(S.H, 1.5)) * hit;
        for (const d of S.fx.dust) {
          const back = d.d > 0.5 && (loc.breach || loc.spall || res.failed);
          const x0 = back ? Sc + th : Sc;
          const dx = (back ? 1 : -1) * d.dx * spread * Math.min(1, age * 6 + 0.2);
          const rr = (0.04 + 0.22 * d.s * Math.min(1, age * 5 + 0.1)) * spread * sc;
          ctx.fillStyle = `rgba(150,150,140,${a * d.s})`;
          ctx.beginPath(); ctx.arc(gx(x0 + dx), gy(Math.max(0.05, yN + d.dy * spread)), rr, 0, 2 * Math.PI); ctx.fill();
        }
      }
    }
  }

  function stampAt(t) {
    const { res, loc, near } = S;
    if (res.failed && t >= S.t0 + res.tFail) return `WALL FAILED: debris up to ${fmt(Math.max(res.vFail, loc.breach ? loc.vResidual : 0))} m/s`;
    if (loc.breach && t >= near.ta) return `BREACH: ${dist(loc.holeDiameter).join(' ')} hole, plug at ${fmt(loc.vResidual)} m/s`;
    if (fragStrike() && t >= S.frag.tArrive) {
      const f = S.frag;
      return f.imp.perforated ? `FRAGMENTS PERFORATE: design fragment exits at ${fmt(f.imp.vr)} m/s`
        : `FRAGMENT STRIKES: ~${fmt(f.hits.n, 2)} hits, ${dist(f.imp.depth).join(' ')} deep`;
    }
    if (loc.spall && t >= near.ta) return `REAR-FACE SPALL at ${fmt(loc.vSpall)} m/s`;
    if (S.frag && !S.sideOn && t >= S.frag.tArrive) return 'FRAGMENTS MISS (nose-on): try side-on';
    if (t >= S.t0 + res.tMax && res.tMax > 0) return `Peak deflection ${fmt(res.xmax)} mm (${S.dmg.label})`;
    return '';
  }

  function drawWall(ctx, gx, gy, sc, t, src) {
    const { Sc, H } = src, th = src.t;
    const type = mat ? mat.type : 'none';
    const sim = S && src === S;
    const failedNow = sim && S.res.failed && t >= S.t0 + S.res.tFail;
    const baseColor = MAT_COLORS[sim ? S.mat.type : type];

    if (failedNow) { // only stubs at the supports remain
      ctx.fillStyle = baseColor;
      const stub = 0.06 * H;
      ctx.fillRect(gx(Sc), gy(stub), th * sc, stub * sc);
      ctx.fillRect(gx(Sc), gy(H), th * sc, stub * sc);
      jagged(ctx, gx(Sc), gy(stub), th * sc, 1); jagged(ctx, gx(Sc), gy(H - stub), th * sc, -1);
      return;
    }
    const x = sim ? dispAt(t) / 1000 * S.exag : 0;
    const shape = sim ? S.shape : (y) => 0;
    const N = 40;
    const front = [], back = [];
    for (let k = 0; k <= N; k++) { const y = H * k / N; const dx = x * shape(y); front.push([gx(Sc + dx), gy(y)]); back.push([gx(Sc + th + dx), gy(y)]); }
    ctx.beginPath();
    front.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    for (let k = N; k >= 0; k--) ctx.lineTo(back[k][0], back[k][1]);
    ctx.closePath();
    ctx.fillStyle = baseColor; ctx.fill();
    if (type === 'urm' || (sim && S.mat.type === 'urm')) { // brick courses
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(40,20,10,0.5)';
      for (let y = 0.075; y < H; y += 0.075) { ctx.beginPath(); ctx.moveTo(gx(Sc - 1), gy(y)); ctx.lineTo(gx(Sc + th + 1), gy(y)); ctx.stroke(); }
      ctx.restore();
    }
    // pressure glow on the loaded face
    if (sim && t >= S.t0 && t <= S.t0 + S.tLoad * 1.5) {
      const p = S.forceAt(t - S.t0) / (S.H * S.Bw) / 1000;
      const f = Math.min(1, logFrac(Math.max(p, 1), 1, Math.max(S.PrMax, 2)));
      ctx.strokeStyle = cmap(f); ctx.lineWidth = 4;
      ctx.beginPath(); front.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    }
    ctx.strokeStyle = '#d7dde5'; ctx.lineWidth = 1; ctx.stroke();

    if (!sim) { supports(ctx, gx, gy, sc, src); return; }
    // cracks on the tension (rear) face once the wall yields
    const { res, loc, near } = S;
    const yielded = res.mu > 1 && t >= S.t0 + res.tMax * 0.4;
    if (yielded && S.mat.type !== 'metal') {
      const n = Math.min(9, 2 + Math.floor(res.mu));
      ctx.strokeStyle = 'rgba(20,20,20,0.85)'; ctx.lineWidth = 1.3;
      const rand = rng(7);
      for (let i = 0; i < n; i++) {
        const y = H * (0.5 + (i - (n - 1) / 2) * 0.06);
        const k = Math.round(y / H * N);
        const [bx, by] = back[Math.min(N, Math.max(0, k))];
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.lineTo(bx - th * sc * (0.35 + 0.4 * rand()), by + (rand() - 0.5) * 4); ctx.stroke();
      }
      if (S.support === 'ff') [0, N].forEach((k) => { const [fx, fy] = front[k]; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + th * sc * 0.5, fy + (k ? 3 : -3)); ctx.stroke(); });
    }
    // breach hole / spall crater (side cut through the centre line)
    if (loc.breach && t >= near.ta) {
      const rh = loc.holeDiameter / 2;
      const dx = x * S.shape(S.yN);
      ctx.fillStyle = '#161c24';
      ctx.fillRect(gx(Sc + dx) - 2, gy(Math.min(H, S.yN + rh)), th * sc + 4, (Math.min(H, S.yN + rh) - Math.max(0, S.yN - rh)) * sc);
    } else if (loc.spall && t >= near.ta + th / S.sec.c * 1000) {
      const rsp = loc.spallDiameter / 2;
      const dx = x * S.shape(S.yN);
      ctx.fillStyle = '#161c24';
      ctx.fillRect(gx(Sc + th - loc.spallDepth + dx), gy(Math.min(H, S.yN + rsp)), loc.spallDepth * sc + 2, (Math.min(H, S.yN + rsp) - Math.max(0, S.yN - rsp)) * sc);
    }
    // fragment channels: how far each strike goes into the wall (dark = stopped, red = right through)
    if (fragStrike() && t >= S.frag.tArrive) {
      const f = S.frag, through = f.imp.perforated;
      const len = through ? th * sc + 2 : Math.max(2.5, Math.min(th, f.imp.depth) * sc);
      ctx.save(); ctx.lineCap = 'butt'; ctx.lineWidth = 2.5;
      ctx.strokeStyle = through ? 'rgba(240,96,80,0.95)' : 'rgba(15,12,10,0.95)';
      for (const r of fragRays()) {
        if (!r.onWall) continue;
        const x0 = gx(Sc + x * S.shape(r.yw));
        ctx.beginPath(); ctx.moveTo(x0, gy(r.yw)); ctx.lineTo(x0 + len, gy(r.yw)); ctx.stroke();
      }
      ctx.restore();
    }
    // once the damage has happened, outline the wall in the outcome colour so the state is obvious
    const o = outcome();
    const damaged = (res.tMax > 0 && t >= S.t0 + res.tMax) || (loc.breach && t >= near.ta) || (fragStrike() && t >= S.frag.tArrive);
    if (damaged && o.key !== 'superficial') {
      ctx.save(); ctx.strokeStyle = o.color; ctx.lineWidth = 2.5;
      ctx.beginPath();
      front.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      for (let k = N; k >= 0; k--) ctx.lineTo(back[k][0], back[k][1]);
      ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    supports(ctx, gx, gy, sc, src);
  }

  function supports(ctx, gx, gy, sc, src) {
    ctx.fillStyle = '#d7dde5';
    [0, src.H].forEach((y) => ctx.fillRect(gx(src.Sc) - 4, gy(y) - 2, Math.max(8, src.t * sc + 8), 4));
  }

  function jagged(ctx, x, y, wpx, dir) {
    ctx.fillStyle = '#161c24';
    ctx.beginPath(); ctx.moveTo(x, y);
    const n = 5;
    for (let i = 0; i <= n; i++) ctx.lineTo(x + wpx * i / n, y + dir * (i % 2 ? 5 : 0));
    ctx.closePath(); ctx.fill();
  }

  // Close-up of the wall section at the point nearest the charge, once something reaches the wall:
  // fragment channel depth against the thickness, breach hole, rear spall, failure, and a two-line verdict.
  function drawDamageInset(ctx, w, h, t, wallPx) {
    const { res, loc, near, frag } = S, th = S.t;
    const blastHit = t >= near.ta, fragHere = frag && t >= frag.tArrive;
    if (!blastHit && !fragHere) return;
    // sit on the side of the scene away from the wall, under the status text, so it never covers the wall
    const left = wallPx > w / 2;
    const bw = Math.min(260, w * 0.44), bh = 138, y0 = left ? 50 : 96; // on the right, clear the readout box
    const x0 = left ? 12 : w - bw - 12;
    ctx.save();
    ctx.fillStyle = 'rgba(8,11,16,0.92)'; ctx.strokeStyle = '#34434b'; ctx.lineWidth = 1;
    ctx.fillRect(x0, y0, bw, bh); ctx.strokeRect(x0, y0, bw, bh);
    ctx.font = '600 10px Jost, sans-serif'; ctx.fillStyle = '#8e9c93'; ctx.textAlign = 'left';
    ctx.fillText('WALL SECTION · NEAREST POINT', x0 + 8, y0 + 14);

    const bandW = Math.min(96, bw * 0.38), bx = x0 + 40, by = y0 + 24, bH = 62;
    const failed = res.failed && t >= S.t0 + res.tFail;
    const col = MAT_COLORS[S.mat.type];
    // incoming arrow
    ctx.strokeStyle = '#e3b34a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + 10, by + bH / 2); ctx.lineTo(bx - 6, by + bH / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - 6, by + bH / 2); ctx.lineTo(bx - 12, by + bH / 2 - 4); ctx.lineTo(bx - 12, by + bH / 2 + 4); ctx.closePath(); ctx.fillStyle = '#e3b34a'; ctx.fill();
    if (failed) { // broken into pieces moving off to the rear
      const rand = rng(5);
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.translate(bx + bandW / 2 + 14 + i * 6, by + bH * (i + 0.5) / 4); ctx.rotate((rand() - 0.5) * 0.8);
        ctx.fillStyle = col; ctx.fillRect(-bandW / 2, -bH / 9, bandW, bH / 4.5); ctx.restore();
      }
    } else {
      ctx.fillStyle = col; ctx.fillRect(bx, by, bandW, bH);
      ctx.strokeStyle = '#d7dde5'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bandW, bH);
      if (loc.breach && blastHit) { ctx.fillStyle = '#080b10'; ctx.fillRect(bx - 1, by + bH * 0.4, bandW + 2, bH * 0.3); }
      else if (loc.spall && blastHit) {
        const d = Math.max(4, Math.min(bandW * 0.5, loc.spallDepth / th * bandW));
        ctx.fillStyle = '#080b10'; ctx.beginPath(); ctx.ellipse(bx + bandW, by + bH * 0.55, d, bH * 0.22, 0, 0, 2 * Math.PI); ctx.fill();
      }
      if (fragHere && S.sideOn) { // one design-fragment channel, drawn to scale through the thickness
        const yc = by + bH * 0.2, through = frag.imp.perforated;
        const len = through ? bandW : Math.max(4, Math.min(1, frag.imp.depthFree / th) * bandW);
        ctx.strokeStyle = through ? '#f06050' : '#0d0a08'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(bx, yc); ctx.lineTo(bx + len, yc); ctx.stroke();
        if (through) {
          ctx.strokeStyle = '#f06050'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(bx + bandW, yc); ctx.lineTo(bx + bandW + 26, yc); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(bx + bandW + 26, yc); ctx.lineTo(bx + bandW + 20, yc - 4); ctx.lineTo(bx + bandW + 20, yc + 4); ctx.closePath(); ctx.fillStyle = '#f06050'; ctx.fill();
        } else { ctx.fillStyle = '#ffecbe'; ctx.beginPath(); ctx.arc(bx + len, yc, 3, 0, 2 * Math.PI); ctx.fill(); }
        if (frag.imp.spall && !through) { ctx.fillStyle = '#080b10'; ctx.beginPath(); ctx.ellipse(bx + bandW, yc, 5, 7, 0, 0, 2 * Math.PI); ctx.fill(); }
      }
    }
    ctx.font = '10px Jost, system-ui'; ctx.fillStyle = '#8e9c93'; ctx.textAlign = 'center';
    ctx.fillText('front', bx, by + bH + 11); ctx.fillText('rear', bx + bandW, by + bH + 11);
    ctx.textAlign = 'left'; ctx.fillText(`${dist(th).join(' ')} ${MAT_SHORT_TYPE[S.mat.type]}`, bx + bandW + 8, by + bH - 4);

    // verdict lines
    const lines = [];
    if (frag) {
      if (!fragHere) lines.push(['Fragments: inbound', '#8e9c93']);
      else if (!S.sideOn) lines.push(['Fragments: nose-on spray misses the wall', '#8e9c93']);
      else if (frag.imp.perforated) lines.push([`Fragment: THROUGH (needs ${dist(frag.imp.tPerf).join(' ')})`, '#f06050']);
      else lines.push([`Fragment: stopped at ${dist(frag.imp.depth).join(' ')} of ${dist(th).join(' ')}`, '#8fc46a']);
    }
    if (!blastHit) lines.push(['Blast: inbound', '#8e9c93']);
    else if (failed) lines.push(['Blast: wall failed', '#d9364a']);
    else if (loc.breach) lines.push([`Blast: breached, ${dist(loc.holeDiameter).join(' ')} hole`, '#f06050']);
    else {
      const done = t >= S.t0 + res.tMax;
      const bend = done ? `bent ${fmt(res.xmax)} mm (${fmt(res.thetaDeg)}°) · ${S.dmg.label}` : `bending ${fmt(Math.max(0, dispAt(t)))} mm`;
      lines.push([`Blast: ${bend}${loc.spall ? ' · rear spall' : ''}`, done ? S.dmg.color : '#d9e2d6']);
    }
    ctx.font = '600 11.5px Jost, system-ui'; ctx.textAlign = 'left';
    lines.forEach(([tx, c], i) => { ctx.fillStyle = c; ctx.fillText(tx, x0 + 8, by + bH + 26 + i * 14); });
    ctx.restore();
  }
  const MAT_SHORT_TYPE = { metal: 'plate', rc: 'concrete', urm: 'brick' };

  // Inset: warhead and wall section at the same (zoomed) scale, so their relative size is readable.
  function drawInset(ctx, w, h, src) {
    const bw = Math.min(170, w * 0.32), bh = 86;
    const x0 = w - bw - 8, y0 = h - bh - 34;
    ctx.fillStyle = 'rgba(15,18,22,0.85)'; ctx.strokeStyle = '#34434b';
    ctx.fillRect(x0, y0, bw, bh); ctx.strokeRect(x0, y0, bw, bh);
    const span = src.geo.L + 0.25 * src.geo.L + src.t;
    const sc = Math.min((bw - 24) / span, (bh - 34) / Math.max(2 * src.r, 0.01));
    const cy = y0 + 14 + (bh - 34) / 2;
    drawWarhead(ctx, x0 + 10 + src.geo.L / 2 * sc, cy, src.r, src.geo.L, sc, false);
    ctx.fillStyle = MAT_COLORS[mat ? mat.type : 'none'];
    ctx.fillRect(x0 + 10 + (src.geo.L * 1.25) * sc, y0 + 8, Math.max(2, src.t * sc), bh - 30);
    ctx.fillStyle = '#8e9c93'; ctx.font = '10.5px Jost, system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`Ø${fmt(2 * src.r)} × ${fmt(src.geo.L)} m · wall ${fmt(src.t * 1000)} mm`, x0 + 6, y0 + bh - 7);
  }

  // ---------- face heat map ----------
  function drawFace() {
    const { ctx, w, h } = fitCanvas($('face'));
    ctx.clearRect(0, 0, w, h);
    if (!S) return;
    const { H, Bw, ny, nz, cells, PrMin, PrMax, hc, loc, yN } = S;
    const barW = 14, gap = 62, pad = 12;
    const sc = Math.min((w - 2 * pad - barW - gap) / Bw, (h - 2 * pad - 14) / H);
    const ox = pad, oy = pad + (h - 2 * pad - 14 - H * sc) / 2;
    const cw = Bw / nz * sc, ch = H / ny * sc;
    for (const c of cells) {
      ctx.fillStyle = cmap(logFrac(c.Pr, PrMin * 0.999, PrMax));
      ctx.fillRect(ox + c.j * cw, oy + (ny - 1 - c.i) * ch, cw + 0.6, ch + 0.6);
    }
    ctx.strokeStyle = '#c9d1db'; ctx.strokeRect(ox, oy, Bw * sc, H * sc);
    const px = ox + Bw / 2 * sc, py = oy + (H - yN) * sc;
    ctx.lineWidth = 2;
    if (loc.breach) { ctx.strokeStyle = '#fff'; ctx.setLineDash([]); ctx.beginPath(); ctx.arc(px, py, loc.holeDiameter / 2 * sc, 0, 2 * Math.PI); ctx.stroke(); }
    else if (loc.spall) { ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(px, py, loc.spallDiameter / 2 * sc, 0, 2 * Math.PI); ctx.stroke(); }
    ctx.setLineDash([]);
    if (fragStrike()) { // fragment strikes over the strip the side spray covers (uniform in angle from the charge)
      const f = S.frag, n = Math.min(500, Math.round(f.hits.n)), rand = rng(99);
      const lo = Math.atan2(-hc, S.Sc), hi = Math.atan2(H - hc, S.Sc);
      ctx.fillStyle = f.imp.perforated ? 'rgba(240,96,80,0.95)' : 'rgba(245,240,230,0.9)';
      for (let i = 0; i < n; i++) {
        const z = (rand() - 0.5) * f.hits.strip, y = hc + S.Sc * Math.tan(lo + rand() * (hi - lo));
        ctx.beginPath(); ctx.arc(ox + (z + Bw / 2) * sc, oy + (H - y) * sc, 1.5, 0, 2 * Math.PI); ctx.fill();
      }
    }
    if (hc <= H * 1.2) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py); ctx.moveTo(px, py - 6); ctx.lineTo(px, py + 6); ctx.stroke();
    }
    ctx.fillStyle = '#8e9c93'; ctx.font = '11px Jost, system-ui'; ctx.textAlign = 'center';
    const tag = (loc.breach ? '   ○ breach hole' : loc.spall ? '   ◌ spall area' : '') + (fragStrike() ? '   · fragment strikes' : '');
    ctx.fillText(`${fmt(Bw)} m wide × ${fmt(H)} m high   + nearest point${tag}`, ox + Bw * sc / 2, oy + H * sc + 13);
    const bx = ox + Bw * sc + 14, by = oy, bh = H * sc;
    for (let k = 0; k < bh; k++) { ctx.fillStyle = cmap(1 - k / bh); ctx.fillRect(bx, by + k, barW, 1.2); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#d9e2d6';
    const lab = (p) => pressure(p).join(' ');
    ctx.fillText(lab(PrMax), bx + barW + 4, by + 10);
    ctx.fillText(lab(Math.sqrt(PrMax * PrMin)), bx + barW + 4, by + bh / 2 + 4);
    ctx.fillText(lab(PrMin), bx + barW + 4, by + bh);
  }

  // ---------- charts ----------
  Chart.defaults.color = '#8e9c93';
  Chart.defaults.borderColor = '#34434b';
  Chart.defaults.font.size = 12;
  Chart.defaults.font.family = 'Jost, system-ui, sans-serif';
  Chart.register({
    id: 'timeMarker',
    afterDatasetsDraw(chart) {
      if (!S) return;
      const xs = chart.scales.x, px = xs.getPixelForValue(tNow);
      if (px < xs.left || px > xs.right) return;
      const c = chart.ctx; c.save(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.setLineDash([4, 3]);
      c.beginPath(); c.moveTo(px, chart.chartArea.top); c.lineTo(px, chart.chartArea.bottom); c.stroke(); c.restore();
    },
  });
  const line = (label, color, dash, yAxisID) => ({ label, data: [], borderColor: color, backgroundColor: color, borderWidth: 1.8, pointRadius: 0, borderDash: dash || [], showLine: true, tension: 0, yAxisID: yAxisID || 'y' });
  const baseOpts = (xTitle, yTitle) => ({
    responsive: true, maintainAspectRatio: false, animation: false, parsing: false,
    interaction: { mode: 'nearest', intersect: false },
    plugins: { legend: { labels: { boxWidth: 12 } } },
    scales: { x: { type: 'linear', title: { display: true, text: xTitle } }, y: { title: { display: true, text: yTitle } } },
  });
  const chartP = new Chart($('chartP'), { type: 'scatter', data: { datasets: [line('Reflected, nearest point', '#e3b34a'), line('Incident, nearest point', '#78aaff'), line('Panel average', '#d9364a', [5, 4])] }, options: baseOpts('time after detonation (ms)', 'overpressure (kPa)') });
  const optsX = baseOpts('time after detonation (ms)', 'deflection (mm)');
  optsX.scales.y2 = { position: 'right', title: { display: true, text: 'velocity (m/s)' }, grid: { drawOnChartArea: false } };
  const chartX = new Chart($('chartX'), { type: 'scatter', data: { datasets: [line('Deflection', '#e3b34a'), line('Velocity', '#78aaff', [], 'y2'), line('Yield deflection', '#8e9c93', [5, 4])] }, options: optsX });

  function updateCharts() {
    const { near, t0, tLoad, res, H, Bw } = S;
    const tStart = Math.max(0, t0 - 0.1 * (tLoad + 0.01));
    const tStop = Math.max(near.ta + Math.max(near.td, near.tdr) * 1.15, t0 + tLoad * 1.1);
    const P = [[{ x: near.ta, y: 0 }], [{ x: near.ta, y: 0 }], []];
    const n = 500;
    for (let k = 0; k <= n; k++) {
      const tt = tStart + (tStop - tStart) * k / n;
      P[0].push({ x: tt, y: Blast.friedlander(near.Pr, near.tdr, near.br, tt - near.ta) });
      P[1].push({ x: tt, y: Blast.friedlander(near.Ps, near.td, near.b, tt - near.ta) });
      P[2].push({ x: tt, y: S.forceAt(tt - t0) / (H * Bw) / 1000 });
    }
    P[0].sort((a, b) => a.x - b.x); P[1].sort((a, b) => a.x - b.x);
    chartP.data.datasets.forEach((d, i) => { d.data = P[i]; });
    chartP.update();

    const hst = res.history;
    const lim = res.failed ? res.tFail + 2 : Infinity;
    const idx = hst.t.map((_, i) => i).filter((i) => hst.t[i] <= lim);
    chartX.data.datasets[0].data = idx.map((i) => ({ x: hst.t[i] + t0, y: hst.x[i] }));
    chartX.data.datasets[1].data = idx.map((i) => ({ x: hst.t[i] + t0, y: hst.v[i] }));
    const tx = hst.t[idx[idx.length - 1]] + t0;
    chartX.data.datasets[2].data = [{ x: t0, y: res.xel * 1000 }, { x: tx, y: res.xel * 1000 }];
    chartX.update();
  }

  // ---------- playback ----------
  // Slider position u in [0,1] maps to time with a power curve, so the fast blast phase gets more frames.
  const slider = $('time');
  const POW = 2.5, HOLD = 700, PLAY = 9000;
  const uToT = (u) => S ? S.tEnd * Math.pow(u, POW) : 0;
  const tToU = (t) => S ? Math.pow(Math.min(1, t / S.tEnd), 1 / POW) : 0;
  function setTime(t) {
    tNow = t;
    $('timeLabel').textContent = `T+${t.toFixed(2)} ms`;
    drawScene();
    setHP(integrityAt(t));
    chartP.draw(); chartX.draw();
  }
  slider.addEventListener('input', () => { if (!S) return; stop(); hideBanner(); conceal(false); setTime(uToT(slider.value / 1000)); });
  let raf = 0;
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; $('play').textContent = '▶ Replay'; }
  function play(fromStart, onDone) {
    if (!S) return;
    stop(); hideBanner();
    $('play').textContent = '❚❚ Pause';
    const u0 = fromStart || slider.value >= 1000 ? 0 : slider.value / 1000;
    const start = performance.now() - u0 * PLAY - (u0 === 0 ? 0 : HOLD);
    let prevT = u0 === 0 ? -1 : uToT(u0);
    const step = (now) => {
      const el2 = now - start;
      const u = Math.min(1, Math.max(0, (el2 - HOLD) / PLAY));
      slider.value = u * 1000;
      const t = uToT(u);
      if (prevT <= 0 && t > 0) detonationFx();
      if (prevT < S.t0 && t >= S.t0) impactFx();
      if (S.res.failed && prevT < S.t0 + S.res.tFail && t >= S.t0 + S.res.tFail) impactFx(true);
      prevT = t;
      setTime(t);
      if (u < 1) raf = requestAnimationFrame(step); else { stop(); conceal(false); showBanner(); if (onDone) onDone(); }
    };
    raf = requestAnimationFrame(step);
  }
  $('play').addEventListener('click', () => { if (raf) { stop(); conceal(false); } else play(false); });

  // ---------- game feel: sound, flash, shake, banner ----------
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const intensity = () => Math.min(1, Math.max(0.15, (Math.log10(S.Wtnt) + 1) / 5));
  let actx = null;
  function audio() {
    if (!soundOn) return null;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); return actx; } catch (e) { return null; }
  }
  function noiseBurst(ac, dur, gain, f0, f1) {
    const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
    const src = ac.createBufferSource(); src.buffer = buf;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f0, ac.currentTime); lp.frequency.exponentialRampToValueAtTime(f1, ac.currentTime + dur);
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(lp).connect(g).connect(ac.destination); src.start();
  }
  function boom(k) {
    const ac = audio(); if (!ac) return;
    noiseBurst(ac, 0.7 + 1.5 * k, 0.25 + 0.55 * k, 3000, 90);
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(95, ac.currentTime); o.frequency.exponentialRampToValueAtTime(28, ac.currentTime + 0.6);
    g.gain.setValueAtTime(0.3 + 0.5 * k, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.7);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.75);
  }
  function crack(k) { const ac = audio(); if (ac) noiseBurst(ac, 0.25 + 0.3 * k, 0.2 + 0.3 * k, 6000, 400); }
  function beep(f) {
    const ac = audio(); if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.06, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.13);
  }
  function shake(px) {
    if (reduceMotion) return;
    const st = $('stage'); st.style.setProperty('--s', `${px}px`);
    st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake');
  }
  function detonationFx() {
    const k = intensity();
    const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    shake(3 + 12 * k); boom(k);
  }
  function impactFx(failure) {
    const o = outcome(), bad = ['breach', 'blowout'].includes(o.key);
    shake(failure ? 14 : bad ? 9 : 3);
    if (bad || failure) crack(failure ? 1 : 0.6);
  }
  function showBanner() {
    const o = outcome();
    const b = $('banner'); b.style.setProperty('--b', o.color);
    $('bannerTitle').textContent = o.title;
    const vDeb = S.debris.length ? Math.max(...S.debris.map((d) => d.vx)) : 0;
    $('bannerSub').textContent = `Integrity ${Math.round(integrityAt(S.tEnd) * 100)}% · ${o.label}` + (vDeb ? ` · debris ${fmt(vDeb)} m/s` : '');
    b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(bannerTimer); bannerTimer = setTimeout(hideBanner, 4500); // then leave the final frame visible
  }
  let bannerTimer = 0;
  function hideBanner() { clearTimeout(bannerTimer); $('banner').hidden = true; }
  // The report stays blurred until the blast has played out (or the user pauses / scrubs).
  function conceal(on) { $('resultsCard').classList.toggle('concealed', on); }

  // Countdown before playback (skipped with Shift or reduced motion).
  let counting = false;
  function countdown(done) {
    if (reduceMotion) { done(); return; }
    counting = true;
    const c = $('countdown'); let n = 3;
    const tick = () => {
      if (n === 0) { c.hidden = true; counting = false; done(); return; }
      c.textContent = String(n); c.hidden = false;
      c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick');
      beep(n === 1 ? 880 : 660); n--;
      setTimeout(tick, 330);
    };
    tick();
  }

  // ---------- test log (this browser only) ----------
  const LOG_KEY = 'blastlab.log';
  function readLog() { try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch (e) { return []; } }
  function writeLog(list) { try { localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, 12))); } catch (e) { /* storage blocked */ } }
  function addLog() {
    const o = outcome();
    const vDeb = S.debris.length ? Math.max(...S.debris.map((d) => d.vx)) : 0;
    const list = readLog();
    list.unshift({
      when: new Date().toLocaleTimeString(), title: o.label, color: o.color, s: captureSettings(),
      sum: `${Warhead.formatMass(S.Wtnt)} TNT · ${fmt(S.standoff)} m · ${MAT_SHORT[matSel.value]} ${fmt(S.t * 1000)} mm · HP ${Math.round(integrityAt(S.tEnd) * 100)}%` + (vDeb ? ` · ${fmt(vDeb)} m/s` : ''),
    });
    writeLog(list); renderLog();
  }
  function renderLog() {
    const box = $('log'); box.replaceChildren();
    const list = readLog();
    if (!list.length) { box.append(el('div', 'empty', 'No tests yet. Each detonation is logged here so you can compare runs and reload a loadout.')); return; }
    list.forEach((e) => {
      const row = el('div', 'logrow');
      const dot = el('span', 'dot'); dot.style.background = e.color;
      const mid = el('div'); mid.append(el('div', 'lt', `${e.title} · ${e.when}`), el('div', 'ls', e.sum));
      const load = el('button', 'btn ghost small', 'Load'); load.type = 'button';
      load.addEventListener('click', () => { applySettings(e.s); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      row.append(dot, mid, load); box.append(row);
    });
  }
  $('clearLog').addEventListener('click', () => { writeLog([]); renderLog(); });

  // Video export: record the canvas while the simulation plays from the start.
  const recBtn = $('record');
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) recBtn.hidden = true;
  recBtn.addEventListener('click', () => {
    if (!S || recBtn.classList.contains('rec')) return;
    const stream = $('scene').captureStream(30);
    const mime = ['video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      a.download = 'blast_simulation.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      recBtn.classList.remove('rec'); recBtn.textContent = '● Save video';
    };
    recBtn.classList.add('rec'); recBtn.textContent = '● Recording…';
    rec.start();
    play(true, () => setTimeout(() => rec.stop(), 400));
  });

  // ---------- main ----------
  let pending = 0;
  function changed() {
    $('stale').hidden = !S;
    updateSteps();
    if (!pending) pending = requestAnimationFrame(() => {
      pending = 0;
      setup = readSetup();
      updateDerived(setup);
      if (!S || !$('stale').hidden) { stop(); hideBanner(); setHP(1); const keep = S; S = null; drawScene(); S = keep; }
    });
  }

  function detonate(skipCountdown) {
    if (counting || !stepState().ready) return;
    stop(); hideBanner();
    simulate();
    $('stale').hidden = true;
    document.querySelectorAll('.after-run').forEach((e) => { e.hidden = false; }); // charts appear with the first result
    renderResults();
    drawFace();
    updateCharts();
    addLog();
    conceal(true);
    slider.value = 0; setTime(0);
    if (skipCountdown) play(true); else countdown(() => play(true));
  }
  $('run').addEventListener('click', (e) => detonate(e.shiftKey));
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    e.preventDefault(); detonate(e.shiftKey);
  });

  window.addEventListener('resize', () => { drawScene(); if (S) drawFace(); });

  loadMaterial(false);
  setup = readSetup();
  updateDerived(setup);
  updateSteps();
  setHP(1);
  renderLog();
  drawScene();
  // redraw once the web fonts arrive so canvas text uses them
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => drawScene());
})();
