// GW 102 · Topic 1 "What is radar?": a 3D clip with captions and a voice-over, made for desktop screens.
// A surveillance radar keeps watch over the shared coastline: what radar is (pulses out, echoes back, a map on the screen),
// why it is used (fast, day and night, through cloud, gives range) and where (weather, ships, air traffic, coastguard).
// General radar ideas only; the radar is a generic one drawn in code.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildCoast, BOAT as BOAT_AT } from '/assets/eo101_coast.js';
import { buildRadar } from '/assets/rf_radar.js';

const DUR = 84;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'What', t: 9 }, { name: 'Why', t: 33 }, { name: 'Where', t: 53 }, { name: 'Summary', t: 75.5 },
];
const CUES = [
  [0, 4.5, 'Welcome to GW 102. This lesson is about radar, and how it detects objects.'],
  [4.5, 9, 'This is a surveillance radar, keeping watch over a stretch of coast.'],
  [9, 13, 'Radar stands for radio detection and ranging.'],
  [13, 18, 'It sends out short bursts of radio waves, like a shout into the distance.'],
  [18, 23, 'When the waves hit an object, a small part bounces back as an echo.'],
  [23, 28, 'The radar listens for these echoes, and uses them to find the object.'],
  [28, 33, 'As the antenna turns, echoes from all around build up a map on the radar screen.'],
  [33, 38, 'Radio waves travel at the speed of light, so echoes return almost instantly.'],
  [38, 43, 'Radar brings its own energy, so it works by day and by night.'],
  [43, 48, 'Radio waves also pass through cloud, haze and smoke that would block a camera.'],
  [48, 53, 'And radar can tell how far away an object is, not just which way it lies.'],
  [53, 57.5, 'Radar is used all around us to keep watch.'],
  [57.5, 62, 'Weather radar sees rain and storms coming.'],
  [62, 66.5, 'Ships use it to find their way and to avoid each other.'],
  [66.5, 71, 'Air traffic control uses it to keep aircraft safely apart.'],
  [71, 75.5, 'And coastguards use it to watch the sea and to find people in trouble.'],
  [75.5, 80, 'Radar: send out radio waves, listen for the echoes, and build a picture.'],
  [80, 84.1, 'Next, we look inside the radar at the parts that make this work.'],
];
const TITLES = [
  [0, 4.5, 'What is radar?', 'GW 102 \u00b7 Topic 1'],
  [9, 11.4, '1 \u00b7 What it is', ''], [33, 35.4, '2 \u00b7 Why use radar', ''], [53, 55.4, '3 \u00b7 Where it is used', ''],
  [75.5, 77.9, 'Summary', ''],
];
const LABELS = [
  { text: 'Surveillance radar', dy: 64, show: [[4.7, 8.8], [78, 83.6]] },
  { text: 'Radio pulse', dy: 50, show: [[14, 17.8]] },
  { text: 'Echo', dy: 50, show: [[18.6, 22.8]] },
  { text: 'Range: about 15 km', dy: 46, show: [[48.6, 52.8]] },
  { text: 'Rain', dy: 50, show: [[58, 61.8]] },
  { text: 'Ship', dy: 50, show: [[62.4, 66.3]] },
  { text: 'Aircraft', dy: 50, show: [[66.9, 70.8]] },
  { text: 'Small boat', dy: 50, show: [[71.4, 75.3]] },
];
const R0 = new THREE.Vector3(120, 10, -16);                 // where the radar stands guard
const BOAT = new THREE.Vector3(...BOAT_AT);
const KM = 0.125;                                            // one scene unit = 125 m, so the boat is about 15 km out
const V = 55;                                                // pulse speed, slowed right down so it can be seen
const RMAX = 170;                                            // range shown on the radar screen
const KEYS = [
  [0, [131, 14.6, -3], [120, 12.6, -16]], [4.5, [127, 14.2, -6.5], [120, 12.8, -16]],
  [9, [128, 13.8, -7.5], [121, 12.8, -15]],
  [12.5, [102, 19, -34], [182, -2, 32]], [32, [101, 19.5, -35], [182, -2, 32]],
  [52.5, [100, 20, -36], [182, -2, 32]],
  [55.5, [94, 34, -58], [184, -4, 52]], [75, [92, 35, -60], [184, -4, 52]],
  [78, [131, 14.6, -3], [120, 12.6, -16]], [84, [128, 15, -5], [120, 12.8, -16]],
];
const RAIN_AT = new THREE.Vector3(196, 30, 86);
const SB_LANE = 28;                                          // the ship's lane (z)

