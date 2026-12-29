// ATLAS generic missile: the same airframe as the landing page, shared by every GW University clip.
// Generic illustrative layout, not any real missile. Nose points to +x, body radius 0.42.
// Usage: const m = buildAtlasMissile(THREE, { booster: false }); scene.add(m.group);
//        m.setXray(0..1) makes the seeker bay see-through; m.aimSeeker(dirInMissileFrame) turns the gimbal;
//        m.explode(0..1, { dome: 2.4, gimbal: 1.5, ... }) slides seeker parts forward for an exploded view.

export function buildAtlasMissile(THREE, opts = {}) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mat = {
    skin: std({ color: 0x8f9ba1, metalness: 0.55, roughness: 0.38, side: THREE.DoubleSide }),
    bay: std({ color: 0x8f9ba1, metalness: 0.55, roughness: 0.38, side: THREE.DoubleSide, transparent: true, opacity: 1 }),
    boost: std({ color: 0x6f7a62, metalness: 0.35, roughness: 0.55, side: THREE.DoubleSide }),
    frame: std({ color: 0xe3b34a, metalness: 0.75, roughness: 0.3 }),
    gimbal: std({ color: 0xe3b34a, metalness: 0.75, roughness: 0.3, emissive: 0xe3b34a, emissiveIntensity: 0 }),
    gyro: std({ color: 0xcbbd92, metalness: 0.6, roughness: 0.35, emissive: 0x8fc46a, emissiveIntensity: 0 }),
    cooler: std({ color: 0xb8c4cc, metalness: 0.8, roughness: 0.25, emissive: 0x9fd8ff, emissiveIntensity: 0 }),
    dark: std({ color: 0x262d33, metalness: 0.4, roughness: 0.55, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.3, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    lens: std({ color: 0x1b3550, metalness: 0.2, roughness: 0.1, emissive: 0x1d6fd0, emissiveIntensity: 0.6 }),
    detector: std({ color: 0x2f7d4a, roughness: 0.5, emissive: 0x2f7d4a, emissiveIntensity: 0 }),
    pcb: std({ color: 0x2f7d4a, roughness: 0.6, emissive: 0x3a9c5c, emissiveIntensity: 0 }),
    chip: std({ color: 0x101316, roughness: 0.5 }),
    imu: std({ color: 0xcbbd92, metalness: 0.7, roughness: 0.3 }),
    black: std({ color: 0x0b0e11, roughness: 0.9, side: THREE.DoubleSide }),
    hot: new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, depthWrite: false }),
  };
  const group = new THREE.Group();
  const M = new THREE.Group(); group.add(M);
  const axial = (geo, m, x) => { const o = new THREE.Mesh(geo, m); o.rotation.z = -Math.PI / 2; o.position.x = x; M.add(o); return o; };
  const cyl = (a, b, len, x, m, open) => axial(new THREE.CylinderGeometry(a, b, len, 40, 1, !!open), m, x);
  const box = (sx, sy, sz, x, y, z, m, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); (parent || M).add(o); return o; };
  const lathe = (pts, m) => axial(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), 48), m, 0);
  const R = 0.42, RB = 0.47, BAY0 = 3.16, BAY1 = 4.58;

  // Skin: the main body is solid; the seeker bay (BAY0..BAY1) has its own skin that can fade to see-through.
  lathe([[0.3, -3.62], [R, -3.1], [R, BAY0]], mat.skin);
  const baySkin = cyl(R, R, BAY1 - BAY0, (BAY0 + BAY1) / 2, mat.bay, true);
  [BAY0, BAY1 - 0.02].forEach((x) => { const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.004, 0.018, 6, 48), mat.frame); t.rotation.y = Math.PI / 2; t.position.x = x; M.add(t); });

  // EO seeker, front to back: dome, gimbal with the optics, detector, cooler, processing electronics.
  // Each part is its own group (at the missile origin), so a clip can slide it out along x for an exploded view.
  const grp = () => { const g = new THREE.Group(); M.add(g); return g; };
  const G = { dome: grp(), gimbal: grp(), detector: grp(), cooler: grp(), electronics: grp() };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat.glass);
  dome.rotation.z = -Math.PI / 2; dome.position.x = BAY1; G.dome.add(dome);
  const gim = new THREE.Group(); gim.position.x = 4.66; G.gimbal.add(gim);
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 8, 40), mat.gimbal); outer.rotation.x = Math.PI / 2; gim.add(outer);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 8, 40), mat.gimbal); ring.rotation.y = Math.PI / 2; gim.add(ring);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.14, 32), mat.lens); lens.rotation.z = -Math.PI / 2; gim.add(lens);
  [1, -1].forEach((s) => { const mo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 16), mat.dark); mo.rotation.x = Math.PI / 2; mo.position.z = s * 0.31; gim.add(mo); });  // pan/tilt motors
  const gyro = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), mat.gyro); gyro.position.set(-0.08, 0.2, 0); gim.add(gyro);
  box(0.26, 0.12, 0.12, 4.5, 0, 0, mat.dark, G.gimbal);                    // gimbal post
  const detector = box(0.04, 0.24, 0.24, 4.36, 0, 0, mat.detector, G.detector);
  box(0.045, 0.12, 0.12, 4.36, 0, 0, mat.chip, G.detector);
  const cool = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 20), mat.cooler); cool.rotation.z = -Math.PI / 2; cool.position.x = 4.25; G.cooler.add(cool);
  [4.21, 4.25, 4.29].forEach((x) => { const f = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 24), mat.cooler); f.rotation.y = Math.PI / 2; f.position.x = x; G.cooler.add(f); });
  // Processing electronics: stacked boards and an inertial unit
  box(0.22, 0.22, 0.22, 3.3, 0, 0, mat.imu, G.electronics);
  const boards = [];
  [3.5, 3.66, 3.82, 3.98].forEach((x) => { boards.push(box(0.03, 0.56, 0.5, x, 0, 0, mat.pcb, G.electronics)); box(0.04, 0.12, 0.14, x + 0.03, 0.08, 0.1, mat.chip, G.electronics); box(0.04, 0.08, 0.1, x + 0.03, -0.12, -0.05, mat.chip, G.electronics); });
  cyl(R - 0.015, R - 0.015, 0.03, 4.14, mat.frame); cyl(R - 0.015, R - 0.015, 0.03, BAY0 + 0.02, mat.frame);

  // Belly intake, wings (high-mounted, swept) and X tail
  box(0.72, 0.15, 0.38, -1.27, -R - 0.03, 0, mat.skin); box(0.02, 0.11, 0.3, -0.9, -R - 0.03, 0, mat.black);
  function plate(points, thick, m) {
    const s = new THREE.Shape(); points.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }); g.translate(0, 0, -thick / 2); return new THREE.Mesh(g, m);
  }
  [1, -1].forEach((side) => { const w = plate([[0.95, 0], [0.35, 2.35 * side], [0.02, 2.35 * side], [-0.25, 0]], 0.045, mat.skin); w.rotation.x = Math.PI / 2; w.position.y = R * 0.82; M.add(w); });
  function fins(x0, rootR, span, angles, m) {
    angles.forEach((deg) => { const pv = new THREE.Group(); pv.rotation.x = deg * Math.PI / 180; M.add(pv); const f = plate([[x0, 0], [x0 - 0.45, span], [x0 - 0.7, span], [x0 - 0.7, 0]], 0.035, m); f.position.y = rootR - 0.02; pv.add(f); });
  }
  fins(-2.58, R, 0.55, [45, 135, 225, 315], mat.skin);

  // Tail: either the launch booster (as on the landing page) or the cruise nozzle with a small glow
  let glow = null;
  if (opts.booster) {
    lathe([[0.34, -3.66], [RB, -3.88], [RB, -5.58], [0.38, -5.74]], mat.boost);
    fins(-5.0, RB, 0.45, [0, 90, 180, 270], mat.boost);
    cyl(0.4, 0.4, 0.06, -3.68, mat.frame); cyl(0.22, 0.34, 0.34, -5.9, mat.dark, true);
  } else {
    cyl(0.3, 0.22, 0.3, -3.76, mat.dark, true);
    glow = axial(new THREE.ConeGeometry(0.17, 0.9, 16), mat.hot, -4.35); glow.rotation.z = Math.PI / 2;
  }

  const aimFrom = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion();
  return {
    group, mat, parts: { dome, gimbal: gim, lens, detector, boards, baySkin, glow, gyro }, seeker: G,
    // closed (0) and exploded part positions along x, for clips that take the seeker apart
    explode(k, offsets) { Object.keys(offsets).forEach((n) => { G[n].position.x = offsets[n] * k; }); },
    // 0 = closed skin, 1 = see-through seeker bay
    setXray(a) { mat.bay.opacity = 1 - 0.88 * a; mat.bay.depthWrite = a < 0.05; baySkin.visible = a < 0.999; },
    // dir is a direction in the missile's own frame; the gimbal turns the lens to face it (limited to the dome)
    aimSeeker(dir) { const d = dir.clone().normalize(); if (d.x < 0.35) { d.x = 0.35; d.normalize(); } gim.quaternion.copy(q.setFromUnitVectors(aimFrom, d)); },
  };
}
