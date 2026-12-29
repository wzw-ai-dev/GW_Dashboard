// GW 103 · Topic 7 "Types of hypersonic missile": a 3D clip with captions and a voice-over, made for desktop screens.
// Five types told apart by the path they fly: ballistic, manoeuvring re-entry vehicle, air-launched ballistic, glide vehicle
// and cruise missile. Encyclopaedia-level public facts only; generic shapes drawn in code and sketched paths, not to scale.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider, buildAirliner } from '/assets/hyp_vehicles.js';

const DUR = 126;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Ballistic', t: 18 }, { name: 'MaRV', t: 36 }, { name: 'Air-launched', t: 49.5 },
  { name: 'Glide vehicle', t: 63 }, { name: 'Cruise missile', t: 81 }, { name: 'Compare', t: 99 }, { name: 'Recap', t: 117 },
];
const CUES = [
  [0, 4.5, 'Topic 7 looks at the main types of hypersonic missile, and how each one flies.'],
  [4.5, 9, 'All of them can fly faster than Mach 5. What sets them apart is the path they take.'],
  [9, 13.5, 'We will follow five types, one at a time, from launch to the end of the flight.'],
  [13.5, 18, 'The blue layer is the air. Above it is space, where fins have nothing to push on.'],
  [18, 22.5, 'Type 1 is the ballistic missile. A rocket pushes it up fast, then burns out within minutes.'],
  [22.5, 27, 'After that it coasts with no engine, like a thrown ball, high above the air.'],
  [27, 31.5, 'Then it falls back in. The longest-range types come down at more than Mach 20.'],
  [31.5, 36, 'This is the oldest type. Its smooth, curved path is the easiest one to predict.'],
  [36, 40.5, 'Type 2 carries a manoeuvring re-entry vehicle, called a MaRV for short.', 'Type 2 carries a maneuvering re-entry vehicle, called a marv for short.'],
  [40.5, 45, 'It starts just like Type 1. The difference comes at the end, when it is back in the air.'],
  [45, 49.5, 'Small fins or flaps let it change its path on the way down.'],
  [49.5, 54, 'Type 3 is the air-launched ballistic missile, or ALBM. An aircraft carries it up and lets it go.', 'Type 3 is the air-launched ballistic missile, or A L B M. An aircraft carries it up and lets it go.'],
  [54, 58.5, 'It starts high up and already moving, in thinner air, so the same rocket can take it further.'],
  [58.5, 63, 'After that it flies much like Types 1 and 2. The main difference is where it starts.'],
  [63, 67.5, 'Type 4 is the hypersonic glide vehicle. A rocket lifts it up, then lets it go.'],
  [67.5, 72, 'It has no engine of its own. It uses lift, from Topic 6, to glide through the upper air.'],
  [72, 76.5, 'It stays much lower than a long-range ballistic missile, and it can turn left or right on the way.'],
  [76.5, 81, 'The price is heat. It spends far longer in the air, so its skin must survive for much longer.'],
  [81, 85.5, 'Type 5 is the hypersonic cruise missile. It is the only one with its engine on for most of the flight.'],
  [85.5, 90, 'A rocket booster has to speed it up first, because a scramjet cannot start from rest.'],
  [90, 94.5, 'Then the scramjet from Topic 5 takes over, using oxygen from the air around it.'],
  [94.5, 99, 'It needs air to breathe, so it flies low and level, roughly 20 to 30 kilometres up.'],
  [99, 103.5, 'Here are all five together. Compare how high they go, and where the path is orange, with an engine running.'],
  [103.5, 108, 'The types can overlap. For example, an ALBM can also carry a manoeuvring vehicle.', 'The types can overlap. For example, an A L B M can also carry a maneuvering vehicle.'],
  [108, 112.5, 'Many experts keep the name hypersonic weapon for Types 4 and 5, which fly mostly inside the air.'],
  [112.5, 117, 'Ballistic missiles are just as fast, but they have been flying at these speeds since the 1950s.', 'Ballistic missiles are just as fast, but they have been flying at these speeds since the nineteen fifties.'],
  [117, 121.5, 'That is the end of GW 103. You now know what hypersonic means, and the main ways to fly that fast.'],
  [121.5, 126.1, 'Below the video, pick a type, and move it along its path yourself.'],
];
const TITLES = [
  [0, 4.5, 'Types of hypersonic missile', 'GW 103 \u00b7 Topic 7'],
  [18, 20.4, '1 \u00b7 Ballistic missile', ''], [36, 38.4, '2 \u00b7 Manoeuvring re-entry vehicle', ''], [49.5, 51.9, '3 \u00b7 Air-launched ballistic missile', ''],
  [63, 65.4, '4 \u00b7 Hypersonic glide vehicle', ''], [81, 83.4, '5 \u00b7 Hypersonic cruise missile', ''], [99, 101.4, 'All five together', ''], [117, 119.4, 'GW 103 complete', ''],
];
const AIR = 5;            // height of the drawn air layer (stands for about 100 km; other heights are only sketched)
const BURN = 0xff8a3a;
// pts: the path [x, y, z]; on: share of the path flown with an engine running; sep: where the rocket drops off;
// u: [story time, share of path flown]; lab: where its name sits in the comparison
const TYPES = [
  { name: 'Ballistic', col: 0x78aaff, on: 0.16, sep: 0.16, t: [18, 36], lab: [0, 14, 0],
    pts: [[-19, 0, 0], [-18.6, 2.5, 0], [-16, 7, 0], [-9, 12.3, 0], [0, 14, 0], [9, 12.3, 0], [16, 7, 0], [18.6, 2.5, 0], [19.4, 0, 0]],
    u: [[18.6, 0], [22.5, 0.16], [27, 0.6], [31.3, 0.94], [32.5, 1]] },
  { name: 'MaRV', col: 0xc9a0ff, on: 0.17, sep: 0.17, t: [36, 49.5], lab: [-11, 8.4, 0],
    pts: [[-17, 0, 0], [-16.6, 2.3, 0], [-14, 6.3, 0], [-8, 9.8, 0], [-1, 11, 0], [7, 9.6, 0], [12.4, 6.8, 0], [14, 4.8, 0], [13.9, 3.4, 0.5], [15.9, 2.6, -0.5], [15.8, 1.3, 0.5], [17.2, 0, 0]],
    u: [[36.6, 0], [40, 0.17], [44.6, 0.74], [48.8, 1]] },
  { name: 'ALBM', col: 0x8fc46a, on: 0.22, sep: 0.22, t: [49.5, 63], lab: [1.5, 8.05, 0],
    pts: [[-12, 0.75, 0], [-11, 0.7, 0], [-9, 2, 0], [-5.5, 5.6, 0], [1, 8.1, 0], [7.5, 6.3, 0], [11.7, 2.8, 0], [13, 0, 0]],
    u: [[54, 0], [57.5, 0.22], [62.4, 1]] },
  { name: 'Glide vehicle', col: 0xf5d76a, on: 0.22, sep: 0.22, t: [63, 81], lab: [8, 3.35, 3],
    pts: [[-19, 0, 0], [-18.4, 2.6, 0], [-16, 5.2, 0], [-12.5, 6.2, 0], [-9, 5.1, 0], [-6, 4.0, 0], [-3, 4.3, 0], [0.5, 3.8, -2.5], [4, 3.8, -4], [8, 3.3, 3], [12, 3, 4], [16, 1.9, 1], [18.5, 0, 0]],
    u: [[63.4, 0], [67.3, 0.22], [72, 0.45], [76.5, 0.74], [80.8, 1]] },
  { name: 'Cruise missile', col: 0xf06050, on: 0.93, sep: 0.17, t: [81, 99], lab: [-3, 2.1, 0],
    pts: [[-17, 0, 0], [-16.3, 0.9, 0], [-13.5, 2, 0], [-10, 2.1, 0], [0, 2.1, 0], [10, 2.1, 0], [14, 1.8, 0], [16.5, 0, 0]],
    u: [[81.4, 0], [85.5, 0.06], [90, 0.17], [94.5, 0.5], [98.6, 1]] },
];
const LABELS = [
  { text: 'Space', dy: 30, show: [[13.8, 18]] },
  { text: 'The air: thins out to almost nothing by about 100 km', dy: -36, show: [[13.8, 18]] },
  { text: 'Rocket burns out, then it coasts', dy: 44, show: [[22.8, 27]] },
  { text: 'Falling back into the air', dy: 56, show: [[28.4, 31.2]] },
  { text: 'Small flaps', dy: 60, show: [[45.3, 47]] },
  { text: 'Generic carrier aircraft', dy: 66, show: [[50.4, 53.8]] },
  { text: 'No engine: it glides', dy: 60, show: [[68.2, 71.6]] },
  { text: 'Turning', dy: 46, show: [[72.6, 76.3]] },
  { text: 'Hot nose and edges', dy: 60, show: [[77.4, 80]] },
  { text: 'Rocket booster', dy: 60, show: [[86, 89.7]] },
  { text: 'Air intake', dy: -60, show: [[90.6, 94]] },
  ...TYPES.map((y, i) => ({ text: `${i + 1} \u00b7 ${y.name}`, dy: i === 4 ? -40 : 26, show: [[99.4, 108]] })),
];
// wide camera keys, and close-ups: [from, to, camera offset from the vehicle]
const WIDE = [0, 7.5, 45], WLK = [0, 5.2, 0], HIGH = [7, 21, 33], HLK = [3, 2.5, 0];
const KEYS = [[9, WIDE, WLK], [70, WIDE, WLK], [72.2, HIGH, HLK], [76.4, HIGH, HLK], [80, WIDE, WLK], [94, WIDE, WLK], [96, [0, 5, 38], [0, 3, 0]], [98.8, [0, 5, 38], [0, 3, 0]], [99.2, WIDE, WLK], [117, [3, 9, 45], WLK]];
const CLOSE = [
  [18, 21, [4, 1.2, 7]], [27.6, 31.4, [2.6, 0.8, 6]], [44.4, 47.2, [2.6, 0.8, 4.6]], [49.5, 55, [2, 0.7, 7.5]],
  [67.4, 72, [3, 1.6, 5]], [76.6, 80.4, [3.2, 1.2, 4.6]], [85, 94.6, [1.6, -0.5, 5.6]],
];
const FKEYS = [[0, [10, 3, 11], [0.6, -0.3, 0]], [4.5, [7, 1.4, 7], [1.4, 0, 0]], [8.9, [6, 1.0, 5.6], [1.6, 0, 0]], [117, [10, 3, 11], [0.6, -0.3, 0]], [126, [13, 4.5, 14], [0.6, -0.3, 0]]];
const TABLE = [['Ballistic', 'Mostly in space', 'At the start', 'Very little'], ['MaRV', 'Mostly in space', 'At the start', 'Near the end'], ['ALBM', 'Starts at an aircraft', 'At the start', 'Some types'],
  ['Glide vehicle', 'Upper air', 'At the start', 'Yes, on the way'], ['Cruise missile', 'Lower, in thicker air', 'Most of the way', 'Yes, on the way']];
