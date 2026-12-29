// GW 101 · Topic 1 "What is an EO seeker?": a 1:30 3D clip with captions and a voice-over.
// Surveillance framing only: the seeker watches a coastline and builds a picture. Built from public, general information.
// The story below is written on a 58-second scale and played at 90 seconds (S), so nothing feels rushed.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';

const S = 90 / 58;
const sc = (a) => a * S;
const CHAPTERS = [{ name: 'What', t: 0 }, { name: 'Why', t: sc(18) }, { name: 'Where', t: sc(37) }];
const CUES = [
  [0, 4.5, 'This is our generic missile. Let’s look at its nose.'],
  [4.5, 9, 'EO stands for electro-optical: it works with light.'],
  [9, 13.5, 'An EO seeker is a camera system behind this glass dome.'],
  [13.5, 18, 'It turns light from the scene into a live picture.'],
  [18, 22.5, 'Why use light? Because light carries lots of detail.'],
  [22.5, 27, 'Shapes, edges and textures make things easy to recognise.'],
  [27, 31.5, 'It’s passive: it only receives light and sends nothing out.'],
  [31.5, 37, 'Visible cameras work by day. Infrared cameras see heat, even at night.'],
  [37, 41.5, 'Where is it? Right at the front, so nothing blocks the view.'],
  [41.5, 46, 'The clear dome protects the optics and lets the light in.'],
  [46, 50.5, 'A lens on a gimbal can turn to look around.'],
  [50.5, 54.5, 'A detector turns light into signals, and electronics make the picture.'],
  [54.5, 58.1, 'Dome, lens, detector, electronics: that’s an EO seeker.'],
].map(([a, b, x]) => [sc(a), sc(b), x]);
const TITLES = [
  [0, 4.2, 'What is an EO seeker?', 'GW 101 · Topic 1'],
  [18, 21.6, 'Why use one?', 'Part 2'],
  [37, 40.6, 'Where is it?', 'Part 3 · inside a generic missile'],
].map(([a, b, x, y]) => [sc(a), sc(b), x, y]);
const LABEL_P = [[4.9, 0.28, 0], [4.68, -0.18, 0.1], [4.36, 0.12, 0.12], [3.74, -0.2, 0.2]];   // in the missile's own frame
const LABELS = [
  { text: 'Clear dome', dy: 78, show: [[sc(41.5), sc(56.6)]] },
  { text: 'Lens on a gimbal', dy: -58, show: [[sc(46), sc(56.6)]] },
  { text: 'Detector', dy: 40, show: [[sc(50.5), sc(56.6)]] },
  { text: 'Electronics', dy: -34, show: [[sc(50.5), sc(56.6)]] },
];
// Camera keys, relative to the missile, on the 58-second story scale
const KEYS = [
  [0, [10, 2.4, 9], [0.5, -0.6, 0]], [3.6, [9, 1.6, 6.5], [2, 0, 0]],
  [5, [7.6, 0.8, 3.3], [4.4, 0, 0]], [12.6, [6.6, 1.1, 2.4], [4.6, 0, 0]],
  [15.4, [2, 7, 16], [8, -9, -8]], [18, [-2, 7, 15], [9, -10, -8]],
  [36, [-10, 6, 11], [12, -12, -9]],
  [39.5, [3.6, 0.7, 4.6], [3.9, 0, 0]], [45.5, [4.7, 0.6, 2.9], [4.5, 0, 0]],
  [50, [4.1, 0.5, 3.2], [4.15, 0, 0]], [54.5, [4.0, 0.9, 3.6], [4.15, 0, 0]],
  [58, [8, 2.4, 8.5], [2.5, 0, 0]],
];
const SPEED = 7, ALT = 45;

