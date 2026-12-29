// GW 101 · Topic 6 "Performance: internal factors": a 3D clip with captions and a voice-over, made for desktop screens.
// How a seeker's characteristics (field of view, resolution, frame rate, sensitivity, stability) change what it can see.
// General camera ideas only, no real system's figures; the scene is a coastline and its boats under watch.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildCoast, BOAT as BOAT_AT, FAST as FAST_AT } from '/assets/eo101_coast.js';

const DUR = 108;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Field of view', t: 8 }, { name: 'Resolution', t: 34 }, { name: 'Frame rate', t: 60 },
  { name: 'Sensitivity & stability', t: 78 }, { name: 'Summary', t: 94.5 },
];
const CUES = [
  [0, 4, 'Topic 6 looks at the seeker\u2019s own characteristics, and how they shape what it can see.'],
  [4, 8, 'These are internal factors: field of view, resolution, frame rate, and a few others.'],
  [8, 12.5, 'Field of view is how wide an area the seeker sees at once, measured as an angle.'],
  [12.5, 17, 'A wide field of view covers a large area, so it is good for searching.'],
  [17, 21, 'But each object fills only a small part of the picture, so detail is low.'],
  [21, 25.5, 'A narrow field of view sees a small area, but objects look much larger.'],
  [25.5, 30, 'The catch: with a narrow view, it is easy to miss what happens outside it.'],
  [30, 34, 'Many seekers can zoom or switch between the two: wide to search, narrow to look closely.'],
  [34, 38.5, 'Resolution is how many pixels make up the picture.'],
  [38.5, 43, 'With only a few pixels on an object, you can just detect that something is there.'],
  [43, 47, 'With more pixels, you can recognise what kind of object it is: here, a boat.'],
  [47, 51.5, 'With many pixels, you can pick out details, such as its colour, cabin and mast.'],
  [51.5, 56, 'Distance matters too: the farther away an object is, the fewer pixels land on it.'],
  [56, 60, 'More pixels give more detail, but also more data to store, process and send.'],
  [60, 64.5, 'Frame rate is how many pictures the seeker takes each second.'],
  [64.5, 69, 'At a high frame rate, a fast boat moves smoothly across the picture.'],
  [69, 74, 'At a low frame rate, it jumps from place to place, and quick movements can be missed.'],
  [74, 78, 'Higher frame rates make motion easier to follow, but again mean more data.'],
  [78, 82, 'Sensitivity is how well the detector picks up faint light or heat.'],
  [82, 86.5, 'In dim light, a less sensitive detector gives a dark, grainy picture.'],
  [86.5, 90.5, 'Stability matters too. A narrow view magnifies every small shake.'],
  [90.5, 94.5, 'The gimbal and its stabilisation hold the picture steady.'],
  [94.5, 99, 'No single setting is best. Each choice trades one thing against another.'],
  [99, 103.5, 'Designers balance them against size, weight, power and cost.'],
  [103.5, 108.1, 'The right mix depends on the job. Try it yourself in the simulator below.'],
];
const TITLES = [
  [0, 4, 'Performance: internal factors', 'GW 101 \u00b7 Topic 6'],
  [8, 10.4, '1 \u00b7 Field of view', ''], [34, 36.4, '2 \u00b7 Resolution', ''], [60, 62.4, '3 \u00b7 Frame rate', ''],
  [78, 80.4, '4 \u00b7 Sensitivity & stability', ''],
];
const LABELS = [
  { text: 'EO seeker', dy: 60, show: [[4.2, 7.8]] },
  { text: 'Gimbal holds the view steady', dy: 64, show: [[90.8, 94.3]] },
];
const LOCAL = [[4.75, 0.1, 0], [4.55, 0.3, 0]];   // label anchors, in the missile's frame
// camera keys, relative to the missile (nose toward +x, sea toward +z); the camera sits on the land side
const KEYS = [
  [0, [10, 2.4, -9], [0.5, -0.6, 0]], [4, [8, 1.4, -5.5], [2.5, 0, 0]],
  [8, [-10, 8, -18], [18, -4, 8]], [85.5, [-11, 8.5, -19], [18, -4, 8]],
  [88, [6.4, 1.0, -3.2], [4.4, 0, 0]], [94, [5.9, 0.9, -2.8], [4.3, 0, 0]],
  [96.5, [10, 2.4, -9], [1, -0.4, 0]], [108, [11, 3, -10], [1, -0.4, 0]],
];
const SPEED = 1.5, ALT = 26, MZ = 12, X_START = -20;
const BOAT = new THREE.Vector3(...BOAT_AT);              // the boat the seeker studies
const FAST = new THREE.Vector3(...FAST_AT);              // where the fast boat crosses
const SUN_DIR = new THREE.Vector3(30, 60, 40).normalize();
const ROWS = [
  ['Field of view', 'Wide: more area to search \u00b7 Narrow: more detail'],
  ['Resolution', 'More pixels: more detail, but more data'],
  ['Frame rate', 'Higher: smoother motion, but more data'],
  ['Sensitivity', 'Higher: clearer pictures in dim light'],
  ['Stability', 'Steadier: sharp pictures in a narrow view'],
];

