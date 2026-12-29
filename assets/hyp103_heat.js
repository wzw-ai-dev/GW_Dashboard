// GW 103 · Topic 3 "The heat problem": a 3D clip with captions and a voice-over, made for desktop screens.
// Where the heat comes from (squeezing and stopping the air, plus rubbing in the thin layer next to the skin), how hot
// the stopped air gets (T0 = T (1 + 0.2 M^2) at 25 km), what very hot air does (vibration, oxygen and nitrogen breaking
// apart, ionisation and plasma), where the heat lands on a vehicle, and why time matters. Textbook physics only;
// thresholds after Anderson, Hypersonic and High-Temperature Gas Dynamics. Generic vehicles drawn in code.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider } from '/assets/hyp_vehicles.js';

const DUR = 121;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Where heat comes from', t: 9 }, { name: 'How hot?', t: 36 }, { name: 'Hot air changes', t: 63 },
  { name: 'Plasma', t: 85 }, { name: 'Where the heat goes', t: 98.5 }, { name: 'Time matters', t: 112 },
];
const CUES = [
  [0, 4.5, 'Topic 3 is about the biggest challenge of hypersonic flight: heat.'],
  [4.5, 9, 'Near the top of the speed range, the air around a vehicle can get hotter than the surface of the Sun.'],
  [9, 13.5, 'Most of this heat does not come from rubbing against the air, as many people think.'],
  [13.5, 18, 'It comes from squeezing the air. Pump up a bicycle tyre, and the pump gets warm.'],
  [18, 22.5, 'Squeeze any gas quickly, and its temperature rises.'],
  [22.5, 27, 'At the nose, the oncoming air is squeezed and brought almost to a stop.'],
  [27, 31.5, 'Its energy of motion turns into heat, right in front of the vehicle.'],
  [31.5, 36, 'Rubbing in the thin layer of air next to the skin then adds more heat along the sides.'],
  [36, 40.5, 'Engineers estimate the heat with the temperature of the stopped air, called the stagnation temperature.'],
  [40.5, 45, 'High up, where the air is about minus 50 degrees Celsius, Mach 2 gives about 125 degrees.'],
  [45, 49.5, 'Mach 5 gives about 1,050 degrees, as hot as molten lava.'],
  [49.5, 54, 'Mach 10 gives over 4,000 degrees, far hotter than melting steel.'],
  [54, 58.5, 'The temperature rise grows with the square of the speed. Double the speed, and it rises about four times.'],
  [58.5, 63, 'The rate at which heat flows into the nose grows even faster, about eight times.'],
  [63, 67, 'Air this hot starts to change. Air is mostly nitrogen and oxygen molecules.'],
  [67, 71.5, 'Above about 500 degrees, the molecules start to vibrate strongly.'],
  [71.5, 76, 'Above about 1,700 degrees, oxygen molecules start to break apart into single atoms.'],
  [76, 80.5, 'Above about 3,700 degrees, nitrogen molecules start to break apart too.'],
  [80.5, 85, 'And near 9,000 degrees, electrons are knocked off the atoms, and the air glows.'],
  [85, 89.5, 'This glowing, electrically charged gas is called a plasma.'],
  [89.5, 94, 'Spacecraft returning from orbit fly inside a sheath of it for several minutes.'],
  [94, 98.5, 'Breaking molecules apart soaks up energy, so real air runs cooler than the simple estimate. But it is no longer ordinary air.'],
  [98.5, 103, 'A thermal view shows where the heat lands on our research glider.'],
  [103, 107.5, 'The nose and the front edges of the wings get the hottest. The sharper the edge, the hotter it gets.'],
  [107.5, 112, 'Further back, the skin is cooler, but still very hot.'],
  [112, 116.5, 'Time matters too. The longer a vehicle flies this fast, the deeper the heat soaks in.'],
  [116.5, 121.1, 'Topic 4 looks at how vehicles survive the heat. First, try the heat calculator below.'],
];
const TITLES = [
  [0, 4.5, 'The heat problem', 'GW 103 \u00b7 Topic 3'],
  [9, 11.4, '1 \u00b7 Where does the heat come from?', ''], [36, 38.4, '2 \u00b7 How hot does it get?', ''], [63, 65.4, '3 \u00b7 Very hot air changes', ''],
  [85, 87.4, '4 \u00b7 Plasma', ''], [98.5, 100.9, '5 \u00b7 Where the heat lands', ''], [112, 114.4, '6 \u00b7 Time matters', ''],
];
const LABELS = [
  { text: 'Glowing hot nose', dy: 56, show: [[5, 8.8]] },
  { text: 'The piston squeezes the air', dy: 64, show: [[14.2, 22.3]] },
  { text: 'The air almost stops here', dy: 58, show: [[23, 31.3]] },
  { text: 'Thin layer next to the skin', dy: -52, show: [[31.8, 35.9]] },
  { text: 'Oxygen molecule', dy: 40, show: [[63.5, 71.3]] },
  { text: 'Nitrogen molecule', dy: 40, show: [[63.5, 71.3]] },
  { text: 'Plasma sheath', dy: 66, show: [[85.6, 93.8]] },
  { text: 'Hottest: the nose', dy: 52, show: [[103.2, 111.8]] },
  { text: 'Very hot: the leading edges', dy: -52, show: [[103.8, 111.8]] },
];
const T25 = 221.65;                                          // air temperature at 25 km (standard atmosphere), kelvin
const MK = [[36, 2], [45, 2], [46.2, 5], [49.5, 5], [50.7, 10], [200, 10]];
const machAt = (t) => { for (let i = 1; i < MK.length; i++) if (t < MK[i][0]) { const [a, ma] = MK[i - 1], [b, mb] = MK[i]; return ma + (mb - ma) * smooth(a, b, t); } return 10; };
// heat stops for the molecule scene (degrees C) and the thermal palette
const TEMP = [[63, 20], [67, 20], [68.5, 550], [71.5, 550], [73, 1750], [76, 1750], [77.5, 3750], [80.5, 3750], [82, 9000], [200, 9000]];
const tempAt = (t) => { for (let i = 1; i < TEMP.length; i++) if (t < TEMP[i][0]) { const [a, ta] = TEMP[i - 1], [b, tb] = TEMP[i]; return ta + (tb - ta) * smooth(a, b, t); } return 9000; };
const PAL = [[0, 0x1a0a2e], [0.25, 0x5b1a7a], [0.5, 0xc2304a], [0.75, 0xf08a24], [1, 0xfff6c8]].map(([k, c]) => [k, new THREE.Color(c)]);
const thermal = (h, out) => { h = Math.min(1, Math.max(0, h)); for (let i = 1; i < PAL.length; i++) if (h <= PAL[i][0]) return out.copy(PAL[i - 1][1]).lerp(PAL[i][1], (h - PAL[i - 1][0]) / (PAL[i][0] - PAL[i - 1][0])); return out.copy(PAL[4][1]); };
const KEYS = [
  [0, [10, 3, 11], [0.6, -0.3, 0]], [4.5, [7, 1.4, 7], [1.4, 0, 0]], [8.9, [6, 1.0, 5.6], [1.6, 0, 0]],
  [9, [0, 2, 15], [0, 0, 0]], [22.4, [0, 2, 14], [0, 0, 0]],
  [22.5, [7, 2.2, 7], [2.5, 0, 0]], [31.4, [6.4, 1.4, 4.2], [2.6, 0, 0]], [31.5, [3, 3.4, 8.5], [0, 0, 0]], [35.9, [2, 2.6, 8], [0, 0, 0]],
  [36, [9, 2.8, 10], [0.6, 0.6, 0]], [62.9, [10, 3.2, 11], [0.6, 0.6, 0]],
  [63, [0, 1, 17], [0, 0, 0]], [84.9, [0, 1, 14], [0, 0, 0]],
  [85, [-9, 4, 18], [0, 0, 0]], [94, [-6, 2.5, 14], [0, 0, 0]], [98.4, [-9, 4, 17], [0, 0, 0]],
  [98.5, [3, 6, 9], [0, 0, 0]], [103, [6, 2.5, 6], [1.2, 0, 0]], [107.5, [1, 5.5, 7.5], [-0.5, 0, 0]], [111.9, [-2, 6, 8], [0, 0, 0]],
  [112, [12, 3.5, 12], [0.6, -0.3, 0]], [121, [14, 4.5, 15], [0.6, -0.3, 0]],
];

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '8%', right: 'auto', width: '84%', top: '6%', height: '68%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1;

  const SKY = new THREE.Color(0x0e2244), DARK = new THREE.Color(0x0b1014), cc = new THREE.Color(), tmp = new THREE.Vector3(), off = new THREE.Vector3();
  const COOL = new THREE.Color(0x9cc4ff), WARM = new THREE.Color(1, 0.48, 0.23), WARM2 = new THREE.Color(1, 0.55, 0.2), UP = new THREE.Vector3(0, 1, 0), ax3 = new THREE.Vector3();
  const scene = new THREE.Scene(); scene.background = SKY.clone();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x34485a, 1.2));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(30, 60, 40); scene.add(sun);
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---- the edge of space: the curve of the Earth below, stars above ----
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
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starP, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false }));
  sky.add(stars);

  // ---- the research glider, and its thermal-camera twin ----
  const gl = buildGlider(THREE); scene.add(gl.group);
  const nosePt = new THREE.PointLight(0xff8a3a, 0, 6, 1.6); nosePt.position.set(3.4, 0.2, 0.4); gl.group.add(nosePt);
  const th = buildGlider(THREE); scene.add(th.group);
  {
    const geo = new THREE.ConeGeometry(1, 6, 4, 40); geo.rotateZ(-Math.PI / 2); geo.scale(1, 0.34, 1.3);
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), half = 1.3 * (3 - x) / 6 + 1e-3, edge = Math.abs(p.getZ(i)) / half;
      const h = Math.max(0.3 + 0.12 * (x + 3) / 6, Math.exp(-(3 - x) / 0.7), edge > 0.9 ? 0.55 + 0.25 * (x + 3) / 6 : 0);
      thermal(h, cc); c.set([cc.r, cc.g, cc.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const bodyM = new THREE.MeshBasicMaterial({ vertexColors: true }), restM = new THREE.MeshBasicMaterial({ color: thermal(0.33, new THREE.Color()) }), noseM = new THREE.MeshBasicMaterial({ color: thermal(1, new THREE.Color()) });
    th.group.children.forEach((m, i) => { if (i === 0) { m.geometry = geo; m.material = bodyM; } else if (i === 1) m.material = noseM; else m.material = restM; });
  }

  // ---- the bicycle-pump demo: a glass tube, a piston and the air inside ----
  const pump = new THREE.Group(); scene.add(pump);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 12, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  tube.rotation.z = Math.PI / 2; pump.add(tube);
  const capM = new THREE.MeshStandardMaterial({ color: 0x5d6c76, roughness: 0.5 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.4, 40), capM); cap.rotation.z = Math.PI / 2; cap.position.x = 6.2; pump.add(cap);
  const piston = new THREE.Group(); pump.add(piston);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.5, 40), new THREE.MeshStandardMaterial({ color: 0xe3b34a, roughness: 0.45 })); head.rotation.z = Math.PI / 2; piston.add(head);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 10, 16), capM); rod.rotation.z = Math.PI / 2; rod.position.x = -5.2; piston.add(rod);
  const NG = 60, gasM = new THREE.MeshBasicMaterial({ color: 0xffffff }), gas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 10, 8), gasM, NG); pump.add(gas);
  const gasB = Array.from({ length: NG }, () => [rnd(), rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 6, 0.6 + rnd()]);
  for (let i = 0; i < NG; i++) gas.setColorAt(i, cc.set(0x9cc4ff));

  // ---- air streaming into the glider's nose: slowing, stopping and heating ----
  const NS = 120, flowM = new THREE.MeshBasicMaterial({ color: 0xffffff }), flow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), flowM, NS); scene.add(flow);
  const flowB = Array.from({ length: NS }, (_, i) => [(i % 12) / 12 * Math.PI * 2 + rnd() * 0.3, 0.12 + 0.55 * rnd(), rnd()]);
  for (let i = 0; i < NS; i++) flow.setColorAt(i, cc.set(0x9cc4ff));

  // ---- molecules: oxygen (red) and nitrogen (blue) pairs in a box ----
  const mol = new THREE.Group(); scene.add(mol);
  mol.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(22, 11, 8)), new THREE.LineBasicMaterial({ color: 0x34434b })));
  const NM = 22, atomG = new THREE.SphereGeometry(0.42, 18, 12), mols = [];
  for (let i = 0; i < NM; i++) {
    const ox = i < 6, m = new THREE.MeshStandardMaterial({ color: ox ? 0xf06050 : 0x78aaff, roughness: 0.4, emissive: ox ? 0xf06050 : 0x78aaff, emissiveIntensity: 0 });
    const a = new THREE.Mesh(atomG, m), b = new THREE.Mesh(atomG, m), bond = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 8), new THREE.MeshBasicMaterial({ color: 0xd9e2d6, transparent: true }));
    mol.add(a, b, bond);
    mols.push({ ox, a, b, bond, m, c: [(rnd() - 0.5) * 18, (rnd() - 0.5) * 8, (rnd() - 0.5) * 5], ph: rnd() * 6, w: 0.3 + rnd() * 0.4, sp: rnd() * 6 });
  }
  const NE = 80, elecM = new THREE.MeshBasicMaterial({ color: 0xc8b6ff }), elec = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), elecM, NE); mol.add(elec);
  const elecB = Array.from({ length: NE }, () => [Math.floor(rnd() * NM), rnd() < 0.5 ? 'a' : 'b', rnd() * Math.PI * 2, rnd() * 2 - 1, rnd()]);
  const molGlow = new THREE.PointLight(0xb47cff, 0, 30, 1.2); molGlow.position.set(0, 2, 6); mol.add(molGlow);

  // ---- a generic capsule coming home, inside its plasma sheath ----
  const capG = new THREE.Group(); scene.add(capG);
  const capsule = new THREE.Group(); capG.add(capsule);
  const pr = [new THREE.Vector2(0, 0)]; for (let i = 1; i <= 10; i++) { const a = i / 10 * 0.62; pr.push(new THREE.Vector2(2.6 * Math.sin(a), 2.6 * (1 - Math.cos(a)))); }
  pr.push(new THREE.Vector2(1.66, 0.62), new THREE.Vector2(0.75, 2.4), new THREE.Vector2(0.55, 2.6), new THREE.Vector2(0, 2.65));
  const shellM = new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.6, flatShading: true });
  capsule.add(new THREE.Mesh(new THREE.LatheGeometry(pr, 28), shellM));
  const shieldM = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.7, emissive: 0xff7a2a, emissiveIntensity: 0 });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.6, 28, 8, 0, Math.PI * 2, Math.PI - 0.64, 0.64), shieldM); shield.position.y = 2.6 - 0.02; capsule.add(shield);
  const sheathM = [0, 1, 2].map((k) => new THREE.MeshBasicMaterial({ color: [0xffb070, 0xff7ab0, 0xc08aff][k], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const sheath = sheathM.map((m, k) => { const s = new THREE.Mesh(new THREE.SphereGeometry(2.4 + k * 0.6, 32, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), m); s.position.y = 2.0 + k * 0.1; s.scale.set(1, 0.55 + k * 0.25, 1); capsule.add(s); return s; });
  const NT = 70, trailM = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
  const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 8, 6), trailM, NT); capG.add(trail);
  const capPt = new THREE.PointLight(0xff9a50, 0, 20, 1.4); capG.add(capPt);
  const VEL = new THREE.Vector3(1, -0.32, 0).normalize();
  capsule.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), VEL);

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000), dm = new THREE.Object3D();
  const hide = (im, n) => { for (let i = 0; i < n; i++) { dm.position.set(0, -999, 0); dm.scale.setScalar(0); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); } im.instanceMatrix.needsUpdate = true; };

  function cardBase(title) {
    const w = CW, h = CH;
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.92)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.font = `800 ${Math.round(h * 0.07)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText(title, w / 2, h * 0.1);
  }
  const F = (k, wgt = 700) => `${wgt} ${Math.round(CH * k)}px Jost, sans-serif`;
  function drawTemp(t) {
    const w = CW, h = CH, M = machAt(t), T0c = T25 * (1 + 0.2 * M * M) - 273.15;
    cardBase('HOW HOT IS THE STOPPED AIR?');
    gc.textAlign = 'left'; gc.fillStyle = '#fff'; gc.font = F(0.1, 800); gc.fillText(`Mach ${M.toFixed(1).replace('.0', '')}`, w * 0.05, h * 0.28);
    gc.fillStyle = '#cbbd92'; gc.font = F(0.05, 600); gc.fillText('At 25 km the air is about \u221250 \u00b0C', w * 0.05, h * 0.42);
    gc.fillStyle = '#d9e2d6'; gc.font = F(0.06, 700); gc.fillText('T\u2080 = T \u00d7 (1 + 0.2 M\u00b2)', w * 0.05, h * 0.54);
    gc.fillStyle = '#e3b34a'; gc.font = F(0.12, 800); gc.fillText(`${Math.round(T0c / 5) * 5 > 1000 ? Math.round(T0c / 10) * 10 : Math.round(T0c / 5) * 5}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' \u00b0C', w * 0.05, h * 0.72);
    // thermometer bar with everyday marks
    const x0 = w * 0.5, x1 = w * 0.95, y = h * 0.62, bh = h * 0.08, TM = 6000, X = (c) => x0 + Math.min(1, c / TM) * (x1 - x0);
    const g = gc.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#5b1a7a'); g.addColorStop(0.3, '#c2304a'); g.addColorStop(0.6, '#f08a24'); g.addColorStop(1, '#fff6c8');
    gc.fillStyle = '#1b252c'; gc.fillRect(x0, y, x1 - x0, bh);
    gc.fillStyle = g; gc.fillRect(x0, y, X(T0c) - x0, bh);
    gc.textAlign = 'center'; gc.font = F(0.038, 600);
    [[250, 'Oven'], [1100, 'Lava'], [1500, 'Steel melts'], [3400, 'Tungsten melts'], [5500, "Sun's surface"]].forEach(([c, l], i) => {
      const xx = X(c), up = i % 2 === 0; gc.fillStyle = T0c >= c ? '#e3b34a' : '#8e9c93';
      gc.fillRect(xx - 1, up ? y - h * 0.05 : y + bh, 2, h * 0.05); gc.fillText(l, xx, up ? y - h * 0.08 : y + bh + h * 0.08);
    });
    gc.fillStyle = '#8e9c93'; gc.font = F(0.036, 500); gc.fillText('0 \u00b0C', x0, y + bh + h * 0.17); gc.fillText('6,000 \u00b0C', x1, y + bh + h * 0.17);
    // double the speed
    const k = smooth(54.2, 55.2, t);
    if (k > 0.01) {
      gc.globalAlpha = k; gc.fillStyle = 'rgba(13,18,22,.97)'; gc.fillRect(w * 0.03, h * 0.18, w * 0.94, h * 0.76); gc.textAlign = 'left';
      gc.fillStyle = '#d9e2d6'; gc.font = F(0.065, 800); gc.fillText('Double the speed, and\u2026', w * 0.07, h * 0.3);
      const bx = w * 0.36, bw = w * 0.42 / 8, rows = [['Temperature rise', 4, '#f08a24', 54.6], ['Heating rate', 8, '#f06050', 58.6]];
      rows.forEach(([l, n, c, t0], i) => {
        const yy = h * (0.5 + i * 0.22), kk = smooth(t0, t0 + 1.2, t);
        gc.fillStyle = '#cbbd92'; gc.font = F(0.055, 700); gc.fillText(l, w * 0.07, yy);
        gc.fillStyle = '#1b252c'; gc.fillRect(bx, yy - h * 0.05, bw, h * 0.1); gc.fillStyle = '#78aaff'; gc.fillRect(bx, yy - h * 0.05, bw * 1, h * 0.1);
        gc.fillStyle = c; gc.fillRect(bx, yy - h * 0.05, bw * (1 + (n - 1) * kk), h * 0.1);
        gc.fillStyle = '#fff'; gc.font = F(0.06, 800); gc.fillText(kk > 0.02 ? `about ${n}\u00d7` : '', bx + bw * (1 + (n - 1) * kk) + w * 0.015, yy);
      });
      gc.globalAlpha = 1;
    }
  }

  function render(t) {
    const S = t < 9 ? 'fly' : t < 22.5 ? 'pump' : t < 36 ? 'nose' : t < 63 ? 'fly' : t < 85 ? 'mol' : t < 98.5 ? 'cap' : t < 112 ? 'therm' : 'fly';
    sky.visible = S === 'fly' || S === 'cap'; scene.background.copy(sky.visible ? SKY : DARK);
    gl.group.visible = S === 'fly' || S === 'nose'; th.group.visible = S === 'therm'; pump.visible = S === 'pump'; mol.visible = S === 'mol'; capG.visible = S === 'cap'; flow.visible = S === 'nose';
    let tagTxt = '';
    // the glider and its glowing nose
    gl.group.position.set(0, Math.sin(t * 1.1) * 0.12, 0); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
    const glowK = S === 'nose' ? smooth(25, 30, t) : t < 9 ? smooth(2, 7, t) : 1;
    gl.mat.nose.emissiveIntensity = 1.8 * glowK * (0.9 + 0.1 * Math.sin(t * 9)); nosePt.intensity = 3 * glowK;
    earth.rotation.z = t * 0.0006;

    if (S === 'pump') {
      const k = smooth(14, 21, t), px = -4.8 + 7.2 * k, L = 6 - px, heat = smooth(15, 21.5, t);
      piston.position.x = px; tagTxt = `Squeezed to ${Math.round(L / 10.8 * 100)}% of the space \u00b7 the air warms up`;
      if (t < 14) tagTxt = 'A sealed tube of air';
      for (let i = 0; i < NG; i++) {
        const [u, a, b, ph, s] = gasB[i], sp = s * (1 + 1.6 * heat), r = 1.6 * Math.sqrt(Math.abs(a));
        const fx = (Math.sin(t * sp * 1.3 + ph) + 1) / 2 * 0.9 + 0.05, x = px + 0.4 + (u * 0.4 + fx * 0.6) * (L - 0.6);
        dm.position.set(x, r * Math.sin(t * sp + ph * 3) * Math.sign(a || 1), r * Math.cos(t * sp * 0.9 + ph * 2) * (b > 0 ? 1 : -1) * 0.9); dm.scale.setScalar(1); dm.updateMatrix();
        gas.setMatrixAt(i, dm.matrix); gas.setColorAt(i, cc.copy(COOL).lerp(WARM, heat * (0.7 + 0.3 * u)));
      }
      gas.instanceMatrix.needsUpdate = true; gas.instanceColor.needsUpdate = true;
    }
    if (S === 'nose') {
      tagTxt = t < 31.5 ? 'Close-up of the nose \u00b7 Mach 8' : 'Along the sides';
      for (let i = 0; i < NS; i++) {
        const [ang, r0, ph] = flowB[i], s = ((t * 0.32 + ph) % 1 + 1) % 1;
        let x, rr, heat;
        if (s < 0.65) { const u = s / 0.65; x = 3.05 + 14 * Math.pow(1 - u, 2.2); rr = r0 * (0.35 + 0.65 * Math.pow(1 - u, 0.6)); heat = Math.pow(u, 3); }
        else { const u = (s - 0.65) / 0.35; x = 3.05 - 6.4 * u; rr = r0 * 0.35 + 0.3 + u * 1.0; heat = 1 - 0.55 * u; }
        dm.position.set(x, Math.sin(ang) * rr * 0.6 + gl.group.position.y, Math.cos(ang) * rr * 1.3); dm.scale.setScalar(1); dm.updateMatrix();
        flow.setMatrixAt(i, dm.matrix); flow.setColorAt(i, cc.copy(COOL).lerp(WARM2, heat));
      }
      flow.instanceMatrix.needsUpdate = true; flow.instanceColor.needsUpdate = true;
    }
    if (S === 'mol') {
      const T = tempAt(t), vib = smooth(300, 600, T), oxB = smooth(1500, 1800, T), niB = smooth(3400, 3800, T), ion = smooth(7500, 9000, T);
      tagTxt = `Air temperature about ${(Math.round(T / 50) * 50).toLocaleString()} \u00b0C`;
      const jig = 0.6 + 1.6 * smooth(20, 9000, T);
      mols.forEach((o, i) => {
        const c = tmp.set(o.c[0] + Math.sin(t * o.w * jig + o.ph) * 1.2, o.c[1] + Math.cos(t * o.w * 0.8 * jig + o.ph * 2) * 0.8, o.c[2] + Math.sin(t * o.w * 0.6 + o.ph) * 0.6);
        const br = o.ox ? oxB : niB, d = 0.62 + vib * 0.16 * Math.sin(t * 22 + i) + br * (2.2 + Math.sin(i) * 0.8);
        const ax = Math.cos(t * 0.4 * o.w + o.sp), ay = Math.sin(t * 0.3 + o.sp) * 0.6, az = Math.sin(t * 0.4 * o.w + o.sp);
        const n = Math.hypot(ax, ay, az);
        o.a.position.set(c.x + ax / n * d / 2, c.y + ay / n * d / 2, c.z + az / n * d / 2); o.b.position.set(c.x - ax / n * d / 2, c.y - ay / n * d / 2, c.z - az / n * d / 2);
        o.bond.position.copy(c); o.bond.scale.set(1, d, 1); o.bond.quaternion.setFromUnitVectors(UP, ax3.set(ax / n, ay / n, az / n));
        o.bond.material.opacity = 1 - smooth(0.2, 0.6, br); o.bond.visible = br < 0.6;
        o.m.emissiveIntensity = 0.15 * vib + 1.4 * ion;
      });
      molGlow.intensity = 30 * ion; scene.background.copy(DARK).lerp(cc.set(0x2a1840), ion);
      for (let i = 0; i < NE; i++) {
        const [mi, which, a, z, ph] = elecB[i], s = ((t * 0.7 + ph) % 1 + 1) % 1, at = mols[mi][which].position, r = 0.5 + s * 3;
        if (ion < 0.05) { dm.position.set(0, -999, 0); dm.scale.setScalar(0); }
        else { dm.position.set(at.x + Math.cos(a) * r * Math.sqrt(1 - z * z), at.y + z * r, at.z + Math.sin(a) * r * Math.sqrt(1 - z * z)); dm.scale.setScalar(ion * (1 - s)); }
        dm.updateMatrix(); elec.setMatrixAt(i, dm.matrix);
      }
      elec.instanceMatrix.needsUpdate = true;
    }
    if (S === 'cap') {
      const pos = tmp.copy(VEL).multiplyScalar((t - 91) * 1.2); capsule.position.copy(pos);
      const fl = 0.85 + 0.15 * Math.sin(t * 13);
      sheathM.forEach((m, k) => { m.opacity = [0.4, 0.2, 0.1][k] * fl * smooth(85, 86.5, t); });
      sheath.forEach((s, k) => { s.rotation.y = t * (0.6 + k * 0.4); });
      shieldM.emissiveIntensity = 1.8; capPt.intensity = 25; capPt.position.copy(pos).addScaledVector(VEL, 3);
      for (let i = 0; i < NT; i++) {
        const s = ((t * 1.6 + i / NT) % 1), j = i * 2.399;
        dm.position.copy(pos).addScaledVector(VEL, -2 - s * 22).add(off.set(0, Math.sin(j) * (0.6 + s * 2.4), Math.cos(j) * (0.6 + s * 2.4)));
        dm.scale.setScalar((1 - s) * 0.7 + 0.12); dm.updateMatrix(); trail.setMatrixAt(i, dm.matrix);
      }
      trail.instanceMatrix.needsUpdate = true;
      tagTxt = 'A generic capsule returning from orbit \u00b7 about Mach 25';
    }
    if (S === 'therm') tagTxt = 'Thermal view \u00b7 illustrative';
    if (S === 'fly' && t >= 112) tagTxt = 'Long flights: heat soaks deeper into the structure';

    const [cp, lk] = keyAt(KEYS, t);
    if (S === 'cap') { const p = capsule.position; cam.position.set(p.x + cp[0], p.y + cp[1], p.z + cp[2]); cam.lookAt(p.x + lk[0], p.y + lk[1], p.z + lk[2]); }
    else { cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(lk[0], lk[1], lk[2]); }
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const co = fade(t, 38.5, 63, 0.6);
    card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (co > 0.01) drawTemp(t);
  }
  hide(gas, NG); hide(flow, NS); hide(elec, NE); hide(trail, NT);
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(3.1, gl.group.position.y + 0.1, 0);
      if (i === 1) return out.set(piston.position.x, 2, 0);
      if (i === 2) return out.set(3.3, gl.group.position.y, 0);
      if (i === 3) return out.set(0.4, gl.group.position.y - 0.25, 0.75);
      if (i === 4) return out.copy(mols[0].a.position);
      if (i === 5) return out.copy(mols[8].a.position);
      if (i === 6) return out.copy(capsule.position).addScaledVector(VEL, 1.6);
      if (i === 7) return out.set(3, 0, 0);
      return out.set(0, 0, 0.66);
    },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-heat"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
