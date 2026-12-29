// GW 103 · Topic 7 "History and future": a 3D clip with captions and a voice-over, made for desktop screens.
// Eight public milestone flights shown as pillars whose height grows with peak speed (log scale), a gold sheet at Mach 5,
// then three directions for the future, a generic Mars entry capsule, and a recap of the course. Approximate, rounded
// public figures from NASA and other open sources. Small generic shapes drawn in code, not exact models.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider } from '/assets/hyp_vehicles.js';

const DUR = 108;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Milestones', t: 9 }, { name: 'The pattern', t: 63 }, { name: 'The future', t: 72 }, { name: 'Recap', t: 94.5 },
];
const CUES = [
  [0, 4.5, 'Topic 7 looks at the history of hypersonic flight, and where it is heading.'],
  [4.5, 9, 'In about 20 years, people went from just beating the speed of sound to coming home from the Moon.'],
  [9, 13.5, 'Each pillar is one milestone flight. The taller the pillar, the faster it flew.'],
  [13.5, 18, 'The gold sheet marks Mach 5. Anything poking through it flew at hypersonic speed.'],
  [18, 22.5, '1947. The Bell X-1 rocket plane became the first piloted aircraft to fly faster than sound.', '1947. The Bell X 1 rocket plane became the first piloted aircraft to fly faster than sound.'],
  [22.5, 27, '1961. Yuri Gagarin orbited the Earth. His return through the air was the first crewed hypersonic flight.'],
  [27, 31.5, '1967. The X-15 rocket plane reached Mach 6.7. It is still the record for a crewed, powered aircraft.', '1967. The X fifteen rocket plane reached Mach 6.7. It is still the record for a crewed, powered aircraft.'],
  [31.5, 36, 'Its skin was scorched by the heat, the problem we met in Topic 3.'],
  [36, 40.5, '1969. The Apollo 10 crew came home from the Moon at almost 40,000 km/h. No humans have gone faster.'],
  [40.5, 45, '1981. The Space Shuttle became the first winged spacecraft to glide home from orbit.'],
  [45, 49.5, 'It entered the air at about Mach 25, protected by thousands of heat-shield tiles.'],
  [49.5, 54, '2004. The small X-43A flew at almost Mach 10 on scramjet power, for about 10 seconds.', '2004. The small X forty-three A flew at almost Mach 10 on scramjet power, for about 10 seconds.'],
  [54, 58.5, '2006. The Stardust capsule brought comet dust home at about 46,000 km/h, faster than any spacecraft before it.'],
  [58.5, 63, '2013. The X-51A kept its scramjet burning for about three and a half minutes, at just over Mach 5.', '2013. The X fifty-one A kept its scramjet burning for about three and a half minutes, at just over Mach 5.'],
  [63, 67.5, 'Notice the pattern. Capsules and gliders fly hypersonic only on the way down, with no engine running.'],
  [67.5, 72, 'Flying that fast on an air-breathing engine is much harder, and has lasted only seconds to minutes.'],
  [72, 76.5, 'So what comes next? Engineers are working on three big ideas.'],
  [76.5, 81, 'First, spaceplanes that can fly again and again, instead of being used only once.'],
  [81, 85.5, 'Second, better materials and engines, so that hypersonic flight can last for hours, not minutes.'],
  [85.5, 90, 'Third, exploring other worlds. Every capsule landing on Mars must survive a hypersonic entry first.'],
  [90, 94.5, 'In 2021, the Perseverance rover entered the thin air of Mars at about 19,500 km/h.'],
  [94.5, 99, 'That is the end of GW 103. You have learned what hypersonic means, and why shock waves form.'],
  [99, 103.5, 'You saw why the air gets so hot, how vehicles survive it, which engines work, and how they fly.'],
  [103.5, 108.1, 'Below the video, explore the milestones yourself, and compare their speeds.'],
];
const TITLES = [
  [0, 4.5, 'History and future', 'GW 103 \u00b7 Topic 7'],
  [9, 11.4, '1 \u00b7 Milestones', ''], [63, 65.4, '2 \u00b7 The pattern', ''], [72, 74.4, '3 \u00b7 The future', ''], [94.5, 96.9, 'GW 103 complete', ''],
];
// [year, name, peak speed in km/s, label, shape, group: 0 powered aircraft, 1 no engine on the way down, 2 air-breathing scramjet]
const EV = [
  [1947, 'Bell X-1', 0.31, 'Mach 1.06', 'plane', 0], [1961, 'Vostok 1', 7.8, 'about 28,000 km/h', 'ball', 1],
  [1967, 'X-15', 2.02, 'Mach 6.7', 'plane', 0], [1969, 'Apollo 10', 11.08, 'about 39,900 km/h', 'cone', 1],
  [1981, 'Space Shuttle', 7.8, 'about Mach 25', 'glider', 1], [2004, 'X-43A', 3.1, 'Mach 9.6', 'wedge', 2],
  [2006, 'Stardust capsule', 12.9, 'about 46,000 km/h', 'cone', 1], [2013, 'X-51A', 1.5, 'about Mach 5.1', 'wedge', 2],
];
const T0 = [18, 22.5, 27, 36, 40.5, 49.5, 54, 58.5], T1 = [22.5, 27, 36, 40.5, 49.5, 54, 58.5, 63];
const SP = 5, HT = (v) => 0.6 + 2.6 * Math.log10(v / 0.2), SHEET = HT(1.45);
const LABELS = [
  ...EV.map(([yr, n, , lab], i) => ({ text: `${yr} \u00b7 ${n} \u00b7 ${lab}`, dy: -40, show: [[T0[i] + 0.3, T1[i] - 0.2]] })),
  { text: 'Mach 5', dy: -30, show: [[13.8, 18]] },
  { text: 'Generic Mars entry capsule', dy: 70, show: [[86, 94.3]] },
];
const KEYS = [
  [0, [10, 3, 11], [0.6, -0.3, 0]], [4.5, [7, 1.4, 7], [1.4, 0, 0]], [8.9, [6, 1.0, 5.6], [1.6, 0, 0]],
  [9, [17.5, 3, 40], [17.5, 2.5, 0]], [13.5, [17.5, 6, 34], [17.5, 2.6, 0]], [17.5, [12, 5, 30], [14, 2.6, 0]],
];
EV.forEach(([, , v], i) => { const x = i * SP, h = HT(v); KEYS.push([T0[i] + 0.4, [x + 3.6, h + 1.4, 7.5], [x, h * 0.8 + 0.5, 0]], [T1[i] - 0.4, [x + 2.8, h + 1.1, 6.8], [x, h * 0.8 + 0.5, 0]]); });
KEYS.push([63.3, [17.5, 6, 34], [17.5, 2.6, 0]], [71.9, [17.5, 7, 36], [17.5, 2.6, 0]],
  [72, [-1, 1.4, 9], [3.4, 0, 0]], [85.4, [-2, 1.6, 10], [3.4, 0, 0]],
  [85.5, [-7, 3, 17], [0, 0, 0]], [94.4, [-6, 2, 14], [0, 0, 0]],
  [94.5, [10, 3, 11], [0.6, -0.3, 0]], [108, [13, 4.5, 14], [0.6, -0.3, 0]]);
