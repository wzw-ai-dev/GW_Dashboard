// GW 101 · Topic 3 "EO seeker fundamentals": a 1:30 3D clip with captions and a voice-over, made for desktop screens.
// Follows the light: energy from the Sun and from warm objects, focusing by a lens, pixels turning light into charge,
// charge into numbers, numbers into a picture. Textbook physics only, at an introductory level.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';

const DUR = 90;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Light', t: 8 }, { name: 'Sources', t: 24 }, { name: 'Focus', t: 38 },
  { name: 'Pixels', t: 52 }, { name: 'Numbers', t: 68 }, { name: 'Recap', t: 81 },
];
const CUES = [
  [0, 4.5, 'How does an EO seeker turn light into a picture?'],
  [4.5, 8, 'Let\u2019s go inside the seeker and follow the light.'],
  [8, 13, 'Light is energy. It travels as waves, at about 300,000 km every second.'],
  [13, 18.5, 'The light we see is only a thin slice of a much wider spectrum.'],
  [18.5, 24, 'Just past red is infrared: waves too long for our eyes, but a seeker can sense them.'],
  [24, 31, 'By day, sunlight bounces off objects, and some of it travels to the seeker.'],
  [31, 38, 'Infrared also comes from the objects themselves: anything warm gives off heat energy.'],
  [38, 44, 'The lens bends the light, so each point in the scene lands on one point of the detector.'],
  [44, 48, 'Light from the top of the lighthouse lands at the bottom, and the base lands at the top.'],
  [48, 52, 'So the image is upside down. The electronics simply flip it back.'],
  [52, 57.5, 'Each pixel is a tiny light sensor. Think of it as a bucket.'],
  [57.5, 63, 'Light hitting the pixel frees electrons, and they collect in the bucket.'],
  [63, 68, 'More light means more electrons: bright pixels fill fast, dark pixels slowly.'],
  [68, 73, 'Many times a second, every bucket is measured and emptied.'],
  [73, 77, 'Each measurement becomes a number: 0 for dark, up to 255 for bright.'],
  [77, 81, 'Put the numbers back in their grid, and you have a picture.'],
  [81, 86, 'Light, lens, pixels, charge, numbers: that\u2019s how the picture is made.'],
  [86, 90.1, 'Repeat it many times a second, and the pictures become live video.'],
];
const TITLES = [
  [0, 4.5, 'EO seeker fundamentals', 'GW 101 \u00b7 Topic 3'],
  [8, 10.4, '1 \u00b7 Light is energy', ''], [24, 26.4, '2 \u00b7 Where the light comes from', ''],
  [38, 40.4, '3 \u00b7 Focusing', ''], [52, 54.4, '4 \u00b7 Light into charge', ''],
  [68, 70.4, '5 \u00b7 Charge into numbers', ''], [81, 83.4, 'From light to picture', ''],
];

// ---- layout of the enlarged "optics bench" (world units) ----
const SUN = new THREE.Vector3(28.5, 6.6, -3), LH = 32, LENS_X = 38, DET_X = 42, AXIS_Y = 1.2;
const TOP = new THREE.Vector3(LH, 2.4, 0), BASE = new THREE.Vector3(LH, 0.12, 0);
const COLS = 16, ROWS = 12, TS = 0.15;   // detector pixels and their size
const tileY = (r) => AXIS_Y + (ROWS / 2 - 0.5 - r) * TS, tileZ = (c) => (c - (COLS / 2 - 0.5)) * TS;
// image points: each scene point lands where its line through the lens centre meets the detector
const imgY = (p) => AXIS_Y + (AXIS_Y - p.y) * (DET_X - LENS_X) / (LENS_X - p.x);
const BRIGHT = [11, 8], DIM = [13, 2];   // the two pixels shown as buckets (column, row)