function setup({ renderer, stage }) {
  // the radar screen: a round "PPI" display drawn in 2D
  const box = document.createElement('div'); box.className = 'cl-pip';
  const scr = document.createElement('canvas'), tag = document.createElement('span');
  box.append(scr, tag); stage.appendChild(box);
  const g2 = scr.getContext('2d');
  let SW = 1, SH = 1;

  // ---- world ----
  const SKY = new THREE.Color(0x8fc0ee), FOGC = new THREE.Color(0xa9cdee), NIGHT = new THREE.Color(0x0a1322), CLOUD = new THREE.Color(0xb7c2cc);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.set(30, 60, 40).normalize().multiplyScalar(80); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const { fb, sb, lampMats, cloudMat, L, boats } = buildCoast(THREE, scene);
  const rad = buildRadar(THREE); rad.group.position.copy(R0); scene.add(rad.group);
  const col = new THREE.Color();

  // pulses going out, and echoes coming back: thin glowing caps of a sphere that grow as they travel
  const capGeo = (a) => new THREE.SphereGeometry(1, 40, 6, 0, Math.PI * 2, 0, a);
  const outMat = new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const echoMat = new THREE.MeshBasicMaterial({ color: 0x7fe0a0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const outs = [0, 1, 2].map(() => { const m = new THREE.Mesh(capGeo(0.16), outMat.clone()); m.visible = false; scene.add(m); return m; });
  const echoes = [0, 1, 2].map(() => { const m = new THREE.Mesh(capGeo(0.5), echoMat.clone()); m.visible = false; scene.add(m); return m; });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 10), new THREE.MeshBasicMaterial({ color: 0x7fe0a0, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  glow.position.copy(BOAT); scene.add(glow);
  // the beam while the antenna turns: a faint flat fan
  const beamG = new THREE.BufferGeometry(); beamG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  beam.frustumCulled = false; scene.add(beam);
  // the range line from radar to boat
  const rangeG = new THREE.BufferGeometry().setFromPoints([R0.clone().setY(R0.y + 3.3), BOAT.clone().setY(1.5)]);
  const rangeLine = new THREE.Line(rangeG, new THREE.LineDashedMaterial({ color: 0xffd35a, dashSize: 3, gapSize: 2, transparent: true, opacity: 0, fog: false }));
  rangeLine.computeLineDistances(); scene.add(rangeLine);
  // a rain shower over the sea
  const rainG = new THREE.Group(); rainG.position.copy(RAIN_AT); scene.add(rainG);
  const rainCloudMat = L(0x8c97a3, { transparent: true, opacity: 0 });
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), rainCloudMat); c.position.set((rnd() - 0.5) * 22, rnd() * 3, (rnd() - 0.5) * 14); c.scale.set(6 + rnd() * 4, 3 + rnd() * 2, 5 + rnd() * 3); rainG.add(c); }
  const dropPts = []; for (let i = 0; i < 160; i++) { const x = (rnd() - 0.5) * 24, z = (rnd() - 0.5) * 16, y = -rnd() * 26; dropPts.push(new THREE.Vector3(x, y, z), new THREE.Vector3(x - 0.4, y - 3, z)); }
  const dropMat = new THREE.LineBasicMaterial({ color: 0xc8d6e4, transparent: true, opacity: 0 });
  const drops = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(dropPts), dropMat); rainG.add(drops);
  // an airliner passing high over the coast
  const plane = new THREE.Group(); scene.add(plane);
  const pm = L(0xf4efe3), pt = L(0x3f6fa8);
  const pp = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); plane.add(o); return o; };
  pp(new THREE.CylinderGeometry(0.7, 0.55, 9, 10), pm, 0, 0, 0).rotation.z = Math.PI / 2;
  pp(new THREE.ConeGeometry(0.7, 1.6, 10), pm, 5.3, 0, 0).rotation.z = -Math.PI / 2;
  pp(new THREE.BoxGeometry(2.2, 0.14, 11), pm, 0.3, -0.1, 0);
  pp(new THREE.BoxGeometry(1.1, 0.12, 3.8), pm, -3.9, 0.1, 0);
  pp(new THREE.BoxGeometry(1.3, 1.8, 0.14), pt, -4, 1, 0);
  plane.visible = false;
  sb.rotation.y = 0;

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 800);
  const Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), dir = new THREE.Vector3(), ant = new THREE.Vector3();
  const boatA = Math.atan2(BOAT.x - R0.x, BOAT.z - R0.z);
  const dist = Math.hypot(BOAT.x - R0.x, BOAT.z - R0.z);
  const FIRE = []; for (let k = 0; k < 7; k++) FIRE.push(13.4 + k * 2.1);   // when each pulse leaves
  const angAt = (t) => t < 28 ? boatA - 1.4 * (1 - smooth(5.5, 11.5, t)) : boatA + (t - 28) * (Math.PI * 2 / 4);
  // the land and town as the radar sees them: a speckled band along the shore
  const shore = []; for (let i = 0; i < 260; i++) { const x = R0.x - RMAX + rnd() * 2 * RMAX, z = -18 - rnd() * 120; if (Math.hypot(x - R0.x, z - R0.z) < RMAX) shore.push([x, z, 0.25 + rnd() * 0.5]); }
  const ships = boats.map(([x, z]) => [x, z]).filter(([x, z]) => Math.hypot(x - R0.x, z - R0.z) < RMAX);

  function drawScreen(t, a, rotating, lastEcho, extras) {
    const w = SW, h = SH, cx = w / 2, cy = h / 2, R = h * 0.46;
    g2.fillStyle = '#05090b'; g2.fillRect(0, 0, w, h);
    g2.save(); g2.beginPath(); g2.arc(cx, cy, R, 0, Math.PI * 2); g2.clip();
    g2.fillStyle = '#06160d'; g2.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    const P = (x, z) => [cx + (x - R0.x) / RMAX * R, cy - (z - R0.z) / RMAX * R];
    const since = (x, z) => { const ang = Math.atan2(x - R0.x, z - R0.z); let d = (a - ang) % (Math.PI * 2); if (d < 0) d += Math.PI * 2; return d / (Math.PI * 2 / 4); };
    const bright = (x, z) => rotating ? Math.exp(-since(x, z) / 2.6) : 0;
    // sweep trail
    if (rotating) {
      for (let k = 0; k < 24; k++) {
        const a0 = a - k * 0.05; g2.fillStyle = `rgba(110,220,140,${0.16 * (1 - k / 24)})`;
        g2.beginPath(); g2.moveTo(cx, cy); g2.arc(cx, cy, R, a0 - Math.PI / 2 - 0.05, a0 - Math.PI / 2); g2.closePath(); g2.fill();
      }
    }
    // the shore
    shore.forEach(([x, z, k]) => { const b = rotating ? bright(x, z) : 0.08; if (b < 0.03) return; const [sx, sy] = P(x, z); g2.fillStyle = `rgba(150,200,120,${(b * k).toFixed(3)})`; g2.fillRect(sx - R * 0.02, sy - R * 0.012, R * 0.04, R * 0.024); });
    // echoes from boats
    const blip = (x, z, b, s = 1) => { if (b < 0.03) return; const [sx, sy] = P(x, z); g2.fillStyle = `rgba(140,255,170,${Math.min(1, b).toFixed(3)})`; g2.beginPath(); g2.arc(sx, sy, R * 0.03 * s, 0, Math.PI * 2); g2.fill(); };
    if (rotating) ships.forEach(([x, z]) => blip(x, z, bright(x, z)));
    blip(BOAT.x, BOAT.z, rotating ? bright(BOAT.x, BOAT.z) : lastEcho, 1.3);
    extras.forEach((o) => {
      if (o.rain) { const b = bright(o.x, o.z) * o.k; if (b < 0.03) return; const [sx, sy] = P(o.x, o.z);
        const gr = g2.createRadialGradient(sx, sy, 0, sx, sy, R * 0.16); gr.addColorStop(0, `rgba(240,210,90,${(b * 0.9).toFixed(3)})`); gr.addColorStop(0.5, `rgba(110,220,140,${(b * 0.6).toFixed(3)})`); gr.addColorStop(1, 'rgba(110,220,140,0)');
        g2.fillStyle = gr; g2.beginPath(); g2.arc(sx, sy, R * 0.16, 0, Math.PI * 2); g2.fill(); return; }
      blip(o.x, o.z, bright(o.x, o.z) * o.k, 1.2);
      if (o.ring && o.k > 0.05) { const [sx, sy] = P(o.x, o.z); g2.strokeStyle = `rgba(227,179,74,${o.k.toFixed(2)})`; g2.lineWidth = Math.max(1.5, R * 0.012); g2.beginPath(); g2.arc(sx, sy, R * 0.07, 0, Math.PI * 2); g2.stroke(); }
    });
    g2.restore();
    // range rings every 5 km, and the sweep line
    g2.strokeStyle = 'rgba(110,200,130,.35)'; g2.lineWidth = Math.max(1, R * 0.006);
    for (let k = 1; k <= 4; k++) { g2.beginPath(); g2.arc(cx, cy, R * k * (5 / KM) / RMAX, 0, Math.PI * 2); g2.stroke(); }
    g2.beginPath(); g2.arc(cx, cy, R, 0, Math.PI * 2); g2.strokeStyle = 'rgba(110,200,130,.6)'; g2.stroke();
    g2.strokeStyle = '#8fe8a6'; g2.lineWidth = Math.max(1.5, R * 0.01);
    g2.beginPath(); g2.moveTo(cx, cy); g2.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R); g2.stroke();
    g2.fillStyle = '#e3b34a'; g2.beginPath(); g2.arc(cx, cy, R * 0.025, 0, Math.PI * 2); g2.fill();
    // notes on the side
    g2.fillStyle = 'rgba(217,226,214,.75)'; g2.font = `600 ${Math.round(h * 0.05)}px Jost, sans-serif`; g2.textBaseline = 'top'; g2.textAlign = 'left';
    g2.fillText('Rings: 5 km', w * 0.03, h * 0.04);
    if (extras.note) { g2.textAlign = 'right'; g2.fillStyle = '#ffd35a'; g2.fillText(extras.note, w * 0.97, h * 0.04); }
  }

  function render(t) {
    const a = angAt(t), rotating = t >= 28;
    rad.spin.rotation.y = a;
    ant.set(0, rad.antennaY, 0).add(R0);

    // light and weather for "why": night, then cloud
    const night = fade(t, 38.2, 43.4, 1.4), cloud = fade(t, 43.2, 48.4, 1.2);
    scene.background.copy(SKY).lerp(NIGHT, night).lerp(CLOUD, cloud * 0.9); scene.fog.color.copy(FOGC).lerp(NIGHT, night).lerp(CLOUD, cloud);
    scene.fog.near = 90 - 80 * cloud; scene.fog.far = 340 - 270 * cloud;
    hemi.intensity = 1.15 * (1 - 0.85 * night); sun.intensity = 2.3 * (1 - night) * (1 - 0.5 * cloud); rim.intensity = 1.0 * (1 - 0.8 * night);
    cloudMat.emissiveIntensity = 0.6 * (1 - 0.8 * night); lampMats.forEach((m) => { m.emissiveIntensity = 0.6 + night * 1.6; });

    // pulses out to the boat and echoes back, while the antenna points at it
    let po = 0, pe = 0, lastEcho = 0, outFront = null, echoFront = null;
    FIRE.forEach((t0) => {
      const r = (t - t0) * V;
      if (r > 0 && r < dist && po < outs.length) {
        const m = outs[po++]; m.visible = true; m.position.copy(ant); m.scale.setScalar(r);
        dir.set(Math.sin(boatA), -0.08, Math.cos(boatA)).normalize(); m.quaternion.setFromUnitVectors(Y, dir);
        m.material.opacity = 0.55 * (1 - 0.6 * r / dist); outFront = tmp.copy(ant).addScaledVector(dir, r).clone();
      }
      const re = r - dist;
      if (re > 0 && re < dist && pe < echoes.length) {
        const m = echoes[pe++]; m.visible = true; m.position.copy(BOAT).setY(1.5); m.scale.setScalar(re);
        dir.subVectors(ant, m.position).normalize(); m.quaternion.setFromUnitVectors(Y, dir);
        m.material.opacity = 0.5 * (1 - 0.7 * re / dist); echoFront = m.position.clone().addScaledVector(dir, re);
      }
      if (re >= dist) lastEcho = Math.max(lastEcho, Math.exp(-(re - dist) / V / 2.2));
    });
    for (let i = po; i < outs.length; i++) outs[i].visible = false;
    for (let i = pe; i < echoes.length; i++) echoes[i].visible = false;
    if (t > 28) lastEcho = 0;
    let flash = 0; FIRE.forEach((t0) => { const d = t - t0 - dist / V; if (d > 0 && d < 1) flash = Math.max(flash, 1 - d); });
    glow.material.opacity = 0.45 * flash * fade(t, 13, 28.5, 0.4);
    this_out = outFront; this_echo = echoFront;

    // the beam fan while turning
    const bo = rotating ? 0.13 * (1 - fade(t, 75.5, 84.5, 1.2) * 0.4) : 0;
    beam.visible = bo > 0.005; beam.material.opacity = bo;
    if (beam.visible) {
      const p = beamG.attributes.position, L1 = 150;
      p.setXYZ(0, ant.x, ant.y, ant.z);
      p.setXYZ(1, ant.x + Math.sin(a - 0.035) * L1, 1, ant.z + Math.cos(a - 0.035) * L1);
      p.setXYZ(2, ant.x + Math.sin(a + 0.035) * L1, 1, ant.z + Math.cos(a + 0.035) * L1);
      p.needsUpdate = true;
    }
    rangeLine.material.opacity = 0.9 * fade(t, 48.4, 53, 0.6);

    // where radar is used: rain, a passing ship, an airliner, a small boat
    const rainK = fade(t, 57.2, 62.4, 0.8);
    rainCloudMat.opacity = rainK; dropMat.opacity = 0.7 * rainK; rainG.visible = rainK > 0.01;
    const shipK = fade(t, 61.6, 66.8, 0.8);
    sb.visible = t > 60.5 && t < 67.5; sb.position.set(150 + (t - 60) * 6, 0.5, SB_LANE);
    const planeK = fade(t, 66.2, 71.4, 0.8);
    plane.visible = t > 65 && t < 74; plane.position.set(132 + (t - 66.5) * 11, 21, 52); plane.rotation.y = 0;
    const boatK = fade(t, 71, 75.8, 0.8);
    fb.rotation.z = boatK * 0.06 * Math.sin(t * 3);

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(...cp); cam.lookAt(...cl);
    renderer.render(scene, cam);

    // the radar screen
    const on = Math.max(fade(t, 23.4, 32.8, 0.6), fade(t, 35.6, 52.8, 0.6), fade(t, 55.6, 75.4, 0.6));
    box.style.opacity = on.toFixed(2); box.style.visibility = on > 0.01 ? 'visible' : 'hidden';
    if (on > 0.01) {
      const ex = [];
      if (rainK > 0.01) ex.push({ x: RAIN_AT.x, z: RAIN_AT.z, k: rainK, rain: true });
      if (sb.visible) ex.push({ x: sb.position.x, z: sb.position.z, k: Math.max(0.6, shipK), ring: false });
      if (plane.visible) ex.push({ x: plane.position.x, z: plane.position.z, k: 1 });
      if (boatK > 0.01) ex.push({ x: BOAT.x, z: BOAT.z, k: boatK, ring: true });
      ex.note = t >= 33 && t < 38 ? 'Out and back, 15 km: 0.0001 s' : t >= 48 && t < 53 ? 'Range: 15 km' : '';
      if (t >= 48 && t < 53) ex.push({ x: BOAT.x, z: BOAT.z, k: fade(t, 48.4, 53, 0.5), ring: true });
      drawScreen(t, a, rotating, lastEcho, ex);
      const txt = t < 38 ? 'Radar screen' : t < 43 ? 'Radar screen \u00b7 night' : t < 48 ? 'Radar screen \u00b7 through cloud' : 'Radar screen';
      if (tag.textContent !== txt) tag.textContent = txt;
    }
  }
  let this_out = null, this_echo = null;
  const sbAt = new THREE.Vector3();
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(R0.x, R0.y + 3.9, R0.z);
      if (i === 1) return this_out ? out.copy(this_out) : out.copy(BOAT);
      if (i === 2) return this_echo ? out.copy(this_echo) : out.copy(BOAT);
      if (i === 3) return out.set((R0.x + BOAT.x) / 2, 7, (R0.z + BOAT.z) / 2);
      if (i === 4) return out.copy(RAIN_AT).setY(RAIN_AT.y + 5);
      if (i === 5) return out.copy(sbAt.copy(sb.position).setY(2.5));
      if (i === 6) return out.copy(plane.position).setY(plane.position.y + 2);
      return out.copy(BOAT).setY(3);
    },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      SW = Math.max(1, scr.clientWidth * pr); SH = Math.max(1, scr.clientHeight * pr); scr.width = SW; scr.height = SH;
    },
  };
}

document.querySelectorAll('[data-clip="rf102-what"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