const LEARNED = ['What is hypersonic?', 'Shock waves', 'The heat problem', 'Surviving the heat', 'Engines at hypersonic speed', 'Flying in hot, thin air', 'Types of hypersonic missile'];

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '8%', right: 'auto', width: '84%', top: '6%', height: '68%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1, back = 1;

  const SKY = new THREE.Color(0x0e2244), cc = new THREE.Color(), X = new THREE.Vector3(1, 0, 0);
  const scene = new THREE.Scene(); scene.background = SKY;
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x34485a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(20, 40, 40); scene.add(sun);
  let seed = 31; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const starP = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = rnd() * Math.PI * 2, e = 0.02 + rnd() * 1.3; starP.set([Math.cos(a) * Math.cos(e) * 900, Math.sin(e) * 900, Math.sin(a) * Math.cos(e) * 900], i * 3); }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starP, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })));
  const paint = (geo, pick) => {   // one colour per low-poly face
    const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      cc.set(pick((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3));
      for (let k = 0; k < 3; k++) cols.set([cc.r, cc.g, cc.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  };
  const landCol = (n) => (n > 0.42 ? (n > 0.8 ? 0xb9a878 : 0x5d8a4a) : n > 0.36 ? 0xd9c896 : 0x2f6fa8);

  // ---- the edge of space with the glider (intro and recap) ----
  const sky = new THREE.Group(); scene.add(sky);
  const earth = paint(new THREE.IcosahedronGeometry(1500, 40), (x, z) => landCol(Math.sin(x * 0.006) * Math.cos(z * 0.0075) + 0.5 * Math.sin(x * 0.017 + z * 0.011) + 0.25 * (rnd() - 0.5)));
  earth.position.y = -1560; sky.add(earth);
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1514, 96, 48), new THREE.MeshBasicMaterial({ color: 0x78aaff, transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false }));
  haze.position.copy(earth.position); sky.add(haze);
  const gl = buildGlider(THREE); sky.add(gl.group);

  // ---- the flight-path stage: land at both ends, sea between, and a layer of air on top ----
  const world = new THREE.Group(); scene.add(world);
  const groundG = new THREE.PlaneGeometry(120, 66, 80, 44).toNonIndexed(); groundG.rotateX(-Math.PI / 2); groundG.translate(0, -0.05, 7);
  world.add(paint(groundG, (x, z) => landCol(Math.abs(x) * 0.055 - 0.32 + 0.22 * Math.sin(x * 0.5 + z * 0.33) + 0.18 * Math.cos(z * 0.45) + 0.12 * (rnd() - 0.5))));
  const airG = new THREE.BoxGeometry(120, AIR, 30);
  const airBox = new THREE.Mesh(airG, new THREE.MeshBasicMaterial({ color: 0x5b9dff, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })); airBox.position.set(0, AIR / 2, -4); world.add(airBox);
  const airTop = new THREE.LineSegments(new THREE.EdgesGeometry(airG), new THREE.LineBasicMaterial({ color: 0x9cc4ff, transparent: true, opacity: 0.5 })); airTop.position.copy(airBox.position); world.add(airTop);

  // ---- generic vehicles, nose along +x ----
  const skin = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.15, flatShading: true }, o || {}));
  const white = skin(0xe9edf0), dark = skin(0x2a2f35), grey = skin(0xaab4ba), band = skin(0xe3b34a);
  const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const cyl = (r, len, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, len, 16); g.rotateZ(-Math.PI / 2); return g; };
  const cone = (r, len) => { const g = new THREE.ConeGeometry(r, len, 16); g.rotateZ(-Math.PI / 2); return g; };
  const flameM = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const flameAt = (g, x, r, len) => { const geo = new THREE.ConeGeometry(r, len, 14); geo.rotateZ(Math.PI / 2); geo.translate(-len / 2, 0, 0); return add(g, geo, flameM, x); };
  const glowM = [0, 1, 2, 3, 4].map(() => new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0, depthWrite: false }));
  function rocket(len, r, finLen) {   // drops off when it burns out; its front end sits at x = -0.55
    const g = new THREE.Group(); add(g, cyl(r, len), white, -0.55 - len / 2); add(g, cyl(r * 1.02, 0.12), band, -0.75); add(g, cyl(r * 0.75, 0.22, r * 0.5), dark, -0.62 - len);
    for (let k = 0; k < 4; k++) { const f = new THREE.Group(); add(f, new THREE.BoxGeometry(finLen, r * 1.5, 0.04), grey, -0.55 - len + finLen / 2, r * 1.4); f.rotation.x = k * Math.PI / 2 + Math.PI / 4; g.add(f); }
    return { g, flame: flameAt(g, -0.72 - len, r * 0.7, 1.5) };
  }
  function build(i) {
    const g = new THREE.Group(), pay = new THREE.Group(); g.add(pay); let st, jet = null, flaps = [];
    if (i <= 2) {
      add(pay, cone(0.27, 1.15), skin(0xd8dde0), 0.02); add(pay, cone(0.09, 0.38), dark, 0.42);
      if (i === 1) for (let k = 0; k < 4; k++) { const p = new THREE.Group(), f = add(p, new THREE.BoxGeometry(0.3, 0.2, 0.05), band, -0.5, 0.33); p.rotation.x = k * Math.PI / 2 + Math.PI / 4; pay.add(p); flaps.push(f); }
      st = i === 2 ? rocket(1.3, 0.24, 0.3) : rocket(2.2, 0.27, 0.35);
    } else if (i === 3) {
      const v = buildGlider(THREE); v.group.scale.setScalar(0.24); pay.add(v.group); v.mat.nose.emissiveIntensity = 1.3; st = rocket(2.2, 0.3, 0.35); st.g.position.x = -0.2;
    } else {
      const body = new THREE.ConeGeometry(0.34, 1.7, 4, 1); body.rotateZ(-Math.PI / 2); body.scale(1, 0.5, 1); add(pay, body, white, 0.15);
      add(pay, new THREE.BoxGeometry(0.75, 0.16, 0.3), dark, -0.25, -0.17);
      [1, -1].forEach((s) => { const f = add(pay, new THREE.BoxGeometry(0.3, 0.3, 0.04), grey, -0.55, 0.16, s * 0.2); f.rotation.x = s * 0.5; });
      jet = flameAt(pay, -0.65, 0.12, 0.9); jet.position.y = -0.15; st = rocket(1.3, 0.22, 0.3); st.g.position.x = -0.12;
    }
    const glow = add(pay, new THREE.SphereGeometry(0.2, 18, 12), glowM[i], i === 4 ? 0.85 : i === 3 ? 0.62 : 0.5); glow.scale.set(1.5, i >= 3 ? 0.45 : 0.8, 0.8);
    g.add(st.g); world.add(g);
    const spent = st.g.clone(); spent.children[spent.children.length - 1].visible = false; world.add(spent);
    return { g, st, jet, flaps, spent };
  }
  const SEG = 260, SIDES = 8;
  const ty = TYPES.map((y, i) => {
    const curve = new THREE.CatmullRomCurve3(y.pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'); curve.arcLengthDivisions = 600;
    const geo = new THREE.TubeGeometry(curve, SEG, 0.075, SIDES, false), n = geo.attributes.position.count, cols = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { cc.set(Math.floor(k / (SIDES + 1)) / SEG < y.on ? BURN : y.col); cols.set([cc.r, cc.g, cc.b], k * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const tube = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); world.add(tube);
    return Object.assign(build(i), { y, curve, tube, pos: new THREE.Vector3(), tan: new THREE.Vector3(1, 0, 0), sepP: curve.getPointAt(y.sep), sepT: curve.getTangentAt(y.sep) });
  });
  const plane = buildAirliner(THREE); plane.group.scale.setScalar(0.42); plane.mat.skin.color.set(0xaab4ba); plane.mat.blue.color.set(0x7f8b93); world.add(plane.group);

  const uAt = (keys, t) => { if (t <= keys[0][0]) return 0; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i]; return p + (q - p) * (t - a) / (b - a); } return 1; };
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000), wp = new THREE.Vector3(), wl = new THREE.Vector3(), foc = new THREE.Vector3(), cp3 = new THREE.Vector3();

  // ---- cards; F scales with both sides so the text also fits a narrow screen ----
  const F = (k, wt = 700) => `${wt} ${Math.round(Math.min(CH, CW * 0.62) * k)}px Jost, sans-serif`;
  function frame(title) {
    const w = CW, h = CH; gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.92)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.font = F(0.075, 800); gc.fillStyle = '#e3b34a'; gc.fillText(title, w / 2, h * 0.11);
  }
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  function drawTable(t) {
    const w = CW, h = CH, cx = [0.04, 0.27, 0.54, 0.77]; frame('THE FIVE TYPES COMPARED');
    gc.textAlign = 'left'; gc.font = F(0.043, 600); gc.fillStyle = '#8e9c93';
    ['Type', 'Where it flies', 'Engine on', 'Can it turn?'].forEach((s, i) => gc.fillText(s, w * cx[i], h * 0.24));
    TABLE.forEach((r, i) => {
      const y = h * (0.36 + i * 0.13), hi = t >= 109 && t < 112.5 ? i >= 3 : t >= 112.5 ? i < 3 : true;
      gc.globalAlpha = smooth(108.2 + i * 0.12, 108.6 + i * 0.12, t) * (hi ? 1 : 0.35);
      gc.fillStyle = hex(TYPES[i].col); gc.fillRect(w * 0.022, y - h * 0.04, w * 0.007, h * 0.08);
      r.forEach((s, k) => { gc.font = F(0.046, k ? 500 : 700); gc.fillStyle = k ? '#d9e2d6' : '#fff'; gc.fillText(s, w * cx[k], y); });
    });
    gc.globalAlpha = 1;
  }
  function drawLearned(t) {
    const w = CW, h = CH; frame('GW 103 \u00b7 WHAT YOU LEARNED');
    LEARNED.forEach((r, i) => {
      const k = smooth(117.6 + i * 0.45, 118 + i * 0.45, t), y = h * (0.25 + i * 0.1); gc.globalAlpha = Math.max(0.15, k);
      gc.textAlign = 'left'; gc.fillStyle = '#8fc46a'; gc.font = F(0.055, 800); gc.fillText(k > 0.5 ? '\u2713' : '\u2022', w * 0.1, y);
      gc.fillStyle = '#8e9c93'; gc.font = F(0.045, 600); gc.fillText(`Topic ${i + 1}`, w * 0.17, y);
      gc.fillStyle = '#fff'; gc.font = F(0.05, 700); gc.fillText(r, w * 0.34, y);
    });
    gc.globalAlpha = 1;
  }

  function render(t) {
    const fly = t < 9 || t >= 117, all = t >= 99 && t < 117, cur = TYPES.findIndex((y) => t >= y.t[0] && t < y.t[1]);
    sky.visible = fly; world.visible = !fly;
    let tagTxt = '';
    if (fly) {
      gl.group.position.set(0, Math.sin(t * 1.1) * 0.12, 0); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
      gl.mat.nose.emissiveIntensity = 1.4 * (0.9 + 0.1 * Math.sin(t * 9)); earth.rotation.z = t * 0.0006;
      const [p, l] = keyAt(FKEYS, t); cam.position.set(...p); cam.lookAt(...l);
    } else {
      let near = 0, off = null;
      CLOSE.forEach(([a, b, o]) => { if (t >= a && t < b) { near = a === TYPES[0].t[0] || a === TYPES[2].t[0] ? 1 - smooth(b - 1, b, t) : fade(t, a, b, 0.9); off = o; } });
      const fl = 0.85 + 0.15 * Math.sin(t * 23);
      plane.group.visible = cur === 2; plane.group.position.set(-12 + (t - 54) * 1.7, 1.15 + 0.03 * Math.sin(t * 2), 0);
      ty.forEach((v, i) => {
        const y = v.y, on = i === cur, u = all ? 1 : on ? uAt(y.u, t) : 0;
        v.tube.visible = all || on && u > 0; v.tube.geometry.setDrawRange(0, Math.floor(SEG * u) * SIDES * 6);
        v.g.visible = on && u < 1;
        v.spent.visible = on && u > y.sep && u < 1;
        if (!on) return;
        v.curve.getPointAt(u, v.pos); v.curve.getTangentAt(u, v.tan);
        if (i === 2 && t < 54) { v.pos.set(plane.group.position.x, plane.group.position.y - 0.4, 0); v.tan.copy(X); }   // still under the aircraft
        const sc = (i === 2 ? 0.55 : 1) * (1.5 - 0.5 * near);
        v.g.position.copy(v.pos); v.g.quaternion.setFromUnitVectors(X, v.tan); v.g.scale.setScalar(sc);
        v.st.g.visible = u <= y.sep; v.st.flame.visible = u > (i === 2 ? 0.05 : 0) && u <= y.sep; v.st.flame.scale.set(fl, 1, 1);
        if (v.jet) { v.jet.visible = u > y.sep && u < y.on; v.jet.scale.set(fl, 1, 1); }
        if (v.spent.visible) {   // the empty rocket tumbles away behind
          const tSep = y.u.find((k) => k[1] === y.sep)[0], d = t - tSep;
          v.spent.position.copy(v.sepP).addScaledVector(v.sepT, d * 0.4); v.spent.position.y -= 1.1 * d * d;
          v.spent.quaternion.setFromUnitVectors(X, v.sepT); v.spent.rotateZ(-d * 0.7); v.spent.scale.setScalar(sc); if (v.spent.position.y < 0) v.spent.visible = false;
        }
        v.flaps.forEach((f, k) => { f.rotation.z = v.pos.y < AIR && u > 0.5 ? 0.45 * Math.sin(t * 2.4 + k * Math.PI) : 0; });
        const inAir = v.pos.y < AIR + 0.6 && u > y.sep;
        glowM[i].opacity = !inAir ? 0 : (i < 3 ? 0.55 * smooth(AIR + 0.6, AIR - 1.5, v.pos.y) : i === 3 ? 0.18 + 0.4 * smooth(76.5, 78, t) : 0.15) * fl;
        const p = v.pos.y; tagTxt = u <= 0 ? '' : u >= 1 ? '' : u < y.on ? (i === 4 && u > y.sep ? 'Scramjet running' : 'Rocket running') : p > AIR ? 'No engine \u00b7 above the air' : i === 3 ? 'No engine \u00b7 gliding' : 'No engine \u00b7 falling';
      });
      if (all) tagTxt = t < 108 ? 'Orange: engine running' : ''; else if (t < 18 && t >= 13.5) tagTxt = 'Sketch only, not to scale';
      const [p, l] = keyAt(KEYS, t); wp.set(p[0], p[1], p[2]).multiplyScalar(back); wl.set(...l);
      if (near > 0 && cur >= 0) { foc.copy(ty[cur].pos); wp.lerp(cp3.set(...off).multiplyScalar(back).add(foc), near); wl.lerp(foc, near); if (wp.y < 0.25) wp.y = 0.25; }
      cam.position.copy(wp); cam.lookAt(wl);
    }
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const c1 = fade(t, 108, 117, 0.5), c2 = fade(t, 117.1, 126, 0.5), co = Math.max(c1, c2);
    card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (c1 > 0.01) drawTable(t); else if (c2 > 0.01) drawLearned(t);
  }
  const at = (i, dx, dy, dz, out) => out.set(dx, dy, dz).multiplyScalar(ty[i].g.scale.x).applyQuaternion(ty[i].g.quaternion).add(ty[i].pos);
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(0, 9, 0);
      if (i === 1) return out.set(0, AIR * 0.7, 0);
      if (i === 2) return out.copy(ty[0].sepP);
      if (i === 3) return at(0, 0.3, 0.2, 0, out);
      if (i === 4) return at(1, -0.5, 0.3, 0, out);
      if (i === 5) return out.copy(plane.group.position).setY(plane.group.position.y + 0.3);
      if (i === 6) return at(3, 0, 0.1, 0, out);
      if (i === 7) return out.copy(ty[3].pos);
      if (i === 8) return at(3, 0.7, 0, 0, out);
      if (i === 9) return at(4, -1.3, 0.2, 0, out);
      if (i === 10) return at(4, 0.1, -0.2, 0, out);
      return out.set(...TYPES[i - 11].lab);
    },
    resize() {
      back = cam.aspect < 1 ? 1.25 : 1;   // step back on a narrow screen so the whole path fits
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-types"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