const LABEL_P = [
  [SUN.x, SUN.y + 0.8, SUN.z], [LH, 2.75, 0], [LENS_X, AXIS_Y + 1.25, 0], [DET_X, AXIS_Y + 1.05, 0],
  [DET_X - 0.62, tileY(BRIGHT[1]) - 0.08, tileZ(BRIGHT[0])], [DET_X - 0.62, tileY(DIM[1]) + 0.08, tileZ(DIM[0])],
];
const LABELS = [
  { text: 'Sun', dy: -40, show: [[10.6, 38]] },
  { text: 'Scene', dy: 46, show: [[26.6, 52], [83.6, 88]] },
  { text: 'Lens', dy: 40, show: [[40.6, 52], [83.6, 88]] },
  { text: 'Detector (pixel grid)', dy: 40, show: [[40.6, 52], [83.6, 88]] },
  { text: 'Bright pixel: fills fast', dy: -46, show: [[60, 68.5]] },
  { text: 'Dark pixel: fills slowly', dy: 46, show: [[60, 68.5]] },
];
const KEYS = [
  [0, [-53, 2.6, 6.5], [-57, 1.2, 0]], [4.2, [-54.2, 1.5, 2.4], [-55.4, 1.2, 0]], [7.3, [-55.0, 1.22, 0.55], [-55.1, 1.2, 0]],
  [7.31, [37, 4.5, 16], [35, 2.6, 0]], [9.5, [33.5, 4.2, 17.5], [31.5, 4.6, -1.5]], [23, [33.3, 4.2, 17], [31.5, 4.7, -1.5]],
  [25.5, [35, 2.8, 11.5], [32.8, 2.6, -1]], [37, [34.8, 2.6, 11], [33.2, 2.0, -0.5]],
  [39.5, [37, 2.4, 10], [37, 1.2, 0]], [45.5, [37.4, 2.2, 9.4], [37.4, 1.2, 0]],
  [47.5, [38.9, 1.8, 4.0], [42, 1.2, 0]], [51.5, [39.1, 1.75, 3.9], [42, 1.2, 0]],
  [54, [39.0, 1.7, 3.6], [41.8, 0.98, 0.65]], [67.5, [39.2, 1.7, 3.5], [41.8, 0.98, 0.65]],
  [70, [38.4, 1.7, 4.8], [42.8, 1.2, 1.7]], [80.5, [38.6, 1.7, 4.7], [42.8, 1.2, 1.7]],
  [83, [36.5, 3.6, 12.5], [36.5, 1.4, 0]], [90, [36.2, 3.8, 13.2], [36.5, 1.4, 0]],
];

// ---- the little coastal picture the detector makes (same scene as Topic 2's insert) ----
function basePixel(c, r, t = 0) {
  if (c === 4 && r >= 3 && r <= 7) return r === 3 ? [255, 214, 90] : (r % 2 ? [192, 57, 43] : [244, 239, 227]);
  if (Math.hypot(c - 12.5, r - 2) < 1.6) return [255, 236, 170];
  if (r < 5) return [143 - r * 6, 192 - r * 4, 238];
  if (r < 7) return [96 + (c % 3) * 8, 150, 82];
  if (r === 7) return [228, 211, 160];
  const w = Math.sin(c * 0.9 + r * 1.7 - t * 3) * 10;   // a ripple, so the "video" moves
  return [47, 120 - (r - 8) * 6 + w, 168 - (r - 8) * 8 + w];
}
const lum = ([R, G, B]) => Math.round(Math.max(0, Math.min(255, 0.3 * R + 0.59 * G + 0.11 * B)));

