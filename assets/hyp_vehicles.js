// GW 103 Hypersonics: generic low-poly vehicles drawn in code, not any real aircraft.
// buildGlider: an unnamed hypersonic research glider (flat diamond body, dark heat-resistant nose, canted fins).
// buildAirliner: a generic subsonic airliner. buildSST: a generic delta-wing supersonic airliner.
// Each returns { group, mat }; the nose points along +x and the group's origin is the middle of the body.

const flat = (THREE, color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.12, flatShading: true }, o || {}));

export function buildGlider(THREE) {
  const g = new THREE.Group();
  const mat = {
    skin: flat(THREE, 0xe9edf0), dark: flat(THREE, 0x2a2f35, { roughness: 0.7 }),
    nose: flat(THREE, 0x1d2126, { roughness: 0.45, emissive: 0xff6a2a, emissiveIntensity: 0 }),
  };
  const diamond = (r, len, sy, sz) => { const geo = new THREE.ConeGeometry(r, len, 4, 1); geo.rotateZ(-Math.PI / 2); geo.scale(1, sy, sz); return geo; };
  const body = new THREE.Mesh(diamond(1, 6, 0.34, 1.3), mat.skin); g.add(body);   // tip at x = +3
  const nose = new THREE.Mesh(diamond(0.24, 0.72, 0.36, 1.32), mat.nose); nose.position.x = 2.64; g.add(nose);
  [1, -1].forEach((s) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.06), mat.skin);
    fin.position.set(-2.45, 0.42, s * 0.62); fin.rotation.x = s * 0.38; g.add(fin);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.6), mat.dark); flap.position.set(-3.1, -0.06, s * 0.5); g.add(flap);
  });
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.86), mat.dark); nozzle.position.set(-3.05, -0.1, 0); g.add(nozzle);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.08), mat.dark); stripe.position.set(0.2, 0.33, 0); g.add(stripe);
  return { group: g, mat };
}

export function buildAirliner(THREE) {
  const g = new THREE.Group();
  const mat = { skin: flat(THREE, 0xf2f4f6), blue: flat(THREE, 0x2f5f9a), dark: flat(THREE, 0x3a4048) };
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.2, 12), mat.skin); fus.rotation.z = Math.PI / 2; g.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.skin); nose.rotation.z = -Math.PI / 2; nose.position.x = 2.6; nose.scale.set(1, 1.6, 1); g.add(nose);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.4, 12), mat.skin); tail.rotation.z = Math.PI / 2; tail.position.x = -3.3; g.add(tail);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 0.86), mat.blue); belly.position.y = -0.12; g.add(belly);
  [1, -1].forEach((s) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 3.0), mat.skin); w.position.set(-0.2, -0.18, s * 1.75); w.rotation.y = s * 0.45; g.add(w);
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.7, 10), mat.dark); e.rotation.z = Math.PI / 2; e.position.set(0.35, -0.42, s * 1.25); g.add(e);
    const tp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 1.1), mat.skin); tp.position.set(-3.2, 0.05, s * 0.6); tp.rotation.y = s * 0.45; g.add(tp);
  });
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.06), mat.blue); fin.position.set(-3.1, 0.75, 0); fin.rotation.z = 0.35; g.add(fin);
  return { group: g, mat };
}

export function buildSST(THREE) {
  const g = new THREE.Group();
  const mat = { skin: flat(THREE, 0xf4f5f7), dark: flat(THREE, 0x3a4048), red: flat(THREE, 0xb5523b) };
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 5.4, 12), mat.skin); fus.rotation.z = Math.PI / 2; g.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.8, 12), mat.skin); nose.rotation.z = -Math.PI / 2; nose.position.x = 3.6; g.add(nose);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 8), mat.dark); tip.rotation.z = -Math.PI / 2; tip.position.x = 4.35; g.add(tip);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 12), mat.skin); tail.rotation.z = Math.PI / 2; tail.position.x = -3.1; g.add(tail);
  // delta wing, drawn flat in the x-z plane
  const sh = new THREE.Shape(); sh.moveTo(1.6, 0); sh.lineTo(-2.6, 2.0); sh.lineTo(-2.9, 2.0); sh.lineTo(-2.9, -2.0); sh.lineTo(-2.6, -2.0); sh.closePath();
  const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }), mat.skin); wing.rotation.x = Math.PI / 2; wing.position.y = -0.12; g.add(wing);
  const fs = new THREE.Shape(); fs.moveTo(-1.6, 0); fs.lineTo(-3.0, 1.4); fs.lineTo(-3.25, 1.4); fs.lineTo(-3.05, 0); fs.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.06, bevelEnabled: false }), mat.skin); fin.position.z = -0.03; g.add(fin);
  [1, -1].forEach((s) => { const e = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.42), mat.dark); e.position.set(-1.9, -0.28, s * 0.75); g.add(e); });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 0.62), mat.red); stripe.position.y = 0.06; stripe.visible = false; g.add(stripe);
  return { group: g, mat };
}
