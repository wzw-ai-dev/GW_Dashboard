// GW 103 · Topic 4 "Surviving the heat": a 3D clip with captions and a voice-over, made for desktop screens.
// Why a blunt nose runs cooler (the 1950s blunt-body idea; nose heating rate ~ 1/sqrt(nose radius)) and what it costs in
// drag (Newtonian sphere-cone estimate), then five textbook ways to protect a surface, each shown on a sample under a hot
// test jet: heat sink, ablation, insulating tiles, hot structure (radiation, ~T^4) and active cooling. Finally how a
// vehicle mixes them. Public, textbook information only; generic vehicle drawn in code.
import * as THREE from 'three';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildGlider } from '/assets/hyp_vehicles.js';

const DUR = 108;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Blunt noses', t: 9 }, { name: 'Heat sink', t: 36 }, { name: 'Ablation', t: 49.5 }, { name: 'Tiles', t: 58.5 },
  { name: 'Hot structure', t: 67.5 }, { name: 'Active cooling', t: 76.5 }, { name: 'The mix', t: 85.5 },
];
const CUES = [
  [0, 4.5, 'Topic 4 is about surviving the heat.'],
  [4.5, 9, 'The heat cannot be avoided, but engineers have clever ways to manage it.'],
  [9, 13.5, 'The first surprise came in the 1950s. A sharp nose is not always the coolest choice.'],
  [13.5, 18, 'A sharp nose keeps the shock close, and the hot air sits right against a tiny tip.'],
  [18, 22.5, 'A blunt, rounded nose pushes the shock out in front of it.'],
  [22.5, 27, 'Much of the heat then stays in the air and flows past, instead of soaking into the vehicle.'],
  [27, 31.5, 'Make the nose radius four times bigger, and the heating rate at the tip roughly halves.'],
  [31.5, 36, 'The price is more drag. So designers round off noses and edges just enough, and no more.'],
  [36, 40.5, 'Next, protecting the surface. Engineers test sample materials in jets of extremely hot gas.'],
  [40.5, 45, 'The simplest idea is a heat sink: a thick piece of metal that soaks up the heat.'],
  [45, 49.5, 'It works for short flights, but it is heavy, and it slowly fills up with heat.'],
  [49.5, 54, 'An ablative shield chars and wears away slowly, carrying the heat off with it.'],
  [54, 58.5, 'Capsules returning from the Moon used this. It works once, and then the shield is replaced.'],
  [58.5, 63, 'Insulating tiles are made of light ceramic fibres that let very little heat through.'],
  [63, 67.5, 'The surface can glow white-hot, while the structure just underneath stays cool.'],
  [67.5, 72, 'A hot structure lets the skin itself get red-hot, and glow the heat away as light.'],
  [72, 76.5, 'Hot things glow very strongly. Double the temperature, and the glow carries away 16 times the heat.'],
  [76.5, 81, 'Active cooling pumps a liquid through channels just behind the skin.'],
  [81, 85.5, 'The liquid picks up the heat and carries it away. Often, the liquid is the fuel itself.'],
  [85.5, 90, 'A real vehicle mixes these ideas, matching each part to the heat it sees.'],
  [90, 94.5, 'The nose and leading edges, the hottest parts, use special carbon or ceramic materials.'],
  [94.5, 99, 'Large hot areas use insulating tiles or blankets. Cooler areas can use high-temperature metals.'],
  [99, 103.5, 'Every kilogram counts, so engineers use just enough protection, and no more.'],
  [103.5, 108.1, 'Below the video, try changing the nose shape, and see what happens to heating and drag.'],
];
const TITLES = [
  [0, 4.5, 'Surviving the heat', 'GW 103 \u00b7 Topic 4'],
  [9, 11.4, '1 \u00b7 Sharp or blunt?', ''], [36, 38.4, '2 \u00b7 Protecting the surface', ''], [85.5, 87.9, '3 \u00b7 Mixing the methods', ''],
];
const LABELS = [
  { text: 'Sharp nose: a very hot tip', dy: 56, show: [[14, 17.9]] },
  { text: 'The shock stands off in front', dy: 60, show: [[18.6, 26.8]] },
  { text: 'The char layer wears away', dy: 60, show: [[50, 58.3]] },
  { text: 'The structure underneath stays cool', dy: -56, show: [[63.3, 67.3]] },
  { text: 'Coolant flows through channels', dy: -56, show: [[77, 85.3]] },
  { text: 'Nose and edges: carbon or ceramic', dy: 56, show: [[90.2, 103.3]] },
  { text: 'Hot areas: insulating tiles', dy: -56, show: [[94.7, 103.3]] },
  { text: 'Cooler areas: high-temperature metals', dy: 60, show: [[96, 103.3]] },
];
const RB = 1.6, TC = 12 * Math.PI / 180, BL = 8, MSH = 8;          // sphere-cone: base radius, cone half-angle, length; tunnel Mach
const RN = [[9, 0.05], [18, 0.05], [20.5, 0.3], [27.4, 0.3], [29.5, 1.2], [200, 1.2]];
const rnAt = (t) => { for (let i = 1; i < RN.length; i++) if (t < RN[i][0]) { const [a, ra] = RN[i - 1], [b, rb] = RN[i]; return ra + (rb - ra) * smooth(a, b, t); } return 1.2; };
const heatRel = (rn) => Math.sqrt(0.3 / rn);                               // nose heating rate relative to rn = 0.3
const cdOf = (rn) => { const k = Math.min(1, rn / RB), s = Math.sin(TC); return (1 - s ** 4) * k * k + 2 * s * s * (1 - k * k * Math.cos(TC) ** 2); };
const PAL = [[0, 0x1a0a2e], [0.25, 0x5b1a7a], [0.5, 0xc2304a], [0.75, 0xf08a24], [1, 0xfff6c8]].map(([k, c]) => [k, new THREE.Color(c)]);
const thermal = (h, out) => { h = Math.min(1, Math.max(0, h)); for (let i = 1; i < PAL.length; i++) if (h <= PAL[i][0]) return out.copy(PAL[i - 1][1]).lerp(PAL[i][1], (h - PAL[i - 1][0]) / (PAL[i][0] - PAL[i - 1][0])); return out.copy(PAL[4][1]); };
const ST = [0, 16, 32, 48, 64];                                              // test-stand positions along x
const KEYS = [
  [0, [10, 3, 11], [0.6, -0.3, 0]], [4.5, [7, 1.4, 7], [1.4, 0, 0]], [8.9, [6, 1.0, 5.6], [1.6, 0, 0]],
  [9, [2, 1.5, 16], [2, 0, 0]], [13.5, [-1, 1.5, 11], [-0.5, 0, 0]], [18, [-1, 1.5, 11], [-0.5, 0, 0]], [27, [2, 2, 15], [2, 0, 0]], [35.9, [3, 2, 16], [2.5, 0, 0]],
  [36, [-6, 7, 34], [24, 1, 0]], [40.4, [10, 4, 26], [24, 1, 0]],
  [40.5, [ST[0] + 3, 3, 13], [ST[0], 0.5, 0]], [49.4, [ST[0] - 3, 3.5, 13], [ST[0], 0.5, 0]],
  [49.5, [ST[1] + 3, 3, 13], [ST[1], 0.5, 0]], [58.4, [ST[1] - 3, 3.5, 13], [ST[1], 0.5, 0]],
  [58.5, [ST[2] + 3, 3, 13], [ST[2], 0.5, 0]], [67.4, [ST[2] - 3, 2, 12], [ST[2], 0, 0]],
  [67.5, [ST[3] + 3, 3, 14], [ST[3], 0.5, 0]], [76.4, [ST[3] - 3, 4, 15], [ST[3], 0.5, 0]],
  [76.5, [ST[4] + 3, 3, 13], [ST[4], 0.3, 0]], [85.4, [ST[4] - 3, 3.5, 12], [ST[4], 0.3, 0]],
  [85.5, [3, 6, 9], [0, 0, 0]], [94.5, [6, -2.5, 7], [0.5, 0, 0]], [99, [-2, 5, 8], [0, 0, 0]], [103.4, [-4, 6, 9], [0, 0, 0]],
  [103.5, [12, 3.5, 12], [0.6, -0.3, 0]], [108, [14, 4.5, 15], [0.6, -0.3, 0]],
];

