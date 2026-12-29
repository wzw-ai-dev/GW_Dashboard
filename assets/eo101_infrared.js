// GW 101 · Topic 5 "Infrared imaging": a 3D clip with captions and a voice-over, made for desktop screens.
// Another class of EO seeker: a thermal camera. What it senses, how a heat picture is made, what changes inside the seeker,
// and its strengths and limits. General thermal-imaging physics only; the scene is a coastline under watch, by day and night.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';

const DUR = 96;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'What it sees', t: 8 }, { name: 'Heat picture', t: 23 }, { name: 'Inside', t: 42 },
  { name: 'Strengths', t: 58 }, { name: 'Limits', t: 69 }, { name: 'Summary', t: 88 },
];
const CUES = [
  [0, 4, 'Topic 5 looks at another class of EO seeker: infrared imaging.'],
  [4, 8, 'Instead of reflected light, it senses the heat that objects give off themselves.'],
  [8, 13, 'Everything warmer than absolute zero gives off infrared energy. The warmer it is, the more it gives off.'],
  [13, 17, 'Infrared waves are longer than visible light, so our eyes cannot see them.'],
  [17, 23, 'Seekers mostly use two bands that air lets through: mid-wave, about 3 to 5 micrometres, and long-wave, about 8 to 12.'],
  [23, 27, 'As night falls, a normal camera sees almost nothing.'],
  [27, 31, 'The infrared seeker still sees the scene, built from differences in temperature.'],
  [31, 35, 'In white-hot mode, warm things look bright: engines, windows, and roads that held the day\u2019s heat.'],
  [35, 38.5, 'The same picture can be shown black-hot, where warm things look dark.'],
  [38.5, 42, 'Shiny metal can look cold, because it reflects the cool sky instead of giving off its own heat.'],
  [42, 46.5, 'Inside, an infrared seeker has the same layout, but some parts must change.'],
  [46.5, 50.5, 'Ordinary glass blocks long-wave infrared, so the dome is made of materials like germanium instead.'],
  [50.5, 54.5, 'Many detectors are cooled to very low temperatures, so the seeker\u2019s own heat does not swamp the picture.'],
  [54.5, 58, 'Simpler uncooled detectors exist too: smaller and cheaper, but less sensitive.'],
  [58, 62, 'Strength 1: it works by day and by night, with no light needed.'],
  [62, 66, 'Strength 2: it sees through haze and light smoke better than a visible camera.'],
  [66, 69, 'Strength 3: like the visible seeker, it is passive. It sends nothing out.'],
  [69, 73.5, 'Limit 1: longer waves mean less detail, and the detectors have fewer pixels.'],
  [73.5, 78, 'Limit 2: at dawn and dusk, objects and their background can reach the same temperature.'],
  [78, 81, 'The contrast fades. This is called thermal crossover.'],
  [81, 85, 'Limit 3: rain, fog and very humid air absorb infrared and dull the picture.'],
  [85, 88, 'And cooled detectors add cost, size and start-up time.'],
  [88, 92, 'Visible seekers give the sharpest pictures by day. Infrared seekers see heat, day or night.'],
  [92, 96.1, 'Many surveillance cameras carry both, to get the best of each.'],
];
const TITLES = [
  [0, 4, 'Infrared imaging', 'GW 101 \u00b7 Topic 5'],
  [8, 10.4, '1 \u00b7 What it sees', ''], [23, 25.4, '2 \u00b7 A picture made of heat', ''], [42, 44.4, '3 \u00b7 Inside an infrared seeker', ''],
  [58, 60.4, '4 \u00b7 Strengths', ''], [69, 71.4, '5 \u00b7 Limits', ''], [88, 90.4, 'Summary', ''],
];
const LABELS = [
  { text: 'Infrared seeker', dy: 60, show: [[4.2, 7.8], [90.2, 95.6, -60]] },
  { text: 'Dome: germanium, not glass', dy: 64, show: [[46.9, 50.4]] },
  { text: 'Cooler keeps the detector very cold', dy: -60, show: [[50.9, 54.4]] },
  { text: 'Detector', dy: 60, show: [[54.8, 57.8]] },
];
const LOCAL = [[4.75, 0.1, 0], [4.86, 0.22, 0], [4.25, -0.08, 0.06], [4.36, 0.12, 0]];   // label anchors, in the missile's frame
// camera keys, relative to the missile (nose toward +x, coast toward -z)
const KEYS = [
  [0, [10, 2.4, 9], [0.5, -0.6, 0]], [4, [8, 1.4, 5.5], [2.5, 0, 0]],
  [8, [-6, 5, 13], [10, -6, -6]], [22, [-6, 5, 13], [10, -6, -6]],
  [24.5, [-8, 6, 12], [12, -10, -8]], [41.5, [-9, 6, 12.5], [12, -10, -8]],
  [44, [6.4, 1.0, 3.2], [4.4, 0, 0]], [50, [5.9, 0.9, 2.6], [4.3, 0, 0]], [57.5, [5.6, 0.85, 2.5], [4.3, 0, 0]],
  [60, [-8, 6, 12], [12, -10, -8]], [87, [-9, 6, 12.5], [12, -10, -8]],
  [89.5, [10, 2.4, 9], [1, -0.4, 0]], [96, [11, 3, 10], [1, -0.4, 0]],
];
const SPEED = 3, ALT = 26, MZ = 12, X_START = -20;
const BOAT = new THREE.Vector3(140, 0.6, 2);          // the boat the seeker looks at closely
const SUN_DIR = new THREE.Vector3(30, 60, 40).normalize();

