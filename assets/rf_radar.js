// GW 102: a generic surveillance radar head, drawn in code (not any real system). Shared by every GW 102 clip.
// buildRadar(THREE) -> { group, spin, mat, parts }
//   group: the whole radar; its base sits at y = 0, so place it with group.position
//   spin:  the turning part; spin.rotation.y = a points the antenna's face along (sin a, 0, cos a)
//   parts: groups inside the equipment housing (transmitter, receiver, processor), for later topics
export function buildRadar(THREE) {
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.2 }, o || {}));
  const mat = {
    body: M(0xe9ece8), dark: M(0x2c343a, { roughness: 0.7 }), trim: M(0xe3b34a, { metalness: 0.5, roughness: 0.35 }),
    face: M(0x46525c, { roughness: 0.45 }), slot: M(0x161c21), vent: M(0x8a949a),
  };
  const g = new THREE.Group();
  const add = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  // equipment housing: the transmitter, receiver and processor live in here
  add(g, new THREE.BoxGeometry(2.6, 1.6, 2.2), mat.body, 0, 0.8, 0);
  add(g, new THREE.BoxGeometry(2.66, 0.12, 2.26), mat.trim, 0, 1.52, 0);
  for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(0.06, 0.7, 0.9), mat.vent, 1.31, 0.75, -0.55 + i * 0.36).scale.set(1, 1, 0.3);
  const parts = { transmitter: new THREE.Group(), receiver: new THREE.Group(), processor: new THREE.Group() };
  Object.values(parts).forEach((p) => g.add(p));
  // turntable and the turning part
  add(g, new THREE.CylinderGeometry(0.85, 0.95, 0.45, 28), mat.dark, 0, 1.82, 0);
  const spin = new THREE.Group(); spin.position.y = 2.05; g.add(spin);
  add(spin, new THREE.CylinderGeometry(0.2, 0.24, 0.9, 16), mat.dark, 0, 0.45, 0);
  add(spin, new THREE.CylinderGeometry(0.42, 0.42, 0.18, 20), mat.trim, 0, 0.1, 0);
  // the antenna: a long slotted array, its face toward +z
  const ant = new THREE.Group(); ant.position.y = 1.25; spin.add(ant);
  add(ant, new THREE.BoxGeometry(6.4, 1.0, 0.42), mat.body, 0, 0, 0);
  add(ant, new THREE.BoxGeometry(6.2, 0.82, 0.04), mat.face, 0, 0, 0.23);
  for (let i = 0; i < 24; i++) add(ant, new THREE.BoxGeometry(0.05, 0.62, 0.02), mat.slot, -2.9 + i * (5.8 / 23), 0, 0.26);
  [-3.22, 3.22].forEach((x) => add(ant, new THREE.BoxGeometry(0.1, 1.04, 0.46), mat.trim, x, 0, 0));
  add(ant, new THREE.BoxGeometry(4.2, 0.36, 0.3), mat.dark, 0, -0.2, -0.32);
  return { group: g, spin, mat, parts, antennaY: 3.3 };
}
