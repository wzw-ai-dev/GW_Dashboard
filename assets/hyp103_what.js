// GW 103 · Topic 1 "What is hypersonic?": a 3D clip with captions and a voice-over, made for desktop screens.
// The speed of sound and how it changes with height, the Mach number, how sound waves behave below and above Mach 1,
// the speed bands, how fast Mach 5 is, and why Mach 5 is where flight starts to change. Textbook physics only;
// the vehicles are generic ones drawn in code (assets/hyp_vehicles.js), high above a low-poly Earth.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider, buildAirliner, buildSST } from '/assets/hyp_vehicles.js';

const DUR = 114;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Speed of sound', t: 8.5 }, { name: 'Mach number', t: 26.5 }, { name: 'Sound waves', t: 40 },
  { name: 'Speed bands', t: 60 }, { name: 'How fast', t: 82 }, { name: 'Why Mach 5', t: 95.5 },
];
const CUES = [
  [0, 4, 'Topic 1 asks a simple question: what does hypersonic mean?'],
  [4, 8.5, 'In short, it means flying faster than about five times the speed of sound.'],
  [8.5, 13, 'Sound travels through the air as a pressure wave, rippling outward in every direction.'],
  [13, 17.5, 'Near sea level, it moves about 340 metres every second.'],
  [17.5, 22, 'Higher up, the air is colder, and sound travels more slowly.'],
  [22, 26.5, 'About 11 kilometres up, where airliners cruise, it is closer to 295 metres per second.'],
  [26.5, 31, 'The Mach number compares your speed with the speed of sound around you.'],
  [31, 35.5, 'Mach number equals your speed divided by the local speed of sound.'],
  [35.5, 40, 'So 1,500 metres per second, where sound travels at 300, is Mach 5.'],
  [40, 45, 'Below Mach 1, the sound waves run ahead of an aircraft, so the air can move aside early.'],
  [45, 50, 'At Mach 1, the aircraft keeps up with its own waves, and they pile up at the nose.'],
  [50, 55, 'Above Mach 1, it outruns its own sound, and the waves trail behind in a cone.'],
  [55, 60, 'The faster it flies, the narrower that cone becomes. At Mach 5, it is very slim.'],
  [60, 64, 'Engineers group speeds into bands.'],
  [64, 68.5, 'Subsonic, below about Mach 0.8, like an airliner.'],
  [68.5, 73, 'Transonic, around Mach 1, where some of the air flows faster than sound and some slower.'],
  [73, 77.5, 'Supersonic, up to Mach 5, like Concorde at about Mach 2.'],
  [77.5, 82, 'Hypersonic, above Mach 5, like research rocket planes and spacecraft returning to Earth.'],
  [82, 86.5, 'High in the sky, Mach 5 is about 1.5 kilometres every second.'],
  [86.5, 91, 'That is about 90 kilometres every minute.'],
  [91, 95.5, 'In that same minute, an airliner covers about 15 kilometres, and Concorde about 35.'],
  [95.5, 100, 'Mach 5 is a rule of thumb, not a wall.'],
  [100, 105, 'Around this speed, shock waves hug the body, and the air near it gets extremely hot.'],
  [105, 110, 'The air can even start to change chemically. That is what makes hypersonic flight different.'],
  [110, 114.1, 'Later topics look at each of these in turn.'],
];
const TITLES = [
  [0, 4, 'What is hypersonic?', 'GW 103 \u00b7 Topic 1'],
  [8.5, 10.9, '1 \u00b7 The speed of sound', ''], [26.5, 28.9, '2 \u00b7 The Mach number', ''], [40, 42.4, '3 \u00b7 Sound waves and speed', ''],
  [82, 84.4, '4 \u00b7 How fast is Mach 5?', ''], [95.5, 97.9, 'Why Mach 5?', ''],
];
const LABELS = [
  { text: 'Generic research vehicle', dy: 60, show: [[4.4, 8.2]] },
  { text: 'Near sea level: about 340 m/s', dy: 70, show: [[13.2, 26.3]] },
  { text: '11 km up: about 295 m/s', dy: 70, show: [[22.2, 26.3]] },
  { text: '30 km', dy: -46, show: [[86.6, 95.3]] },
  { text: '60 km', dy: -46, show: [[86.6, 95.3]] },
  { text: '90 km', dy: -46, show: [[86.6, 95.3]] },
  { text: 'Mach 5', dy: 44, show: [[83, 95.3]] },
  { text: 'Concorde \u00b7 Mach 2', dy: 44, show: [[83, 95.3]] },
  { text: 'Airliner \u00b7 Mach 0.85', dy: 44, show: [[83, 95.3]] },
  { text: 'Shock wave', dy: 64, show: [[100.6, 104.8]] },
  { text: 'Very hot air at the nose', dy: -60, show: [[105.2, 109.8]] },
];
const C = 6;                                // speed of sound in the wave scenes, in scene units per second
const LOW = new THREE.Vector3(-16, -4, 0), HIGH = new THREE.Vector3(16, 9, 0);
const RACE_Z = [-7, 0, 7], RACE_X0 = -64, RACE_LEN = 120, RACE_T0 = 86.6, RACE_T1 = 92.6;   // 6 story seconds stand for one minute
// fly-along camera keys, relative to the glider
const KEYS = [
  [0, [9, 2.6, 10], [0.6, -0.4, 0]], [4, [6.5, 1.2, 6], [1.5, 0, 0]], [8.4, [5.5, 1.0, 5.2], [1.2, 0, 0]],
  [26.5, [-6, 4, 16], [4, -1, 0]], [40, [-7, 4.5, 17], [4, -1, 0]],
  [60, [-6, 4, 16], [4, -1, 0]], [82, [-7, 4.5, 17], [4, -1, 0]],
  [95.5, [11, 3, 11], [0.5, -0.4, 0]], [100, [7.5, 1.6, 6.5], [1.2, 0, 0]], [105, [6.2, 1.0, 4.4], [2.2, 0, 0]],
  [110, [10, 2.8, 10], [0.6, -0.4, 0]], [114, [12, 3.4, 12], [0.6, -0.4, 0]],
];
const FLY = [[0, 8.5], [26.5, 40], [60, 82], [95.5, 114.2]];   // when the glider is flying over the clouds
const BANDS = [[0.3, 0.8, '#78aaff', 'Subsonic'], [0.8, 1.2, '#9cb8e8', 'Transonic'], [1.2, 5, '#6f9be0', 'Supersonic'], [5, 40, '#e3b34a', 'Hypersonic']];

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '10%', right: 'auto', width: '80%', top: '7%', height: '64%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1;

  // ---- the world: high above the clouds, with the curve of the Earth below ----
  const SKY = new THREE.Color(0x3d72bd), HAZE = new THREE.Color(0xa9cbee);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cbee, 220, 1100);
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x5a7d9a, 1.2));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(40, 70, 50); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 0.8); rim.position.set(-40, 10, -30); scene.add(rim);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const R = 1500;
  const earthG = new THREE.IcosahedronGeometry(R, 48), ep = earthG.attributes.position, cols = new Float32Array(ep.count * 3), cc = new THREE.Color();
  for (let i = 0; i < ep.count; i += 3) {
    const x = (ep.getX(i) + ep.getX(i + 1) + ep.getX(i + 2)) / 3, z = (ep.getZ(i) + ep.getZ(i + 1) + ep.getZ(i + 2)) / 3;
    const n = Math.sin(x * 0.006) * Math.cos(z * 0.0075) + 0.5 * Math.sin(x * 0.017 + z * 0.011) + 0.25 * (rnd() - 0.5);
    cc.set(n > 0.42 ? (n > 0.95 ? 0xb9a878 : n > 0.7 ? 0x5d8a4a : 0x6f9a55) : n > 0.36 ? 0xd9c896 : 0x2f6fa8);
    for (let k = 0; k < 3; k++) cols.set([cc.r, cc.g, cc.b], (i + k) * 3);
  }
  earthG.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const earth = new THREE.Mesh(earthG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  earth.position.set(0, -R - 46, 0); scene.add(earth);
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xc8d6e4, emissiveIntensity: 0.55, flatShading: true });
  const NCL = 170, clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), cloudMat, NCL), cl = [];
  for (let i = 0; i < NCL; i++) cl.push([rnd() * 900, -34 - rnd() * 5, -320 + rnd() * 380, 4 + rnd() * 9]);
  scene.add(clouds);
  const dm = new THREE.Object3D();

  // ---- vehicles ----
  const gl = buildGlider(THREE), air = buildAirliner(THREE), sst = buildSST(THREE);
  scene.add(gl.group, air.group, sst.group);
  const nosePt = new THREE.PointLight(0xff8a3a, 0, 6, 1.6); scene.add(nosePt);
  // shock cone at the glider's nose
  const SL = 9, SA = 16 * Math.PI / 180;
  const shockG = new THREE.ConeGeometry(SL * Math.tan(SA), SL, 32, 1, true); shockG.translate(0, -SL / 2, 0); shockG.rotateZ(-Math.PI / 2);
  const shockM = new THREE.MeshBasicMaterial({ color: 0xeef4ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const SHOCK = new THREE.Color(0xeef4ff), PLASMA = new THREE.Color(0xffb8d8);
  const shock = new THREE.Mesh(shockG, shockM); scene.add(shock);
  // the sound sources for the speed-of-sound scene
  const srcMat = new THREE.MeshBasicMaterial({ color: 0xffd35a });
  const srcLow = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 10), srcMat), srcHigh = srcLow.clone(); scene.add(srcLow, srcHigh);
  // a pool of sound-wave rings, drawn in the vertical plane that faces the camera
  const ringG = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 72 }, (_, i) => new THREE.Vector3(Math.cos(i / 72 * Math.PI * 2), Math.sin(i / 72 * Math.PI * 2), 0)));
  const rings = [];
  for (let i = 0; i < 70; i++) { const m = new THREE.LineLoop(ringG, new THREE.LineBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0 })); m.visible = false; scene.add(m); rings.push(m); }
  // Mach cone edges, for the faster flights
  const coneG = new THREE.BufferGeometry(); coneG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const coneL = new THREE.Line(coneG, new THREE.LineBasicMaterial({ color: 0xf06050, transparent: true, opacity: 0 })); coneL.frustumCulled = false; scene.add(coneL);
  // distance posts for the one-minute race
  const postMat = new THREE.MeshLambertMaterial({ color: 0xe3b34a, emissive: 0x6b4c10, emissiveIntensity: 0.5 });
  const posts = [1, 2, 3].map((k) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 22), postMat); p.position.set(RACE_X0 + k * RACE_LEN / 3, -2.5, 0); scene.add(p); return p; });

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000);
  const gPos = new THREE.Vector3(), tmp = new THREE.Vector3();
  let ri = 0;
  const ring = (x, y, r, a) => { if (ri >= rings.length || r <= 0.05) return; const m = rings[ri++]; m.visible = true; m.position.set(x, y, 0); m.scale.setScalar(r); m.material.opacity = a; };
  // waves sent out every dt seconds since `from`, by a source at pos(te); each spreads at speed c
  function waves(t, from, dt, c, maxAge, pos) {
    const k0 = Math.ceil((t - maxAge - from) / dt), k1 = Math.floor((t - from) / dt);
    for (let k = Math.max(0, k0); k <= k1; k++) { const te = from + k * dt, age = t - te, p = pos(te); ring(p.x, p.y, c * age, 0.85 * (1 - age / maxAge)); }
  }
  const scrollAt = (t) => FLY.reduce((s, [a, b]) => s + Math.max(0, Math.min(t, b) - a), 0) * 28;

  function drawFormula(t) {
    const w = CW, h = CH;
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.9)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle';
    gc.font = `800 ${Math.round(h * 0.08)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText('THE MACH NUMBER', w / 2, h * 0.14);
    const k1 = smooth(31, 32.2, t), k2 = smooth(35.6, 36.8, t);
    gc.globalAlpha = 0.25 + 0.75 * k1;
    gc.font = `800 ${Math.round(h * 0.17)}px Jost, sans-serif`; gc.fillStyle = '#fff'; gc.fillText('M = V \u00f7 a', w / 2, h * 0.42);
    gc.font = `600 ${Math.round(h * 0.055)}px Jost, sans-serif`; gc.fillStyle = '#cbbd92';
    gc.fillText('V = your speed          a = the local speed of sound', w / 2, h * 0.6);
    gc.globalAlpha = k2;
    gc.font = `700 ${Math.round(h * 0.075)}px Jost, sans-serif`; gc.fillStyle = '#d9e2d6';
    gc.fillText('1,500 m/s \u00f7 300 m/s = Mach 5', w / 2, h * 0.8);
    gc.globalAlpha = 1;
  }
  function drawLadder(t) {
    const w = CW, h = CH;
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.9)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle';
    gc.font = `800 ${Math.round(h * 0.08)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText('SPEED BANDS', w / 2, h * 0.13);
    const x0 = w * 0.06, x1 = w * 0.94, lo = Math.log10(0.3), hi = Math.log10(40), X = (m) => x0 + (Math.log10(m) - lo) / (hi - lo) * (x1 - x0);
    const y = h * 0.44, bh = h * 0.13;
    const on = [smooth(64, 64.8, t), smooth(68.5, 69.3, t), smooth(73, 73.8, t), smooth(77.5, 78.3, t)];
    const cur = t >= 77.5 ? 3 : t >= 73 ? 2 : t >= 68.5 ? 1 : t >= 64 ? 0 : -1;
    BANDS.forEach(([a, b, c, name], i) => {
      gc.globalAlpha = 0.18 + 0.82 * on[i];
      gc.fillStyle = c; gc.fillRect(X(a), y, X(b) - X(a), bh);
      if (i === cur) { gc.strokeStyle = '#fff'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(X(a) + 1, y - 3, X(b) - X(a) - 2, bh + 6); }
      gc.fillStyle = '#0d1216'; gc.font = `700 ${Math.round(h * (X(b) - X(a) > w * 0.15 ? 0.055 : 0.04))}px Jost, sans-serif`; gc.fillText(name, (X(a) + X(b)) / 2, y + bh / 2);
    });
    gc.globalAlpha = 1;
    gc.font = `600 ${Math.round(h * 0.045)}px Jost, sans-serif`; gc.fillStyle = '#8e9c93';
    [0.5, 1, 2, 5, 10, 20, 30].forEach((m) => gc.fillText('M' + m, X(m), y + bh + h * 0.06));
    // examples, each appearing with its band
    [[0.85, 'Airliner', 0], [2, 'Concorde', 2], [6.7, 'X-15 (1967)', 3], [25, 'Return from orbit', 3]].forEach(([m, name, band]) => {
      const k = on[band]; if (k < 0.01) return;
      gc.globalAlpha = k; const yy = y - h * 0.1;
      gc.strokeStyle = '#d9e2d6'; gc.lineWidth = Math.max(1.5, h * 0.004); gc.beginPath(); gc.moveTo(X(m), yy + h * 0.03); gc.lineTo(X(m), y); gc.stroke();
      gc.fillStyle = '#d9e2d6'; gc.beginPath(); gc.arc(X(m), yy + h * 0.02, h * 0.012, 0, Math.PI * 2); gc.fill();
      gc.font = `600 ${Math.round(h * 0.047)}px Jost, sans-serif`; gc.fillText(name, X(m), yy - h * 0.03);
    });
    gc.globalAlpha = 1;
    gc.font = `500 ${Math.round(h * 0.043)}px Jost, sans-serif`; gc.fillStyle = '#8e9c93';
    gc.fillText('Mach number on a log scale. The edges are conventions, not walls.', w / 2, h * 0.86);
  }

  function render(t) {
    // clouds drift past while the glider flies along
    const sc = scrollAt(t);
    for (let i = 0; i < NCL; i++) {
      const [x, y, z, s] = cl[i]; dm.position.set(((x - sc) % 900 + 900) % 900 - 450, y, z); dm.scale.set(s * 1.6, s * 0.45, s); dm.rotation.set(0, i, 0); dm.updateMatrix(); clouds.setMatrixAt(i, dm.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    earth.rotation.z = sc * 0.00003;
    const fly = FLY.some(([a, b]) => t >= a && t < b);
    ri = 0;
    gl.group.visible = air.group.visible = sst.group.visible = false; [gl, air, sst].forEach((v) => v.group.scale.setScalar(1)); srcLow.visible = srcHigh.visible = false;
    posts.forEach((p) => { p.visible = false; }); coneL.material.opacity = 0; shockM.opacity = 0; nosePt.intensity = 0; gl.mat.nose.emissiveIntensity = 0;
    let tagTxt = '';

    if (fly) {
      gPos.set(0, Math.sin(t * 1.1) * 0.15, 0);
      gl.group.visible = true; gl.group.position.copy(gPos); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
      const [cp, clk] = keyAt(KEYS, t);
      cam.position.set(gPos.x + cp[0], gPos.y + cp[1], gPos.z + cp[2]); cam.lookAt(gPos.x + clk[0], gPos.y + clk[1], gPos.z + clk[2]);
      // why Mach 5: the shock hugs the body, and the nose glows
      const sk = fade(t, 100.4, 114.2, 1.2), hot = fade(t, 101.5, 114.2, 2.5);
      shockM.opacity = 0.3 * sk; shock.position.set(gPos.x + 3, gPos.y, gPos.z);
      gl.mat.nose.emissiveIntensity = 1.6 * hot * (0.9 + 0.1 * Math.sin(t * 9));
      nosePt.intensity = 3 * hot; nosePt.position.set(gPos.x + 3.3, gPos.y + 0.2, gPos.z + 0.4);
      shockM.color.copy(SHOCK).lerp(PLASMA, smooth(105, 108, t));
    } else if (t < 26.5) {
      // two sound sources: one low in warm air, one high in cold air, where sound is slower
      srcLow.visible = true; srcLow.position.copy(LOW);
      waves(t, 8.6, 0.7, C, 4.6, () => LOW);
      if (t >= 17.5) { srcHigh.visible = true; srcHigh.position.copy(HIGH); waves(t, 17.6, 0.7, C * 295 / 340, 4.6, () => HIGH); }
      cam.position.set(0, 3, 62); cam.lookAt(0, 2, 0);
      tagTxt = t >= 17.5 ? 'Same sound, two heights' : 'A sound source';
    } else if (t < 60) {
      // a vehicle and its own sound waves, at four speeds; the camera keeps pace
      const seg = t < 45 ? 0 : t < 50 ? 1 : t < 55 ? 2 : 3, t0 = [40, 45, 50, 55][seg], M = [0.8, 1, 2, 5][seg];
      const v = M * C, veh = seg === 0 ? air : seg === 3 ? gl : sst;
      const xAt = (te) => v * (te - t0);
      veh.group.visible = true; veh.group.position.set(xAt(t), 0, 0); veh.group.rotation.set(0, 0, 0);
      const noseX = seg === 3 ? 3 : seg === 0 ? 3 : 4.6;
      waves(t, t0 - 4.4, 0.45, C, 4.4, (te) => tmp.set(xAt(te) + noseX, 0, 0));
      if (M > 1) {
        const mu = Math.asin(1 / M), L = 4.4 * v, nx = xAt(t) + noseX, p = coneG.attributes.position;
        p.setXYZ(0, nx - L, L * Math.tan(mu), 0); p.setXYZ(1, nx, 0, 0); p.setXYZ(2, nx - L, -L * Math.tan(mu), 0); p.needsUpdate = true;
        coneL.material.opacity = 0.9 * smooth(t0 + 1.2, t0 + 2.4, t);
      }
      const camX = xAt(t) - 6 - Math.min(14, v * 0.35);
      cam.position.set(camX, 1, 52); cam.lookAt(camX, 0, 0);
      tagTxt = `Mach ${M} \u00b7 ${['subsonic', 'sound speed', 'supersonic', 'hypersonic'][seg]}`;
    } else {
      // the one-minute race: posts every 30 km, three lanes
      const k = Math.min(1, Math.max(0, (t - RACE_T0) / (RACE_T1 - RACE_T0)));
      const kms = [90, 35, 15];
      [gl, sst, air].forEach((veh, i) => { veh.group.visible = true; veh.group.position.set(RACE_X0 + RACE_LEN * kms[i] / 90 * k, 0, RACE_Z[i]); veh.group.rotation.set(0, 0, 0); veh.group.scale.setScalar(1.7); });
      posts.forEach((p) => { p.visible = true; });
      cam.position.set(-2, 50, 102); cam.lookAt(-2, -2, 0);
      tagTxt = `Flight time: ${Math.round(k * 60)} s`;
    }
    for (let i = ri; i < rings.length; i++) rings[i].visible = false;
    renderer.render(scene, cam);

    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const fo = fade(t, 27.2, 40, 0.6), lo = fade(t, 60.4, 82, 0.6), co = Math.max(fo, lo);
    card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (fo > 0.01) drawFormula(t); else if (lo > 0.01) drawLadder(t);
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(1.5, 0.3, 0);
      if (i === 1) return out.copy(LOW);
      if (i === 2) return out.copy(HIGH);
      if (i >= 3 && i <= 5) return out.set(RACE_X0 + (i - 2) * RACE_LEN / 3, -2.5, 11);
      if (i >= 6 && i <= 8) { const v = [gl, sst, air][i - 6].group; return out.copy(v.position).add(tmp.set(0, 0.4, 0)); }
      if (i === 9) return out.set(-2, 1.4, 0);
      return out.set(3.1, 0, 0.3);
    },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-what"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
