// GW 101 · Topic 2 "Components of an EO seeker": a 1:30 3D clip with captions and a voice-over.
// In a low-poly workshop the generic missile's seeker comes apart front to back: dome, gimbal, optics, detector,
// cooler and electronics, each with what it is for and what it does. General, public-level information only.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';

const DUR = 90;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Dome', t: 9.5 }, { name: 'Gimbal', t: 22 }, { name: 'Optics', t: 38 },
  { name: 'Detector', t: 52 }, { name: 'Cooler', t: 66 }, { name: 'Electronics', t: 75 }, { name: 'Recap', t: 84 },
];
const CUES = [
  [0, 5, 'Back in the workshop. Let’s open up the seeker.'],
  [5, 9.5, 'We’ll take it apart, from front to back.'],
  [9.5, 15.5, 'The dome is the seeker’s window. It keeps out air, rain and dust.'],
  [15.5, 19, 'It must be clear to the light the camera uses.'],
  [19, 22, 'Infrared domes are made of special crystals, not ordinary glass.'],
  [22, 28, 'Behind it sits the gimbal: a small pan-and-tilt platform.'],
  [28, 33, 'Its motors point the camera without turning the whole missile.'],
  [33, 38, 'Gyros sense every shake, so the gimbal can hold the picture steady.'],
  [38, 44, 'The optics collect incoming light and focus it to a sharp point.'],
  [44, 48, 'A wide view helps to scan a large area.'],
  [48, 52, 'A narrow view shows fine detail, like zooming in.'],
  [52, 58, 'The detector is a grid of tiny pixels. Each one measures light.'],
  [58, 66, 'Together, the pixels turn the focused light into an electrical picture.'],
  [66, 70.5, 'Infrared detectors are kept very cold by a tiny cooler.'],
  [70.5, 75, 'Otherwise their own warmth would blur the heat picture.'],
  [75, 79.5, 'The electronics read every pixel many times a second.'],
  [79.5, 84, 'They clean up noise and contrast, then send out clear video.'],
  [84, 88, 'Dome, gimbal, optics, detector, cooler and electronics.'],
  [88, 90.1, 'Together, they make one EO seeker.'],
];
const TITLES = [
  [0, 5, 'Components of an EO seeker', 'GW 101 · Topic 2'],
  [9.5, 11.9, '1 · Dome', 'The window'], [22, 24.4, '2 · Gimbal', 'Pointing and steadying'],
  [38, 40.4, '3 · Optics', 'Collect and focus'], [52, 54.4, '4 · Detector', 'Light into signals'],
  [66, 68.4, '5 · Cooler', 'For infrared'], [75, 77.4, '6 · Electronics', 'Making the picture'],
  [84, 86.2, 'All together', ''],
];
const ALL = [86.2, 88.4];   // every label at once, in the overview
const LABELS = [
  { text: 'Dome (window)', dy: 64, show: [[12.1, 22], ALL] },
  { text: 'Gimbal and motors', dy: 50, show: [[24.6, 38], [...ALL, 112]] },
  { text: 'Optics (lens)', dy: -36, show: [[40.6, 52], ALL] },
  { text: 'Detector', dy: -80, show: [[54.6, 66], ALL] },
  { text: 'Cooler', dy: 64, show: [[68.6, 75], ALL] },
  { text: 'Electronics', dy: -40, show: [[77.6, 84], ALL] },
];
// how far each part slides forward in the exploded view (missile units)
const OFF = { dome: 2.4, gimbal: 1.5, detector: 0.9, cooler: 0.45, electronics: 0 };
const KEYS = [   // [time, camera position, look-at], missile nose toward +x, bench at the back wall
  [0, [1.5, 3.4, 11.5], [1, -0.2, 0]], [4.5, [2.5, 2.4, 9], [2, 0, 0]],
  [6.5, [6.2, 1.3, 5.6], [4.8, 0, 0]], [9.5, [6.2, 1.5, 6.6], [5.6, 0, 0]],
  [11, [8.4, 0.6, 2.9], [7.15, 0, 0]], [21, [7.9, 0.9, 2.7], [7.1, 0, 0]],
  [23, [7.0, 0.55, 2.2], [6.15, 0, 0]], [37, [6.6, 0.8, 2.5], [6.15, 0, 0]],
  [39.5, [7.3, 1.1, 4.8], [7.1, 0, 0]], [51, [7.0, 1.2, 5.0], [6.9, 0, 0]],
  [53.5, [6.0, 0.35, 2.4], [5.5, -0.18, 0]], [65, [5.85, 0.5, 2.5], [5.5, -0.18, 0]],
  [67, [5.2, 0.55, 1.9], [4.7, 0, 0]], [74, [5.1, 0.7, 2.0], [4.7, 0, 0]],
  [76, [4.3, 1.0, 2.6], [3.65, 0, 0]], [83, [4.1, 1.1, 2.7], [3.65, 0, 0]],
  [85, [5.6, 1.4, 6.6], [5.3, 0, 0]], [87.5, [5.4, 1.5, 6.8], [5.2, 0, 0]],
  [90, [3.4, 2.4, 9.5], [2, 0, 0]],
];

