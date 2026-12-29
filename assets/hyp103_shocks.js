// GW 103 · Topic 2 "Shock waves": a 3D clip with captions and a voice-over, made for desktop screens.
// A wind tunnel seen side-on. Air streaks flow left to right: around a blunt body below and above the speed of sound,
// over a 10-degree ramp (the oblique shock, and how it flattens as the speed goes up), then the bow shock in front of a
// blunt nose, and a schlieren-style view. Textbook perfect-gas physics (gamma = 1.4); the bow shock shape is the
// standard Billig fit and the flow behind it is drawn schematically.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider } from '/assets/hyp_vehicles.js';

const DUR = 116;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'What is a shock?', t: 9 }, { name: 'Oblique shock', t: 40 }, { name: 'Faster is flatter', t: 53.5 },
  { name: 'Bow shock', t: 80 }, { name: 'Seeing shocks', t: 102.5 },
];
const CUES = [
  [0, 4.5, 'Topic 2 is about shock waves: sudden, sharp changes in the air around anything flying faster than sound.'],
  [4.5, 9, 'At hypersonic speed, shock waves shape almost everything about a flight.'],
  [9, 13.5, 'Here is a blunt body in a wind tunnel, with air flowing slower than sound.'],
  [13.5, 18, 'Pressure waves run ahead of the body and warn the air that it is coming.'],
  [18, 22.5, 'So the air starts to move aside smoothly, well before it reaches the nose.'],
  [22.5, 27, 'Now speed the air up past the speed of sound. The warning can no longer get ahead.'],
  [27, 31.5, 'The air has no time to prepare, so it changes all at once, across a shock wave.'],
  [31.5, 36, 'Across the shock, the air suddenly becomes slower, denser, hotter and higher in pressure.'],
  [36, 40, 'A shock wave is thinner than a sheet of paper.'],
  [40, 44.5, 'Now picture a sharp ramp, called a wedge, with air rushing at it faster than sound.'],
  [44.5, 49, 'The air must turn to follow the surface, and it turns at a shock that starts at the sharp tip.'],
  [49, 53.5, 'This angled shock is called an oblique shock. Behind it, the air flows along the surface.'],
  [53.5, 57.5, 'Keep the same 10 degree wedge, and speed the air up.'],
  [57.5, 62, 'At Mach 2, the shock leans out at about 39 degrees.'],
  [62, 66.5, 'At Mach 5, it is about 19 degrees. At Mach 10, only about 14.'],
  [66.5, 71, 'The shock folds down close to the surface. The squeezed, hot air between them is called the shock layer.'],
  [71, 75.5, 'In simple theory, even a very strong shock can only make the air about six times denser.'],
  [75.5, 80, 'But its temperature keeps on rising as the speed goes up.'],
  [80, 84.5, 'Now back to the blunt body, this time at Mach 6.'],
  [84.5, 89, 'Air cannot turn around a rounded nose in one sharp step, so the shock stands off in front of it.'],
  [89, 93.5, 'This curved shock is called a bow shock, like the wave in front of a ship.'],
  [93.5, 98, 'Right at the front, the air is brought almost to a stop, and it gets extremely hot.'],
  [98, 102.5, 'Topic 4 shows why a blunt nose can still be a good idea.'],
  [102.5, 107, 'Shock waves are invisible, but they bend light a little as it passes through them.'],
  [107, 111.5, 'Wind tunnels use a method called schlieren photography to make them show up as lines.'],
  [111.5, 116.1, 'Below the video, try the wedge yourself and see how the shock changes.'],
];
const TITLES = [
  [0, 4.5, 'Shock waves', 'GW 103 \u00b7 Topic 2'],
  [9, 11.4, '1 \u00b7 What is a shock wave?', ''], [40, 42.4, '2 \u00b7 The oblique shock', ''], [53.5, 55.9, '3 \u00b7 Faster means flatter', ''],
  [80, 82.4, '4 \u00b7 The bow shock', ''], [102.5, 104.9, '5 \u00b7 Seeing shock waves', ''],
];
const LABELS = [
  { text: 'Shock wave', dy: 56, show: [[5, 8.8]] },
  { text: 'Air moves aside early', dy: 50, show: [[18.3, 22.4]] },
  { text: 'Shock wave', dy: 50, show: [[27.4, 31.3]] },
  { text: 'Slower \u00b7 denser \u00b7 hotter \u00b7 higher pressure', dy: 60, show: [[31.8, 35.9]] },
  { text: 'Thinner than a sheet of paper', dy: -50, show: [[36.2, 39.9]] },
  { text: 'Oblique shock', dy: 46, show: [[49.3, 53.4]] },
  { text: 'Shock layer', dy: 40, show: [[67, 79.9]] },
  { text: 'Bow shock', dy: 50, show: [[89.3, 97.9]] },
  { text: 'Very hot, almost still air', dy: -56, show: [[93.8, 97.9]] },
];