function setup({ renderer, stage }) {
  // seeker-view window: a second small 3D view through the seeker
  const pipBox = document.createElement('div'); pipBox.className = 'cl-pip';
  const pipCanvas = document.createElement('canvas'), grain = document.createElement('canvas'), pipTag = document.createElement('span');
  grain.width = 96; grain.height = 72;
  Object.assign(grain.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', imageRendering: 'pixelated', opacity: '0', pointerEvents: 'none' });
  pipBox.append(pipCanvas, grain, pipTag); stage.appendChild(pipBox);
  const gg = grain.getContext('2d'), gImg = gg.createImageData(96, 72);
  const pipR = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
  pipR.outputColorSpace = THREE.SRGBColorSpace; pipR.toneMapping = THREE.ACESFilmicToneMapping; pipR.toneMappingExposure = 1.05;
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '10%', right: 'auto', width: '80%', top: '7%', height: '66%' }); stage.appendChild(card);
  const gc = card.getContext('2d');
  let CW = 1, CH = 1, PW = 0, PH = 0, PR = 0, lastK = -1;

  // ---- world: the same low-poly coastline as Topics 4 and 5 ----
  const SKY = new THREE.Color(0x8fc0ee), FOGC = new THREE.Color(0xa9cdee), DUSK = new THREE.Color(0x2a3550);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.copy(SUN_DIR).multiplyScalar(80); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const { sb, lampMats, cloudMat } = buildCoast(THREE, scene);
  const col = new THREE.Color();

  // ---- the missile, and a see-through wedge that shows the seeker's field of view ----
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  const pipCam = new THREE.PerspectiveCamera(40, 4 / 3, 0.5, 900);
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 700);
  const wedgeG = new THREE.BufferGeometry(); wedgeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
  const wedgeM = new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const wedge = new THREE.Mesh(wedgeG, wedgeM); wedge.frustumCulled = false; scene.add(wedge);
  const edgeG = new THREE.BufferGeometry(); edgeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  const edgeM = new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0, fog: false });
  const edges = new THREE.LineSegments(edgeG, edgeM); edges.frustumCulled = false; scene.add(edges);
  const mPos = new THREE.Vector3(), nose = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const NDC = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const fillFov = (d) => 2 * Math.atan(5 / d) * 180 / Math.PI;   // a 10-unit-high view at the object

  function placeWedge(a) {
    wedge.visible = edges.visible = a > 0.01; wedgeM.opacity = 0.2 * a; edgeM.opacity = 0.85 * a;
    if (!wedge.visible) return;
    pipCam.updateMatrixWorld(); pipCam.updateProjectionMatrix();
    NDC.forEach(([x, y], i) => { corner[i].set(x, y, 0.5).unproject(pipCam).sub(nose).normalize().multiplyScalar(60).add(nose); });
    const p = wedgeG.attributes.position, e = edgeG.attributes.position;
    for (let i = 0; i < 4; i++) {
      const c1 = corner[i], c2 = corner[(i + 1) % 4];
      p.setXYZ(i * 3, nose.x, nose.y, nose.z); p.setXYZ(i * 3 + 1, c1.x, c1.y, c1.z); p.setXYZ(i * 3 + 2, c2.x, c2.y, c2.z);
      e.setXYZ(i * 2, nose.x, nose.y, nose.z); e.setXYZ(i * 2 + 1, c1.x, c1.y, c1.z);
      e.setXYZ(8 + i * 2, c1.x, c1.y, c1.z); e.setXYZ(8 + i * 2 + 1, c2.x, c2.y, c2.z);
    }
    p.needsUpdate = true; e.needsUpdate = true;
  }

  function drawGrain(t) {
    let s = (Math.floor(t * 24) * 7919 + 13) % 2147483647 || 1;
    const d = gImg.data;
    for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; const v = s & 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = (s >> 8) & 1 ? 150 : 0; }
    gg.putImageData(gImg, 0, 0);
  }

  function drawCard(a) {
    const w = CW, h = CH;
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.9)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textBaseline = 'middle'; gc.textAlign = 'center';
    gc.font = `800 ${Math.round(h * 0.085)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText('INTERNAL FACTORS AT A GLANCE', w / 2, h * 0.13);
    ROWS.forEach(([name, text], i) => {
      const y = h * (0.3 + i * 0.145), k = Math.min(1, Math.max(0, (a - i * 0.12) * 3));
      gc.globalAlpha = k;
      gc.fillStyle = 'rgba(255,255,255,.06)'; gc.fillRect(w * 0.05, y - h * 0.06, w * 0.9, h * 0.12);
      gc.textAlign = 'left'; gc.font = `700 ${Math.round(h * 0.06)}px Jost, sans-serif`; gc.fillStyle = '#cbbd92'; gc.fillText(name, w * 0.08, y);
      gc.font = `500 ${Math.round(h * 0.055)}px Jost, sans-serif`; gc.fillStyle = '#d9e2d6'; gc.fillText(text, w * 0.34, y);
      gc.globalAlpha = 1;
    });
  }

  function render(t) {
    mPos.set(X_START + t * SPEED, ALT + Math.sin(t * 1.1) * 0.12, MZ);
    const jit = fade(t, 86.8, 91.2, 0.8);
    ms.group.position.copy(mPos); ms.group.rotation.x = Math.sin(t * 0.7) * 0.03 + jit * 0.025 * Math.sin(t * 29);
    ms.group.rotation.z = jit * 0.012 * Math.sin(t * 23 + 1);
    ms.setXray(smooth(88, 89.5, t) * (1 - smooth(94, 95, t)));
    ms.mat.gimbal.emissive.set(0xffd35a); ms.mat.gimbal.emissiveIntensity = fade(t, 90.8, 94.3, 0.5) * (0.6 + 0.3 * Math.sin(t * 6));

    // the fast boat races across, over and over; it is on the water only for the frame-rate part
    sb.visible = t > 61 && t < 78.5;
    sb.position.set(FAST.x, FAST.y, FAST.z + ((t * 8) % 36) - 18);

    // dim light for sensitivity
    const dusk = fade(t, 81.6, 86.6, 1.2);
    scene.background.copy(SKY).lerp(DUSK, dusk * 0.85); scene.fog.color.copy(FOGC).lerp(DUSK, dusk * 0.85);
    const lk = 1 - 0.8 * dusk;
    hemi.intensity = 1.15 * lk; sun.intensity = 2.3 * lk; rim.intensity = 1.0 * lk; cloudMat.emissiveIntensity = 0.6 * lk;
    lampMats.forEach((m) => { m.emissiveIntensity = 0.6 + dusk * 1.4; });

    // what the seeker points at, and how wide it looks
    nose.set(4.75, 0, 0); ms.group.localToWorld(nose);
    const fps = t >= 60.5 && t < 78.5;
    aim.copy(fps ? FAST : BOAT);
    const dist = nose.distanceTo(aim), fill = fillFov(dist);
    const nar = Math.min(1, smooth(20.6, 22.4, t) * (1 - smooth(29.4, 30.6, t)) + smooth(31.4, 33.6, t));
    const far = smooth(51.6, 54.5, t) * (1 - smooth(56, 57.5, t));
    let fov = t < 34 ? 40 + (fill - 40) * nar : fill * (1 + 4 * far);
    if (fps) fov = fill * 1.8;
    if (t >= 86.5) fov = fill * 0.8;
    dir.subVectors(aim, nose).normalize();
    if (jit > 0) { dir.y += jit * 0.012 * (Math.sin(t * 31) + 0.6 * Math.sin(t * 47 + 2)); dir.z += jit * 0.012 * (Math.sin(t * 27 + 1) + 0.6 * Math.sin(t * 41)); dir.normalize(); }
    ms.aimSeeker(tmp.copy(dir));
    pipCam.position.copy(nose); pipCam.lookAt(tmp.copy(nose).addScaledVector(dir, 50));
    pipCam.fov = fov; pipCam.aspect = 4 / 3;
    placeWedge(fade(t, 9, 34, 0.8));

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(mPos.x + cp[0], mPos.y + cp[1], mPos.z + cp[2]); cam.lookAt(mPos.x + cl[0], mPos.y + cl[1], mPos.z + cl[2]);
    renderer.render(scene, cam);

    // seeker view, hidden while a chapter title is up
    const pipOn = Math.max(fade(t, 10.4, 33.8, 0.6), fade(t, 36.4, 59.8, 0.6), fade(t, 62.4, 77.8, 0.6), fade(t, 80.4, 94.3, 0.6));
    pipBox.style.opacity = pipOn.toFixed(2); pipBox.style.visibility = pipOn > 0.01 ? 'visible' : 'hidden';
    if (pipOn > 0.01) {
      pipBox.style.width = '40%';
      // resolution: how many pixels the picture is made of
      const N = t >= 38.5 && t < 43 ? 8 : t >= 43 && t < 47 ? 20 : t >= 51.5 && t < 56 ? 40 : 0;
      const cw = Math.max(1, pipCanvas.clientWidth), ch = Math.max(1, pipCanvas.clientHeight);
      const pr = N ? N / cw : Math.min(window.devicePixelRatio || 1, 2);
      let draw = true;
      if (cw !== PW || ch !== PH || pr !== PR) { PW = cw; PH = ch; PR = pr; pipR.setPixelRatio(pr); pipR.setSize(PW, PH, false); lastK = -1; }
      pipCanvas.style.imageRendering = N ? 'pixelated' : '';
      // frame rate: at a low rate the picture only changes a few times a second
      const slow = t >= 69.2 && t < 74;
      if (slow) { const k = Math.floor(t * 2.5); draw = k !== lastK; lastK = k; } else lastK = -1;
      if (draw) {
        pipCam.aspect = PW / PH; pipCam.updateProjectionMatrix();
        wedge.visible = edges.visible = false;
        const fn = scene.fog.near, ff = scene.fog.far; scene.fog.near = 320; scene.fog.far = 900;
        pipR.render(scene, pipCam);
        scene.fog.near = fn; scene.fog.far = ff;
      }
      const gr = fade(t, 82.2, 86.4, 0.6); grain.style.opacity = (gr * 0.85).toFixed(2);
      if (gr > 0.01) drawGrain(t);
      const px = (n) => `${n} \u00d7 ${Math.round(n * 3 / 4)} pixels`;
      const txt = t < 34 ? `Seeker view \u00b7 ${nar < 0.5 ? 'wide' : 'narrow'} field of view, ${Math.round(fov)}\u00b0`
        : t < 60 ? (N ? `Seeker view \u00b7 ${px(N)}` : 'Seeker view \u00b7 full resolution')
        : t < 78 ? `Seeker view \u00b7 ${slow ? 'low frame rate' : 'high frame rate'}`
        : t < 86.5 ? (gr > 0.3 ? 'Seeker view \u00b7 dim light, low sensitivity' : 'Seeker view')
        : jit > 0.3 ? 'Seeker view \u00b7 narrow view, shaking' : 'Seeker view \u00b7 narrow view, stabilised';
      if (pipTag.textContent !== txt) pipTag.textContent = txt;
    }

    const co = fade(t, 95, 108.4, 0.8); card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (co > 0.01) drawCard((t - 95) / 2.5);
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) { out.set(...LOCAL[i]); return ms.group.localToWorld(out); },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
      PW = 0;   // the seeker view re-sizes itself on the next frame
    },
  };
}

document.querySelectorAll('[data-clip="eo101-performance"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