// ---- the little picture used for the detector and electronics inserts ----
const COLS = 16, ROWS = 12;
function basePixel(c, r) {
  if (c === 4 && r >= 3 && r <= 7) return r === 3 ? [255, 214, 90] : (r % 2 ? [192, 57, 43] : [244, 239, 227]);   // lighthouse
  if (Math.hypot(c - 12.5, r - 2) < 1.6) return [255, 236, 170];                                                    // sun
  if (r < 5) return [143 - r * 6, 192 - r * 4, 238];                                                                 // sky
  if (r < 7) return [96 + (c % 3) * 8, 150, 82];                                                                     // land
  if (r === 7) return [228, 211, 160];                                                                               // beach
  return [47, 120 - (r - 8) * 6, 168 - (r - 8) * 8];                                                                 // sea
}
const NOISE = Array.from({ length: COLS * ROWS }, (_, i) => Math.sin(i * 12.9898) * 43758.5453 % 1);

function setup({ renderer, stage }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x46525c);
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3a3530, 1.1));
  const key = new THREE.DirectionalLight(0xfff1d6, 2.2); key.position.set(4, 9, 10); scene.add(key);
  const rim = new THREE.DirectionalLight(0x78aaff, 0.9); rim.position.set(-8, 4, -6); scene.add(rim);
  const lampLight = new THREE.PointLight(0xffd9a0, 18, 14, 2); lampLight.position.set(3, 3.2, 0.5); scene.add(lampLight);
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
  const boxM = (sx, sy, sz, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); scene.add(o); return o; };

  // ---- workshop: floor, back wall with pegboard and window, bench, tools ----
  boxM(40, 0.2, 24, 2, -2.1, 2, L(0x7d858c));
  boxM(40, 12, 0.3, 2, 3.8, -3.6, L(0x5b6670));
  boxM(40, 0.5, 0.35, 2, -1.75, -3.4, L(0x4a535b));                                  // skirting
  const peg = boxM(4.2, 2.4, 0.08, -1.8, 2.3, -3.42, L(0xa8875a));
  const pegDot = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6), L(0x6e5236), 13 * 7);
  const d = new THREE.Object3D(); let n = 0;
  for (let i = 0; i < 13; i++) for (let j = 0; j < 7; j++) { d.position.set(-3.7 + i * 0.32, 1.3 + j * 0.32, -3.37); d.rotation.x = Math.PI / 2; d.updateMatrix(); pegDot.setMatrixAt(n++, d.matrix); }
  scene.add(pegDot); void peg;
  boxM(0.14, 1.2, 0.06, -3.1, 2.3, -3.33, L(0xc0392b)); boxM(0.5, 0.16, 0.06, -3.1, 2.95, -3.33, L(0x9aa2a9));   // hammer
  boxM(0.12, 1.0, 0.06, -2.3, 2.2, -3.33, L(0x7f8c8d)); boxM(0.36, 0.3, 0.06, -2.3, 2.8, -3.33, L(0x7f8c8d));    // wrench
  boxM(0.9, 0.4, 0.06, -1.2, 2.6, -3.33, L(0xe3b34a)); boxM(0.5, 0.6, 0.06, -1.2, 2.1, -3.33, L(0x2c3e50));       // drill
  boxM(3.2, 2.2, 0.1, 7.5, 2.6, -3.42, L(0x4a3620));                                    // window frame
  boxM(2.9, 1.9, 0.06, 7.5, 2.6, -3.36, L(0xbfe3ff, { emissive: 0x9cc8ee, emissiveIntensity: 0.7 }));
  boxM(0.08, 1.9, 0.08, 7.5, 2.6, -3.3, L(0x4a3620)); boxM(2.9, 0.08, 0.08, 7.5, 2.6, -3.3, L(0x4a3620));
  const wood = L(0xa57b4f), woodD = L(0x6e5238);
  boxM(12, 0.16, 2.6, 2.2, -0.93, -0.6, wood);
  [[-3.5, 0.4], [-3.5, -1.6], [7.9, 0.4], [7.9, -1.6]].forEach(([x, z]) => boxM(0.18, 1.1, 0.18, x, -1.55, z, woodD));
  boxM(11.6, 0.1, 2.2, 2.2, -1.75, -0.6, woodD);                                         // lower shelf
  [-1.4, 2.0].forEach((x) => { boxM(0.5, 0.42, 0.9, x, -0.64, 0, L(0x3b4248)); boxM(0.52, 0.06, 0.92, x, -0.43, 0, L(0x2b3136)); });   // cradles
  boxM(1.0, 0.5, 0.6, -2.9, -0.6, -1.4, L(0xc0392b)); boxM(1.0, 0.1, 0.62, -2.9, -0.3, -1.4, L(0x9c2f23));       // toolbox
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.45, 12, 1, true), L(0x2f6f5e, { side: THREE.DoubleSide }));
  lampShade.position.set(3, 3.4, 0.5); scene.add(lampShade);
  boxM(0.03, 3, 0.03, 3, 5.1, 0.5, L(0x222222));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); bulb.position.set(3, 3.2, 0.5); scene.add(bulb);

  // ---- the missile on its cradles, and the seeker's parts ----
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  if (ms.parts.glow) ms.parts.glow.visible = false;   // engine off in the workshop
  ms.mat.glass.emissive = new THREE.Color(0x78aaff); ms.mat.glass.emissiveIntensity = 0;
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 200);

  // light rays through the optics (front -> lens -> detector)
  const NR = 10, rayPos = new Float32Array(NR * 4 * 3);
  const rayG = new THREE.BufferGeometry(); rayG.setAttribute('position', new THREE.BufferAttribute(rayPos, 3));
  const rayMat = new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0 });
  const rays = new THREE.LineSegments(rayG, rayMat); rays.frustumCulled = false; scene.add(rays);

  // 2D insert: the detector's pixel grid, and the raw/cleaned picture
  const box = document.createElement('div'); box.className = 'cl-pip cl-inset';
  const cv = document.createElement('canvas'), tag = document.createElement('span'); box.append(cv, tag); stage.appendChild(box);
  const g2 = cv.getContext('2d'); let CW = 1, CH = 1;
  function drawInset(mode, k) {
    g2.fillStyle = '#10171c'; g2.fillRect(0, 0, CW, CH);
    const cw = CW / COLS, ch = CH / ROWS, reveal = Math.floor(k * COLS * ROWS);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c; let [R, G, B] = basePixel(c, r);
      if (mode === 'grid' && i >= reveal) continue;
      if (mode === 'clean') {   // raw = noisy and flat; cleaned = sharp
        const raw = 1 - k, nz = (NOISE[i] - 0.5) * 140 * raw, flat = 0.45 * raw;
        R = R * (1 - flat) + 128 * flat + nz; G = G * (1 - flat) + 128 * flat + nz; B = B * (1 - flat) + 128 * flat + nz;
      }
      g2.fillStyle = `rgb(${Math.max(0, Math.min(255, R | 0))},${Math.max(0, Math.min(255, G | 0))},${Math.max(0, Math.min(255, B | 0))})`;
      g2.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
    if (mode === 'grid') {
      g2.strokeStyle = 'rgba(255,255,255,.28)'; g2.lineWidth = 1; g2.beginPath();
      for (let c = 1; c < COLS; c++) { g2.moveTo(c * cw, 0); g2.lineTo(c * cw, CH); }
      for (let r = 1; r < ROWS; r++) { g2.moveTo(0, r * ch); g2.lineTo(CW, r * ch); }
      g2.stroke();
    }
  }

  const v = new THREE.Vector3(), aim = new THREE.Vector3();
  const pulse = (t, a, b) => fade(t, a, b, 0.8) * (0.55 + 0.45 * Math.sin(t * 4));
  function render(t) {
    const e = smooth(7, 10, t) * (1 - smooth(87.5, 90, t));
    ms.explode(e, OFF);
    ms.setXray(smooth(5, 7, t));
    // gimbal: looks around while its motors are shown, otherwise faces forward
    const gs = fade(t, 27.5, 37.5, 1.2);
    ms.aimSeeker(aim.set(1, 0.3 * Math.sin((t - 27.5) * 1.3) * gs, 0.4 * Math.sin((t - 27.5) * 0.9) * gs));
    // highlight the part being explained
    ms.mat.glass.emissiveIntensity = pulse(t, 10.5, 22) * 0.6;
    ms.mat.gimbal.emissiveIntensity = pulse(t, 23, 38) * 0.5;
    ms.mat.gyro.emissiveIntensity = fade(t, 33, 38, 0.4) * (Math.sin(t * 14) > 0 ? 1.4 : 0.2);
    ms.mat.lens.emissiveIntensity = 0.6 + pulse(t, 39, 52) * 1.2;
    ms.mat.detector.emissiveIntensity = pulse(t, 53, 66) * 1.2;
    ms.mat.cooler.emissiveIntensity = fade(t, 67, 75, 1) * (0.9 + 0.3 * Math.sin(t * 3));
    ms.mat.pcb.emissiveIntensity = pulse(t, 76, 84) * 1.1;

    // rays: from in front of the dome, through the lens rim, to one point on the detector
    const ro = fade(t, 40, 52, 0.8); rayMat.opacity = ro;
    if (ro > 0) {
      const spread = 0.45 + 0.5 * fade(t, 44, 48, 0.8) - 0.25 * fade(t, 48, 52.5, 0.8);
      const lx = 4.66 + ms.seeker.gimbal.position.x, dx = 4.38 + ms.seeker.detector.position.x;
      for (let i = 0; i < NR; i++) {
        const a = i / NR * Math.PI * 2, cy = Math.cos(a), cz = Math.sin(a), o = i * 12;
        rayPos.set([10, cy * spread, cz * spread, lx, cy * 0.16, cz * 0.16, lx, cy * 0.16, cz * 0.16, dx, 0, 0], o);
      }
      rayG.attributes.position.needsUpdate = true;
    }

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(...cp); cam.lookAt(...cl);
    renderer.render(scene, cam);

    // inserts
    const det = fade(t, 54.6, 66, 0.6), ele = fade(t, 77.6, 84, 0.6), on = Math.max(det, ele);
    box.style.opacity = on.toFixed(2); box.style.visibility = on > 0.01 ? 'visible' : 'hidden';
    if (on > 0.01) {
      let txt;
      if (det > 0.01) { drawInset('grid', smooth(55.5, 63.5, t)); txt = 'Detector: each square is one pixel'; }
      else { const k = smooth(79.8, 82.2, t); drawInset('clean', k); txt = k < 0.5 ? 'Raw picture from the detector' : 'Cleaned-up picture'; }
      if (tag.textContent !== txt) tag.textContent = txt;
    }
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      const S = ms.seeker;
      const p = [[4.75 + S.dome.position.x, 0.42, 0], [4.66 + S.gimbal.position.x, 0.33, 0], [4.72 + S.gimbal.position.x, -0.2, 0],
        [4.36 + S.detector.position.x, -0.14, 0], [4.25 + S.cooler.position.x, 0.09, 0], [3.7, -0.3, 0.1]][i];
      return ms.group.localToWorld(out.set(...p));
    },
    resize() { const pr = Math.min(window.devicePixelRatio || 1, 2); CW = Math.max(1, cv.clientWidth * pr); CH = Math.max(1, cv.clientHeight * pr); cv.width = CW; cv.height = CH; },
  };
}

document.querySelectorAll('[data-clip="eo101-parts"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