function setup({ renderer, stage }) {
  const BG = new THREE.Color(0x101820), DAY = new THREE.Color(0x24445e), NIGHT = new THREE.Color(0x05080b);
  const scene = new THREE.Scene(); scene.background = BG.clone(); scene.fog = new THREE.Fog(0x101820, 26, 48);
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x1a1408, 0.9); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1d6, 1.8); key.position.set(-10, 10, 8); scene.add(key);
  const sunLight = new THREE.PointLight(0xffe7b0, 60, 30, 1.6); sunLight.position.copy(SUN); scene.add(sunLight);
  const grid = new THREE.GridHelper(240, 120, 0x2a3a46, 0x1c2830); scene.add(grid);
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); scene.add(o); return o; };

  // intro: the ATLAS missile, see-through, far down the room
  const ms = buildAtlasMissile(THREE, { booster: false }); ms.group.position.set(-60, 1.2, 0); scene.add(ms.group);
  if (ms.parts.glow) ms.parts.glow.visible = false;

  // the scene: sea, island, lighthouse, house and boat
  add(new THREE.CylinderGeometry(2.2, 2.3, 0.08, 18), L(0x2f78a8), LH, 0.04, 0);
  add(new THREE.CylinderGeometry(1.1, 1.25, 0.12, 12), L(0x6fa05a), LH, 0.1, 0);
  const warmMats = [];
  for (let k = 0; k < 4; k++) {
    const m = L(k % 2 ? 0xc0392b : 0xf4efe3, { emissive: 0xff6a20, emissiveIntensity: 0 }); warmMats.push(m);
    add(new THREE.CylinderGeometry(0.22 - k * 0.025, 0.25 - k * 0.025, 0.52, 10), m, LH, 0.42 + k * 0.52, 0);
  }
  const lamp = add(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8), L(0xffe27a, { emissive: 0xffd35a, emissiveIntensity: 0.8 }), LH, 2.3, 0); void lamp;
  const houseMat = L(0xe8d8b8, { emissive: 0xff6a20, emissiveIntensity: 0 }); warmMats.push(houseMat);
  add(new THREE.BoxGeometry(0.5, 0.34, 0.42), houseMat, LH + 0.55, 0.33, 0.45);
  const roof = add(new THREE.ConeGeometry(0.4, 0.28, 4), L(0xb5523b), LH + 0.55, 0.64, 0.45); roof.rotation.y = Math.PI / 4;
  const boatMat = L(0xf4efe3, { emissive: 0xff6a20, emissiveIntensity: 0 }); warmMats.push(boatMat);
  add(new THREE.BoxGeometry(0.6, 0.16, 0.24), boatMat, LH - 0.9, 0.14, 1.5);
  // the Sun
  add(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: 0xffe08a }), SUN.x, SUN.y, SUN.z);
  const halo = add(new THREE.IcosahedronGeometry(0.95, 1), new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.25, depthWrite: false }), SUN.x, SUN.y, SUN.z);

  // the optics bench: rail, lens, detector
  add(new THREE.BoxGeometry(12, 0.08, 0.3), L(0x3a4650), 37.5, 0.04, 0);
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const lensG = new THREE.SphereGeometry(1.1, 40, 20); lensG.scale(0.16, 1, 1);
  add(lensG, lensMat, LENS_X, AXIS_Y, 0);
  const rimT = add(new THREE.TorusGeometry(1.1, 0.04, 8, 48), new THREE.MeshStandardMaterial({ color: 0xe3b34a, metalness: 0.75, roughness: 0.3 }), LENS_X, AXIS_Y, 0); rimT.rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.12, AXIS_Y - 1.1, 0.12), L(0x5b6670), LENS_X, (AXIS_Y - 1.1) / 2 + 0.05, 0);
  add(new THREE.BoxGeometry(0.1, ROWS * TS + 0.25, COLS * TS + 0.25), L(0x1f5c3a), DET_X + 0.07, AXIS_Y, 0);
  add(new THREE.BoxGeometry(0.12, AXIS_Y - 1.0, 0.12), L(0x5b6670), DET_X + 0.07, (AXIS_Y - 1.0) / 2 + 0.05, 0);
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, TS * 0.9, TS * 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff }), COLS * ROWS);
  const dm = new THREE.Object3D(), col = new THREE.Color(), dark = new THREE.Color(0x163322);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { dm.position.set(DET_X, tileY(r), tileZ(c)); dm.updateMatrix(); tiles.setMatrixAt(r * COLS + c, dm.matrix); tiles.setColorAt(r * COLS + c, dark); }
  scene.add(tiles);

  // pixel "buckets": open tubes in front of two pixels, filled with electrons (blue)
  const buckets = [BRIGHT, DIM].map(([c, r]) => {
    const y = tileY(r), z = tileZ(c);
    const tube = add(new THREE.CylinderGeometry(0.065, 0.065, 0.6, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), DET_X - 0.31, y, z);
    tube.rotation.z = Math.PI / 2;
    const fill = add(new THREE.CylinderGeometry(0.058, 0.058, 1, 20), new THREE.MeshStandardMaterial({ color: 0x3d8bff, emissive: 0x3d8bff, emissiveIntensity: 0.9 }), DET_X - 0.02, y, z);
    fill.rotation.z = Math.PI / 2;
    return { tube, fill, y, z };
  });

  // a light wave from the Sun to the lighthouse
  const WN = 160, wavePos = new Float32Array(WN * 3), waveG = new THREE.BufferGeometry();
  waveG.setAttribute('position', new THREE.BufferAttribute(wavePos, 3));
  const waveMat = new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0 });
  const wave = new THREE.Line(waveG, waveMat); wave.frustumCulled = false; scene.add(wave);
  // focusing rays: from the top and base of the lighthouse, through three points of the lens, to one image point each
  const RP = new Float32Array(2 * 3 * 4 * 3), rayG = new THREE.BufferGeometry(); rayG.setAttribute('position', new THREE.BufferAttribute(RP, 3));
  const imgTop = new THREE.Vector3(DET_X, imgY(TOP), 0), imgBase = new THREE.Vector3(DET_X, imgY(BASE), 0);
  let o = 0;
  [[TOP, imgTop], [BASE, imgBase]].forEach(([p, q]) => [-0.85, 0, 0.85].forEach((ly) => { RP.set([p.x, p.y, p.z, LENS_X, AXIS_Y + ly, 0, LENS_X, AXIS_Y + ly, 0, q.x, q.y, q.z], o); o += 12; }));
  const rayMat = new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0 });
  const rays = new THREE.LineSegments(rayG, rayMat); rays.frustumCulled = false; scene.add(rays);
  const rayMatB = rayMat.clone(); rayMatB.color.set(0x78aaff);   // the base's rays in blue, so the crossing is clear
  const raysB = new THREE.LineSegments(rayG, rayMatB); raysB.frustumCulled = false; scene.add(raysB);
  rayG.setDrawRange(0, 12); raysB.geometry = rayG.clone(); raysB.geometry.setDrawRange(12, 12);

  // photons: small glowing balls that travel along paths
  const MAXP = 160, phot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAXP);
  for (let i = 0; i < MAXP; i++) phot.setColorAt(i, col.set(0xffd35a));
  phot.frustumCulled = false; scene.add(phot);
  const lensC = new THREE.Vector3(LENS_X, AXIS_Y, 0), houseP = new THREE.Vector3(LH + 0.55, 0.4, 0.45), boatP = new THREE.Vector3(LH - 0.9, 0.2, 1.5);
  const mid = new THREE.Vector3(LH, 1.4, 0);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const STREAMS = [   // [from, to, path points, photons in flight, seconds per trip, colour]
    [24.5, 31.5, [SUN, mid, lensC], 9, 2.4, 0xffd35a],
    [24.5, 31.5, [SUN, houseP, lensC], 5, 2.6, 0xffd35a],
    [31, 38, [mid, lensC], 6, 1.6, 0xff6a3a], [31, 38, [houseP, lensC], 5, 1.7, 0xff6a3a], [31, 38, [boatP, lensC], 4, 1.8, 0xff6a3a],
    [40.5, 52, [TOP, V(LENS_X, AXIS_Y + 0.85, 0), imgTop], 4, 1.9, 0xffd35a], [40.5, 52, [TOP, V(LENS_X, AXIS_Y - 0.85, 0), imgTop], 4, 1.9, 0xffd35a],
    [40.5, 52, [BASE, V(LENS_X, AXIS_Y + 0.85, 0), imgBase], 4, 1.9, 0x78aaff], [40.5, 52, [BASE, V(LENS_X, AXIS_Y - 0.85, 0), imgBase], 4, 1.9, 0x78aaff],
    [55, 68, [V(DET_X - 2.2, AXIS_Y, 0), V(DET_X - 0.62, buckets[0].y, buckets[0].z), V(DET_X - 0.05, buckets[0].y, buckets[0].z)], 14, 1.3, 0xffd35a],
    [55, 68, [V(DET_X - 2.2, AXIS_Y, 0), V(DET_X - 0.62, buckets[1].y, buckets[1].z), V(DET_X - 0.05, buckets[1].y, buckets[1].z)], 2, 1.3, 0xffd35a],
  ].map(([a, b, pts, n, per, c]) => {
    const lens = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), total = lens.reduce((x, y) => x + y, 0);
    return { a, b, pts, lens, total, n, per, c: new THREE.Color(c) };
  });
  const pv = new THREE.Vector3();
  function along(s, u) { let d = u * s.total, i = 0; while (i < s.lens.length - 1 && d > s.lens[i]) { d -= s.lens[i]; i++; } return pv.copy(s.pts[i]).lerp(s.pts[i + 1], Math.min(1, d / s.lens[i])); }

  // overlays: flash for the jump, spectrum strip, and the number/picture insert
  const flash = document.createElement('div'); flash.className = 'cl-flash'; stage.appendChild(flash);
  const spec = document.createElement('canvas'); spec.className = 'cl-spec'; stage.appendChild(spec);
  const box = document.createElement('div'); box.className = 'cl-pip cl-inset big';
  const cv = document.createElement('canvas'), tag = document.createElement('span'); box.append(cv, tag); stage.appendChild(box);
  const g2 = cv.getContext('2d'), gs = spec.getContext('2d');
  let CW = 1, CH = 1, SW = 1, SH = 1;

  function drawSpectrum(t) {
    const w = SW, h = SH, x0 = w * 0.04, x1 = w * 0.96, y0 = h * 0.18, bh = h * 0.34;
    gs.clearRect(0, 0, w, h);
    gs.fillStyle = 'rgba(8,12,16,.78)'; gs.fillRect(0, 0, w, h);
    // not to scale: visible light gets a wide slot so it can be read
    const segs = [[0, 0.07, 'UV'], [0.07, 0.33, 'Visible'], [0.33, 0.52, 'Near IR'], [0.52, 0.74, 'Mid-wave IR'], [0.74, 1, 'Long-wave IR']];
    const X = (f) => x0 + (x1 - x0) * f;
    gs.fillStyle = '#5a3a8a'; gs.fillRect(X(0), y0, X(0.07) - X(0), bh);
    const vis = gs.createLinearGradient(X(0.07), 0, X(0.33), 0);
    ['#7d3cff', '#3d6bff', '#2fc4ff', '#43d36a', '#f3e33a', '#ff9a2a', '#ff3b2a'].forEach((c, i, a) => vis.addColorStop(i / (a.length - 1), c));
    gs.fillStyle = vis; gs.fillRect(X(0.07), y0, X(0.33) - X(0.07), bh);
    const ir = gs.createLinearGradient(X(0.33), 0, X(1), 0); ir.addColorStop(0, '#7a1c14'); ir.addColorStop(1, '#2a0d0a');
    gs.fillStyle = ir; gs.fillRect(X(0.33), y0, X(1) - X(0.33), bh);
    gs.font = `600 ${Math.round(h * 0.13)}px Jost, sans-serif`; gs.textAlign = 'center'; gs.textBaseline = 'top';
    const hiVis = fade(t, 13, 18.6, 0.6), hiIR = fade(t, 18.5, 24, 0.6);
    segs.forEach(([a, b, name], i) => {
      const on = (i === 1 && hiVis > 0.5) || (i >= 2 && hiIR > 0.5);
      gs.fillStyle = on ? '#ffd35a' : '#d9e2d6'; gs.fillText(name, (X(a) + X(b)) / 2, y0 + bh + h * 0.08);
      if (i) { gs.fillStyle = 'rgba(0,0,0,.6)'; gs.fillRect(X(a) - 1, y0, 2, bh); }
    });
    const hx = hiIR > hiVis ? [X(0.33), X(1)] : [X(0.07), X(0.33)], hk = Math.max(hiVis, hiIR);
    if (hk > 0.01) { gs.strokeStyle = `rgba(255,211,90,${hk})`; gs.lineWidth = 3; gs.strokeRect(hx[0] + 2, y0 - 4, hx[1] - hx[0] - 4, bh + 8); }
    gs.fillStyle = '#8e9c93'; gs.font = `500 ${Math.round(h * 0.1)}px Jost, sans-serif`;
    gs.fillText('Shorter waves  \u2190            wavelength (not to scale)            \u2192  longer waves', w / 2, h * 0.02);
  }
  function drawInset(t) {
    g2.fillStyle = '#10171c'; g2.fillRect(0, 0, CW, CH);
    const cw = CW / COLS, ch = CH / ROWS;
    const shown = Math.floor(smooth(70.5, 76, t) * ROWS * COLS), gray = smooth(77, 79.5, t), colour = smooth(83, 85, t), numbersOn = 1 - smooth(78.5, 80.5, t);
    g2.font = `600 ${Math.round(Math.min(cw * 0.42, ch * 0.5))}px Jost, sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c; if (i >= shown && t < 81) continue;
      const px = basePixel(c, r, t > 85 ? t : 0), v = lum(px);
      const R = gray * (v * (1 - colour) + px[0] * colour), G = gray * (v * (1 - colour) + px[1] * colour), B = gray * (v * (1 - colour) + px[2] * colour);
      g2.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`; g2.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
      if (numbersOn > 0.01) { g2.fillStyle = v > 140 && gray > 0.5 ? `rgba(16,23,28,${numbersOn})` : `rgba(217,226,214,${numbersOn})`; g2.fillText(String(v), (c + 0.5) * cw, (r + 0.5) * ch); }
    }
    g2.strokeStyle = 'rgba(255,255,255,.12)'; g2.lineWidth = 1; g2.beginPath();
    for (let c = 1; c < COLS; c++) { g2.moveTo(c * cw, 0); g2.lineTo(c * cw, CH); }
    for (let r = 1; r < ROWS; r++) { g2.moveTo(0, r * ch); g2.lineTo(CW, r * ch); }
    g2.stroke();
  }

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 300);
  const tmpC = new THREE.Color(), pxC = new THREE.Color(), dir = new THREE.Vector3(), nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), pt = new THREE.Vector3();
  function render(t) {
    ms.setXray(smooth(1.5, 3.5, t));
    flash.style.opacity = Math.max(smooth(6.3, 7.3, t) * (1 - smooth(7.3, 8.6, t)), 0).toFixed(2);
    // day and night (infrared part)
    const night = fade(t, 31, 38.5, 1.2);
    scene.background.copy(BG).lerp(DAY, fade(t, 24.5, 31.5, 1.2) * 0.9).lerp(NIGHT, night); scene.fog.color.copy(scene.background);
    sunLight.intensity = 60 * (1 - 0.85 * night); key.intensity = 1.8 * (1 - 0.6 * night); hemi.intensity = 0.9 * (1 - 0.5 * night);
    halo.scale.setScalar(1 + 0.08 * Math.sin(t * 2));
    warmMats.forEach((m) => { m.emissiveIntensity = night * (0.75 + 0.15 * Math.sin(t * 3)); });

    // the travelling light wave
    const wo = fade(t, 9.5, 24, 0.8); waveMat.opacity = wo;
    if (wo > 0) {
      dir.subVectors(TOP, SUN); const len = dir.length(); dir.normalize(); nrm.crossVectors(dir, up).cross(dir).normalize();
      const lambda = 1.2 - 0.7 * fade(t, 13, 18.5, 0.8) + 1.2 * fade(t, 18.5, 24.5, 0.8);   // shorter for visible, longer for infrared
      for (let i = 0; i < WN; i++) { const u = i / (WN - 1); pt.copy(SUN).addScaledVector(dir, u * len).addScaledVector(nrm, 0.28 * Math.sin((u * len) / lambda * Math.PI * 2 - t * 6)); wavePos.set([pt.x, pt.y, pt.z], i * 3); }
      waveG.attributes.position.needsUpdate = true;
      waveMat.color.set(t > 18.5 ? 0xff6a3a : 0xffd35a);
    }
    // focusing rays and the upside-down image on the detector
    const ro = fade(t, 40.5, 52, 0.8); rayMat.opacity = ro; rayMatB.opacity = ro;
    const img = smooth(41.5, 46, t) * (1 - smooth(51.5, 53, t)) + smooth(80.5, 83, t);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = basePixel(COLS - 1 - c, ROWS - 1 - r);   // the lens turns the picture upside down (and left-right)
      pxC.setRGB(p[0] / 255, p[1] / 255, p[2] / 255, THREE.SRGBColorSpace);
      tiles.setColorAt(r * COLS + c, tmpC.copy(dark).lerp(pxC, Math.min(1, img)));
    }
    tiles.instanceColor.needsUpdate = true;
    // buckets fill with electrons
    const bk = fade(t, 53.5, 68.6, 0.8), drain = 1 - smooth(69, 71.5, t);
    const levels = [smooth(55.5, 64, t) * 0.95 * drain, smooth(55.5, 64, t) * 0.22 * drain];
    buckets.forEach((b, i) => {
      b.tube.visible = bk > 0.01 || t > 68.5 && t < 72; b.tube.material.opacity = 0.3 * Math.max(bk, fade(t, 53.5, 72, 0.8));
      const L = Math.max(0.001, levels[i] * 0.58); b.fill.visible = levels[i] > 0.005; b.fill.scale.set(1, L, 1); b.fill.position.x = DET_X - 0.02 - L / 2;
    });
    // photons
    let n = 0;
    STREAMS.forEach((s) => {
      const on = fade(t, s.a, s.b, 0.6); if (on <= 0) return;
      for (let k = 0; k < s.n && n < MAXP; k++) {
        const u = (((t - s.a) / s.per + k / s.n) % 1 + 1) % 1;
        dm.position.copy(along(s, u)); dm.scale.setScalar(on * (s.a >= 55 ? 0.55 : 1)); dm.updateMatrix(); phot.setMatrixAt(n, dm.matrix); phot.setColorAt(n, s.c); n++;
      }
    });
    phot.count = n; phot.instanceMatrix.needsUpdate = true; if (phot.instanceColor) phot.instanceColor.needsUpdate = true;

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(...cp); cam.lookAt(...cl);
    renderer.render(scene, cam);

    // overlays
    const so = fade(t, 10.6, 24, 0.6); spec.style.opacity = so.toFixed(2); spec.style.visibility = so > 0.01 ? 'visible' : 'hidden';
    if (so > 0.01) drawSpectrum(t);
    const io = Math.max(fade(t, 70.5, 81, 0.6), fade(t, 83.6, 90.2, 0.6));
    box.style.opacity = io.toFixed(2); box.style.visibility = io > 0.01 ? 'visible' : 'hidden';
    if (io > 0.01) {
      drawInset(t);
      const txt = t < 77 ? 'Pixel values: 0 = dark, 255 = bright' : t < 81 ? 'The same numbers, shown as shades' : 'The finished picture, frame after frame';
      if (tag.textContent !== txt) tag.textContent = txt;
    }
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) { return out.set(...LABEL_P[i]); },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, cv.clientWidth * pr); CH = Math.max(1, cv.clientHeight * pr); cv.width = CW; cv.height = CH;
      SW = Math.max(1, spec.clientWidth * pr); SH = Math.max(1, spec.clientHeight * pr); spec.width = SW; spec.height = SH;
    },
  };
}

document.querySelectorAll('[data-clip="eo101-fundamentals"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