KEYS.sort((a, b) => a[0] - b[0]);
const GROUP_COL = [0x78aaff, 0x8fc46a, 0xf06050];

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: 'auto', right: '4%', width: '46%', top: '8%', height: '66%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1, cardWide = false;

  const SKY = new THREE.Color(0x0e2244), HALL = new THREE.Color(0x0d1216), MARS = new THREE.Color(0x1a0d0a), cc = new THREE.Color();
  const scene = new THREE.Scene(); scene.background = SKY.clone();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x34485a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(20, 40, 40); scene.add(sun);
  let seed = 23; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const stars = (n, r) => { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, e = -0.2 + rnd() * 1.5; p.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); }
    return new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })); };
  function planet(R, pick) {
    const g = new THREE.IcosahedronGeometry(R, 40), ep = g.attributes.position, cols = new Float32Array(ep.count * 3);
    for (let i = 0; i < ep.count; i += 3) {
      const x = (ep.getX(i) + ep.getX(i + 1) + ep.getX(i + 2)) / 3, z = (ep.getZ(i) + ep.getZ(i + 1) + ep.getZ(i + 2)) / 3;
      const n = Math.sin(x * 6 / R) * Math.cos(z * 7.5 / R) + 0.5 * Math.sin(x * 17 / R + z * 11 / R) + 0.25 * (rnd() - 0.5);
      cc.set(pick(n)); for (let k = 0; k < 3; k++) cols.set([cc.r, cc.g, cc.b], (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  }

  // ---- Earth sky with the glider (intro, future, recap) ----
  const sky = new THREE.Group(); scene.add(sky);
  const earth = planet(1500, (n) => (n > 0.42 ? (n > 0.8 ? 0xb9a878 : 0x5d8a4a) : n > 0.36 ? 0xd9c896 : 0x2f6fa8)); earth.position.set(0, -1560, 0); sky.add(earth);
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1514, 96, 48), new THREE.MeshBasicMaterial({ color: 0x78aaff, transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false }));
  haze.position.copy(earth.position); sky.add(haze); sky.add(stars(900, 900));
  const gl = buildGlider(THREE); scene.add(gl.group);

  // ---- the hall of milestones ----
  const hall = new THREE.Group(); scene.add(hall); hall.add(stars(500, 600));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), new THREE.MeshStandardMaterial({ color: 0x151e25, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.set(17.5, 0, 0); hall.add(floor);
  const grid = new THREE.GridHelper(70, 35, 0x26323a, 0x1d272e); grid.position.set(17.5, 0.01, 0); hall.add(grid);
  const sheetM = new THREE.MeshBasicMaterial({ color: 0xe3b34a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(44, 8), sheetM); sheet.rotation.x = -Math.PI / 2; sheet.position.set(17.5, SHEET, 0); hall.add(sheet);
  const sheetEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(44, 8)), new THREE.LineBasicMaterial({ color: 0xe3b34a, transparent: true, opacity: 0 }));
  sheetEdge.rotation.x = -Math.PI / 2; sheetEdge.position.copy(sheet.position); hall.add(sheetEdge);
  const skin = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.25 });
  function shape(kind) {
    const g = new THREE.Group();
    if (kind === 'plane') {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.5, 14), skin(0xd0d5d8)); b.rotation.z = Math.PI / 2; g.add(b);
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.45, 14), skin(0xd0d5d8)); n.rotation.z = -Math.PI / 2; n.position.x = 0.97; g.add(n);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 1.2), skin(0xb8c0c4)); g.add(w);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.03), skin(0xb8c0c4)); f.position.set(-0.6, 0.25, 0); g.add(f);
    } else if (kind === 'ball') {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14), skin(0xc9ced2)));
    } else if (kind === 'cone') {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.65, 24), skin(0xd8dde0)); g.add(c);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 24), skin(0x3a2a22)); s.position.y = -0.36; g.add(s);
    } else if (kind === 'glider') {
      const v = buildGlider(THREE); v.group.scale.setScalar(0.28); g.add(v.group);
    } else {
      const geo = new THREE.ConeGeometry(0.45, 1.6, 4, 1); geo.rotateZ(-Math.PI / 2); geo.scale(1, 0.28, 0.9);
      g.add(new THREE.Mesh(geo, skin(0x2f353b)));
    }
    return g;
  }
  const pillars = EV.map(([, , v, , kind, grp], i) => {
    const h = HT(v), m = new THREE.MeshStandardMaterial({ color: GROUP_COL[grp], roughness: 0.6, emissive: GROUP_COL[grp], emissiveIntensity: 0.1, transparent: true, opacity: 1 });
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, h, 24), m); p.position.set(i * SP, h / 2, 0); hall.add(p);
    const s = shape(kind); s.scale.setScalar(1.4); s.position.set(i * SP, h + 0.75, 0); hall.add(s);
    return { m, s, h, p };
  });

  // ---- Mars entry ----
  const mars = new THREE.Group(); scene.add(mars); mars.add(stars(600, 700));
  const red = planet(400, (n) => (n > 0.5 ? 0xb4552e : n > 0.1 ? 0xc96a3c : 0x8c3f25)); red.position.set(0, -430, -60); mars.add(red);
  const mhaze = new THREE.Mesh(new THREE.SphereGeometry(406, 80, 40), new THREE.MeshBasicMaterial({ color: 0xe8a070, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false }));
  mhaze.position.copy(red.position); mars.add(mhaze);
  const cap = new THREE.Group(); mars.add(cap);
  const pr = [new THREE.Vector2(0, 0)]; for (let i = 1; i <= 10; i++) { const a = i / 10 * 0.62; pr.push(new THREE.Vector2(2.2 * Math.sin(a), 2.2 * (1 - Math.cos(a)))); }
  pr.push(new THREE.Vector2(1.4, 0.55), new THREE.Vector2(0.6, 1.6), new THREE.Vector2(0, 1.7));
  cap.add(new THREE.Mesh(new THREE.LatheGeometry(pr, 28), skin(0xd8dde0)));
  const shieldM = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.7, emissive: 0xff7a2a, emissiveIntensity: 1.6 });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.2, 28, 8, 0, Math.PI * 2, Math.PI - 0.64, 0.64), shieldM); shield.position.y = 2.18; cap.add(shield);
  const glowM = new THREE.MeshBasicMaterial({ color: 0xff9a50, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glowM); glow.position.y = 0.9; glow.scale.set(1, 0.8, 1); cap.add(glow);
  const trail = new THREE.Mesh(new THREE.ConeGeometry(1.6, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  trail.position.y = 8.4; cap.add(trail);
  const VEL = new THREE.Vector3(-1, -0.35, 0).normalize(); cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), VEL);

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000);
  const ROWS = ['What is hypersonic?', 'Shock waves', 'The heat problem', 'Surviving the heat', 'Engines at hypersonic speed', 'Flying in hot, thin air', 'History and future'];
  const IDEAS = [['Reusable spaceplanes', 'Fly again and again', 76.5], ['Longer flights', 'Better materials and engines', 81], ['Exploring other worlds', 'Entry at Mars and beyond', 84.6]];
  function frame(title) {
    const w = CW, h = CH; gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.92)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.font = `800 ${Math.round(h * 0.07)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText(title, w / 2, h * 0.11);
  }
  const F = (k, wt = 700) => `${wt} ${Math.round(CH * k)}px Jost, sans-serif`;
  function drawIdeas(t) {
    const w = CW, h = CH; frame('THREE BIG IDEAS');
    IDEAS.forEach(([a, b, t0], i) => {
      const k = smooth(t0, t0 + 0.8, t), y = h * (0.32 + i * 0.22); gc.globalAlpha = Math.max(0.12, k);
      gc.fillStyle = '#e3b34a'; gc.beginPath(); gc.arc(w * 0.1, y, h * 0.045, 0, Math.PI * 2); gc.fill();
      gc.fillStyle = '#1c1505'; gc.textAlign = 'center'; gc.font = F(0.05, 800); gc.fillText(String(i + 1), w * 0.1, y + 1);
      gc.textAlign = 'left'; gc.fillStyle = '#fff'; gc.font = F(0.06, 700); gc.fillText(a, w * 0.18, y - h * 0.03);
      gc.fillStyle = '#8e9c93'; gc.font = F(0.045, 500); gc.fillText(b, w * 0.18, y + h * 0.045);
    });
    gc.globalAlpha = 1;
  }
  function drawRecap(t) {
    const w = CW, h = CH; frame('GW 103 \u00b7 WHAT YOU LEARNED');
    ROWS.forEach((r, i) => {
      const k = smooth(95 + i * 0.9, 95.6 + i * 0.9, t), y = h * (0.25 + i * 0.1); gc.globalAlpha = Math.max(0.15, k);
      gc.textAlign = 'left'; gc.fillStyle = '#8fc46a'; gc.font = F(0.055, 800); gc.fillText(k > 0.5 ? '\u2713' : '\u2022', w * 0.1, y);
      gc.fillStyle = '#8e9c93'; gc.font = F(0.045, 600); gc.fillText(`Topic ${i + 1}`, w * 0.17, y);
      gc.fillStyle = '#fff'; gc.font = F(0.05, 700); gc.fillText(r, w * 0.34, y);
    });
    gc.globalAlpha = 1;
  }

  function render(t) {
    const S = t < 9 || t >= 72 && t < 85.5 || t >= 94.5 ? 'fly' : t < 72 ? 'hall' : 'mars';
    sky.visible = gl.group.visible = S === 'fly'; hall.visible = S === 'hall'; mars.visible = S === 'mars';
    scene.background.copy(S === 'fly' ? SKY : S === 'hall' ? HALL : MARS);
    gl.group.position.set(0, Math.sin(t * 1.1) * 0.12, 0); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
    gl.mat.nose.emissiveIntensity = 1.4 * (0.9 + 0.1 * Math.sin(t * 9)); earth.rotation.z = t * 0.0006;
    const fl = 0.85 + 0.15 * Math.sin(t * 17);
    let tagTxt = '';
    if (S === 'hall') {
      const so = smooth(13.5, 15, t); sheetM.opacity = 0.16 * so + 0.06 * (1 - so) * smooth(9, 10, t); sheetEdge.material.opacity = 0.7 * smooth(13.5, 15, t);
      const pat = t >= 63 ? (t < 67.5 ? 1 : 2) : 0;
      pillars.forEach(({ m, s, h, p }, i) => {
        const grow = smooth(9.2 + i * 0.35, 10.2 + i * 0.35, t), focus = t >= T0[i] && t < T1[i];
        const lit = pat ? EV[i][5] === pat : focus;
        m.emissiveIntensity = lit ? 0.55 : 0.08; m.opacity = pat && !lit ? 0.3 : 1;
        s.visible = grow > 0.98; s.rotation.y = t * 0.6 + i;
        p.scale.y = Math.max(0.001, grow); p.position.y = h * grow / 2;
      });
      tagTxt = pat === 1 ? 'Green: no engine running on the way down' : pat === 2 ? 'Red: air-breathing scramjet flights' : t >= 13.5 ? 'Pillar height: peak speed (log scale)' : '';
    }
    if (S === 'mars') {
      const pos = new THREE.Vector3().copy(VEL).multiplyScalar((t - 90) * 0.7); cap.position.copy(pos);
      glowM.opacity = 0.32 * fl; shieldM.emissiveIntensity = 1.4 + 0.3 * Math.sin(t * 9);
      tagTxt = 'Entering the air of Mars';
    }
    if (S === 'fly' && t >= 72 && t < 85.5) tagTxt = t < 76.5 ? '' : t < 81 ? 'Concept: a reusable spaceplane' : 'Goal: hours of hypersonic flight';
    const [cp, lk] = keyAt(KEYS, t);
    if (S === 'mars') { const p = cap.position; cam.position.set(p.x + cp[0], p.y + cp[1], p.z + cp[2]); cam.lookAt(p.x + lk[0], p.y + lk[1], p.z + lk[2]); }
    else { cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(lk[0], lk[1], lk[2]); }
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const c1 = fade(t, 72.4, 85.5, 0.6), c2 = fade(t, 94.8, 108, 0.6), co = Math.max(c1, c2);
    const wide = c2 > 0.01;
    if (wide !== cardWide) { cardWide = wide; Object.assign(card.style, wide ? { left: '14%', right: 'auto', width: '72%', top: '6%', height: '70%' } : { left: 'auto', right: '4%', width: '46%', top: '8%', height: '66%' }); resize(); }
    card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (c1 > 0.01) drawIdeas(t); else if (c2 > 0.01) drawRecap(t);
  }
  function resize() {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
  }
  return {
    camera: cam, render, resize,
    labelAt(i, t, out) {
      if (i < EV.length) return out.set(i * SP, pillars[i].h + 1.5, 0);
      if (i === EV.length) return out.set(32, SHEET, 3);
      return out.copy(cap.position).addScaledVector(VEL, -2);
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-history"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
