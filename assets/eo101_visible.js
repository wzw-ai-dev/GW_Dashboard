// GW 101 · Topic 4 "Visible-light imaging": a 1:30 3D clip with captions and a voice-over, made for desktop screens.
// One class of EO seeker: a camera for the light our eyes see. What band it uses, how it sees colour,
// its strengths and its limits (darkness, haze, glare). General camera physics only; the scene is a coastline under watch.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';

const DUR = 90;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'What it sees', t: 8 }, { name: 'Colour', t: 22 },
  { name: 'Strengths', t: 40 }, { name: 'Limits', t: 56 }, { name: 'Summary', t: 80 },
];
const CUES = [
  [0, 4, 'Topic 4 looks at one class of EO seeker: visible-light imaging.'],
  [4, 8, 'Think of it as a camera that sees the same light our eyes do.'],
  [8, 13, 'Visible light runs from violet, at about 400 nanometres, to red, at about 700.'],
  [13, 17.5, 'It is a thin band, sitting between ultraviolet and infrared.'],
  [17.5, 22, 'The seeker gives off no light. It collects sunlight reflected off the scene, so it is passive.'],
  [22, 27, 'A pixel only measures how much light lands on it, not what colour it is.'],
  [27, 31, 'So tiny red, green and blue filters sit on top of the pixels, in a repeating pattern.'],
  [31, 35, 'Each pixel records one colour. Green appears twice as often, as our eyes are most sensitive to it.'],
  [35, 37.5, 'The camera blends neighbouring pixels to work out the full colour of every point.'],
  [37.5, 40, 'Some seekers skip the filters and see in black and white, which catches more light.'],
  [40, 45, 'Strength 1: visible light has short waves, so even a small lens can show fine detail.'],
  [45, 49, 'Zooming in, a single boat can be picked out clearly.'],
  [49, 53, 'Strength 2: the picture looks like what people see, so it is easy to understand.'],
  [53, 56, 'Strength 3: the camera chip is small and well proven, like the ones in phones.'],
  [56, 60, 'But it has limits. First, it needs light.'],
  [60, 64.5, 'As the Sun sets, the picture fades. At night, only lit windows remain.'],
  [64.5, 68, 'Second, haze, fog and cloud scatter visible light.'],
  [68, 72, 'The picture washes out, and distant details disappear.'],
  [72, 76, 'Third, looking toward a low Sun can dazzle the camera with glare.'],
  [76, 80, 'Bright light floods the pixels, and the scene is lost in the glow.'],
  [80, 85, 'Visible-light seekers give sharp, natural pictures, best by day and in clear weather.'],
  [85, 90.1, 'When light or weather is poor, other bands such as infrared can help.'],
];
const TITLES = [
  [0, 4, 'Visible-light imaging', 'GW 101 \u00b7 Topic 4'],
  [8, 10.4, '1 \u00b7 What it sees', ''], [22, 24.4, '2 \u00b7 Seeing colour', ''],
  [40, 42.4, '3 \u00b7 Strengths', ''], [56, 58.4, '4 \u00b7 Limits', ''], [80, 82.4, 'Summary', ''],
];
const LABELS = [
  { text: 'Visible-light seeker', dy: 60, show: [[4.2, 7.8], [82.6, 89.5, -60]] },
  { text: 'Sunlight reflects off the scene', dy: 44, show: [[18.2, 22]] },
  { text: 'Camera chip behind the lens', dy: 56, show: [[53.8, 56.2]] },
];
// camera keys, relative to the missile (nose toward +x, coast toward -z)
const KEYS = [
  [0, [10, 2.4, 9], [0.5, -0.6, 0]], [4, [8, 1.4, 5.5], [2.5, 0, 0]],
  [8, [-6, 5, 13], [10, -6, -6]], [16, [-6, 5, 13], [10, -6, -6]],
  [18, [-4, 8, 17], [14, -12, -10]], [21, [-4, 8, 17], [14, -12, -10]],
  [23, [-2, 3, 11], [7, -1, 0]], [37, [-2.5, 3, 11.5], [7, -1, 0]],
  [40, [-8, 6, 12], [12, -10, -8]], [51.5, [-9, 6, 12.5], [12, -10, -8]],
  [53.5, [6.4, 1.0, 3.2], [4.4, 0, 0]], [56, [6.6, 1.1, 3.4], [4.4, 0, 0]],
  [58.5, [-8, 6, 12], [12, -10, -8]], [71, [-9, 6, 12.5], [12, -10, -8]],
  [73.5, [-12, 3, 7], [20, 2, -5]], [79.5, [-12, 3, 7], [20, 2, -5]],
  [82, [10, 2.4, 9], [1, -0.4, 0]], [90, [11, 3, 10], [1, -0.4, 0]],
];
const SPEED = 3, ALT = 26, MZ = 12, X_START = -20;
const BOAT = new THREE.Vector3(175, 0.6, 2);          // the boat the camera zooms in on
const REFLECT = new THREE.Vector3(62, 0.8, -17);      // where the sunlight path bounces
const SUN_DIR = new THREE.Vector3(30, 60, 40).normalize();

