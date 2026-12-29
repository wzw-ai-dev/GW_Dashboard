// The 3D scene: field, operator's desk, drone, radio link and flight path. Reads the drone's state, never changes it.
// Three.js axes: x east, y up, -z north.
import * as THREE from 'three';
import { WORLD } from './sim.js';

const V = (x, y, z) => new THREE.Vector3(x, z, -y);
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true, ...o });
const DRONE_SCALE = 3;                    // drawn about 3x life size so it can be seen from the desk
const DESK = [0, -11];                    // the operator sits south of the pad

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export class World {
  constructor(host, mapCanvas, plane) {
    this.host = host; this.plane = !!plane; this.view = 'desk'; this.az = 0.5; this.el = 0.32; this.dist = plane ? 15 : 10; this.heading = 0;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.setAttribute('role', 'img'); r.domElement.setAttribute('aria-label', '3D view of the drone and the practice field');
    host.prepend(r.domElement);
    const s = this.s = new THREE.Scene();
    s.background = new THREE.Color('#a9c4d6'); s.fog = new THREE.Fog('#a9c4d6', 350, 1250);
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 2500);
    this.cam.position.copy(V(3, -20, 4)); this.look = V(0, 0, 2);
    s.add(new THREE.HemisphereLight('#dcebf5', '#5d6b3c', 1.7));
    const sun = this.sun = new THREE.DirectionalLight('#ffe7bd', 2.4);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008;
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
    s.add(sun, sun.target);
    this.ground(); this.buildings(); this.trees(); this.desk(mapCanvas); this.drone(); this.link(); this.path();
    this.drag(); new ResizeObserver(() => this.size()).observe(host); this.size();
  }

  size() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  add(geo, m, pos, parent, shadow) {
    const o = new THREE.Mesh(geo, m); if (pos) o.position.set(...pos);
    if (shadow !== false) { o.castShadow = true; o.receiveShadow = true; }
    (parent || this.s).add(o); return o;
  }

  ground() {
    const g = new THREE.PlaneGeometry(2600, 2600, 110, 110); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.max(0, Math.hypot(x, z) - 520) / 500;
      const h = Math.min(1, d) * (55 + 45 * Math.sin(x * 0.006 + 1) * Math.cos(z * 0.005) + 14 * Math.sin(x * 0.02 + z * 0.017));
      p.setY(i, h - 0.05);
      c.setHSL(0.235 + 0.02 * Math.sin(x * 0.011) * Math.cos(z * 0.013), 0.3, 0.36 + 0.03 * rnd() + Math.min(0.06, h * 0.0006));
      c.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = this.add(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), null, null, false); m.receiveShadow = true;
    const flat = (geo, color, y) => { const o = this.add(geo, new THREE.MeshStandardMaterial({ color, roughness: 1 }), [0, y, 0], null, false); o.receiveShadow = true; return o; };
    for (const f of WORLD.fields) {
      const q = new THREE.PlaneGeometry(f.w, f.h); q.rotateX(-Math.PI / 2); q.translate(f.x + f.w / 2, 0, -(f.y + f.h / 2));
      flat(q, f.c, 0.02);
      const rows = [];
      for (let x = 4; x < f.w; x += 6) rows.push(f.x + x, 0, -f.y - 2, f.x + x, 0, -(f.y + f.h) + 2);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(rows, 3));
      const l = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#4c5a2b', transparent: true, opacity: 0.55 })); l.position.y = 0.06; this.s.add(l);
    }
    const ribbon = (pts, w) => {
      const cv = new THREE.CatmullRomCurve3(pts.map(q => V(q[0], q[1], 0))), n = 90, a = [], ix = [];
      for (let i = 0; i <= n; i++) {
        const q = cv.getPoint(i / n), t = cv.getTangent(i / n), nx = -t.z * w / 2, nz = t.x * w / 2;
        a.push(q.x + nx, 0, q.z + nz, q.x - nx, 0, q.z - nz);
        if (i < n) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
      }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); b.setIndex(ix); b.computeVertexNormals(); return b;
    };
    flat(ribbon(WORLD.river, 26), '#4f86a3', 0.08).material.side = THREE.DoubleSide;
    flat(ribbon(WORLD.road, 7), '#77736a', 0.1).material.side = THREE.DoubleSide;
    // launch pad
    const disc = (r, c, y) => { const d = new THREE.CircleGeometry(r, 40); d.rotateX(-Math.PI / 2); flat(d, c, y); };
    disc(3, '#e3b34a', 0.1); disc(2.7, '#26333c', 0.12);
    for (const [w, h, x] of [[0.3, 1.8, -0.55], [0.3, 1.8, 0.55], [1.1, 0.3, 0]]) { const b = new THREE.PlaneGeometry(w, h); b.rotateX(-Math.PI / 2); b.translate(x, 0, 0); flat(b, '#f4efe3', 0.14); }
    // windsock
    this.add(new THREE.CylinderGeometry(0.06, 0.06, 5), mat('#dddddd'), [9, 2.5, 3]);
    this.sock = new THREE.Group(); this.sock.position.set(9, 4.8, 3); this.s.add(this.sock);
    this.sockTilt = new THREE.Group(); this.sock.add(this.sockTilt);
    for (let i = 0; i < 4; i++) {
      const c2 = this.add(new THREE.CylinderGeometry(0.32 - i * 0.05, 0.27 - i * 0.05, 0.55, 10, 1, true), mat(i % 2 ? '#f4efe3' : '#e0602f', { side: THREE.DoubleSide }), [0, -0.3 - i * 0.55, 0], this.sockTilt); c2.rotation.x = Math.PI;
    }
  }

  buildings() {
    const box = (w, h, d, c, p, g) => this.add(new THREE.BoxGeometry(w, h, d), mat(c), p, g);
    for (const o of WORLD.obstacles) {
      const g = new THREE.Group(); g.position.copy(V(o.x, o.y, 0)); this.s.add(g);
      if (o.kind === 'barn' || o.kind === 'house') {
        const barn = o.kind === 'barn', w = barn ? 20 : 12, d = barn ? 14 : 10, wall = o.h * 0.6;
        box(w, wall, d, barn ? '#9a4436' : '#d8cdb4', [0, wall / 2, 0], g);
        const roof = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.8, 0), new THREE.Vector2(d / 2 + 0.8, 0), new THREE.Vector2(0, o.h - wall)]);
        const e = new THREE.ExtrudeGeometry(roof, { depth: w + 1, bevelEnabled: false }); e.rotateY(Math.PI / 2); e.translate(-(w + 1) / 2, wall, 0);
        this.add(e, mat(barn ? '#5b5f63' : '#7a4b36'), null, g);
        box(barn ? 5 : 1.6, barn ? 4.4 : 2.6, 0.2, '#f0e6cf', [0, barn ? 2.2 : 1.3, d / 2 + 0.05], g);
      } else if (o.kind === 'tower') {
        this.add(new THREE.CylinderGeometry(5, 5, 7, 16), mat('#b9c3c8'), [0, o.h - 5.5, 0], g);
        this.add(new THREE.ConeGeometry(5.4, 2, 16), mat('#8a5b3c'), [0, o.h - 1, 0], g);
        for (const [x, z] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) box(0.5, o.h - 9, 0.5, '#6c777d', [x, (o.h - 9) / 2, z], g);
      } else if (o.kind === 'mast') {
        for (let i = 0; i < 8; i++) this.add(new THREE.CylinderGeometry(0.45, 0.45, o.h / 8, 6), mat(i % 2 ? '#f0ece4' : '#c8442f'), [0, o.h / 8 * (i + 0.5), 0], g);
        this.add(new THREE.SphereGeometry(0.7, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff4a38' }), [0, o.h, 0], g, false);
      }
    }
  }

  trees() {
    const spots = [];
    for (const o of WORLD.obstacles) if (o.kind === 'wood') for (let i = 0; i < 150; i++) {
      const a = rnd() * 6.283, q = Math.sqrt(rnd()) * (o.r - 3); spots.push([o.x + Math.cos(a) * q, o.y + Math.sin(a) * q, 0.75 + rnd() * 0.25]);
    }
    for (let i = 0; i < 260; i++) {      // scattered outside the practice area only, so nothing unmarked can be hit
      const a = rnd() * 6.283, q = 560 + rnd() * 90; spots.push([Math.cos(a) * q, Math.sin(a) * q, 0.7 + rnd() * 0.5]);
    }
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.9, 10, 7), mat('#ffffff'), spots.length);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 5), mat('#6b4a31'), spots.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    spots.forEach(([x, y, k], i) => {
      m.makeScale(k, k, k); m.setPosition(x, 8 * k, -y); crown.setMatrixAt(i, m); m.setPosition(x, 1.5 * k, -y); trunk.setMatrixAt(i, m);
      crown.setColorAt(i, c.setHSL(0.29 + rnd() * 0.05, 0.34, 0.24 + rnd() * 0.09));
    });
    crown.castShadow = trunk.castShadow = true; this.s.add(crown, trunk);
  }

  desk(mapCanvas) {
    const g = new THREE.Group(); g.position.copy(V(DESK[0], DESK[1], 0)); this.s.add(g);
    const box = (w, h, d, c, p, o) => this.add(new THREE.BoxGeometry(w, h, d), mat(c, o), p, g);
    box(2.8, 0.09, 1.2, '#8a6a43', [0, 1.05, 0]);
    for (const [x, z] of [[-1.3, -0.5], [1.3, -0.5], [-1.3, 0.5], [1.3, 0.5]]) box(0.07, 1.05, 0.07, '#4b5359', [x, 0.52, z]);
    box(1.3, 0.05, 0.8, '#2b343a', [0, 1.12, 0.05]);                      // laptop base
    const lid = new THREE.Group(); lid.position.set(0, 1.14, -0.34); lid.rotation.x = -0.25; g.add(lid);
    this.add(new THREE.BoxGeometry(1.34, 0.86, 0.05), mat('#2b343a'), [0, 0.43, 0], lid);
    this.screen = new THREE.CanvasTexture(mapCanvas); this.screen.colorSpace = THREE.SRGBColorSpace; this.screen.generateMipmaps = false; this.screen.minFilter = THREE.LinearFilter;
    this.add(new THREE.PlaneGeometry(1.24, 0.76), new THREE.MeshBasicMaterial({ map: this.screen }), [0, 0.43, 0.03], lid, false);
    // telemetry radio and mast
    this.add(new THREE.CylinderGeometry(0.03, 0.03, 2.6), mat('#c9ced1'), [-1.75, 1.3, -0.2], g);
    box(0.24, 0.32, 0.12, '#e3b34a', [-1.75, 2.45, -0.2]);
    this.add(new THREE.CylinderGeometry(0.02, 0.02, 0.8), mat('#20272c'), [-1.75, 2.95, -0.2], g);
    this.ant = V(DESK[0] - 1.75, DESK[1] + 0.2, 3.3);
    // the remote controller, beside the laptop
    const r = new THREE.Group(); r.position.set(1.02, 1.17, 0.18); r.rotation.set(0.12, -0.18, 0); r.scale.setScalar(1.5); g.add(r);
    const rb = (w2, h, d, c, p) => this.add(new THREE.BoxGeometry(w2, h, d), mat(c), p, r);
    rb(0.36, 0.07, 0.24, '#20272c', [0, 0, 0]); for (const x of [-1, 1]) rb(0.07, 0.06, 0.16, '#30393f', [x * 0.19, -0.02, 0.08]);
    rb(0.12, 0.01, 0.06, '#b9cf7d', [0, 0.038, 0.06]); this.rcLed = this.add(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: '#30383d' }), [0, 0.045, -0.01], r, false);
    this.sticks = [-0.1, 0.1].map(x => { const s = new THREE.Group(); s.position.set(x, 0.035, -0.03); r.add(s); this.add(new THREE.CylinderGeometry(0.04, 0.04, 0.006, 16), mat('#0b0e10'), [0, 0, 0], s); const k = new THREE.Group(); s.add(k); this.add(new THREE.CylinderGeometry(0.007, 0.007, 0.07), mat('#c9ced1'), [0, 0.035, 0], k); this.add(new THREE.SphereGeometry(0.016, 10, 8), mat('#e6eaec'), [0, 0.07, 0], k); return k; });
    const an = this.add(new THREE.CylinderGeometry(0.009, 0.009, 0.24), mat('#11161a'), [0.05, 0.12, -0.13], r); an.rotation.x = -0.35;
    this.rcAnt = V(DESK[0] + 1.1, DESK[1] + 0.1, 1.55);
    // the operator
    const skin = '#c99a74', shirt = '#3f6f8f', trousers = '#38424a';
    box(0.6, 0.08, 0.6, '#4b5359', [0, 0.6, 1.35]); box(0.08, 0.6, 0.08, '#4b5359', [0, 0.3, 1.35]);
    const cap = (r, l, c, p, rot) => { const o = this.add(new THREE.CapsuleGeometry(r, l, 4, 10), mat(c, { flatShading: false }), p, g); if (rot) o.rotation.set(...rot); return o; };
    cap(0.24, 0.5, shirt, [0, 1.12, 1.32], [-0.08, 0, 0]);
    for (const x of [-0.14, 0.14]) { cap(0.1, 0.42, trousers, [x, 0.7, 1.08], [Math.PI / 2, 0, 0]); cap(0.085, 0.42, trousers, [x, 0.33, 0.78]); }
    for (const x of [-1, 1]) cap(0.075, 0.55, shirt, [x * 0.33, 1.27, 0.92], [Math.PI / 2 - 0.15, x * -0.12, 0]);
    this.add(new THREE.SphereGeometry(0.2, 16, 12), mat(skin, { flatShading: false }), [0, 1.78, 1.28], g);
    this.add(new THREE.SphereGeometry(0.215, 16, 8, 0, 6.3, 0, 1.5), mat('#e3b34a', { flatShading: false }), [0, 1.81, 1.28], g);
    box(0.26, 0.03, 0.2, '#e3b34a', [0, 1.83, 1.02]);
  }

  drone() {
    const d = this.d = new THREE.Group(); d.rotation.order = 'YXZ'; this.s.add(d);
    const b = this.body = new THREE.Group(); b.scale.setScalar(DRONE_SCALE); d.add(b);
    const box = (w, h, dp, c, p, o) => this.add(new THREE.BoxGeometry(w, h, dp), mat(c, o), p, b);
    if (!this.plane) {
    box(0.17, 0.05, 0.22, '#27323a', [0, 0.16, 0]); box(0.13, 0.04, 0.17, '#dfe5e2', [0, 0.2, 0]);
    box(0.07, 0.045, 0.14, '#e3b34a', [0, 0.12, 0.01]);                       // battery
    this.add(new THREE.CylinderGeometry(0.025, 0.025, 0.05), mat('#f4efe3'), [0, 0.245, 0.05], b);
    box(0.05, 0.05, 0.04, '#11181d', [0, 0.115, -0.12]);                      // camera
    this.add(new THREE.SphereGeometry(0.014, 8, 6), mat('#78aaff', { roughness: 0.2 }), [0, 0.115, -0.142], b);
    }
    this.props = []; this.leds = [];
    const pos = this.plane ? [[0.3, -0.29, 1], [-0.3, 0.27, 1], [-0.3, -0.29, -1], [0.3, 0.27, -1]] : [[0.2, -0.2, 1], [-0.2, 0.2, 1], [-0.2, -0.2, -1], [0.2, 0.2, -1]];
    pos.forEach(([x, z, dir], i) => {
      if (!this.plane) { const arm = box(0.022, 0.02, Math.hypot(x, z), '#3b4850', [x / 2, 0.165, z / 2]); arm.rotation.y = Math.atan2(x, z); }
      this.add(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 12), mat('#8e9c93'), [x, 0.19, z], b);
      const p = new THREE.Group(); p.position.set(x, 0.215, z); b.add(p);
      this.add(new THREE.BoxGeometry(0.25, 0.005, 0.024), mat(z < 0 ? '#f06050' : '#20282d'), null, p);
      const disc = this.add(new THREE.CircleGeometry(0.128, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: z < 0 ? '#ffb0a4' : '#cfd8dc', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), [x, 0.217, z], b, false);
      const tape = this.add(new THREE.BoxGeometry(0.11, 0.006, 0.022), mat('#ff9a2e'), [x, 0.216, z], b); this.add(new THREE.SphereGeometry(0.014, 8, 6), mat('#f4efe3'), [0.05, 0.004, 0], tape);     // tape on the bare motor shows which way it turns
      this.props.push({ p, disc, dir, tape });
      const led = this.add(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: '#30383d' }), [x * 0.85, 0.148, z * 0.85], b, false);
      this.leds.push({ led, on: i === 0 || i === 2 ? '#59e36a' : '#ff4a38' });
      if (!this.plane) { const leg = box(0.014, 0.14, 0.014, '#3b4850', [x * 0.45, 0.075, z * 0.45]); leg.rotation.set(z * 0.8, 0, -x * 0.8); }
    });
    if (this.plane) this.planeBody(b, box); else { for (const x of [-1, 1]) box(0.014, 0.012, 0.26, '#3b4850', [x * 0.1, 0.007, 0]); box(0.04, 0.018, 0.03, '#ff6fd0', [0.05, 0.229, 0.07]); }
    if (!this.plane) for (const x of [-1, 1]) { const a = this.add(new THREE.CylinderGeometry(0.003, 0.003, 0.09), mat('#11181d'), [0.05 + x * 0.025, 0.27, 0.08], b); a.rotation.z = -x * 0.6; }     // remote receiver and its two aerials
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(75), 3)); this.cable = new THREE.Line(cg, new THREE.LineBasicMaterial({ color: '#11161a' })); this.cable.frustumCulled = false; this.s.add(this.cable);      // USB cable
    // height line and ground marker
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
    this.drop = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#f4efe3', transparent: true, opacity: 0.6 })); this.s.add(this.drop);
    this.spot = this.add(new THREE.RingGeometry(0.8, 1.1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f4efe3', transparent: true, opacity: 0.7 }), null, null, false);
  }

  // Wing, body, two booms and a tail. The flaps hinge at their front edge, so each is a group placed on the hinge.
  planeBody(b, box) {
    const white = '#e6ebe8', dark = '#27323a', red = '#e0602f';
    const body = this.add(new THREE.CapsuleGeometry(0.062, 0.52, 6, 14), mat(white, { flatShading: false }), [0, 0.165, -0.1], b); body.rotation.x = Math.PI / 2;
    box(0.09, 0.03, 0.2, dark, [0, 0.215, -0.2]); box(0.06, 0.03, 0.12, red, [0, 0.17, -0.385]);
    box(1.5, 0.02, 0.15, white, [0, 0.205, -0.02]); for (const x of [-1, 1]) { box(0.09, 0.022, 0.22, red, [x * 0.75, 0.206, 0.012]); box(0.024, 0.024, 0.98, '#3b4850', [x * 0.3, 0.18, 0.17]); box(0.014, 0.2, 0.12, white, [x * 0.3, 0.28, 0.58]); }
    const flap = (w, h, d, at, c) => { const g = new THREE.Group(); g.position.set(...at); b.add(g); this.add(new THREE.BoxGeometry(w, h, d), mat(c), [0, 0, d / 2], g); return g; };
    this.ail = [flap(0.36, 0.016, 0.07, [-0.52, 0.205, 0.056], '#e3b34a'), flap(0.36, 0.016, 0.07, [0.52, 0.205, 0.056], '#e3b34a')];
    box(0.6, 0.016, 0.08, white, [0, 0.37, 0.58]); this.ele = flap(0.56, 0.016, 0.07, [0, 0.37, 0.621], '#e3b34a'); this.rud = [-1, 1].map(x => flap(0.014, 0.17, 0.06, [x * 0.3, 0.275, 0.641], '#e3b34a'));
    // the push motor and its propeller, behind the body
    const mo = this.add(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 12), mat('#8e9c93'), [0, 0.165, 0.245], b); mo.rotation.x = Math.PI / 2;
    this.pusher = new THREE.Group(); this.pusher.position.set(0, 0.165, 0.285); b.add(this.pusher); this.add(new THREE.BoxGeometry(0.27, 0.026, 0.006), mat('#20282d'), null, this.pusher);
    this.pushDisc = this.add(new THREE.CircleGeometry(0.138, 28), new THREE.MeshBasicMaterial({ color: '#cfd8dc', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), [0, 0.165, 0.287], b, false);
    // airspeed tube on the nose, and its cover
    const tube = this.add(new THREE.CylinderGeometry(0.005, 0.005, 0.12), mat('#c9ced1'), [0, 0.175, -0.475], b); tube.rotation.x = Math.PI / 2;
    this.cap = this.add(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 10), mat('#ff2a1a'), [0, 0.175, -0.52], b); this.cap.rotation.x = Math.PI / 2;
    // skids and the remote's receiver
    for (const x of [-1, 1]) { box(0.014, 0.012, 0.42, '#3b4850', [x * 0.3, 0.007, -0.02]); for (const z of [-0.16, 0.14]) box(0.014, 0.17, 0.014, '#3b4850', [x * 0.3, 0.09, z]); }
    box(0.04, 0.018, 0.03, '#ff6fd0', [0.03, 0.225, 0.1]);
  }

  link() {         // two separate radios: the laptop's telemetry (both ways) and the remote (one way, to the drone)
    const make = (from, color, dots) => {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 })); line.frustumCulled = false; this.s.add(line);
      return { from, geo, line, dots: dots.map((q, i) => ({ m: this.add(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: q[0] }), null, null, false), k: i / dots.length, up: q[1] })) };
    };
    this.tel = make(this.ant, '#8fc46a', Array.from({ length: 10 }, (_, i) => i % 2 ? ['#78aaff', false] : ['#e3b34a', true]));
    this.rcl = make(this.rcAnt, '#ff6fd0', Array.from({ length: 7 }, () => ['#ff6fd0', true]));
  }

  beam(l, end, dt, on, burst) {
    const len = l.from.distanceTo(end); l.geo.setFromPoints([l.from, end]); l.line.visible = on;
    for (const k of l.dots) {
      k.m.visible = on && (l === this.rcl || !k.up || burst || k.k < 0.2);
      k.k = (k.k + dt * Math.min(1.2, (l === this.rcl ? 32 : 22) / len)) % 1;
      k.m.position.lerpVectors(l.from, end, k.up ? k.k : 1 - k.k);
      k.m.scale.setScalar((k.up && burst ? 0.16 : 0.075) * (1 + this.cam.position.distanceTo(k.m.position) / 25));
    }
  }

  path() {
    this.plan = new THREE.Group(); this.s.add(this.plan);
    this.N = 4000; this.trailN = 0;
    const g = this.trailGeo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 3), 3)); g.setDrawRange(0, 0);
    this.trail = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#2f6fe0' })); this.trail.frustumCulled = false; this.s.add(this.trail);
  }

  clearTrail() { this.trailN = 0; this.trailGeo.setDrawRange(0, 0); }

  // Draw the mission stored on the drone. pins: [{x, y, alt, label}], legs: [{a, b}]
  setMission(legs, pins) {
    this.plan.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    this.plan.clear();
    if (!legs.length) return;
    const pts = [];
    for (const l of legs) if (Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1], l.a[2] - l.b[2]) > 0.1) pts.push(V(...l.a), V(...l.b));
    const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#ffcf5c', dashSize: 3, gapSize: 2 })); line.computeLineDistances(); this.plan.add(line);
    for (const p of pins) {
      const post = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(p.x, p.y, 0), V(p.x, p.y, p.alt)]), new THREE.LineBasicMaterial({ color: '#ffcf5c', transparent: true, opacity: 0.5 })); this.plan.add(post);
      const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
      x.fillStyle = '#e3b34a'; x.strokeStyle = '#0d1216'; x.lineWidth = 6; x.beginPath(); x.arc(48, 48, 42, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#0d1216'; x.font = '700 50px Jost, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.label, 48, 52);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false })); sp.scale.setScalar(0.045); sp.position.copy(V(p.x, p.y, p.alt)); this.plan.add(sp);
    }
  }

  drag() {
    const c = this.r.domElement; let last = null;
    c.style.touchAction = 'pan-y';
    c.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => {
      if (!last) return;
      this.az -= (e.clientX - last[0]) * 0.007; this.el = Math.max(0.04, Math.min(1.45, this.el + (e.clientY - last[1]) * 0.006)); last = [e.clientX, e.clientY];
    });
    for (const ev of ['pointerup', 'pointercancel']) c.addEventListener(ev, () => { last = null; });
    c.addEventListener('wheel', e => { if (this.view !== 'chase') return; e.preventDefault(); this.dist = Math.max(5, Math.min(120, this.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
  }

  setView(v, behind) { this.view = v; this.snap = true; this.cam.up.set(0, 1, 0); if (v === 'chase') { this.az = behind ? 0 : 0.5; this.el = 0.32; } }

  // o: { linked, quality 0-1, burst: a mission is being sent }
  frame(q, dt, o) {
    const p = V(q.pos[0], q.pos[1], q.pos[2] + q.lift), d = this.d, now = q.t;
    d.position.copy(p); d.rotation.set(-q.pitch, -q.yaw, -q.roll);
    this.props.forEach((m, i) => {
      const s = q.motors[i]; m.p.rotation.y += m.dir * Math.min(s * 90, 22) * dt * 2.2;
      m.disc.material.opacity = !q.props ? 0 : s > 0.2 ? 0.34 : s * 1.2; m.p.visible = q.props && s < 0.3;
      m.tape.visible = !q.props; if (s > 0) m.tape.rotation.y += m.dir * (q.rev[i] ? -1 : 1) * 5 * dt;      // slowed down so the direction is easy to see
    });
    if (this.plane) {
      const f = 0.5; this.ail[0].rotation.x = q.surf[0] * f; this.ail[1].rotation.x = -q.surf[0] * f; this.ele.rotation.x = -q.surf[1] * f; for (const r of this.rud) r.rotation.y = q.surf[2] * f;
      this.pusher.rotation.z += Math.min(q.push * 90, 22) * dt * 2.2; this.pusher.visible = q.props && q.push < 0.3; this.pushDisc.material.opacity = !q.props ? 0 : q.push > 0.2 ? 0.34 : q.push; this.cap.visible = q.cover;
    }
    for (const l of this.leds) l.led.material.color.set(q.power && (q.armed || now % 1 < 0.5) ? l.on : '#30383d');
    this.drop.position.set(p.x, 0, p.z); this.drop.scale.y = Math.max(0.01, p.y); this.spot.position.set(p.x, 0.16, p.z);
    this.drop.visible = this.spot.visible = p.y > 1.5;
    this.cable.visible = q.usb;
    if (q.usb) { const a = this.cable.geometry.attributes.position, A = V(DESK[0] + 0.62, DESK[1], 1.13), B = V(p.x, -p.z - 0.3, p.y + 0.45); for (let i = 0; i < 25; i++) { const k = i / 24, y = A.y * Math.max(0, 1 - k * 5) ** 2 + B.y * Math.max(0, k * 5 - 4) ** 2; a.setXYZ(i, A.x + (B.x - A.x) * k + 0.5 * Math.sin(k * 6.28), 0.16 + y, A.z + (B.z - A.z) * k); } a.needsUpdate = true; }
    this.sock.rotation.y = -q.wind.from - Math.PI;      // points downwind
    this.sockTilt.rotation.x = Math.min(1.5, q.wind.speed * 0.17 + 0.03 * Math.sin(performance.now() / 200) * Math.min(1, q.wind.speed));

    // radio links and the remote's sticks
    const b = p.clone(); b.y += 0.7;
    this.tel.line.material.color.set(o.quality > 0.6 ? '#7fd35c' : o.quality > 0.35 ? '#e3b34a' : '#f06050');
    this.beam(this.tel, b, dt, o.linked, o.burst); this.beam(this.rcl, new THREE.Vector3(b.x + 0.3, b.y - 0.15, b.z), dt, o.remote, false);
    this.sticks[0].rotation.set(-(q.rc.thr * 2 - 1) * 0.5, 0, -q.rc.yaw * 0.5); this.sticks[1].rotation.set(-q.rc.pitch * 0.5, 0, -q.rc.roll * 0.5);
    this.rcLed.material.color.set(q.rc.on ? '#6be04f' : '#30383d');

    // trail
    if (q.armed && !q.landed) {
      const n = this.trailN, a = this.trailGeo.attributes.position;
      const far = !n || Math.hypot(a.getX(n - 1) - p.x, a.getY(n - 1) - p.y - 0.5, a.getZ(n - 1) - p.z) > 0.7;
      if (far && n < this.N) { a.setXYZ(n, p.x, p.y + 0.5, p.z); a.needsUpdate = true; this.trailN++; this.trailGeo.setDrawRange(0, this.trailN); }
    }
    this.sun.target.position.copy(p); this.sun.position.copy(p).add(new THREE.Vector3(-70, 110, 60));

    // camera
    const c = this.cam, k = this.snap ? 1 : 1 - Math.exp(-dt * 4); let want, look = p.clone(), fov = 50;
    look.y += 0.5;
    let dh = -q.yaw - this.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); this.heading += dh * (1 - Math.exp(-dt * 1.5));
    if (this.view === 'desk') {
      const far = Math.hypot(p.x, p.z) + p.y;
      want = V(DESK[0] + 1.5, DESK[1] - 4.4, 2.75);
      look.lerp(V(0, -4, 1.4), Math.max(0, 1 - far / 25) * 0.75); fov = Math.max(16, 50 - Math.max(0, far - 25) * 0.2);
    } else if (this.view === 'chase') {
      const a = this.heading + this.az; want = p.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(this.el), Math.sin(this.el), Math.cos(a) * Math.cos(this.el)).multiplyScalar(this.dist));
      want.y = Math.max(1, want.y);
    } else if (this.view === 'bench') {      // close to the pad and behind the drone, so its left is your left
      want = this.plane ? V(1.6, -5.3, 3.9) : V(1.1, -4.3, 3.3); look = V(0, 0, this.plane ? 1.1 : 0.85);
    } else if (this.view === 'top') {
      want = p.clone(); want.y += 95; want.z += 0.1;
    } else {
      d.updateMatrixWorld(true); const e = this.body.localToWorld(new THREE.Vector3(0, 0.1, this.plane ? -0.6 : -0.2)), f = new THREE.Vector3(0, -0.36, -1).applyEuler(d.rotation);
      c.position.copy(e); this.look.copy(e).add(f.multiplyScalar(10)); c.fov = 75; c.updateProjectionMatrix(); c.up.set(0, 1, 0).applyEuler(d.rotation); c.lookAt(this.look);
      this.snap = true; this.draw(); return;
    }
    c.position.lerp(want, this.view === 'chase' && !this.snap ? 1 - Math.exp(-dt * 7) : k); this.look.lerp(look, this.snap ? 1 : 1 - Math.exp(-dt * 8));
    c.fov += (fov - c.fov) * k; c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.lookAt(this.look); this.snap = false; this.draw();
  }

  draw() { this.r.render(this.s, this.cam); }
}