function setup({ renderer, stage }) {
  // seeker-view window: a second small 3D view, drawn either as a normal picture or as a heat picture
  const pipBox = document.createElement('div'); pipBox.className = 'cl-pip';
  const pipCanvas = document.createElement('canvas'), pipTag = document.createElement('span');
  pipBox.append(pipCanvas, pipTag); stage.appendChild(pipBox);
  const pipR = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
  pipR.outputColorSpace = THREE.SRGBColorSpace; pipR.toneMapping = THREE.ACESFilmicToneMapping; pipR.toneMappingExposure = 1.05;
  const spec = document.createElement('canvas'); spec.className = 'cl-spec'; stage.appendChild(spec);
  const gs = spec.getContext('2d');
  let SW = 1, SH = 1, PW = 0, PH = 0, PR = 0;

  // ---- world: the same low-poly coastline as Topic 4 ----
  const SKY = new THREE.Color(0x8fc0ee), FOGC = new THREE.Color(0xa9cdee), NIGHT = new THREE.Color(0x0a1322), HAZE = new THREE.Color(0xc9d0d4), DAWN = new THREE.Color(0xe8b48a), RAIN = new THREE.Color(0x6b7782);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.copy(SUN_DIR).multiplyScalar(80); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const moon = new THREE.DirectionalLight(0x9db8e8, 0); moon.position.set(-20, 50, 60); scene.add(moon);
  const inspect = new THREE.PointLight(0xfff1d6, 0, 6, 1.5); scene.add(inspect);
  // every material gets a temperature for the heat picture: [at night, by day]; "src" = makes its own heat
  const heat = [];
  const H = (m, night, day = night, src = false) => { heat.push({ m, night, day, src }); return m; };
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const X0 = -80, XL = 460, XC = X0 + XL / 2, XW = XL + 400;
  const seaG = new THREE.PlaneGeometry(XW, 320, 120, 40); const sp = seaG.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, rnd() * 0.7); seaG.computeVertexNormals();
  const sea = new THREE.Mesh(seaG, H(L(0x2f78a8), 0.32, 0.26)); sea.rotation.x = -Math.PI / 2; sea.position.set(XC, 0, 120); scene.add(sea);
  const land = new THREE.Mesh(new THREE.BoxGeometry(XW, 2, 260), H(L(0x6fa05a), 0.16, 0.34)); land.position.set(XC, 0, -152); scene.add(land);
  const beach = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.4, 10), H(L(0xe4d3a0), 0.22, 0.5)); beach.position.set(XC, 0, -20); scene.add(beach);
  const road = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.1, 2.2), H(L(0x6b6f72), 0.58, 0.72)); road.position.set(XC, 0.5, -34); scene.add(road);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function inst(geo, material, n, place) {
    const m = new THREE.InstancedMesh(geo, material, n);
    for (let i = 0; i < n; i++) { dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); const c = place(i, dummy); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (c != null) m.setColorAt(i, col.set(c)); }
    scene.add(m); return m;
  }
  inst(new THREE.CylinderGeometry(1, 1, 1, 7), H(L(0xffffff), 0.2, 0.42), 70, (i, d) => {
    const sand = i % 2 === 0; d.position.set(X0 + rnd() * XL, 0.2, sand ? -14 - rnd() * 3 : -26 + rnd() * 3); d.scale.set(4 + rnd() * 7, 1, 3 + rnd() * 4); d.rotation.y = rnd() * 3; return sand ? 0xe4d3a0 : 0x6fa05a;
  });
  inst(new THREE.IcosahedronGeometry(1, 0), H(L(0xffffff), 0.14, 0.3), 90, (i, d) => {
    d.position.set(X0 + rnd() * XL, 0, -55 - rnd() * 140); d.scale.set(10 + rnd() * 16, 3 + rnd() * 6, 9 + rnd() * 14); d.rotation.y = rnd() * 3;
    return [0x5d9150, 0x7aa862, 0x4f7f46, 0x8aa86a][i % 4];
  });
  inst(new THREE.ConeGeometry(1, 3, 6), H(L(0xffffff), 0.24, 0.28), 420, (i, d) => {
    d.position.set(X0 + rnd() * XL, 1.4, -38 - rnd() * 60); const k = 0.8 + rnd() * 0.9; d.scale.set(k, k, k); return [0x2f6b3a, 0x3d7d44, 0x285c33][i % 3];
  });
  const houses = [];
  for (let c = 0; c < 9; c++) { const cx = X0 + 30 + c * 52 + rnd() * 16; for (let k = 0; k < 8; k++) houses.push([cx + (rnd() - 0.5) * 24, -28 - rnd() * 5 - (k % 2) * 8]); }
  inst(new THREE.BoxGeometry(2.6, 1.8, 2.2), H(L(0xffffff), 0.52, 0.5, true), houses.length, (i, d) => { d.position.set(houses[i][0], 1.4, houses[i][1]); return [0xf4efe3, 0xe8d8b8, 0xdfe6ea][i % 3]; });
  inst(new THREE.ConeGeometry(2.1, 1.3, 4), H(L(0xffffff), 0.4, 0.6), houses.length, (i, d) => { d.position.set(houses[i][0], 2.95, houses[i][1]); d.rotation.y = Math.PI / 4; return [0xb5523b, 0x8a4a3a, 0x5d6b78][i % 3]; });
  const winMat = H(new THREE.MeshBasicMaterial({ color: 0x3a4652 }), 0.92, 0.6, true), WIN_DAY = new THREE.Color(0x3a4652), WIN_NIGHT = new THREE.Color(0xffd36a);
  inst(new THREE.BoxGeometry(0.55, 0.5, 0.08), winMat, houses.length * 2, (i, d) => { const h = houses[i >> 1]; d.position.set(h[0] + (i % 2 ? 0.6 : -0.6), 1.5, h[1] + 1.12); return null; });
  const streetMat = H(new THREE.MeshBasicMaterial({ color: 0x55606a }), 0.75, 0.5, true);
  inst(new THREE.SphereGeometry(0.35, 6, 4), streetMat, 60, (i, d) => { d.position.set(X0 + 20 + i * 7.4, 1.6, -32.6); return null; });
  const boats = []; for (let i = 0; i < 34; i++) boats.push([X0 + rnd() * XL, 8 + rnd() * 70, rnd() * 3]);
  inst(new THREE.BoxGeometry(3.4, 0.8, 1.3), H(L(0xffffff), 0.4, 0.45), boats.length, (i, d) => { d.position.set(boats[i][0], 0.5, boats[i][1]); d.rotation.y = boats[i][2]; return i % 3 ? 0xf4efe3 : 0xc0392b; });
  inst(new THREE.BoxGeometry(1.2, 0.8, 0.9), H(L(0xdfe6ea), 0.62, 0.55, true), boats.length, (i, d) => { d.position.set(boats[i][0], 1.2, boats[i][1]); d.rotation.y = boats[i][2]; return null; });
  inst(new THREE.BoxGeometry(6, 0.12, 0.9), H(L(0xe8f4fb), 0.42, 0.36), boats.length, (i, d) => { const a = boats[i][2]; d.position.set(boats[i][0] - Math.cos(a) * 4.4, 0.35, boats[i][1] + Math.sin(a) * 4.4); d.rotation.y = a; return null; });
  // the boat the seeker studies: warm engine at the stern, shiny metal cabin roof
  const fb = new THREE.Group(); fb.position.copy(BOAT); fb.rotation.y = 0.5; scene.add(fb);
  const part = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); fb.add(o); return o; };
  part(new THREE.BoxGeometry(3.8, 0.8, 1.5), H(L(0xe8742a), 0.4, 0.48), 0, 0, 0);
  part(new THREE.BoxGeometry(0.4, 0.5, 1.2), H(L(0xe8742a), 0.4, 0.48), 2.05, 0.15, 0);
  part(new THREE.BoxGeometry(1.4, 0.9, 1.1), H(L(0xf4efe3), 0.55, 0.55, true), -0.4, 0.85, 0);
  part(new THREE.BoxGeometry(1.5, 0.12, 1.2), H(L(0xc7d0d6), 0.04, 0.08), -0.4, 1.36, 0);
  part(new THREE.BoxGeometry(0.7, 0.5, 0.8), H(L(0x4a4f55), 1, 1, true), -1.6, 0.55, 0);
  part(new THREE.BoxGeometry(0.08, 2.2, 0.08), H(L(0x5b4a3a), 0.3, 0.4), 0.8, 1.5, 0);
  part(new THREE.BoxGeometry(0.06, 0.45, 0.7), H(L(0xf3d34a), 0.3, 0.4), 0.8, 2.35, 0.36);
  inst(new THREE.BoxGeometry(7, 0.12, 1.1), H(L(0xe8f4fb), 0.5, 0.42), 1, (i, d) => { d.position.set(BOAT.x - Math.cos(0.5) * 5.3, 0.35, BOAT.z + Math.sin(0.5) * 5.3); d.rotation.y = 0.5; return null; });
  const lampMats = [];
  [40, 210, 330].forEach((x) => {
    const lh = new THREE.Group(); lh.position.set(x, 0, -17); scene.add(lh);
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.85 - k * 0.1, 0.95 - k * 0.1, 2, 10), H(L(k % 2 ? 0xc0392b : 0xf4efe3), 0.38, 0.5)); s.position.y = 1 + k * 2; lh.add(s); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 8), H(L(0xffe27a, { emissive: 0xffd35a, emissiveIntensity: 0.6 }), 0.96, 0.7, true)); lamp.position.y = 8.45; lh.add(lamp); lampMats.push(lamp.material);
  });
  const cloudMat = H(L(0xffffff, { emissive: 0xc8d6e4, emissiveIntensity: 0.6 }), 0.07, 0.1), puffs = [];
  for (let c = 0; c < 40; c++) { const cx = X0 + rnd() * (XL + 60), cy = c % 3 === 0 ? 40 + rnd() * 6 : 58 + rnd() * 14, cz = (rnd() - 0.3) * 170, s = 2 + rnd() * 3; for (let k = 0; k < 5; k++) puffs.push([cx + (rnd() - 0.5) * 3.2 * s, cy + rnd() * 0.8 * s, cz + (rnd() - 0.5) * 1.6 * s, s * (0.8 + rnd() * 0.9)]); }
  inst(new THREE.IcosahedronGeometry(1, 0), cloudMat, puffs.length, (i, d) => { const [x, y, z, s] = puffs[i]; d.position.set(x, y, z); d.scale.set(s * 1.3, s, s); return null; });

  // ---- the missile: the infrared version has a dark grey germanium dome ----
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  ms.mat.glass.color.set(0x59636b); ms.mat.glass.opacity = 0.62; ms.mat.glass.metalness = 0.6; ms.mat.glass.roughness = 0.15;
  const pipCam = new THREE.PerspectiveCamera(26, 4 / 3, 0.5, 700);
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 700);
  const mPos = new THREE.Vector3(), nose = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const WATCH = new THREE.Vector3(0.9, -0.9, -1.0).normalize();

  // the heat picture: every surface glows with its temperature; colour and lighting play no part
  const saved = { bg: new THREE.Color(), fog: new THREE.Color(), near: 0, far: 0 };
  function heatOn(dayK, cross, rain, haze) {
    heat.forEach((o) => {
      let h = o.night + (o.day - o.night) * dayK;
      h += (0.3 - h) * cross * (o.src ? 0.35 : 0.95);
      h = h * (1 - 0.45 * rain) + 0.2 * rain;
      h = Math.pow(Math.max(0, h), 2.2);   // grey shade -> linear light
      o.c = o.m.color.getHex();
      if (o.m.emissive) { o.e = o.m.emissive.getHex(); o.ei = o.m.emissiveIntensity; o.m.color.setRGB(0, 0, 0); o.m.emissive.setScalar(h); o.m.emissiveIntensity = 1; }
      else o.m.color.setScalar(h);
    });
    saved.bg.copy(scene.background); saved.fog.copy(scene.fog.color); saved.near = scene.fog.near; saved.far = scene.fog.far;
    const sky = 0.03 + 0.05 * dayK + 0.2 * rain;
    scene.background.setScalar(Math.pow(sky, 2.2)); scene.fog.color.setScalar(Math.pow(0.08 + 0.2 * rain, 2.2));
    pipR.toneMapping = THREE.NoToneMapping;
    scene.fog.near = 70 - 64 * rain - 20 * haze; scene.fog.far = 360 - 290 * rain - 60 * haze;   // haze barely touches infrared; rain does
  }
  function heatOff() {
    heat.forEach((o) => { o.m.color.setHex(o.c); if (o.m.emissive) { o.m.emissive.setHex(o.e); o.m.emissiveIntensity = o.ei; } });
    scene.background.copy(saved.bg); scene.fog.color.copy(saved.fog); scene.fog.near = saved.near; scene.fog.far = saved.far;
    pipR.toneMapping = THREE.ACESFilmicToneMapping;
  }

  function drawSpectrum() {
    const w = SW, h = SH, x0 = w * 0.04, x1 = w * 0.96, y0 = h * 0.3, bh = h * 0.3;
    gs.clearRect(0, 0, w, h); gs.fillStyle = 'rgba(8,12,16,.8)'; gs.fillRect(0, 0, w, h);
    const X = (f) => x0 + (x1 - x0) * f;   // not to scale
    const vis = gs.createLinearGradient(X(0), 0, X(0.12), 0);
    ['#7d3cff', '#3d6bff', '#2fc4ff', '#43d36a', '#f3e33a', '#ff9a2a', '#ff3b2a'].forEach((c, i, a) => vis.addColorStop(i / (a.length - 1), c));
    gs.fillStyle = vis; gs.fillRect(X(0), y0, X(0.12) - X(0), bh);
    const segs = [[0.12, 0.3, '#7a3020', 'Near IR', false], [0.3, 0.38, '#2a2a2a', 'air absorbs', false], [0.38, 0.6, '#c2502a', 'Mid-wave 3\u20135 \u00b5m', true],
      [0.6, 0.7, '#2a2a2a', 'air absorbs', false], [0.7, 1, '#e07a3a', 'Long-wave 8\u201312 \u00b5m', true]];
    gs.textAlign = 'center'; gs.textBaseline = 'top';
    segs.forEach(([a, b, c, name, use]) => {
      gs.fillStyle = c; gs.fillRect(X(a), y0, X(b) - X(a), bh);
      if (use) { gs.strokeStyle = '#ffd35a'; gs.lineWidth = 3; gs.strokeRect(X(a) + 1, y0 - 4, X(b) - X(a) - 2, bh + 8); }
      gs.font = `600 ${Math.round(h * (use ? 0.13 : 0.11))}px Jost, sans-serif`;
      gs.fillStyle = use ? '#ffd35a' : '#8e9c93'; gs.fillText(name, (X(a) + X(b)) / 2, y0 + bh + h * 0.08);
    });
    gs.font = `600 ${Math.round(h * 0.11)}px Jost, sans-serif`;
    gs.fillStyle = '#d9e2d6'; gs.fillText('Visible', (X(0) + X(0.12)) / 2, h * 0.06);
    gs.fillStyle = '#8e9c93'; gs.fillText('Infrared \u2192 longer waves (not to scale)', (X(0.38) + X(1)) / 2, h * 0.06);
  }

  function render(t) {
    mPos.set(X_START + t * SPEED, ALT + Math.sin(t * 1.1) * 0.12, MZ);
    ms.group.position.copy(mPos); ms.group.rotation.x = Math.sin(t * 0.7) * 0.03;
    ms.setXray(smooth(43, 45, t) * (1 - smooth(58, 59.5, t)));
    const pulse = 0.8 + 0.3 * Math.sin(t * 6);
    ms.mat.cooler.emissiveIntensity = fade(t, 50.6, 54.6, 0.5) * pulse * 1.3;
    ms.mat.detector.emissiveIntensity = fade(t, 54.6, 58, 0.5) * pulse;
    ms.mat.glass.emissive.set(0xffd35a); ms.mat.glass.emissiveIntensity = fade(t, 46.6, 50.6, 0.5) * pulse * 0.35;

    // the day: night falls at 23, dawn comes during the thermal crossover, morning for the summary
    const night = smooth(23, 26.5, t) * (1 - smooth(74, 79, t));
    const dawn = fade(t, 74, 84, 2.5), rain = fade(t, 81.2, 85.6, 1.1), haze = fade(t, 62, 66.4, 1.2);
    const cross = fade(t, 74, 81.4, 1.6);
    scene.background.copy(SKY).lerp(DAWN, dawn * 0.6).lerp(NIGHT, night).lerp(HAZE, haze * (1 - night * 0.6)).lerp(RAIN, rain * 0.8);
    scene.fog.color.copy(FOGC).lerp(DAWN, dawn * 0.4).lerp(NIGHT, night).lerp(HAZE, haze * (1 - night * 0.6)).lerp(RAIN, rain * 0.8);
    scene.fog.near = 90 - 84 * Math.max(haze, rain); scene.fog.far = 340 - 285 * Math.max(haze, rain);
    const dim = night * 0.8;
    moon.intensity = 0.9 * night;
    inspect.intensity = 6 * fade(t, 43, 58.6, 1.2); inspect.position.set(mPos.x + 5.6, mPos.y + 1.0, mPos.z + 1.8);
    hemi.intensity = 1.15 * (1 - dim) * (1 - rain * 0.3); sun.intensity = 2.3 * (1 - night) * (1 - rain * 0.6); rim.intensity = 1.0 * (1 - dim);
    sun.color.set(0xfff1d6).lerp(col.set(0xff9a5a), dawn * 0.7);
    winMat.color.copy(WIN_DAY).lerp(WIN_NIGHT, night); streetMat.color.set(0x55606a).lerp(col.set(0xffe9a8), night);
    lampMats.forEach((m) => { m.emissiveIntensity = 0.6 + night * 1.6; });
    cloudMat.emissiveIntensity = 0.6 * (1 - dim);

    // the seeker watches the coast, and studies the boat while metal is explained
    const track = smooth(38, 39.5, t) * (1 - smooth(41.6, 43, t));
    nose.set(4.75, 0, 0); ms.group.localToWorld(nose);
    tmp.subVectors(BOAT, nose).normalize();
    dir.copy(WATCH).lerp(tmp, track).normalize();
    ms.aimSeeker(tmp2.copy(dir));

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(mPos.x + cp[0], mPos.y + cp[1], mPos.z + cp[2]); cam.lookAt(mPos.x + cl[0], mPos.y + cl[1], mPos.z + cl[2]);
    renderer.render(scene, cam);

    // seeker view
    const pipOn = Math.max(fade(t, 4.6, 8.4, 0.6), fade(t, 23.2, 42.6, 0.6), fade(t, 58.6, 88.4, 0.6), fade(t, 88.6, 96.4, 0.6));
    pipBox.style.opacity = pipOn.toFixed(2); pipBox.style.visibility = pipOn > 0.01 ? 'visible' : 'hidden';
    if (pipOn > 0.01) {
      const split = t >= 88.5, ir = t >= 27 || (t >= 8 && t < 23);
      pipBox.style.width = split ? '58%' : ''; pipBox.style.aspectRatio = split ? '8 / 3' : '';
      const lowRes = fade(t, 69.4, 73.6, 0.5), pr = Math.min(window.devicePixelRatio || 1, 2) * (lowRes > 0.5 ? 0.14 : 1);
      const cw = Math.max(1, pipCanvas.clientWidth), ch = Math.max(1, pipCanvas.clientHeight);
      if (cw !== PW || ch !== PH || pr !== PR) { PW = cw; PH = ch; PR = pr; pipR.setPixelRatio(pr); pipR.setSize(PW, PH, false); }
      pipCanvas.style.imageRendering = lowRes > 0.5 ? 'pixelated' : '';
      const zoom = smooth(39, 40.5, t) * (1 - smooth(41.6, 43, t));
      pipCam.position.copy(nose); pipCam.lookAt(tmp2.copy(nose).addScaledVector(dir, 40));
      const dayK = 1 - night;
      if (split) {   // visible on the left, infrared on the right
        pipCam.fov = 30; pipCam.aspect = (PW / 2) / PH; pipCam.updateProjectionMatrix();
        pipR.setScissorTest(true);
        pipR.setViewport(0, 0, PW / 2, PH); pipR.setScissor(0, 0, PW / 2, PH); pipR.render(scene, pipCam);
        heatOn(dayK, 0, 0, 0); pipR.setViewport(PW / 2, 0, PW / 2, PH); pipR.setScissor(PW / 2, 0, PW / 2, PH); pipR.render(scene, pipCam); heatOff();
        pipR.setScissorTest(false);
      } else {
        pipCam.fov = 26 - 16 * zoom; pipCam.aspect = PW / PH; pipCam.updateProjectionMatrix();
        pipR.setViewport(0, 0, PW, PH);
        if (ir) { heatOn(dayK, cross, rain, haze); pipR.render(scene, pipCam); heatOff(); } else pipR.render(scene, pipCam);
      }
      const blackHot = fade(t, 35.2, 38.6, 0.4);
      pipCanvas.style.filter = blackHot > 0.5 && !split ? 'invert(1)' : '';
      const txt = split ? 'Visible (left) \u00b7 infrared (right)' : !ir ? (night > 0.3 ? 'Seeker view \u00b7 visible light, night' : 'Seeker view \u00b7 visible light')
        : blackHot > 0.5 ? 'Seeker view \u00b7 infrared, black-hot' : zoom > 0.3 ? 'Seeker view \u00b7 infrared, close-up' : lowRes > 0.5 ? 'Seeker view \u00b7 infrared, fewer pixels'
        : rain > 0.3 ? 'Seeker view \u00b7 infrared, rain' : cross > 0.3 ? 'Seeker view \u00b7 infrared, thermal crossover' : haze > 0.3 ? 'Seeker view \u00b7 infrared, through haze'
        : 'Seeker view \u00b7 infrared, white-hot';
      if (pipTag.textContent !== txt) pipTag.textContent = txt;
    }

    const so = fade(t, 17.2, 23, 0.6); spec.style.opacity = so.toFixed(2); spec.style.visibility = so > 0.01 ? 'visible' : 'hidden';
    if (so > 0.01) drawSpectrum();
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) { out.set(...LOCAL[i]); return ms.group.localToWorld(out); },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      SW = Math.max(1, spec.clientWidth * pr); SH = Math.max(1, spec.clientHeight * pr); spec.width = SW; spec.height = SH;
      PW = 0;   // the seeker view re-sizes itself on the next frame
    },
  };
}

document.querySelectorAll('[data-clip="eo101-infrared"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