// the small coastal picture used for the colour-filter insert (same scene as Topic 3)
function basePixel(c, r) {
  if (c === 4 && r >= 3 && r <= 7) return r === 3 ? [255, 214, 90] : (r % 2 ? [192, 57, 43] : [244, 239, 227]);
  if (Math.hypot(c - 12.5, r - 2) < 1.6) return [255, 236, 170];
  if (r < 5) return [143 - r * 6, 192 - r * 4, 238];
  if (r < 7) return [96 + (c % 3) * 8, 150, 82];
  if (r === 7) return [228, 211, 160];
  const w = Math.sin(c * 0.9 + r * 1.7) * 10;
  return [47, 120 - (r - 8) * 6 + w, 168 - (r - 8) * 8 + w];
}
const lum = ([R, G, B]) => Math.round(0.3 * R + 0.59 * G + 0.11 * B);
const COLS = 16, ROWS = 12;
const filterOf = (c, r) => (r % 2 === 0 ? (c % 2 === 0 ? 0 : 1) : (c % 2 === 0 ? 1 : 2));   // 0 red, 1 green, 2 blue

function setup({ renderer, stage }) {
  // seeker-view window (a second small 3D view) with a glare layer
  const pipBox = document.createElement('div'); pipBox.className = 'cl-pip';
  const pipCanvas = document.createElement('canvas'), pipTag = document.createElement('span');
  const glareEl = document.createElement('div');
  glareEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(circle at 62% 40%,#fff 0,#fffbe6 18%,rgb(255 246 214 / .85) 38%,rgb(255 240 200 / .35) 70%,transparent 100%)';
  pipBox.append(pipCanvas, glareEl, pipTag); stage.appendChild(pipBox);
  const pipR = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
  pipR.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); pipR.outputColorSpace = THREE.SRGBColorSpace; pipR.toneMapping = THREE.ACESFilmicToneMapping; pipR.toneMappingExposure = 1.05;
  // overlays: spectrum strip and the colour-filter insert
  const spec = document.createElement('canvas'); spec.className = 'cl-spec'; stage.appendChild(spec);
  const box = document.createElement('div'); box.className = 'cl-pip cl-inset big';
  const cv = document.createElement('canvas'), tag = document.createElement('span'); box.append(cv, tag); stage.appendChild(box);
  const g2 = cv.getContext('2d'), gs = spec.getContext('2d');
  let CW = 1, CH = 1, SW = 1, SH = 1, PW = 1, PH = 1;

  // ---- world: a low-poly coastline under watch ----
  const SKY = new THREE.Color(0x8fc0ee), FOGC = new THREE.Color(0xa9cdee), NIGHT = new THREE.Color(0x0a1322), HAZE = new THREE.Color(0xc9d0d4), DUSK = new THREE.Color(0xe59a6a);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.copy(SUN_DIR).multiplyScalar(80); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const X0 = -80, XL = 460, XC = X0 + XL / 2, XW = XL + 400;
  const seaG = new THREE.PlaneGeometry(XW, 320, 120, 40); const sp = seaG.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, rnd() * 0.7); seaG.computeVertexNormals();
  const sea = new THREE.Mesh(seaG, L(0x2f78a8)); sea.rotation.x = -Math.PI / 2; sea.position.set(XC, 0, 120); scene.add(sea);
  const land = new THREE.Mesh(new THREE.BoxGeometry(XW, 2, 260), L(0x6fa05a)); land.position.set(XC, 0, -152); scene.add(land);
  const beach = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.4, 10), L(0xe4d3a0)); beach.position.set(XC, 0, -20); scene.add(beach);
  const road = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.1, 2.2), L(0x6b6f72)); road.position.set(XC, 0.5, -34); scene.add(road);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function inst(geo, material, n, place) {
    const m = new THREE.InstancedMesh(geo, material, n);
    for (let i = 0; i < n; i++) { dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); const c = place(i, dummy); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (c != null) m.setColorAt(i, col.set(c)); }
    scene.add(m); return m;
  }
  inst(new THREE.CylinderGeometry(1, 1, 1, 7), L(0xffffff), 70, (i, d) => {
    const sand = i % 2 === 0; d.position.set(X0 + rnd() * XL, 0.2, sand ? -14 - rnd() * 3 : -26 + rnd() * 3); d.scale.set(4 + rnd() * 7, 1, 3 + rnd() * 4); d.rotation.y = rnd() * 3; return sand ? 0xe4d3a0 : 0x6fa05a;
  });
  inst(new THREE.IcosahedronGeometry(1, 0), L(0xffffff), 90, (i, d) => {
    d.position.set(X0 + rnd() * XL, 0, -55 - rnd() * 140); d.scale.set(10 + rnd() * 16, 3 + rnd() * 6, 9 + rnd() * 14); d.rotation.y = rnd() * 3;
    return [0x5d9150, 0x7aa862, 0x4f7f46, 0x8aa86a][i % 4];
  });
  inst(new THREE.ConeGeometry(1, 3, 6), L(0xffffff), 420, (i, d) => {
    d.position.set(X0 + rnd() * XL, 1.4, -38 - rnd() * 60); const k = 0.8 + rnd() * 0.9; d.scale.set(k, k, k); return [0x2f6b3a, 0x3d7d44, 0x285c33][i % 3];
  });
  const houses = [];
  for (let c = 0; c < 9; c++) { const cx = X0 + 30 + c * 52 + rnd() * 16; for (let k = 0; k < 8; k++) houses.push([cx + (rnd() - 0.5) * 24, -28 - rnd() * 5 - (k % 2) * 8]); }
  inst(new THREE.BoxGeometry(2.6, 1.8, 2.2), L(0xffffff), houses.length, (i, d) => { d.position.set(houses[i][0], 1.4, houses[i][1]); return [0xf4efe3, 0xe8d8b8, 0xdfe6ea][i % 3]; });
  inst(new THREE.ConeGeometry(2.1, 1.3, 4), L(0xffffff), houses.length, (i, d) => { d.position.set(houses[i][0], 2.95, houses[i][1]); d.rotation.y = Math.PI / 4; return [0xb5523b, 0x8a4a3a, 0x5d6b78][i % 3]; });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x3a4652 }), WIN_DAY = new THREE.Color(0x3a4652), WIN_NIGHT = new THREE.Color(0xffd36a);
  inst(new THREE.BoxGeometry(0.55, 0.5, 0.08), winMat, houses.length * 2, (i, d) => { const h = houses[i >> 1]; d.position.set(h[0] + (i % 2 ? 0.6 : -0.6), 1.5, h[1] + 1.12); return null; });
  const streetMat = new THREE.MeshBasicMaterial({ color: 0x55606a });
  inst(new THREE.SphereGeometry(0.35, 6, 4), streetMat, 60, (i, d) => { d.position.set(X0 + 20 + i * 7.4, 1.6, -32.6); return null; });
  const boats = []; for (let i = 0; i < 34; i++) boats.push([X0 + rnd() * XL, 8 + rnd() * 70, rnd() * 3]);
  inst(new THREE.BoxGeometry(3.4, 0.8, 1.3), L(0xffffff), boats.length, (i, d) => { d.position.set(boats[i][0], 0.5, boats[i][1]); d.rotation.y = boats[i][2]; return i % 3 ? 0xf4efe3 : 0xc0392b; });
  inst(new THREE.BoxGeometry(1.2, 0.8, 0.9), L(0xdfe6ea), boats.length, (i, d) => { d.position.set(boats[i][0], 1.2, boats[i][1]); d.rotation.y = boats[i][2]; return null; });
  inst(new THREE.BoxGeometry(6, 0.12, 0.9), L(0xe8f4fb), boats.length, (i, d) => { const a = boats[i][2]; d.position.set(boats[i][0] - Math.cos(a) * 4.4, 0.35, boats[i][1] + Math.sin(a) * 4.4); d.rotation.y = a; return null; });
  // the boat we zoom in on: an orange fishing boat with a striped cabin and a flag
  const fb = new THREE.Group(); fb.position.copy(BOAT); fb.rotation.y = 0.5; scene.add(fb);
  const part = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, L(c)); m.position.set(x, y, z); fb.add(m); return m; };
  part(new THREE.BoxGeometry(3.8, 0.8, 1.5), 0xe8742a, 0, 0, 0);
  part(new THREE.BoxGeometry(0.4, 0.5, 1.2), 0xe8742a, 2.05, 0.15, 0);
  part(new THREE.BoxGeometry(1.4, 0.9, 1.1), 0xf4efe3, -0.4, 0.85, 0);
  part(new THREE.BoxGeometry(1.42, 0.22, 1.12), 0x2f5d8a, -0.4, 0.95, 0);
  part(new THREE.BoxGeometry(0.08, 2.2, 0.08), 0x5b4a3a, 0.8, 1.5, 0);
  part(new THREE.BoxGeometry(0.06, 0.45, 0.7), 0xf3d34a, 0.8, 2.35, 0.36);
  part(new THREE.BoxGeometry(0.7, 0.3, 0.5), 0x3a8a5a, 1.4, 0.55, 0.2);
  inst(new THREE.BoxGeometry(7, 0.12, 1.1), L(0xe8f4fb), 1, (i, d) => { d.position.set(BOAT.x - Math.cos(0.5) * 5.3, 0.35, BOAT.z + Math.sin(0.5) * 5.3); d.rotation.y = 0.5; return null; });
  const lampMats = [];
  [40, 210, 330].forEach((x) => {
    const lh = new THREE.Group(); lh.position.set(x, 0, -17); scene.add(lh);
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.85 - k * 0.1, 0.95 - k * 0.1, 2, 10), L(k % 2 ? 0xc0392b : 0xf4efe3)); s.position.y = 1 + k * 2; lh.add(s); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 8), L(0xffe27a, { emissive: 0xffd35a, emissiveIntensity: 0.6 })); lamp.position.y = 8.45; lh.add(lamp); lampMats.push(lamp.material);
  });
  const cloudMat = L(0xffffff, { emissive: 0xc8d6e4, emissiveIntensity: 0.6 }), puffs = [];
  for (let c = 0; c < 40; c++) { const cx = X0 + rnd() * (XL + 60), cy = c % 3 === 0 ? 40 + rnd() * 6 : 58 + rnd() * 14, cz = (rnd() - 0.3) * 170, s = 2 + rnd() * 3; for (let k = 0; k < 5; k++) puffs.push([cx + (rnd() - 0.5) * 3.2 * s, cy + rnd() * 0.8 * s, cz + (rnd() - 0.5) * 1.6 * s, s * (0.8 + rnd() * 0.9)]); }
  inst(new THREE.IcosahedronGeometry(1, 0), cloudMat, puffs.length, (i, d) => { const [x, y, z, s] = puffs[i]; d.position.set(x, y, z); d.scale.set(s * 1.3, s, s); return null; });
  // a low Sun ahead, shown only for the glare part
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 12), new THREE.MeshBasicMaterial({ color: 0xfff4cc, fog: false }));
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(30, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffe6a0, fog: false, transparent: true, opacity: 0.35, depthWrite: false }));
  scene.add(sunDisc, sunHalo);

  // ---- the missile ----
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  const pipCam = new THREE.PerspectiveCamera(26, 4 / 3, 0.5, 700);
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 700);

  // sunlight photons: Sun -> scene -> seeker
  const PN = 14, phot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd35a, fog: false }), PN * 2);
  phot.frustumCulled = false; scene.add(phot);
  const sunSrc = REFLECT.clone().addScaledVector(SUN_DIR, 46);
  const pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([sunSrc, REFLECT, REFLECT]), new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0, fog: false }));
  pathLine.frustumCulled = false; scene.add(pathLine);

  const mPos = new THREE.Vector3(), nose = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const WATCH = new THREE.Vector3(0.9, -0.9, -1.0).normalize(), UPSUN = new THREE.Vector3(1, 0.05, -0.25).normalize();

  function drawSpectrum() {
    const w = SW, h = SH, x0 = w * 0.04, x1 = w * 0.96, y0 = h * 0.3, bh = h * 0.3;
    gs.clearRect(0, 0, w, h); gs.fillStyle = 'rgba(8,12,16,.8)'; gs.fillRect(0, 0, w, h);
    const X = (f) => x0 + (x1 - x0) * f, A = 0.12, B = 0.62;   // not to scale: the visible band is drawn wide
    gs.fillStyle = '#5a3a8a'; gs.fillRect(X(0), y0, X(A) - X(0), bh);
    const vis = gs.createLinearGradient(X(A), 0, X(B), 0);
    ['#7d3cff', '#3d6bff', '#2fc4ff', '#43d36a', '#f3e33a', '#ff9a2a', '#ff3b2a'].forEach((c, i, a) => vis.addColorStop(i / (a.length - 1), c));
    gs.fillStyle = vis; gs.fillRect(X(A), y0, X(B) - X(A), bh);
    const ir = gs.createLinearGradient(X(B), 0, X(1), 0); ir.addColorStop(0, '#7a1c14'); ir.addColorStop(1, '#2a0d0a');
    gs.fillStyle = ir; gs.fillRect(X(B), y0, X(1) - X(B), bh);
    gs.strokeStyle = '#ffd35a'; gs.lineWidth = 3; gs.strokeRect(X(A) + 1, y0 - 4, X(B) - X(A) - 2, bh + 8);
    gs.textAlign = 'center'; gs.textBaseline = 'top';
    gs.font = `600 ${Math.round(h * 0.13)}px Jost, sans-serif`;
    gs.fillStyle = '#d9e2d6'; gs.fillText('Ultraviolet', (X(0) + X(A)) / 2, y0 + bh + h * 0.08); gs.fillText('Infrared', (X(B) + X(1)) / 2, y0 + bh + h * 0.08);
    gs.fillStyle = '#ffd35a'; gs.fillText('Visible light: what this seeker uses', (X(A) + X(B)) / 2, y0 + bh + h * 0.08);
    gs.font = `600 ${Math.round(h * 0.11)}px Jost, sans-serif`; gs.fillStyle = '#d9e2d6';
    gs.fillText('400 nm', X(A), h * 0.06); gs.fillText('700 nm', X(B), h * 0.06);
    gs.fillStyle = '#8e9c93'; gs.fillText('wavelength (not to scale) \u2192', (X(B) + X(1)) / 2, h * 0.06);
  }
  function drawMosaic(t) {
    g2.fillStyle = '#10171c'; g2.fillRect(0, 0, CW, CH);
    const cw = CW / COLS, ch = CH / ROWS;
    const filt = smooth(27, 28.5, t), rec = smooth(31, 32.5, t), demo = smooth(35, 36.5, t), letters = fade(t, 27.3, 31.4, 0.5);
    g2.font = `700 ${Math.round(Math.min(cw, ch) * 0.46)}px Jost, sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    const FC = [[235, 60, 50], [70, 200, 90], [70, 120, 245]];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const px = basePixel(c, r), v = lum(px), f = filterOf(c, r), fc = FC[f];
      let rgb = [v, v, v];                                                    // brightness only
      rgb = rgb.map((x, j) => x + (fc[j] * 0.55 + x * 0.15 - x) * filt * (1 - rec));   // filters laid on top
      const one = [0, 0, 0]; one[f] = px[f]; rgb = rgb.map((x, j) => x + (one[j] - x) * rec * (1 - demo));   // one colour per pixel
      rgb = rgb.map((x, j) => x + (px[j] - x) * demo);                        // blended: full colour
      g2.fillStyle = `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`; g2.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
      if (letters > 0.01) { g2.fillStyle = `rgba(255,255,255,${letters})`; g2.fillText('RGB'[f], (c + 0.5) * cw, (r + 0.5) * ch); }
    }
    g2.strokeStyle = 'rgba(0,0,0,.35)'; g2.lineWidth = 1; g2.beginPath();
    for (let c = 1; c < COLS; c++) { g2.moveTo(c * cw, 0); g2.lineTo(c * cw, CH); }
    for (let r = 1; r < ROWS; r++) { g2.moveTo(0, r * ch); g2.lineTo(CW, r * ch); }
    g2.stroke();
    const blk = fade(t, 28.5, 35, 0.5);   // one repeating 2 x 2 block
    if (blk > 0.01) { g2.strokeStyle = `rgba(255,211,90,${blk})`; g2.lineWidth = 3; g2.strokeRect(2 * cw + 1.5, 2 * ch + 1.5, 2 * cw - 3, 2 * ch - 3); }
  }

  function render(t) {
    mPos.set(X_START + t * SPEED, ALT + Math.sin(t * 1.1) * 0.12, MZ);
    ms.group.position.copy(mPos); ms.group.rotation.x = Math.sin(t * 0.7) * 0.03;
    ms.setXray(smooth(52.6, 54, t) * (1 - smooth(56, 57.5, t)));
    const hi = fade(t, 53.6, 56.4, 0.6); ms.mat.detector.emissiveIntensity = hi * (0.9 + 0.3 * Math.sin(t * 6)); ms.mat.lens.emissiveIntensity = 0.6 + hi * 0.8;

    // light, haze and glare
    const dusk = smooth(59, 61.5, t) * (1 - smooth(63.6, 64.6, t)), night = smooth(61, 63, t) * (1 - smooth(63.8, 64.8, t));
    const haze = fade(t, 65, 72.3, 1.6), glare = fade(t, 72.6, 80, 1.3);
    scene.background.copy(SKY).lerp(DUSK, dusk * 0.7).lerp(NIGHT, night).lerp(HAZE, haze);
    scene.fog.color.copy(FOGC).lerp(DUSK, dusk * 0.5).lerp(NIGHT, night).lerp(HAZE, haze);
    scene.fog.near = 90 - 86 * haze; scene.fog.far = 340 - 285 * haze;
    const dim = Math.max(dusk * 0.5, night * 0.93);
    hemi.intensity = 1.15 * (1 - dim); sun.intensity = 2.3 * (1 - Math.max(dusk * 0.6, night)); rim.intensity = 1.0 * (1 - dim);
    sun.color.set(0xfff1d6).lerp(col.set(0xff9a5a), dusk);
    winMat.color.copy(WIN_DAY).lerp(WIN_NIGHT, night); streetMat.color.set(0x55606a).lerp(col.set(0xffe9a8), night);
    lampMats.forEach((m) => { m.emissiveIntensity = 0.6 + night * 1.6; });
    cloudMat.emissiveIntensity = 0.6 * (1 - dim);
    const sunOn = smooth(71.5, 73, t) * (1 - smooth(79.5, 80.5, t));
    sunDisc.visible = sunHalo.visible = sunOn > 0.01;
    sunDisc.position.set(mPos.x + 520, 34, mPos.z - 130); sunHalo.position.copy(sunDisc.position);

    // the seeker watches the coast, follows the boat when zooming, then looks toward the low Sun
    const track = smooth(43.5, 45, t) * (1 - smooth(48.6, 50, t)), toSun = smooth(72.3, 73.6, t) * (1 - smooth(79.4, 80.6, t));
    nose.set(4.75, 0, 0); ms.group.localToWorld(nose);
    tmp.subVectors(BOAT, nose).normalize();
    dir.copy(WATCH).lerp(tmp, track).lerp(UPSUN, toSun).normalize();
    ms.aimSeeker(tmp2.copy(dir));

    // photons along the sunlight path
    const po = fade(t, 17.6, 22.2, 0.6); let n = 0;
    if (po > 0) {
      const l1 = sunSrc.distanceTo(REFLECT), l2 = REFLECT.distanceTo(nose);
      for (let k = 0; k < PN * 2; k++) {
        const u = (((t - 17.6) / 2.6 + k / (PN * 2)) % 1 + 1) % 1, d = u * (l1 + l2);
        if (d < l1) dummy.position.copy(sunSrc).lerp(REFLECT, d / l1); else dummy.position.copy(REFLECT).lerp(nose, (d - l1) / l2);
        dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(po); dummy.updateMatrix(); phot.setMatrixAt(n++, dummy.matrix);
      }
      const lp = pathLine.geometry.attributes.position; lp.setXYZ(2, nose.x, nose.y, nose.z); lp.needsUpdate = true;
    }
    phot.count = n; phot.instanceMatrix.needsUpdate = true; pathLine.material.opacity = 0.55 * po; pathLine.visible = po > 0.01;

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(mPos.x + cp[0], mPos.y + cp[1], mPos.z + cp[2]); cam.lookAt(mPos.x + cl[0], mPos.y + cl[1], mPos.z + cl[2]);
    renderer.render(scene, cam);

    // seeker view
    const pipOn = Math.max(fade(t, 4.6, 8.4, 0.6), fade(t, 37.2, 52.8, 0.6), fade(t, 57.2, 80.6, 0.6), fade(t, 83, 90.3, 0.6));
    pipBox.style.opacity = pipOn.toFixed(2); pipBox.style.visibility = pipOn > 0.01 ? 'visible' : 'hidden';
    if (pipOn > 0.01) {
      const zoom = smooth(45, 47.5, t) * (1 - smooth(48.8, 50.2, t));
      pipCam.fov = 26 - 19 * zoom; pipCam.aspect = PW / PH; pipCam.updateProjectionMatrix();
      pipCam.position.copy(nose); pipCam.lookAt(tmp2.copy(nose).addScaledVector(dir, 40));
      phot.visible = false; pathLine.visible = false;
      pipR.toneMappingExposure = 1.05 + 1.6 * glare;
      pipR.render(scene, pipCam);
      phot.visible = true; pathLine.visible = po > 0.01;
      const mono = fade(t, 37.6, 40.6, 0.5);
      pipCanvas.style.filter = mono > 0.01 ? `grayscale(${mono.toFixed(2)})` : (glare > 0.01 ? `blur(${(glare * 1.5).toFixed(2)}px)` : '');
      glareEl.style.opacity = (glare * 0.92).toFixed(2);
      const txt = mono > 0.5 ? 'Seeker view \u00b7 black and white' : zoom > 0.3 ? 'Seeker view \u00b7 zoomed in' : night > 0.4 ? 'Seeker view \u00b7 night' : dusk > 0.3 ? 'Seeker view \u00b7 sunset' : haze > 0.3 ? 'Seeker view \u00b7 haze' : glare > 0.3 ? 'Seeker view \u00b7 facing a low Sun' : 'Seeker view \u00b7 visible light';
      if (pipTag.textContent !== txt) pipTag.textContent = txt;
    }

    // overlays
    const so = fade(t, 8.8, 17.4, 0.6); spec.style.opacity = so.toFixed(2); spec.style.visibility = so > 0.01 ? 'visible' : 'hidden';
    if (so > 0.01) drawSpectrum();
    const io = fade(t, 22.8, 37.4, 0.6); box.style.opacity = io.toFixed(2); box.style.visibility = io > 0.01 ? 'visible' : 'hidden';
    if (io > 0.01) {
      drawMosaic(t);
      const txt = t < 27.5 ? 'Pixels: brightness only' : t < 31.5 ? 'Colour filters: red, green, blue' : t < 35.5 ? 'Each pixel records one colour' : 'Blended: full colour';
      if (tag.textContent !== txt) tag.textContent = txt;
    }
  }
  const LOCAL = [[4.75, 0.1, 0], null, [4.36, 0.12, 0]];
  return {
    camera: cam, render,
    labelAt(i, t, out) { if (i === 1) return out.copy(REFLECT); out.set(...LOCAL[i]); return ms.group.localToWorld(out); },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      PW = Math.max(1, pipCanvas.clientWidth); PH = Math.max(1, pipCanvas.clientHeight); pipR.setSize(PW, PH, false);
      CW = Math.max(1, cv.clientWidth * pr); CH = Math.max(1, cv.clientHeight * pr); cv.width = CW; cv.height = CH;
      SW = Math.max(1, spec.clientWidth * pr); SH = Math.max(1, spec.clientHeight * pr); spec.width = SW; spec.height = SH;
    },
  };
}

document.querySelectorAll('[data-clip="eo101-visible"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
