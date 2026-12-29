// GW 103 · Topic 7 "Flying in hot, thin air": a 3D clip with captions and a voice-over, made for desktop screens.
// How thin the air is high up and what that means for lift (L = 1/2 rho V^2 S CL), how lift works at hypersonic speed
// (Newton's "stream of particles" picture), the lift-to-drag ratio, the waverider idea, steering with flaps or small
// thruster jets, and radio blackout inside a plasma. Textbook physics and public history only; generic shapes drawn in code.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider } from '/assets/hyp_vehicles.js';

const DUR = 103.5;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Thin air', t: 9 }, { name: 'Hypersonic lift', t: 27 }, { name: 'Lift and drag', t: 40.5 },
  { name: 'Waverider', t: 54 }, { name: 'Steering', t: 67.5 }, { name: 'Radio blackout', t: 76.5 }, { name: 'Recap', t: 94.5 },
];
const CUES = [
  [0, 4.5, 'Topic 7 is about flying in hot, thin air.'],
  [4.5, 9, 'High up, the air is very thin, and at these speeds it behaves in unusual ways.'],
  [9, 13.5, 'At 30 kilometres up, the air is only about one and a half percent as dense as at sea level.'],
  [13.5, 18, 'Wings make lift by pushing air down. Thin air means much less air to push.'],
  [18, 22.5, 'Lift grows with the air density, and with the square of the speed.'],
  [22.5, 27, 'So in air 60 times thinner, a vehicle needs nearly 8 times the speed to make the same lift.'],
  [27, 31.5, 'At hypersonic speed, the air hits the underside almost like a stream of tiny particles.'],
  [31.5, 36, 'Tilt the underside up a little, and the air piles up beneath it. That high pressure gives lift.'],
  [36, 40.5, 'The top surface is sheltered, and does very little.'],
  [40.5, 45, 'Engineers compare the lift with the drag. This is called the lift to drag ratio.'],
  [45, 49.5, 'An airliner makes about 17 times more lift than drag. Concorde, at Mach 2, made about 7.'],
  [49.5, 54, 'Shock waves add so much drag that a good hypersonic shape manages only about 4 to 6.'],
  [54, 58.5, 'One clever shape is called a waverider.'],
  [58.5, 63, 'Its shock wave sits right along its sharp front edges, like a lid.'],
  [63, 67.5, 'High-pressure air is trapped underneath, so the vehicle rides on its own shock wave, like a surfer.'],
  [67.5, 72, 'Steering changes too. In thicker air, small flaps at the back still work well.'],
  [72, 76.5, 'Very high up there is too little air for flaps, so spacecraft use small thruster jets instead.'],
  [76.5, 81, 'Hot air brings one more problem. Remember the plasma from Topic 4?'],
  [81, 85.5, 'A plasma blocks radio waves, so for a while the vehicle cannot talk to the ground.'],
  [85.5, 90, 'This is called radio blackout. Apollo capsules lost contact for several minutes on the way home.'],
  [90, 94.5, 'As the vehicle slows down and the air cools, the plasma fades and the radio comes back.'],
  [94.5, 99, 'That is the end of GW 103. You now know the main types, and what makes flying this fast so hard.'],
  [99, 103.6, 'Below the video, try the lift calculator, and see how much speed you need in thin air.'],
];
const TITLES = [
  [0, 4.5, 'Flying in hot, thin air', 'GW 103 \u00b7 Topic 7'],
  [9, 11.4, '1 \u00b7 Thin air', ''], [27, 29.4, '2 \u00b7 Lift at hypersonic speed', ''], [40.5, 42.9, '3 \u00b7 Lift and drag', ''],
  [54, 56.4, '4 \u00b7 The waverider', ''], [67.5, 69.9, '5 \u00b7 Steering', ''], [76.5, 78.9, '6 \u00b7 Radio blackout', ''], [94.5, 96.6, 'GW 103 complete', ''],
];
const LABELS = [
  { text: 'Sea level', dy: 60, show: [[9.4, 18]] },
  { text: '30 km up \u00b7 about 1.5% as dense', dy: 60, show: [[9.6, 18]] },
  { text: 'High pressure underneath: lift', dy: -60, show: [[31.8, 40.3]] },
  { text: 'Sheltered top: little effect', dy: 60, show: [[36.2, 40.3]] },
  { text: 'Shock sits on the front edges', dy: 60, show: [[58.8, 67.3]] },
  { text: 'High-pressure air trapped underneath', dy: -64, show: [[63.3, 67.3]] },
  { text: 'Flaps', dy: 56, show: [[68, 72]] },
  { text: 'Thruster jets', dy: 56, show: [[72.4, 76.3]] },
  { text: 'Plasma sheath', dy: 66, show: [[81.3, 89.8]] },
];
const AL = 12 * Math.PI / 180, BW = 12 * Math.PI / 180;      // plate tilt in the lift scene; shock angle under the waverider
const KEYS = [
  [0, [10, 3, 11], [0.6, -0.3, 0]], [4.5, [7, 1.4, 7], [1.4, 0, 0]], [8.9, [6, 1.0, 5.6], [1.6, 0, 0]],
  [9, [0, 2, 24], [0, 0, 0]], [17.9, [0, 2, 22], [0, 0, 0]],
  [18, [9, 2.8, 10], [0.6, 0.6, 0]], [26.9, [10, 3.2, 11], [0.6, 0.6, 0]],
  [27, [2, 1.5, 14], [0, 0, 0]], [36, [-1, 1, 12], [0, 0, 0]], [40.4, [3, 3, 13], [0, 0, 0]],
  [40.5, [9, 2.8, 10], [0.6, 0.6, 0]], [53.9, [10, 3.2, 11], [0.6, 0.6, 0]],
  [54, [10, 5, 10], [0, -0.5, 0]], [58.5, [6, -1.5, 10], [0, -0.8, 0]], [67.4, [-3, -2.5, 10], [0, -0.8, 0]],
  [67.5, [-9, 3, 8], [-1, 0, 0]], [72, [6, 2.5, 7], [1, 0, 0]], [76.4, [8, 3, 8], [1, 0, 0]],
  [76.5, [-9, 4, 18], [0, 0, 0]], [94.4, [-8, 3, 16], [0, 0, 0]],
  [94.5, [12, 3.5, 12], [0.6, -0.3, 0]], [103.5, [14, 4.5, 15], [0.6, -0.3, 0]],
];
const LEARNED = ['What is hypersonic?', 'Types of hypersonic missile', 'Shock waves', 'The heat problem', 'Surviving the heat', 'Engines at hypersonic speed', 'Flying in hot, thin air'];
const COOL = new THREE.Color(0x4f8dff), WARM = new THREE.Color(0xff8a3a);

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '8%', right: 'auto', width: '84%', top: '6%', height: '68%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1;

  const SKY = new THREE.Color(0x0e2244), SHOP = new THREE.Color(0x111a20), cc = new THREE.Color();
  const scene = new THREE.Scene(); scene.background = SKY.clone();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x34485a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(20, 40, 40); scene.add(sun);
  let seed = 41; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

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
  const flaps = [gl.group.children[3], gl.group.children[5]];
  const puffM = new THREE.MeshBasicMaterial({ color: 0xdfeaff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const puffs = [1, -1].map((s) => { const p = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 12, 1, true), puffM); p.position.set(1.9, 0.05, s * 0.75); p.rotation.x = s * Math.PI / 2; gl.group.add(p); return p; });

  const dm = new THREE.Object3D();
  const dots = (n, r = 0.07) => { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), n); im.frustumCulled = false; for (let i = 0; i < n; i++) im.setColorAt(i, COOL); return im; };

  // ---- 1 · thin air: two boxes of air ----
  const boxes = new THREE.Group(); scene.add(boxes);
  const edgeM = new THREE.LineBasicMaterial({ color: 0x8e9c93 });
  [-6, 6].forEach((x) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(8, 8, 8)), edgeM); e.position.x = x; boxes.add(e); });
  const NA = 300, air = dots(NA, 0.09); boxes.add(air);
  const airB = Array.from({ length: NA }, () => [rnd(), rnd(), rnd(), rnd() * 6, 0.4 + rnd()]);

  // ---- 2 · Newtonian lift: a tilted flat plate in a stream of particles ----
  const plateG = new THREE.Group(); scene.add(plateG);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 3.4), new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: 0.45, metalness: 0.3 })); plate.rotation.z = AL; plateG.add(plate);
  const NL = 320, lift = dots(NL); plateG.add(lift);
  const liftB = Array.from({ length: NL }, (_, i) => [rnd(), i % 2 ? -0.6 + rnd() * 1.2 : -3 + rnd() * 6, -1.5 + rnd() * 3]);
  const presM = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0 });
  const pres = [-2, -0.7, 0.6, 1.9].map((x) => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 10), presM), s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), presM);
    c.position.y = 0.2; s.position.y = -0.45; g.add(c, s); g.position.set(x, x * Math.tan(AL) - 0.75, 0); plateG.add(g); return g; });

  // ---- 3 · a caret waverider: a flat-topped body whose shock sits on its leading edges ----
  const wave = new THREE.Group(); scene.add(wave);
  const drop = 7 * Math.tan(BW), N = [4, 0, 0], Lf = [-3, -drop, -2.4], Rt = [-3, -drop, 2.4], K = [-3, -drop + 0.9, 0], T = [-3, 0.15, 0];
  const tri = (a, b, c) => [...a, ...b, ...c];
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([...tri(N, Lf, T), ...tri(N, T, Rt), ...tri(N, K, Lf), ...tri(N, Rt, K), ...tri(Lf, K, T), ...tri(T, K, Rt)], 3)); wg.computeVertexNormals();
  wave.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.5, metalness: 0.25, flatShading: true, side: THREE.DoubleSide })));
  const sg = new THREE.BufferGeometry(), far = 10 * Math.tan(BW);
  sg.setAttribute('position', new THREE.Float32BufferAttribute([...tri(N, [-6, -far, -3.4], [-6, -far, 3.4])], 3));
  const wShockM = new THREE.MeshBasicMaterial({ color: 0xff6b55, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  wave.add(new THREE.Mesh(sg, wShockM));
  const NW = 300, wflow = dots(NW); wave.add(wflow);
  const wB = Array.from({ length: NW }, (_, i) => [rnd(), i % 4 ? -3.2 + rnd() * 2.7 : 0.45 + rnd() * 0.8, -2.2 + rnd() * 4.4]);

  // ---- 4 · a generic capsule in its plasma sheath, sending radio waves ----
  const capG = new THREE.Group(); scene.add(capG);
  const capsule = new THREE.Group(); capG.add(capsule);
  const pr = [new THREE.Vector2(0, 0)]; for (let i = 1; i <= 10; i++) { const a = i / 10 * 0.62; pr.push(new THREE.Vector2(2.6 * Math.sin(a), 2.6 * (1 - Math.cos(a)))); }
  pr.push(new THREE.Vector2(1.66, 0.62), new THREE.Vector2(0.75, 2.4), new THREE.Vector2(0.55, 2.6), new THREE.Vector2(0, 2.65));
  capsule.add(new THREE.Mesh(new THREE.LatheGeometry(pr, 28), new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.6, flatShading: true })));
  const shieldM = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.7, emissive: 0xff7a2a, emissiveIntensity: 1.6 });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.6, 28, 8, 0, Math.PI * 2, Math.PI - 0.64, 0.64), shieldM); shield.position.y = 2.58; capsule.add(shield);
  const sheathM = new THREE.MeshBasicMaterial({ color: 0xff8ac0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const sheath = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 20), sheathM); sheath.position.y = 1.4; sheath.scale.set(1.35, 1.5, 1.35); capsule.add(sheath);
  const VEL = new THREE.Vector3(1, -0.32, 0).normalize(); capsule.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), VEL);
  const ringG = new THREE.TorusGeometry(1, 0.035, 6, 64);
  const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0x8fc46a, transparent: true, opacity: 0, depthWrite: false })); capG.add(m); return m; });

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000);
  function cardFrame(title) {
    const w = CW, h = CH; gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.92)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.font = `800 ${Math.round(Math.min(h, w * 0.62) * 0.07)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText(title, w / 2, h * 0.1);
  }
  const F = (k, wt = 700) => `${wt} ${Math.round(Math.min(CH, CW * 0.62) * k)}px Jost, sans-serif`;
  function drawLift(t) {
    const w = CW, h = CH; cardFrame('MAKING THE SAME LIFT');
    gc.fillStyle = '#fff'; gc.font = F(0.12, 800); gc.fillText('L = \u00bd \u03c1 V\u00b2 S C\u2097', w / 2, h * 0.3);
    gc.fillStyle = '#cbbd92'; gc.font = F(0.045, 600); gc.fillText('\u03c1 = air density      V = speed      S = wing area      C\u2097 = how hard the wing works', w / 2, h * 0.45);
    const k = smooth(23, 25.5, t), rho = 1 - k * (1 - 1 / 60), V = 1 + k * (Math.sqrt(60) - 1);
    [['Air density', rho, '#78aaff', (k < 0.02 ? '1\u00d7' : `1/${Math.round(1 / rho)}`)], ['Speed needed', V / 8, '#f06050', `${V.toFixed(1)}\u00d7`]].forEach(([l, v, c, txt], i) => {
      const y = h * (0.62 + i * 0.16); gc.textAlign = 'left'; gc.fillStyle = '#d9e2d6'; gc.font = F(0.055, 700); gc.fillText(l, w * 0.08, y);
      gc.fillStyle = '#1b252c'; gc.fillRect(w * 0.34, y - h * 0.04, w * 0.5, h * 0.08); gc.fillStyle = c; gc.fillRect(w * 0.34, y - h * 0.04, w * 0.5 * Math.max(0.01, v), h * 0.08);
      gc.fillStyle = '#fff'; gc.fillText(txt, w * 0.86, y);
    });
    gc.textAlign = 'center'; gc.fillStyle = '#8e9c93'; gc.font = F(0.04, 500); gc.fillText('Air 60 times thinner \u2192 about \u221a60 \u2248 7.7 times the speed', w / 2, h * 0.93);
  }
  function drawLD(t) {
    const w = CW, h = CH; cardFrame('LIFT-TO-DRAG RATIO');
    gc.fillStyle = '#cbbd92'; gc.font = F(0.05, 600); gc.fillText('How many kilograms of lift for each kilogram of drag', w / 2, h * 0.22);
    [['Airliner', 17, '#78aaff', 45], ['Concorde at Mach 2', 7, '#e3b34a', 47.2], ['Good hypersonic shape', 5, '#f06050', 49.6]].forEach(([l, v, c, t0], i) => {
      const y = h * (0.4 + i * 0.18), k = smooth(t0, t0 + 1.2, t); gc.globalAlpha = Math.max(0.15, k);
      gc.textAlign = 'right'; gc.fillStyle = '#d9e2d6'; gc.font = F(0.055, 700); gc.fillText(l, w * 0.38, y);
      gc.fillStyle = '#1b252c'; gc.fillRect(w * 0.41, y - h * 0.045, w * 0.46, h * 0.09); gc.fillStyle = c; gc.fillRect(w * 0.41, y - h * 0.045, w * 0.46 * v / 18 * k, h * 0.09);
      gc.textAlign = 'left'; gc.fillStyle = '#fff'; gc.fillText(i === 2 ? 'about 4 to 6' : `about ${v}`, w * 0.41 + w * 0.46 * v / 18 * k + w * 0.015, y);
    });
    gc.globalAlpha = 1;
  }

  function drawLearned(t) {
    const w = CW, h = CH; cardFrame('GW 103 \u00b7 WHAT YOU LEARNED');
    LEARNED.forEach((r, i) => {
      const k = smooth(96.8 + i * 0.3, 97.2 + i * 0.3, t), y = h * (0.25 + i * 0.1); gc.globalAlpha = Math.max(0.15, k);
      gc.textAlign = 'left'; gc.fillStyle = '#8fc46a'; gc.font = F(0.055, 800); gc.fillText(k > 0.5 ? '\u2713' : '\u2022', w * 0.1, y);
      gc.fillStyle = '#8e9c93'; gc.font = F(0.045, 600); gc.fillText(`Topic ${i + 1}`, w * 0.17, y);
      gc.fillStyle = '#fff'; gc.font = F(0.05, 700); gc.fillText(r, w * 0.34, y);
    });
    gc.globalAlpha = 1;
  }

  function render(t) {
    const S = t < 9 || t >= 94.5 ? 'fly' : t < 18 ? 'box' : t < 27 ? 'card' : t < 40.5 ? 'plate' : t < 54 ? 'card' : t < 67.5 ? 'wave' : t < 76.5 ? 'steer' : 'cap';
    sky.visible = S === 'fly' || S === 'card' || S === 'steer' || S === 'cap'; scene.background.copy(sky.visible ? SKY : SHOP);
    gl.group.visible = S === 'fly' || S === 'card' || S === 'steer'; boxes.visible = S === 'box'; plateG.visible = S === 'plate'; wave.visible = S === 'wave'; capG.visible = S === 'cap';
    gl.group.position.set(0, Math.sin(t * 1.1) * 0.12, 0); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
    gl.mat.nose.emissiveIntensity = 1.4 * (0.9 + 0.1 * Math.sin(t * 9)); earth.rotation.z = t * 0.0006;
    const fl = 0.85 + 0.15 * Math.sin(t * 17);
    let tagTxt = '';
    if (S === 'box') {
      const k = smooth(10, 12, t);
      for (let i = 0; i < NA; i++) {
        const [a, b, c, ph, s] = airB[i], right = i < 5, x = (right ? 6 : -6) + 3.6 * Math.sin(t * s + ph) * (a * 2 - 1), y = 3.6 * Math.sin(t * s * 0.8 + ph * 2) * (b * 2 - 1), z = 3.6 * Math.cos(t * s * 0.9 + ph) * (c * 2 - 1);
        dm.position.set(x, y, z); dm.scale.setScalar(right ? 1.4 * k : k); dm.updateMatrix(); air.setMatrixAt(i, dm.matrix);
      }
      air.instanceMatrix.needsUpdate = true; tagTxt = 'The same box of air, at two heights';
    }
    if (S === 'plate') {
      const ta = Math.tan(AL), on = smooth(31.5, 33, t);
      for (let i = 0; i < NL; i++) {
        const [ph, y0, z] = liftB[i], x = 9 - (((t * 6 + ph * 18) % 18) + 18) % 18;
        let px = x, py = y0, hot = 0;
        const hit = y0 / ta;                                   // where a particle at height y0 meets the underside
        if (Math.abs(hit) < 3 * Math.cos(AL) && y0 < 3 * Math.sin(AL) && x < hit) { const s = hit - x; px = hit - s * Math.cos(AL); py = y0 - s * Math.sin(AL) - 0.08; hot = 1; if (px < -3.2) { py -= (-3.2 - px) * 0.3; } }
        dm.position.set(px, py, z); dm.scale.setScalar(1); dm.updateMatrix(); lift.setMatrixAt(i, dm.matrix); lift.setColorAt(i, cc.copy(COOL).lerp(WARM, hot * on));
      }
      lift.instanceMatrix.needsUpdate = true; lift.instanceColor.needsUpdate = true;
      presM.opacity = on; pres.forEach((p, k) => { p.scale.setScalar(0.8 + 0.2 * Math.sin(t * 6 + k)); });
      tagTxt = 'A flat underside, tilted up 12\u00b0 \u00b7 air arriving at Mach 8';
    }
    if (S === 'wave') {
      const on = smooth(58.5, 60, t), tw = Math.tan(BW);
      wShockM.opacity = 0.28 * on;
      for (let i = 0; i < NW; i++) {
        const [ph, y0, z] = wB[i], x = 8 - (((t * 6 + ph * 18) % 18) + 18) % 18, xs = 4 + y0 / tw;   // shock plane: y = (x - 4) tan(BW)
        let px = x, py = y0, hot = 0;
        if (y0 < 0 && Math.abs(z) < 2.4 * (4 - xs) / 7 && x < xs) { py = y0 - (xs - x) * 0.15; hot = 1; }
        dm.position.set(px, py, z); dm.scale.setScalar(1); dm.updateMatrix(); wflow.setMatrixAt(i, dm.matrix); wflow.setColorAt(i, cc.copy(COOL).lerp(WARM, hot * on));
      }
      wflow.instanceMatrix.needsUpdate = true; wflow.instanceColor.needsUpdate = true;
      tagTxt = 'Concept waverider \u00b7 seen from below and to the side';
    }
    if (S === 'steer') {
      const fa = t < 72 ? 0.45 * Math.sin((t - 67.5) * 1.6) : 0;
      flaps[0].rotation.z = fa; flaps[1].rotation.z = -fa;
      const pf = t >= 72 ? (Math.sin((t - 72) * 3) > 0.3 ? 1 : 0) : 0; puffM.opacity = 0.7 * pf * fl; puffs.forEach((p) => { p.visible = pf > 0; });
      tagTxt = t < 72 ? 'Lower down: the flaps steer' : 'Very high up: small thruster jets';
    } else { flaps.forEach((f) => { f.rotation.z = 0; }); puffs.forEach((p) => { p.visible = false; }); }
    if (S === 'cap') {
      const pos = new THREE.Vector3().copy(VEL).multiplyScalar((t - 85) * 0.8); capsule.position.copy(pos);
      const pl = smooth(78, 80, t) * (1 - smooth(90.5, 93, t)); sheathM.opacity = 0.26 * pl * fl; shieldM.emissiveIntensity = 0.4 + 1.6 * pl;
      rings.forEach((r, k) => {
        const s = ((t * 0.5 + k / 6) % 1), rad = 1.5 + s * (pl > 0.5 ? 2.4 : 14);
        r.position.copy(pos).add(new THREE.Vector3(0, 1.2, 0)); r.scale.setScalar(rad); r.lookAt(cam.position);
        r.material.opacity = (pl > 0.5 ? 0.6 * (1 - s) * (rad < 3.4 ? 1 : 0) : 0.7 * (1 - s)) * smooth(77, 78, t);
      });
      tagTxt = t < 81 ? 'Radio: signal' : pl > 0.5 ? 'Radio: no signal (blackout)' : 'Radio: signal back';
    }
    const [cp, lk] = keyAt(KEYS, t);
    if (S === 'cap') { const p = capsule.position; cam.position.set(p.x + cp[0], p.y + cp[1], p.z + cp[2]); cam.lookAt(p.x + lk[0], p.y + lk[1], p.z + lk[2]); }
    else { cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(lk[0], lk[1], lk[2]); }
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const c1 = fade(t, 18.3, 27, 0.6), c2 = fade(t, 40.8, 54, 0.6), c3 = smooth(96.4, 97, t), co = Math.max(c1, c2, c3);
    card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (c1 > 0.01) drawLift(t); else if (c2 > 0.01) drawLD(t); else if (c3 > 0.01) drawLearned(t);
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(-6, 4, 0);
      if (i === 1) return out.set(6, 4, 0);
      if (i === 2) return out.set(0, -0.9, 1.7);
      if (i === 3) return out.set(-0.5, 0.6, 0);
      if (i === 4) return out.set(1.5, -2.5 * Math.tan(BW), 2.5 * 2.4 / 7);
      if (i === 5) return out.set(-1.5, -5.5 * Math.tan(BW) - 0.2, 0);
      if (i === 6) return out.set(-3.1, 0, 0.5);
      if (i === 7) return out.set(1.9, 0.05, 0.9);
      return out.copy(capsule.position).addScaledVector(VEL, 2.4);
    },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-thin"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