// ---- textbook gas dynamics, gamma = 1.4 ----
const G = 1.4, D = Math.PI / 180;
const thetaOf = (b, M) => Math.atan(2 / Math.tan(b) * (M * M * Math.sin(b) ** 2 - 1) / (M * M * (G + Math.cos(2 * b)) + 2));
function weakBeta(th, M) {   // the weaker of the two oblique-shock angles for a wedge of half-angle th, or null when detached
  const mu = Math.asin(1 / M);
  let lo = mu, hi = Math.PI / 2;
  for (let i = 0; i < 60; i++) { const a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618; if (thetaOf(a, M) < thetaOf(b, M)) lo = a; else hi = b; }
  const bmax = (lo + hi) / 2; if (thetaOf(bmax, M) < th) return null;
  lo = mu; hi = bmax;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (thetaOf(m, M) < th) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const rhoRatio = (Mn) => (G + 1) * Mn * Mn / ((G - 1) * Mn * Mn + 2);
const tRatio = (Mn) => (2 * G * Mn * Mn - (G - 1)) * ((G - 1) * Mn * Mn + 2) / ((G + 1) ** 2 * Mn * Mn);

// ---- the tunnel layout (scene units) ----
const PLATE_Y = -5, TIP_X = -9, TH = 10 * D;            // the wedge: a 10-degree ramp on a flat plate
const BY = 0.5, BB = 0.8, BXS = 2.0;                     // blunt body: a Rankine half-body (source at BXS, strength BB)
const NOSE_X = BXS - BB, NOSE_R = 1.5, MB = 6;           // its nose, the nose radius used for the bow-shock fit, and the Mach number
const BDELTA = 0.386 * NOSE_R * Math.exp(4.67 / (MB * MB)), BRC = 1.143 * NOSE_R * Math.exp(0.54 / Math.pow(MB - 1, 1.2)), BBETA = Math.asin(1 / MB);
const shockX = (dy) => NOSE_X - BDELTA + BRC / Math.tan(BBETA) ** 2 * (Math.sqrt(1 + dy * dy * Math.tan(BBETA) ** 2 / (BRC * BRC)) - 1);
const X0 = -22, X1 = 22;                                   // where the streaks start and leave
// the wedge Mach number through the lesson
const MK = [[40, 3], [57.5, 3], [58.7, 2], [62, 2], [63, 5], [64.3, 5], [65.3, 10], [200, 10]];
const machAt = (t) => { for (let i = 1; i < MK.length; i++) if (t < MK[i][0]) { const [a, ma] = MK[i - 1], [b, mb] = MK[i]; return ma + (mb - ma) * smooth(a, b, t); } return 10; };
const KEYS = [
  [0, [-13, 5, 15], [0, 0.4, 0]], [4.5, [-9, 3.4, 13], [0, 0.3, 0]], [8.8, [-5, 2.2, 13.5], [0, 0.3, 0]],
  [9, [0, 1.5, 31], [0, 0.5, 0]], [22.5, [0, 1.5, 31], [0, 0.5, 0]], [27, [-1, 1.5, 27], [-1, 0.5, 0]], [36, [-1, 1.5, 27], [-1, 0.5, 0]], [39.9, [-3, 1, 20], [-2.5, 0.5, 0]],
  [40, [0, 1.5, 31], [0, 0, 0]], [44.5, [-2, 4, 30], [0, 0, 0]], [53.5, [0, 1.5, 31], [0, 0, 0]], [66.5, [0, 1.5, 31], [0, 0, 0]], [71, [2, 0.5, 25], [2, -1.5, 0]], [79.9, [3, 0, 23], [3, -2, 0]],
  [80, [0, 1.5, 31], [0, 0.5, 0]], [84.5, [-2, 1.5, 24], [-1.5, 0.5, 0]], [93.5, [-4, 1.2, 15], [-1.2, 0.5, 0]], [98, [-4, 1.2, 14], [-1.2, 0.5, 0]], [102.4, [0, 1.5, 29], [0, 0.5, 0]],
  [102.5, [3, 0.8, 25], [3, 0.5, 0]], [116, [3, 0.8, 24], [3, 0.5, 0]],
];

function setup({ renderer, stage }) {
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  const vig = document.createElement('div');   // the round window of a schlieren set-up
  Object.assign(vig.style, { position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0', background: 'radial-gradient(circle at 50% 50%, transparent 0 41%, rgb(8 10 12) 43%)' });
  stage.insertBefore(vig, stage.querySelector('.cl-cap'));

  const BG = new THREE.Color(0x101a21), SCH = new THREE.Color(0x9aa29c), INK = new THREE.Color(0x0d0d0f);
  const scene = new THREE.Scene(); scene.background = BG.clone();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x2a3640, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(-10, 20, 25); scene.add(sun);
  // tunnel: back wall with a measuring grid, and a floor
  const wallM = new THREE.MeshLambertMaterial({ color: 0x1a2730 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), wallM); wall.position.set(0, 0, -6); scene.add(wall);
  const grid = new THREE.GridHelper(90, 45, 0x2c3d48, 0x24333d); grid.rotation.x = Math.PI / 2; grid.position.set(0, 0, -5.95); scene.add(grid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), new THREE.MeshLambertMaterial({ color: 0x24313a })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -9, 1); scene.add(floor);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: 0.42, metalness: 0.35, flatShading: true });
  const black = new THREE.MeshBasicMaterial({ color: 0x0e0f10 });

  // intro: the research glider on a support sting, with its shock cone
  const gl = buildGlider(THREE); gl.group.rotation.y = Math.PI; gl.group.position.set(0, 0.5, 0); scene.add(gl.group);
  const sting = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 12, 12), metal); sting.rotation.z = Math.PI / 2; sting.position.set(9, 0.4, 0); scene.add(sting);
  const SL = 14, SA = 18 * D, coneG = new THREE.ConeGeometry(SL * Math.tan(SA), SL, 40, 1, true); coneG.translate(0, -SL / 2, 0); coneG.rotateZ(Math.PI / 2);
  const coneM = new THREE.MeshBasicMaterial({ color: 0xf6a08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const cone = new THREE.Mesh(coneG, coneM); cone.position.set(-3, 0.5, 0); scene.add(cone);

  // the wedge: a ramp on a flat plate, spanning the tunnel
  const wedge = new THREE.Group(); scene.add(wedge);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(46, 0.6, 9), metal); plate.position.set(0, PLATE_Y - 0.3, 0); wedge.add(plate);
  const rs = new THREE.Shape([new THREE.Vector2(TIP_X, PLATE_Y), new THREE.Vector2(24, PLATE_Y), new THREE.Vector2(24, PLATE_Y + (24 - TIP_X) * Math.tan(TH))]);
  const rampG = new THREE.ExtrudeGeometry(rs, { depth: 9, bevelEnabled: false }); rampG.translate(0, 0, -4.5);
  wedge.add(new THREE.Mesh(rampG, metal));
  const wShockM = new THREE.MeshBasicMaterial({ color: 0xff8a6a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const wShock = new THREE.Mesh(new THREE.PlaneGeometry(1, 9).translate(0.5, 0, 0).rotateX(Math.PI / 2), wShockM); wedge.add(wShock);
  const lineM = new THREE.MeshBasicMaterial({ color: 0xff6b55 });
  const wLine = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8).translate(0, 0.5, 0).rotateZ(-Math.PI / 2), lineM); wedge.add(wLine);
  const layerG = new THREE.BufferGeometry(); layerG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const layerM = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const layer = new THREE.Mesh(layerG, layerM); layer.frustumCulled = false; wedge.add(layer);

  // the blunt body (a Rankine half-body: y = b(pi - a), x = xs + b(pi - a) cot a), turned on a lathe around the flow axis
  const blunt = new THREE.Group(); blunt.position.y = BY; scene.add(blunt);
  const prof = [];
  for (let i = 0; i <= 90; i++) { const a = Math.PI - 0.001 - i / 90 * (Math.PI - 0.12); const r = BB * (Math.PI - a), x = BXS + r / Math.tan(a); if (x > 30) break; prof.push(new THREE.Vector2(r, x)); }
  prof.unshift(new THREE.Vector2(0, NOSE_X));
  const bodyG = new THREE.LatheGeometry(prof, 48); bodyG.rotateZ(-Math.PI / 2);
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide });
  const body = new THREE.Mesh(bodyG, bodyM); blunt.add(body);
  const sp = []; for (let i = 0; i <= 40; i++) { const dy = i / 40 * 8.5; sp.push(new THREE.Vector2(dy, shockX(dy))); }
  const bShockG = new THREE.LatheGeometry(sp, 64); bShockG.rotateZ(-Math.PI / 2);
  const bShockM = new THREE.MeshBasicMaterial({ color: 0xff8a6a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const bShock = new THREE.Mesh(bShockG, bShockM); blunt.add(bShock);
  const bLinePts = []; for (let i = -40; i <= 40; i++) { const dy = i / 40 * 8.5; bLinePts.push(new THREE.Vector3(shockX(Math.abs(dy)), dy, 0.2)); }
  const bLineM = new THREE.MeshBasicMaterial({ color: 0xff6b55, transparent: true });
  const bLine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bLinePts), 160, 0.07, 6), bLineM); blunt.add(bLine);
  const glowM = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), glowM); glow.position.set(NOSE_X - 0.25, 0, 0.3); blunt.add(glow);
  const hotPt = new THREE.PointLight(0xff8a3a, 0, 7, 1.5); hotPt.position.set(NOSE_X - 0.8, 0, 1.2); blunt.add(hotPt);

  // ---- air streaks ----
  const NP = 900, streakM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.075, 0.075), streakM, NP); streaks.frustumCulled = false; scene.add(streaks);
  const dm = new THREE.Object3D(), COLD = new THREE.Color(0x9cc4ff), HOT = new THREE.Color(0xff7a3a), cc = new THREE.Color();
  for (let i = 0; i < NP; i++) streaks.setColorAt(i, COLD);
  let ni = 0, pScale = 1;
  const put = (x, y, vx, vy, heat) => {
    if (ni >= NP || x < X0 || x > X1) return;
    const sp = Math.hypot(vx, vy); dm.position.set(x, y, 0.15); dm.rotation.set(0, 0, Math.atan2(vy, vx)); dm.scale.set((0.12 + 0.075 * sp) * pScale, pScale, pScale); dm.updateMatrix();
    streaks.setMatrixAt(ni, dm.matrix); streaks.setColorAt(ni, cc.copy(COLD).lerp(HOT, Math.min(1, heat))); ni++;
  };
  // flow around the blunt body, traced once: upstream of the shock (when there is one) the air flows straight at speed U,
  // behind it the air follows the smooth flow around the body, slowed down
  const bodyVel = (x, y, U, out) => { const dx = x - BXS, r2 = dx * dx + y * y; out[0] = U * (1 + BB * dx / r2); out[1] = U * BB * y / r2; return out; };
  function trace(U, shock) {
    const lanes = [], v = [0, 0], dt = 0.02;
    [-4.6, -3.5, -2.6, -1.8, -1.15, -0.6, 0.6, 1.15, 1.8, 2.6, 3.5, 4.6, 5.8, -5.8].forEach((y0) => {
      let x = X0 - 2, y = y0, crossed = !shock, k = 1, heat = 0; const pts = [];
      for (let s = 0; s < 3800 && x < X1 + 1; s++) {
        pts.push(x, y, heat);
        if (!crossed && x >= shockX(Math.abs(y))) {
          crossed = true; const ay = Math.abs(y), sl = (shockX(ay + 0.01) - shockX(ay)) / 0.01, sig = Math.atan2(1, sl), Mn = MB * Math.sin(sig);
          k = 1 / Math.sqrt(rhoRatio(Mn)) * 1.25; heat = Math.log(tRatio(Mn)) / Math.log(8);
        }
        if (!crossed) { x += U * dt; continue; }
        bodyVel(x, y, U, v); const mx = x + v[0] * k * dt / 2, my = y + v[1] * k * dt / 2; bodyVel(mx, my, U, v);
        x += v[0] * k * dt; y += v[1] * k * dt;
        if (heat > 0) heat = Math.max(heat * 0.9993, 0);
      }
      const dur = pts.length / 3 * dt, n = Math.min(70, Math.max(1, Math.round(dur / 0.3)));
      lanes.push({ pts: new Float32Array(pts), dur, n, off: (y0 * 7.31) % 1 });
    });
    return lanes;
  }
  const SUB = trace(5, false), SUP = trace(9, true);
  function drawLanes(lanes, t) {
    for (const L of lanes) {
      const steps = L.pts.length / 3, gap = L.dur / L.n;
      for (let k = 0; k < L.n; k++) {
        const tau = ((t + (k + L.off) * gap) % L.dur + L.dur) % L.dur, i = Math.min(steps - 2, Math.floor(tau / 0.02)) * 3;
        const x = L.pts[i], y = L.pts[i + 1];
        put(x, y + BY, (L.pts[i + 3] - x) / 0.02, (L.pts[i + 4] - y) / 0.02, L.pts[i + 2]);
      }
    }
  }
  // flow over the wedge: straight up to the shock, then along the ramp, slower (exact oblique-shock jump)
  function drawWedge(t, M, beta) {
    const U = 9, Mn = M * Math.sin(beta), r = rhoRatio(Mn), heat = Math.log(tRatio(Mn)) / Math.log(8);
    const sx = Math.cos(beta), sy = Math.sin(beta), nx = sy, ny = -sx;
    const ux = U * sx * sx + U * sy / r * nx, uy = U * sx * sy + U * sy / r * ny;
    for (let j = 0; j < 15; j++) {
      const y0 = PLATE_Y + 0.35 + j * 0.82, xs = TIP_X + (y0 - PLATE_Y) / Math.tan(beta);
      for (let k = 0; k < 17; k++) {
        const xr = X0 + (((U * t + k * 2.65 + j * 1.37) % 45) + 45) % 45;
        if (xr < xs) put(xr, y0, U, 0, 0);
        else { const tau = (xr - xs) / U; put(xs + ux * tau, y0 + uy * tau, ux, uy, heat); }
      }
    }
  }
  // sound rings for the subsonic part: carried downstream by the air while they spread faster than it moves
  const ringG = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 72 }, (_, i) => new THREE.Vector3(Math.cos(i / 72 * Math.PI * 2), Math.sin(i / 72 * Math.PI * 2), 0)));
  const rings = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.LineLoop(ringG, new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0 })); m.visible = false; scene.add(m); rings.push(m); }

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 400);
  const wPos = new THREE.Vector3(), tmp = new THREE.Vector3();
  let wBeta = 0;

  function render(t) {
    const intro = t < 9, isWedge = t >= 40 && t < 80, isBlunt = !intro && !isWedge, sch = smooth(102.5, 104, t);
    gl.group.visible = sting.visible = intro; wedge.visible = isWedge; blunt.visible = isBlunt;
    ni = 0; pScale = 1 - sch;
    rings.forEach((m) => { m.visible = false; });
    let tagTxt = '';
    if (intro) {
      coneM.opacity = 0.22 * smooth(4.6, 6, t);
      [-7, -5.6, -4.3, -3.1, -2, 3, 4.1, 5.3, 6.6, 8].forEach((y, j) => { for (let k = 0; k < 16; k++) put(X0 + (((10 * t + k * 2.8 + j * 1.1) % 45) + 45) % 45, y * 0.9 + 0.5, 10, 0, 0); });
      tagTxt = 'Wind tunnel \u00b7 Mach 5 air';
    } else if (isWedge) {
      const M = machAt(t), beta = weakBeta(TH, M); wBeta = beta;
      drawWedge(t, M, beta);
      const L = Math.min((7.5 - PLATE_Y) / Math.sin(beta), (X1 - TIP_X) / Math.cos(beta));
      wShock.position.set(TIP_X, PLATE_Y, 0); wShock.rotation.set(0, 0, beta); wShock.scale.set(L, 1, 1);
      wLine.position.set(TIP_X, PLATE_Y, 0.2); wLine.rotation.set(0, 0, beta); wLine.scale.set(L, 1, 1);
      const on = smooth(45, 46.5, t); wShockM.opacity = 0.1 * on; lineM.opacity = on; lineM.transparent = true; wLine.visible = on > 0.01;
      const ex = TIP_X + L * Math.cos(beta), p = layerG.attributes.position;
      p.setXYZ(0, TIP_X, PLATE_Y, -0.2); p.setXYZ(1, ex, PLATE_Y + L * Math.sin(beta), -0.2); p.setXYZ(2, ex, PLATE_Y + (ex - TIP_X) * Math.tan(TH), -0.2); p.needsUpdate = true;
      layerM.opacity = 0.32 * fade(t, 66.8, 80, 1);
      tagTxt = t < 53.5 ? `Mach ${M.toFixed(0)} air \u00b7 10\u00b0 wedge` : `Mach ${M.toFixed(1).replace('.0', '')} \u00b7 shock angle ${(beta / D).toFixed(0)}\u00b0`;
      if (t >= 71 && t < 80) tagTxt = `Mach 10 \u00b7 air about ${rhoRatio(M * Math.sin(beta)).toFixed(1)}\u00d7 denser, ${tRatio(M * Math.sin(beta)).toFixed(1)}\u00d7 hotter`;
    } else {
      const sup = t >= 24 || t >= 80;
      if (t < 24) { pScale = Math.min(pScale, 1 - smooth(23, 24, t)); drawLanes(SUB, t); }
      else { pScale = Math.min(pScale, smooth(24, 25, t) + (t >= 80 ? 1 : 0)); drawLanes(SUP, t); }
      const sOn = t >= 80 ? 1 : smooth(25, 26.8, t);
      bShockM.opacity = 0.1 * sOn * (1 - sch); bLineM.opacity = sOn; bLine.visible = sOn > 0.01;
      bLineM.color.set(0xff6b55).lerp(INK, sch);
      if (t >= 13.5 && t < 22.6) {   // the waves run ahead: Mach 0.6, so they spread at U/0.6
        const U = 5, c = U / 0.6, dt = 0.45, maxA = 2.6, k0 = Math.ceil((t - maxA - 13.5) / dt), k1 = Math.floor((t - 13.5) / dt);
        let ri = 0;
        for (let k = Math.max(0, k0); k <= k1 && ri < rings.length; k++) {
          const age = t - (13.5 + k * dt), m = rings[ri++]; m.visible = true;
          m.position.set(NOSE_X - 0.2 + U * age, BY, 0.3); m.scale.setScalar(Math.max(0.05, c * age)); m.material.opacity = 0.8 * (1 - age / maxA) * fade(t, 13.6, 22.5, 0.5);
        }
      }
      const hot = t >= 80 ? smooth(93.5, 95, t) * (1 - sch) : 0;
      glowM.opacity = 0.5 * hot * (0.9 + 0.1 * Math.sin(t * 8)); hotPt.intensity = 4 * hot;
      bodyM.color.set(0xc9d1d6).lerp(INK, sch);
      tagTxt = t < 22.5 ? 'Mach 0.6 \u00b7 slower than sound' : t < 80 ? (sup ? 'Mach 6 \u00b7 faster than sound' : 'Speeding up\u2026') : t < 102.5 ? 'Mach 6 \u00b7 blunt body' : 'Schlieren-style view';
    }
    for (let i = ni; i < NP; i++) { dm.position.set(0, -100, 0); dm.scale.setScalar(0); dm.updateMatrix(); streaks.setMatrixAt(i, dm.matrix); }
    streaks.instanceMatrix.needsUpdate = true; if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
    // schlieren: grey light, dark shapes, the tunnel hidden
    scene.background.copy(BG).lerp(SCH, sch); wallM.color.set(0x1a2730).lerp(SCH, sch); grid.visible = sch < 0.5; floor.visible = sch < 0.5;
    vig.style.opacity = sch.toFixed(2);
    const [cp, lk] = keyAt(KEYS, t);
    cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(lk[0], lk[1], lk[2]);
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(-3 + 9, 0.5 + 9 * Math.tan(SA), 0);
      if (i === 1) return out.set(-4.5, BY + 2.2, 0);
      if (i === 2 || i === 4) { const dy = i === 2 ? 3.2 : -3; return out.set(shockX(Math.abs(dy)), BY + dy, 0); }
      if (i === 3) return out.set(shockX(2.4) + 0.5, BY + 2.4, 0);
      if (i === 5) { const L = 9; return out.set(TIP_X + L * Math.cos(wBeta), PLATE_Y + L * Math.sin(wBeta), 0); }
      if (i === 6) { const x = 12; return out.set(x, PLATE_Y + (x - TIP_X) * (Math.tan(TH) + Math.tan(wBeta)) / 2, 0); }
      if (i === 7) return out.set(shockX(2.6), BY + 2.6, 0);
      return out.set(NOSE_X - 0.5, BY, 0);
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-shocks"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