function setup({ renderer, stage }) {
  // seeker-view window (a second small 3D view)
  const pipBox = document.createElement('div'); pipBox.className = 'cl-pip';
  const pipCanvas = document.createElement('canvas'), pipTag = document.createElement('span');
  pipBox.append(pipCanvas, pipTag); stage.appendChild(pipBox);
  const pipR = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
  pipR.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); pipR.outputColorSpace = THREE.SRGBColorSpace; pipR.toneMapping = THREE.ACESFilmicToneMapping; pipR.toneMappingExposure = 1.05;

  // ---- world: sky, sea and a low-poly coastline the seeker watches ----
  const SKY = new THREE.Color(0x8fc0ee);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.set(30, 60, 40); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const X0 = -40, XL = 720, XC = X0 + XL / 2, XW = XL + 400;   // the flight covers 90 s x SPEED = 630 units
  const seaG = new THREE.PlaneGeometry(XW, 320, 150, 40); const sp = seaG.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, rnd() * 0.7); seaG.computeVertexNormals();
  const sea = new THREE.Mesh(seaG, L(0x2f78a8)); sea.rotation.x = -Math.PI / 2; sea.position.set(XC, 0, 120); scene.add(sea);
  const land = new THREE.Mesh(new THREE.BoxGeometry(XW, 2, 260), L(0x6fa05a)); land.position.set(XC, 0, -152); scene.add(land);
  const beach = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.4, 10), L(0xe4d3a0)); beach.position.set(XC, 0, -20); scene.add(beach);
  const road = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.1, 2.2), L(0x6b6f72)); road.position.set(XC, 0.5, -34); scene.add(road);
  const warm = [road.material];   // things that glow in the infrared view

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function inst(geo, material, n, place) {
    const m = new THREE.InstancedMesh(geo, material, n);
    for (let i = 0; i < n; i++) { const c = place(i, dummy); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (c != null) m.setColorAt(i, col.set(c)); }
    scene.add(m); return m;
  }
  inst(new THREE.CylinderGeometry(1, 1, 1, 7), L(0xffffff), 96, (i, d) => {   // sandy and grassy bites along the shore
    const sand = i % 2 === 0; d.position.set(X0 + rnd() * XL, 0.2, sand ? -14 - rnd() * 3 : -26 + rnd() * 3); d.scale.set(4 + rnd() * 7, 1, 3 + rnd() * 4); d.rotation.y = rnd() * 3; return sand ? 0xe4d3a0 : 0x6fa05a;
  });
  inst(new THREE.IcosahedronGeometry(1, 0), L(0xffffff), 124, (i, d) => {      // hills
    d.position.set(X0 + rnd() * XL, 0, -55 - rnd() * 140); d.scale.set(10 + rnd() * 16, 3 + rnd() * 6, 9 + rnd() * 14); d.rotation.y = rnd() * 3;
    return [0x5d9150, 0x7aa862, 0x4f7f46, 0x8aa86a][i % 4];
  });
  inst(new THREE.ConeGeometry(1, 3, 6), L(0xffffff), 580, (i, d) => {          // trees
    d.position.set(X0 + rnd() * XL, 1.4, -38 - rnd() * 60); const k = 0.8 + rnd() * 0.9; d.scale.set(k, k, k); return [0x2f6b3a, 0x3d7d44, 0x285c33][i % 3];
  });
  const houseMat = L(0xffffff); warm.push(houseMat);
  const houses = [];
  for (let c = 0; c < 12; c++) { const cx = X0 + 20 + c * 58 + rnd() * 20; for (let k = 0; k < 7; k++) houses.push([cx + (rnd() - 0.5) * 22, -28 - rnd() * 6 - (k % 2) * 8]); }
  inst(new THREE.BoxGeometry(2.6, 1.8, 2.2), houseMat, houses.length, (i, d) => { d.position.set(houses[i][0], 1.4, houses[i][1]); d.rotation.y = (rnd() - 0.5) * 0.4; return [0xf4efe3, 0xe8d8b8, 0xdfe6ea][i % 3]; });
  inst(new THREE.ConeGeometry(2.1, 1.3, 4), L(0xffffff), houses.length, (i, d) => { d.position.set(houses[i][0], 2.95, houses[i][1]); d.rotation.y = Math.PI / 4; return [0xb5523b, 0x8a4a3a, 0x5d6b78][i % 3]; });
  const boats = []; for (let i = 0; i < 46; i++) boats.push([X0 + rnd() * XL, 8 + rnd() * 70, rnd() * 3]);
  const hullMat = L(0xffffff); warm.push(hullMat);
  inst(new THREE.BoxGeometry(3.4, 0.8, 1.3), hullMat, boats.length, (i, d) => { d.position.set(boats[i][0], 0.5, boats[i][1]); d.rotation.y = boats[i][2]; return i % 3 ? 0xf4efe3 : 0xc0392b; });
  inst(new THREE.BoxGeometry(1.2, 0.8, 0.9), L(0xdfe6ea), boats.length, (i, d) => { d.position.set(boats[i][0], 1.2, boats[i][1]); d.rotation.y = boats[i][2]; return null; });
  inst(new THREE.BoxGeometry(6, 0.12, 0.9), L(0xe8f4fb), boats.length, (i, d) => { const a = boats[i][2]; d.position.set(boats[i][0] - Math.cos(a) * 4.4, 0.35, boats[i][1] + Math.sin(a) * 4.4); d.rotation.y = a; return null; });
  [60, 250, 430, 610].forEach((x) => {   // lighthouses
    const lh = new THREE.Group(); lh.position.set(x, 0, -17); scene.add(lh);
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.85 - k * 0.1, 0.95 - k * 0.1, 2, 10), L(k % 2 ? 0xc0392b : 0xf4efe3)); s.position.y = 1 + k * 2; lh.add(s); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 8), L(0xffe27a, { emissive: 0xffd35a, emissiveIntensity: 0.6 })); lamp.position.y = 8.45; lh.add(lamp); warm.push(lamp.material);
  });
  const cloudMat = L(0xffffff, { emissive: 0xc8d6e4, emissiveIntensity: 0.6 }), cg = new THREE.IcosahedronGeometry(1, 0); const puffs = [];
  for (let c = 0; c < 62; c++) { const cx = X0 + rnd() * (XL + 60), cy = c % 3 === 0 ? 30 + rnd() * 6 : 55 + rnd() * 16, cz = (rnd() - 0.3) * 170, s = 2 + rnd() * 3; for (let k = 0; k < 5; k++) puffs.push([cx + (rnd() - 0.5) * 3.2 * s, cy + rnd() * 0.8 * s, cz + (rnd() - 0.5) * 1.6 * s, s * (0.8 + rnd() * 0.9)]); }
  inst(cg, cloudMat, puffs.length, (i, d) => { const [x, y, z, s] = puffs[i]; d.position.set(x, y, z); d.scale.set(s * 1.3, s, s); return null; });

  // ---- the missile and the seeker's field of view ----
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  const FOV = 18, CONE_H = 85;
  const coneG = new THREE.ConeGeometry(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CONE_H, CONE_H, 28, 1, true); coneG.translate(0, -CONE_H / 2, 0);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const cone = new THREE.Mesh(coneG, coneMat); scene.add(cone);
  const pipCam = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.5, 600);
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 600);

  const mPos = new THREE.Vector3(), nose = new THREE.Vector3(), dir = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let PW = 1, PH = 1;
  function seekerDir(s, out) {   // s is story time
    if (s < 37) {       // looking down at the coast, sweeping slowly while it watches
      const sw = s < 18 ? 0 : Math.sin((s - 18) * 0.55) * 0.28;
      return out.set(0.9, -1, -0.68 + sw).normalize();
    }
    const g = smooth(46, 47.5, s) * (1 - smooth(52, 54, s));   // gimbal demo: looks around
    return out.set(1, 0.32 * Math.sin((s - 46) * 1.6) * g, 0.42 * Math.sin((s - 46) * 1.1) * g).normalize();
  }
  function render(t) {
    const s = t / S;   // story time
    mPos.set(t * SPEED, ALT + Math.sin(t * 1.1) * 0.12, 0);
    ms.group.position.copy(mPos); ms.group.rotation.x = Math.sin(t * 0.7) * 0.03;
    ms.setXray(smooth(38, 40.5, s));
    if (ms.parts.glow) ms.parts.glow.scale.set(1, 1 + Math.sin(t * 40) * 0.12, 1);
    const hi = (a) => Math.max(0, 1 - Math.abs(s - a - 1) / 1.4);   // brief glow when a part is named
    ms.mat.detector.emissiveIntensity = hi(50.5) * 1.2; ms.mat.pcb.emissiveIntensity = hi(50.5) * 0.9; ms.mat.lens.emissiveIntensity = 0.6 + hi(46) * 1.2;
    seekerDir(s, dir); ms.aimSeeker(dir);
    nose.set(4.75, 0, 0); ms.group.localToWorld(nose);
    tmp.copy(dir).applyQuaternion(ms.group.quaternion);
    cone.position.copy(nose); cone.quaternion.setFromUnitVectors(down, tmp);
    coneMat.opacity = 0.3 * fade(s, 13.5, 37, 1);
    const [cp, cl] = keyAt(KEYS, s);
    cam.position.set(mPos.x + cp[0], mPos.y + cp[1], mPos.z + cp[2]); cam.lookAt(mPos.x + cl[0], mPos.y + cl[1], mPos.z + cl[2]);
    renderer.render(scene, cam);

    // seeker view: what the camera in the nose sees (infrared look near the end of part 2)
    const pipOn = fade(s, 14, 37, 0.6);
    pipBox.style.opacity = pipOn.toFixed(2); pipBox.style.visibility = pipOn > 0.01 ? 'visible' : 'hidden';
    if (pipOn > 0.01) {
      const ir = s > 32.5;
      pipCam.position.copy(nose); pipCam.lookAt(tmp2.copy(nose).addScaledVector(tmp, 40)); pipCam.aspect = PW / PH; pipCam.updateProjectionMatrix();
      cone.visible = false;
      if (ir) {
        scene.background.set(0x1a1a1a); scene.fog.color.set(0x222222);
        warm.forEach((m) => { m.userData.e = m.emissive.getHex(); m.userData.i = m.emissiveIntensity; m.emissive.set(0xffffff); m.emissiveIntensity = 1.4; });
      }
      pipR.render(scene, pipCam);
      if (ir) { scene.background.copy(SKY); scene.fog.color.set(0xa9cdee); warm.forEach((m) => { m.emissive.set(m.userData.e); m.emissiveIntensity = m.userData.i; }); }
      cone.visible = true;
      pipBox.classList.toggle('ir', ir);
      const tag = ir ? 'Seeker view · infrared (heat)' : 'Seeker view · visible light';
      if (pipTag.textContent !== tag) pipTag.textContent = tag;
    }
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) { out.set(...LABEL_P[i]); return ms.group.localToWorld(out); },
    resize() { PW = Math.max(1, pipCanvas.clientWidth); PH = Math.max(1, pipCanvas.clientHeight); pipR.setSize(PW, PH, false); },
  };
}

document.querySelectorAll('[data-clip="eo101-what"]').forEach((root) => mountPlayer(root, { dur: 90, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