function setup({ renderer, stage }) {
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: 'auto', right: '3%', width: '34%', top: '5%', height: '30%' }); stage.insertBefore(card, stage.querySelector('.cl-cap'));
  const gc = card.getContext('2d');
  const tag = document.createElement('p');
  Object.assign(tag.style, { position: 'absolute', left: '14px', top: '14px', margin: '0', padding: '4px 10px', borderRadius: '5px', background: 'rgb(0 0 0 / .65)',
    color: '#fff', font: '700 .9rem Jost, sans-serif', letterSpacing: '.04em', opacity: '0', pointerEvents: 'none' });
  stage.appendChild(tag);
  let CW = 1, CH = 1;

  const SKY = new THREE.Color(0x0e2244), DARK = new THREE.Color(0x0b1014), LAB = new THREE.Color(0x151d23), cc = new THREE.Color();
  const COOL = new THREE.Color(0x78aaff), WARM = new THREE.Color(0xff7a3a);
  const scene = new THREE.Scene(); scene.background = SKY.clone();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x34485a, 1.2));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(30, 60, 40); scene.add(sun);
  let seed = 23; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---- the edge of space ----
  const sky = new THREE.Group(); scene.add(sky);
  const R = 1500, earthG = new THREE.IcosahedronGeometry(R, 40), ep = earthG.attributes.position, cols = new Float32Array(ep.count * 3);
  for (let i = 0; i < ep.count; i += 3) {
    const x = (ep.getX(i) + ep.getX(i + 1) + ep.getX(i + 2)) / 3, z = (ep.getZ(i) + ep.getZ(i + 1) + ep.getZ(i + 2)) / 3;
    const n = Math.sin(x * 0.006) * Math.cos(z * 0.0075) + 0.5 * Math.sin(x * 0.017 + z * 0.011) + 0.25 * (rnd() - 0.5);
    cc.set(n > 0.42 ? (n > 0.8 ? 0xb9a878 : 0x5d8a4a) : n > 0.36 ? 0xd9c896 : 0x2f6fa8);
    for (let k = 0; k < 3; k++) cols.set([cc.r, cc.g, cc.b], (i + k) * 3);
  }
  earthG.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const earth = new THREE.Mesh(earthG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); earth.position.set(0, -R - 60, 0); sky.add(earth);
  const haze = new THREE.Mesh(new THREE.SphereGeometry(R + 14, 96, 48), new THREE.MeshBasicMaterial({ color: 0x78aaff, transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false }));
  haze.position.copy(earth.position); sky.add(haze);
  const starP = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = rnd() * Math.PI * 2, e = 0.05 + rnd() * 1.3; starP.set([Math.cos(a) * Math.cos(e) * 900, Math.sin(e) * 900, Math.sin(a) * Math.cos(e) * 900], i * 3); }
  sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starP, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })));

  // ---- the glider, and its thermal-view twin ----
  const gl = buildGlider(THREE); scene.add(gl.group);
  const th = buildGlider(THREE); scene.add(th.group);
  {
    const geo = new THREE.ConeGeometry(1, 6, 4, 40); geo.rotateZ(-Math.PI / 2); geo.scale(1, 0.34, 1.3);
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), half = 1.3 * (3 - x) / 6 + 1e-3, edge = Math.abs(p.getZ(i)) / half, under = p.getY(i) < -0.01 ? 0.12 : 0;
      thermal(Math.max(0.3 + 0.12 * (x + 3) / 6 + under, Math.exp(-(3 - x) / 0.7), edge > 0.9 ? 0.55 + 0.25 * (x + 3) / 6 : 0), cc); c.set([cc.r, cc.g, cc.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const restM = new THREE.MeshBasicMaterial({ color: thermal(0.3, new THREE.Color()) }), noseM = new THREE.MeshBasicMaterial({ color: thermal(1, new THREE.Color()) });
    th.group.children.forEach((m, i) => { if (i === 0) { m.geometry = geo; m.material = new THREE.MeshBasicMaterial({ vertexColors: true }); } else if (i === 1) m.material = noseM; else m.material = restM; });
  }

  // ---- sharp or blunt: a sphere-cone in the tunnel whose nose radius changes ----
  const tun = new THREE.Group(); scene.add(tun);
  const grid = new THREE.GridHelper(80, 40, 0x2c3d48, 0x24333d); grid.rotation.x = Math.PI / 2; grid.position.z = -5; tun.add(grid);
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: 0.42, metalness: 0.3, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyM); tun.add(body);
  const shockM = new THREE.MeshBasicMaterial({ color: 0xff6b55 }), shock = new THREE.Mesh(new THREE.BufferGeometry(), shockM); tun.add(shock);
  const hotM = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const hot = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), hotM); tun.add(hot);
  const arrows = Array.from({ length: 7 }, () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true });
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 10), m); c.position.y = -0.2; c.rotation.z = Math.PI; g.add(c);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), m); s.position.y = 0.5; g.add(s); tun.add(g); return { g, m }; });
  let lastRn = -1;
  function buildNose(rn) {   // lathe profile: spherical cap to the tangent point, then the cone, then the flat base
    const pts = [], a1 = Math.PI / 2 - TC, xc = rn;
    for (let i = 0; i <= 18; i++) { const a = i / 18 * a1; pts.push(new THREE.Vector2(rn * Math.sin(a), xc - rn * Math.cos(a))); }
    const tx = xc - rn * Math.cos(a1), ty = rn * Math.sin(a1), bx = tx + (RB - ty) / Math.tan(TC);
    pts.push(new THREE.Vector2(RB, bx), new THREE.Vector2(0, bx));
    const g = new THREE.LatheGeometry(pts, 40); g.rotateZ(Math.PI / 2); g.scale(-1, 1, 1);   // nose at x = 0, body toward +x
    body.geometry.dispose(); body.geometry = g;
    // bow shock: Billig's sphere-cone fit, with the far shock leaning out at the cone-shock angle
    const D = rn * 0.143 * Math.exp(3.24 / (MSH * MSH)), Rc = rn * 1.143 * Math.exp(0.54 / Math.pow(MSH - 1, 1.2));
    const bc = Math.asin(Math.sin(TC) * Math.sqrt(1.2 + 1 / (MSH * Math.sin(TC)) ** 2)), sp = [];
    for (let i = -40; i <= 40; i++) { const y = i / 40 * 5; sp.push(new THREE.Vector3(-D + Rc / Math.tan(bc) ** 2 * (Math.sqrt(1 + y * y * Math.tan(bc) ** 2 / (Rc * Rc)) - 1), y, 0.05)); }
    shock.geometry.dispose(); shock.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 120, 0.05, 6);
    return D;
  }
  let standoff = 0;

  // ---- the test lab: five sample stands under hot gas jets ----
  const lab = new THREE.Group(); scene.add(lab);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 40), new THREE.MeshLambertMaterial({ color: 0x1d272e })); floor.rotation.x = -Math.PI / 2; floor.position.set(32, -2.2, 0); lab.add(floor);
  const steel = new THREE.MeshStandardMaterial({ color: 0x5d6c76, roughness: 0.5, metalness: 0.3 });
  const jets = ST.map((x) => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 3), steel); stand.position.set(x, -1.4, 0); lab.add(stand);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.0, 1.6, 20), steel); noz.position.set(x, 6.2, 0); lab.add(noz);
    const m = new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.6, 4.4, 24, 1, true), m); j.position.set(x, 3.2, 0); lab.add(j); return m;
  });
  // vertex-coloured blocks: colour each vertex by a heat function of its height in the block
  function block(w, h, d, segY) { const g = new THREE.BoxGeometry(w, h, d, 1, segY, 1); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); }
  function paint(mesh, f) { const p = mesh.geometry.attributes.position, c = mesh.geometry.attributes.color, h = mesh.geometry.parameters.height;
    for (let i = 0; i < p.count; i++) { thermal(f(p.getY(i) / h + 0.5), cc); c.setXYZ(i, cc.r, cc.g, cc.b); } c.needsUpdate = true; }
  const sink = block(3.4, 1.8, 2.4, 24); sink.position.set(ST[0], 0.3, 0); lab.add(sink);
  const abl = block(3.4, 1.6, 2.4, 24); abl.position.set(ST[1], 0.2, 0); lab.add(abl);
  const charM = new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.95, emissive: 0xff5a1a, emissiveIntensity: 0.35 });
  const charL = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.16, 2.42), charM); lab.add(charL);
  const NF = 40, flakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xff7a30 }), NF); lab.add(flakes);
  const flB = Array.from({ length: NF }, () => [rnd() * 3 - 1.5, rnd() * 2 - 1, rnd(), rnd() * 6]);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 2.6), new THREE.MeshStandardMaterial({ color: 0x6f9be0, roughness: 0.4, metalness: 0.4 })); plate.position.set(ST[2], -0.45, 0); lab.add(plate);
  const tiles = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const tl = block(1.14, 1.0, 1.24, 12); tl.position.set(ST[2] - 1.2 + i * 1.2, 0.22, -0.64 + j * 1.28); lab.add(tl); tiles.push(tl); }
  const hotM2 = new THREE.MeshStandardMaterial({ color: 0x3a2018, roughness: 0.6, emissive: 0xff5a1a, emissiveIntensity: 0 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.35, 2.6), hotM2); panel.position.set(ST[3], 0, 0); lab.add(panel);
  const glowRings = Array.from({ length: 6 }, () => { const m = new THREE.MeshBasicMaterial({ color: 0xff7040, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const r = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), m); r.position.set(ST[3], 0.15, 0); r.scale.set(1.9, 1, 1.4); lab.add(r); return r; });
  const cool = block(3.6, 1.0, 2.6, 12); cool.position.set(ST[4], 0, 0); cool.material.transparent = true; cool.material.opacity = 0.55; cool.material.depthWrite = false; lab.add(cool);
  const pipeM = new THREE.MeshStandardMaterial({ color: 0x9aa6ad, transparent: true, opacity: 0.35, depthWrite: false });
  [-0.8, 0, 0.8].forEach((z) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5, 12), pipeM); p.rotation.z = Math.PI / 2; p.position.set(ST[4], 0.1, z); lab.add(p); });
  const NCL = 54, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), NCL); lab.add(drops);
  for (let i = 0; i < NCL; i++) drops.setColorAt(i, COOL);

  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3000), dm = new THREE.Object3D();
  function drawBars(t) {
    const w = CW, h = CH, rn = rnAt(t), q = heatRel(rn), cd = cdOf(rn) / cdOf(0.3), kd = smooth(31.5, 32.6, t);
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.9)'; gc.fillRect(0, 0, w, h); gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.012); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textBaseline = 'middle'; gc.textAlign = 'left'; gc.font = `700 ${Math.round(h * 0.12)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText(`Nose radius \u00d7${(rn / 0.3).toFixed(1)}`, w * 0.06, h * 0.18);
    [['Heating at the tip', q, '#f06050', 1], ['Drag', cd, '#78aaff', kd]].forEach(([l, v, c, a], i) => {
      const y = h * (0.48 + i * 0.3); gc.globalAlpha = a;
      gc.fillStyle = '#cbbd92'; gc.font = `600 ${Math.round(h * 0.1)}px Jost, sans-serif`; gc.fillText(l, w * 0.06, y - h * 0.08);
      gc.fillStyle = '#1b252c'; gc.fillRect(w * 0.06, y, w * 0.64, h * 0.1); gc.fillStyle = c; gc.fillRect(w * 0.06, y, w * 0.32 * Math.min(2, v), h * 0.1);
      gc.fillStyle = '#fff'; gc.font = `700 ${Math.round(h * 0.11)}px Jost, sans-serif`; gc.fillText(`\u00d7${v.toFixed(2)}`, w * 0.74, y + h * 0.05);
    });
    gc.globalAlpha = 1;
  }

  function render(t) {
    const S = t < 9 || t >= 103.5 ? 'fly' : t < 36 ? 'tun' : t < 85.5 ? 'lab' : 'map';
    sky.visible = S === 'fly'; scene.background.copy(S === 'fly' ? SKY : S === 'lab' ? LAB : DARK);
    gl.group.visible = S === 'fly'; th.group.visible = S === 'map'; tun.visible = S === 'tun'; lab.visible = S === 'lab';
    gl.group.position.set(0, Math.sin(t * 1.1) * 0.12, 0); gl.group.rotation.set(Math.sin(t * 0.8) * 0.02, 0, Math.sin(t * 0.6) * 0.015);
    gl.mat.nose.emissiveIntensity = 1.6 * (0.9 + 0.1 * Math.sin(t * 9)); earth.rotation.z = t * 0.0006;
    let tagTxt = '';
    if (S === 'tun') {
      const rn = rnAt(t); if (Math.abs(rn - lastRn) > 1e-4) { standoff = buildNose(rn); lastRn = rn; }
      const q = heatRel(rn), fl = 0.9 + 0.1 * Math.sin(t * 11);
      hot.scale.setScalar(Math.max(0.12, rn * 0.9)); hot.position.set(rn * 0.25, 0, 0); hotM.opacity = Math.min(0.9, 0.22 * q) * fl;
      arrows.forEach((a, i) => {
        const ang = (i - 3) * 0.32, len = 0.4 + 0.5 * q, nx = rn - rn * Math.cos(ang), ny = rn * Math.sin(ang);
        a.g.position.set(nx - Math.cos(ang) * (0.25 + len), ny + Math.sin(ang) * (0.25 + len), 0); a.g.rotation.set(0, 0, Math.PI / 2 - ang);
        a.g.scale.set(1, len, 1); a.m.opacity = Math.min(1, 0.25 + 0.3 * q);
      });
      tagTxt = `Mach ${MSH} air \u00b7 ${rn < 0.1 ? 'sharp nose' : 'blunt nose'}`;
    }
    if (S === 'lab') {
      const i = t < 49.5 ? 0 : t < 58.5 ? 1 : t < 67.5 ? 2 : t < 76.5 ? 3 : 4;
      tagTxt = t < 40.5 ? 'A test lab: hot gas jets on sample materials' : ['1 \u00b7 Heat sink', '2 \u00b7 Ablative shield', '3 \u00b7 Insulating tiles', '4 \u00b7 Hot structure', '5 \u00b7 Active cooling'][i];
      jets.forEach((m, k) => { m.opacity = (k === i || t < 40.5 ? 0.55 : 0.25) * (0.85 + 0.15 * Math.sin(t * 17 + k)); });
      // heat sink: heat creeps down from the top, and the block slowly fills up
      const ks = Math.max(0, t - 40.5), dpt = 0.04 + 0.09 * Math.sqrt(ks), fill = smooth(45, 49.5, t);
      paint(sink, (y) => 0.25 + 0.65 * Math.max(fill * 0.9, Math.exp(-(1 - y) / dpt)));
      // ablation: the surface wears down under a glowing char layer, shedding flakes
      const wear = 0.18 * smooth(49.5, 58.5, t), top = 0.2 + 0.8 - wear;
      abl.scale.y = (1.6 - wear) / 1.6; abl.position.y = 0.2 - wear / 2; paint(abl, (y) => 0.2 + 0.5 * Math.exp(-(1 - y) / 0.08));
      charL.position.set(ST[1], top + 0.08, 0); charM.emissiveIntensity = 0.3 + 0.15 * Math.sin(t * 9);
      for (let k = 0; k < NF; k++) {
        const [x, z, ph, sp] = flB[k], s = ((t * 0.6 + ph) % 1 + 1) % 1, on = t > 49.5 && t < 58.5;
        dm.position.set(ST[1] + x * (1 + s) , top + 0.2 + s * 2.4, z * (1 + s)); dm.rotation.set(s * sp, s * 3, 0); dm.scale.setScalar(on ? 1 - s : 0); dm.updateMatrix(); flakes.setMatrixAt(k, dm.matrix);
      }
      flakes.instanceMatrix.needsUpdate = true;
      // tiles: white-hot face, cool underneath
      tiles.forEach((tl) => paint(tl, (y) => 0.22 + 0.78 * Math.pow(y, 2.2)));
      // hot structure: the skin glows, and the glow carries heat away
      const g4 = smooth(67.5, 70, t); hotM2.emissiveIntensity = 2.2 * g4;
      glowRings.forEach((r, k) => { const s = ((t * 0.45 + k / 6) % 1); r.scale.set(1.9 + s * 3, 1 + s * 3, 1.4 + s * 3); r.material.opacity = 0.35 * (1 - s) * g4 * (t >= 67.5 && t < 76.5 ? 1 : 0.3); });
      // active cooling: liquid flows through the channels, warming as it goes
      paint(cool, (y) => 0.2 + 0.4 * y);
      for (let k = 0; k < NCL; k++) {
        const lane = k % 3, s = ((t * 0.18 + k / NCL * 3) % 1 + 1) % 1;
        dm.position.set(ST[4] - 2.5 + s * 5, 0.1, -0.8 + lane * 0.8); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); dm.updateMatrix(); drops.setMatrixAt(k, dm.matrix);
        drops.setColorAt(k, cc.copy(COOL).lerp(WARM, smooth(0.15, 0.95, s)));
      }
      drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true;
    }
    if (S === 'map') tagTxt = 'Thermal view \u00b7 illustrative';
    if (S === 'fly' && t >= 103.5) tagTxt = '';

    const [cp, lk] = keyAt(KEYS, t); cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(lk[0], lk[1], lk[2]);
    renderer.render(scene, cam);
    tag.style.opacity = tagTxt ? '1' : '0'; if (tag.textContent !== tagTxt) tag.textContent = tagTxt;
    const co = fade(t, 27.2, 36, 0.6); card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (co > 0.01) drawBars(t);
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) {
      if (i === 0) return out.set(0, 0, 0);
      if (i === 1) return out.set(-standoff + 0.25, 1.6, 0);
      if (i === 2) return out.set(ST[1] + 0.8, charL.position.y + 0.1, 1.2);
      if (i === 3) return out.set(ST[2], -0.45, 1.3);
      if (i === 4) return out.set(ST[4] + 1, 0.1, 0.8);
      if (i === 5) return out.set(3, 0, 0);
      if (i === 6) return out.set(-0.3, -0.3, 0.2);
      return out.set(-2.45, 0.9, 0.62);
    },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
    },
  };
}

document.querySelectorAll('[data-clip="hyp103-survive"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
