// GW 103 · Topic 6 "Engines at hypersonic speed": a 3D clip with captions and a voice-over, made for desktop screens.
// Cutaway concept engines, each with air flowing through it and coloured by temperature: a turbojet (and why it tops out
// around Mach 3), a rocket (carries its own oxygen), a ramjet (no moving parts, slows the air below sound) and a scramjet
// (keeps the air supersonic; fuel must burn in about a millisecond). Then the speed range each works in, and combined
// cycles. Concept drawings from textbook descriptions only, not any real engine.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider } from '/assets/hyp_vehicles.js';

const DUR = 108;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Jet engine', t: 9 }, { name: 'Rocket', t: 27 }, { name: 'Ramjet', t: 36 }, { name: 'Scramjet', t: 58.5 },
  { name: 'Which engine when?', t: 85.5 },
];
const CUES = [
  [0, 4.5, 'Topic 6 is about engines that can work at hypersonic speed.'],
  [4.5, 9, 'Most engines breathe air: they take in oxygen from the air to burn their fuel.'],
  [9, 13.5, 'Most aircraft use a jet engine with spinning fans, called compressors.'],
  [13.5, 18, 'The compressor squeezes the air, fuel burns in it, and the hot gas rushes out of the back.'],
  [18, 22.5, 'On the way out, the gas spins a turbine, which drives the compressor.'],
  [22.5, 27, 'Above about Mach 3, the incoming air is already so hot that the spinning parts cannot cope.'],
  [27, 31.5, 'A rocket works at any speed, even in space, because it carries its own oxygen.'],
  [31.5, 36, 'But most of what it carries is that oxygen, which makes it heavy for long flights in the atmosphere.'],
  [36, 40.5, 'A ramjet has no moving parts at all. Its own speed rams the air in.'],
  [40.5, 45, 'The intake slows the air below the speed of sound, which squeezes and heats it.'],
  [45, 49.5, 'Fuel burns in the slow, squeezed air, and a nozzle speeds the hot gas out of the back.'],
  [49.5, 54, 'A ramjet cannot start from a standstill. It works best from about Mach 2 to Mach 5.'],
  [54, 58.5, 'Faster than that, slowing the air down heats it so much that burning fuel adds little extra push.'],
  [58.5, 63, 'The answer is the scramjet, short for supersonic combustion ramjet.'],
  [63, 67.5, 'It slows the air only a little, so the air stays faster than sound all the way through.'],
  [67.5, 72, 'That leaves very little time. The fuel must mix and burn in about a thousandth of a second.'],
  [72, 76.5, 'Engineers compare it to lighting a match in a hurricane, and keeping it lit.'],
  [76.5, 81, 'Hydrogen is often used as the fuel, because it burns very quickly.'],
  [81, 85.5, 'In 2004, the small NASA X-43A research aircraft flew on scramjet power at almost Mach 10.', 'In 2004, the small NASA X forty-three A research aircraft flew on scramjet power at almost Mach 10.'],
  [85.5, 90, 'Each type of engine works best in its own range of speeds.'],
  [90, 94.5, 'So a future vehicle might combine several engines, switching from one to the next as it speeds up.'],
  [94.5, 99, 'Engineers call these combined cycle engines.'],
  [99, 103.5, 'Topic 7 looks at how a vehicle flies in this hot, thin air.'],
  [103.5, 108.1, 'Below the video, try the engine chooser, and see which engines can work at each speed.'],
];
const TITLES = [
  [0, 4.5, 'Engines at hypersonic speed', 'GW 103 \u00b7 Topic 6'],
  [9, 11.4, '1 \u00b7 The jet engine', ''], [27, 29.4, '2 \u00b7 The rocket', ''], [36, 38.4, '3 \u00b7 The ramjet', ''],
  [58.5, 60.9, '4 \u00b7 The scramjet', ''], [85.5, 87.9, '5 \u00b7 Which engine when?', ''],
];
const LABELS = [
  { text: 'Compressor', dy: 70, show: [[10, 26.8]] },
  { text: 'Burning', dy: 70, show: [[14, 26.8]] },
  { text: 'Turbine', dy: 70, show: [[18.4, 26.8]] },
  { text: 'Fuel', dy: 60, show: [[27.4, 35.8]] },
  { text: 'Oxygen', dy: 60, show: [[27.4, 35.8]] },
  { text: 'Intake: the air slows below Mach 1', dy: 70, show: [[40.8, 58.3]] },
  { text: 'Burning in slow air', dy: -60, show: [[45.3, 58.3]] },
  { text: 'Nozzle', dy: 70, show: [[46.5, 58.3]] },
  { text: 'Shock waves slow the air a little', dy: 66, show: [[63.3, 72]] },
  { text: 'Fuel injected', dy: -60, show: [[67.8, 81]] },
  { text: 'Burning in supersonic air', dy: 66, show: [[68.5, 85.3]] },
];
// engines along x; each is a cutaway whose air paths are described by speed and heat along its length
const KEYS = [
  [0, [10, 3, 11], [0.6, -0.3, 0]], [4.5, [7, 1.4, 7], [1.4, 0, 0]], [8.9, [6, 1.0, 5.6], [1.6, 0, 0]],
  [9, [-6, 4, 16], [0, 0, 0]], [18, [2, 3, 14], [0, 0, 0]], [26.9, [6, 3.5, 16], [1, 0, 0]],
  [27, [-4, 3, 17], [0, 0, 0]], [35.9, [3, 4, 18], [0, 0, 0]],
  [36, [-9, 4, 17], [-1, 0, 0]], [45, [0, 3, 15], [0, 0, 0]], [58.4, [4, 4, 17], [0, 0, 0]],
  [58.5, [-8, 3, 17], [-1, 0, 0]], [67.5, [-1, 2.5, 13], [0, 0, 0]], [76.5, [1, 2.2, 11], [-0.5, 0, 0]], [85.4, [3, 4, 17], [0, 0, 0]],
  [85.5, [9, 2.8, 10], [0.6, 0.6, 0]], [98.9, [10, 3.2, 11], [0.6, 0.6, 0]],
  [99, [12, 3.5, 12], [0.6, -0.3, 0]], [108, [14, 4.5, 15], [0.6, -0.3, 0]],
];
const RANGES = [['Jet engine', 0, 3, '#78aaff', 0], ['Ramjet', 2, 5, '#e3b34a', 0], ['Scramjet', 5, 15, '#f06050', 10], ['Rocket', 0, 25, '#cbbd92', 0]];
const COOL = new THREE.Color(0x4f8dff), WARM = new THREE.Color(0xf08a24), HOT = new THREE.Color(0xfff2c0);
const heatCol = (h, out) => h < 0.6 ? out.copy(COOL).lerp(WARM, h / 0.6) : out.copy(WARM).lerp(HOT, (h - 0.6) / 0.4);
const lerpTab = (tab, x) => { if (x <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, va] = tab[i - 1], [b, vb] = tab[i]; return va + (vb - va) * (x - a) / (b - a); } return tab[tab.length - 1][1]; };

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '8%', right: 'auto', width: '84%', top: '6%', height: '68%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1;

  const SKY = new THREE.Color(0x0e2244), SHOP = new THREE.Color(0x141c22), cc = new THREE.Color();
  const scene = new THREE.Scene(); scene.background = SKY.clone();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x34485a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(-20, 40, 40); scene.add(sun);
  let seed = 31; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---- the edge of space ----
  const sky = new THREE.Group(); scene.add(sky);
  const R = 1500, earthG = new THREE.IcosahedronGeometry(R, 40), ep = earthG.attributes.position, cols = new Float32Array(ep.count * 3);
  for (let i = 0; i < ep.count; i += 3) {
    const x = (ep.getX(i) + ep.getX(i + 1) + ep.getX(i + 2)) / 3, z = (ep.getZ(i) + ep.getZ(i + 1) + ep.getZ(i + 2)) / 3;
    const n = Math.sin(x * 0.006) * Math.cos(z * 0.0075) + 0.5 * Math.sin(x * 0.017 + z * 0.011) + 0.25 * (rnd() - 0.5);
    cc.set(n > 0.42 ? (n > 0.8 ? 0xb9a878 : 0x5d8a4a) : n > 0.36 ? 0xd9c896 : 0x2f6fa8);
    for (let k = 0; k < 3; k++) cols.set([cc.r, cc.g, cc.b], (i + k) * 3);
  }
  earthG.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const earth = new THREE.Mesh(earthG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); earth.position.set(0, -R - 60, 0); sky.add(earth);
  const haze = new THREE.Mesh(new THREE.SphereGeometry(R + 14, 96, 48), new THREE.MeshBasicMaterial({ color: 0x78aaff, transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false }));
  haze.position.copy(earth.position); sky.add(haze);
  const starP = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = rnd() * Math.PI * 2, e = 0.05 + rnd() * 1.3; starP.set([Math.cos(a) * Math.cos(e) * 900, Math.sin(e) * 900, Math.sin(a) * Math.cos(e) * 900], i * 3); }
  sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starP, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })));
  const gl = buildGlider(THREE); scene.add(gl.group);

  // ---- shared parts ----
  const casingM = new THREE.MeshStandardMaterial({ color: 0xaeb8bf, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x4a5761, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
  const cutaway = (prof, m) => { const g = new THREE.LatheGeometry(prof.map(([x, r]) => new THREE.Vector2(r, x)), 48, Math.PI / 2, Math.PI); g.rotateZ(-Math.PI / 2); return new THREE.Mesh(g, m); };
  const flameMat = () => new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  // air particles that follow a duct: a speed table v(x), a heat table h(x) and a radius table r(x)
  function flowFor(group, def, n) {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), n); im.frustumCulled = false; group.add(im);
    const xs = [], ts = []; let tt = 0;
    for (let x = def.x0; x <= def.x1 + 1e-6; x += 0.05) { xs.push(x); ts.push(tt); tt += 0.05 / lerpTab(def.v, x); }
    const B = Array.from({ length: n }, () => [rnd(), 0.15 + 0.8 * Math.sqrt(rnd()), Math.PI / 2 + rnd() * Math.PI]);
    for (let i = 0; i < n; i++) im.setColorAt(i, COOL);
    return (t) => {
      const total = tt, dm = flowFor.dm;
      for (let i = 0; i < n; i++) {
        const [ph, fr, ang] = B[i], tau = ((t * def.rate + ph * total) % total + total) % total;
        let lo = 0, hi = ts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] < tau) lo = m; else hi = m; }
        const x = xs[lo], ri = lerpTab(def.ri || [[0, 0]], x), ro = lerpTab(def.r, x), rr = ri + (ro - ri) * fr;
        if (def.flat) dm.position.set(x, lerpTab(def.yb, x) + (lerpTab(def.yt, x) - lerpTab(def.yb, x)) * fr, -0.3 - 1.0 * ph);
        else dm.position.set(x, Math.sin(ang) * rr, Math.cos(ang) * rr);
        dm.scale.setScalar(1); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, heatCol(lerpTab(def.h, x), cc));
      }
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    };
  }
  flowFor.dm = new THREE.Object3D();

  // ---- 1 · a concept turbojet ----
  const jet = new THREE.Group(); scene.add(jet);
  jet.add(cutaway([[-7, 1.55], [-6.8, 1.7], [3.5, 1.7], [5.2, 1.35], [7, 1.1], [7.05, 1.0]], casingM));
  jet.add(cutaway([[-7.4, 0], [-6.6, 0.45], [-5, 0.55], [3.8, 0.5], [5.4, 0.15], [5.6, 0]], darkM));
  const rotors = [];
  const bladeG = new THREE.BoxGeometry(0.12, 1, 0.42);
  function rotor(x, r0, r1, nb, col) {
    const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.5 }), g = new THREE.Group(); g.position.x = x;
    for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI * 2; const b = new THREE.Mesh(bladeG, m); b.scale.y = r1 - r0; b.position.set(0, Math.cos(a) * (r0 + r1) / 2, Math.sin(a) * (r0 + r1) / 2); b.rotation.set(a, 0.5, 0); g.add(b); }
    jet.add(g); rotors.push(g); return g;
  }
  [[-5.6, 1.6], [-4.9, 1.5], [-4.2, 1.4], [-3.5, 1.3], [-2.8, 1.22], [-2.1, 1.15]].forEach(([x, r]) => rotor(x, 0.55, r, 14, 0xc9d1d6));
  rotor(2.6, 0.5, 1.35, 16, 0xe0a060); rotor(3.3, 0.5, 1.45, 16, 0xe0a060);
  const jetFlame = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 3, 24, 1, true, Math.PI / 2, Math.PI), flameMat()); jetFlame.rotation.z = Math.PI / 2; jetFlame.position.x = 0.4; jet.add(jetFlame);
  const jetPlume = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5, 24, 1, true), flameMat()); jetPlume.rotation.z = Math.PI / 2; jetPlume.position.x = 9.4; jet.add(jetPlume);
  const jetFlow = flowFor(jet, { x0: -10, x1: 12, rate: 1, v: [[-10, 6], [-6, 5], [-2, 3], [0, 3], [2.5, 4], [5, 6], [7, 9], [12, 9]], h: [[-10, 0.05], [-6, 0.1], [-2, 0.45], [-1, 0.95], [2.4, 1], [3.6, 0.8], [12, 0.7]],
    r: [[-10, 1.4], [-6, 1.5], [-2, 1.1], [3, 1.3], [5.2, 1.1], [7, 0.9], [12, 1.1]], ri: [[-10, 0.2], [-6.6, 0.5], [3.8, 0.5], [5.4, 0.1]] }, 220);

  // ---- 2 · a concept rocket ----
  const rok = new THREE.Group(); scene.add(rok);
  const tank = (x0, x1, r, col) => { const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }); rok.add(cutaway([[x0, 0], [x0 + 0.3, r * 0.8], [x0 + 0.7, r], [x1 - 0.7, r], [x1 - 0.3, r * 0.8], [x1, 0]], m)); };
  tank(-8, -0.6, 1.5, 0xdfe9f2); tank(-0.2, 3.6, 1.5, 0x6f9be0);
  rok.add(cutaway([[3.8, 0], [4, 0.6], [4.9, 0.6], [5.3, 0.3], [7, 1.1], [7.05, 1.05]], darkM));
  const rokPlume = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7, 28, 1, true), flameMat()); rokPlume.rotation.z = Math.PI / 2; rokPlume.position.x = 10.5; rok.add(rokPlume);
  const rokFlow = flowFor(rok, { x0: 4.6, x1: 15, rate: 1, v: [[4.6, 3], [5.3, 6], [7, 12], [15, 12]], h: [[4.6, 1], [7, 0.9], [15, 0.6]], r: [[4.6, 0.5], [5.3, 0.28], [7, 1.0], [15, 2]] }, 120);

  // ---- 3 · a concept ramjet: centre spike, cowl, flame holder, nozzle ----
  const ram = new THREE.Group(); scene.add(ram);
  ram.add(cutaway([[-6.6, 1.28], [-6.4, 1.45], [-2, 1.6], [3.8, 1.6], [5, 1.05], [7, 1.5], [7.05, 1.4]], casingM));
  ram.add(cutaway([[-9.5, 0], [-6.5, 0.75], [-5, 0.85], [-2.4, 0.2], [-2.2, 0]], darkM));
  const holder = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 8, 32, Math.PI), darkM); holder.rotation.set(0, Math.PI / 2, Math.PI / 2); holder.position.x = -1.6; ram.add(holder);
  const ramFlame = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.0, 5, 28, 1, true, Math.PI / 2, Math.PI), flameMat()); ramFlame.rotation.z = Math.PI / 2; ramFlame.position.x = 1.2; ram.add(ramFlame);
  const ramPlume = new THREE.Mesh(new THREE.ConeGeometry(1.3, 5, 24, 1, true), flameMat()); ramPlume.rotation.z = Math.PI / 2; ramPlume.position.x = 9.5; ram.add(ramPlume);
  const ramShockM = new THREE.MeshBasicMaterial({ color: 0xff6b55, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  const ramShock = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.0, 32, 1, true, Math.PI / 2, Math.PI), ramShockM); ramShock.rotation.z = Math.PI / 2; ramShock.position.x = -8.0; ram.add(ramShock);
  const ramFlow = flowFor(ram, { x0: -13, x1: 12, rate: 1, v: [[-13, 7], [-6.5, 6.5], [-4, 3], [-2, 1.6], [3.8, 1.8], [5, 4], [7, 8], [12, 8]], h: [[-13, 0.05], [-6.5, 0.15], [-2, 0.5], [-1.4, 0.95], [3.8, 1], [7, 0.8], [12, 0.7]],
    r: [[-13, 1.3], [-6.5, 1.35], [-2, 1.5], [3.8, 1.5], [5, 0.95], [7, 1.35], [12, 1.6]], ri: [[-13, 0], [-9.5, 0], [-6.5, 0.85], [-5, 0.9], [-2.4, 0.25], [-2.2, 0]] }, 260);

  // ---- 4 · a concept scramjet: a flat duct under a ramp, shock train, short flame ----
  const scr = new THREE.Group(); scene.add(scr);
  const YT = [[-12, 2.6], [-10, 2.4], [-3, 0.8], [2, 0.8], [7, 2.0], [12, 2.0]], YB = [[-12, -1.0], [-4, -0.8], [2.5, -0.8], [6.5, -1.4], [12, -1.4]];
  const wall = (pts, thick, up) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); [...pts].reverse().forEach(([x, y]) => s.lineTo(x, y + (up ? thick : -thick)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); g.translate(0, 0, -1.5); return new THREE.Mesh(g, casingM); };
  scr.add(wall([[-10, 2.4], [-3, 0.8], [2, 0.8], [7, 2.0]], 0.5, true));
  scr.add(wall([[-4, -0.8], [2.5, -0.8], [6.5, -1.4]], 0.35, false));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 5), new THREE.MeshStandardMaterial({ color: 0x24323b, roughness: 0.8, side: THREE.DoubleSide })); back.position.set(-1, 0.6, -1.52); scr.add(back);
  const shockPts = [[-10, 2.4], [-4, -0.8], [-2.4, 0.8], [-1.0, -0.8], [0.3, 0.8]].map(([x, y]) => new THREE.Vector3(x, y, 0.2));
  const scrShockM = new THREE.MeshBasicMaterial({ color: 0xff6b55, transparent: true, opacity: 0 });
  for (let i = 0; i < shockPts.length - 1; i++) { const a = shockPts[i], b = shockPts[i + 1], len = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), scrShockM);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); scr.add(m); }
  const scrFlameM = flameMat(), scrFlame = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), scrFlameM); scrFlame.position.set(1.2, 0, 0); scr.add(scrFlame);
  const inj = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd35a }), 30); scr.add(inj);
  const scrFlow = flowFor(scr, { flat: true, x0: -13, x1: 12, rate: 1, v: [[-13, 8], [-10, 8], [-3, 6], [2, 5.5], [7, 7.5], [12, 8]], h: [[-13, 0.05], [-10, 0.08], [-3, 0.45], [-0.6, 0.5], [0.4, 1], [2.4, 1], [7, 0.75], [12, 0.7]],
    yt: [[-13, 2.6], [-10, 2.3], [-3, 0.7], [2, 0.7], [7, 1.9], [12, 1.9]], yb: [[-13, -0.9], [-4, -0.7], [2.5, -0.7], [6.5, -1.3], [12, -1.3]], r: [[0, 0]] }, 260);

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000), dm = new THREE.Object3D();
  function drawRanges(t) {
    const w = CW, h = CH;
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.92)'; gc.fillRect(0, 0, w, h); gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.font = `800 ${Math.round(h * 0.07)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText('WHICH ENGINE WORKS WHEN?', w / 2, h * 0.1);
    const x0 = w * 0.24, x1 = w * 0.95, X = (m) => x0 + m / 25 * (x1 - x0);
    gc.font = `600 ${Math.round(h * 0.04)}px Jost, sans-serif`; gc.fillStyle = '#8e9c93';
    [0, 5, 10, 15, 20, 25].forEach((m) => { gc.fillText(`M${m}`, X(m), h * 0.83); gc.fillStyle = '#26323a'; gc.fillRect(X(m), h * 0.2, 1, h * 0.58); gc.fillStyle = '#8e9c93'; });
    RANGES.forEach(([name, a, b, col, proven], i) => {
      const y = h * (0.27 + i * 0.15), k = smooth(85.8 + i * 0.7, 86.8 + i * 0.7, t);
      gc.globalAlpha = k; gc.textAlign = 'right'; gc.fillStyle = '#d9e2d6'; gc.font = `700 ${Math.round(h * 0.055)}px Jost, sans-serif`; gc.fillText(name, x0 - w * 0.02, y);
      const end = proven || b; gc.fillStyle = col; gc.fillRect(X(a), y - h * 0.04, X(end) - X(a), h * 0.08);
      if (proven) { gc.setLineDash([8, 6]); gc.strokeStyle = col; gc.lineWidth = 3; gc.strokeRect(X(proven), y - h * 0.04, X(b) - X(proven), h * 0.08); gc.setLineDash([]);
        gc.textAlign = 'left'; gc.fillStyle = '#8e9c93'; gc.font = `500 ${Math.round(h * 0.036)}px Jost, sans-serif`; gc.fillText('in theory', X(b) + w * 0.01, y); }
      if (name === 'Rocket') { gc.textAlign = 'left'; gc.fillStyle = '#8e9c93'; gc.font = `500 ${Math.round(h * 0.036)}px Jost, sans-serif`; gc.fillText('and beyond, even in space', X(16), y - h * 0.075); }
    });
    gc.globalAlpha = smooth(90.2, 91.4, t); gc.textAlign = 'center'; gc.fillStyle = '#cbbd92'; gc.font = `600 ${Math.round(h * 0.045)}px Jost, sans-serif`;
    gc.fillText('Combined cycle: jet engine \u2192 ramjet \u2192 scramjet, with a rocket for the very top end', w / 2, h * 0.93);
    gc.globalAlpha = 1;
  }

  function render(t) {
    const S = t < 9 || t >= 99 ? 'fly' : t < 27 ? 'jet' : t < 36 ? 'rok' : t < 58.5 ? 'ram' : t < 85.5 ? 'scr' : 'fly';
    sky.visible = gl.group.visible = S === 'fly'; scene.background.copy(S === 'fly' ? SKY : SHOP);
    jet.visible = S === 'jet'; rok.visible = S === 'rok'; ram.visible = S === 'ram'; scr.visible = S === 'scr';
    gl.group.position.set(0, Math.sin(t * 1.1) * 0.12, 0); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
    gl.mat.nose.emissiveIntensity = 1.4 * (0.9 + 0.1 * Math.sin(t * 9)); earth.rotation.z = t * 0.0006;
    const fl = 0.85 + 0.15 * Math.sin(t * 19);
    let tagTxt = '';
    if (S === 'jet') {
      rotors.forEach((r, i) => { r.rotation.x = t * (i < 6 ? 9 : -9); });
      const on = smooth(14, 15.5, t); jetFlame.material.opacity = 0.55 * on * fl; jetPlume.material.opacity = 0.35 * on * fl; jetFlow(t);
      tagTxt = t < 22.5 ? 'Concept jet engine \u00b7 cutaway' : 'Jet engine \u00b7 good up to about Mach 3';
    }
    if (S === 'rok') { rokPlume.material.opacity = 0.55 * fl; rokFlow(t); tagTxt = 'Concept rocket \u00b7 it carries its own oxygen'; }
    if (S === 'ram') {
      const on = smooth(45, 46.5, t); ramFlame.material.opacity = 0.55 * on * fl; ramPlume.material.opacity = 0.35 * on * fl; ramFlow(t);
      tagTxt = t < 49.5 ? 'Concept ramjet \u00b7 cutaway' : 'Ramjet \u00b7 best from about Mach 2 to 5';
    }
    if (S === 'scr') {
      scrShockM.opacity = smooth(63, 64.5, t); const on = smooth(68, 69.5, t); scrFlameM.opacity = 0.6 * on * fl; scrFlow(t);
      for (let i = 0; i < 30; i++) { const s = ((t * 2.2 + i / 30) % 1); dm.position.set(-0.6 + s * 0.8, 0.8 - (i % 2 ? 0 : 1.6) + (i % 2 ? -1 : 1) * s * 0.7, -1.2 + (i % 10) * 0.25); dm.scale.setScalar(t > 67.5 ? 1 - s : 0); dm.updateMatrix(); inj.setMatrixAt(i, dm.matrix); }
      inj.instanceMatrix.needsUpdate = true;
      tagTxt = t < 67.5 ? 'Concept scramjet \u00b7 cutaway' : t < 72 ? 'Time in the burner: about 1 thousandth of a second' : t < 81 ? 'Hydrogen fuel burns quickly' : 'X-43A, 2004 \u00b7 almost Mach 10';
    }
    const [cp, lk] = keyAt(KEYS, t); cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(lk[0], lk[1], lk[2]);
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const co = fade(t, 86, 99, 0.6); card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (co > 0.01) drawRanges(t);
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      return out.set(...[[-3.8, 1.7, 0], [0.4, 1.7, 0], [3, 1.7, 0], [1.7, 1.5, 0], [-4.3, 1.5, 0], [-5.5, 1.5, 0], [1, -1.2, 0], [6, 1.4, 0], [-5.5, 0.6, 0], [-0.6, -0.9, 0], [1.6, 0.85, 0]][i]);
    },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-engines"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
