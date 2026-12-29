// GW 101 EO seekers: the shared low-poly coastline (sea, beach, town, boats, lighthouses, clouds) used by Topic 6,
// the try-it-yourself simulator and Topic 7. Everything is drawn in code; the same seed gives the same coast every time.
export const BOAT = [220, 0.6, 46];   // the orange boat the seeker studies
export const FAST = [210, 0.5, 46];   // where the yellow fast boat crosses

export function buildCoast(THREE, scene) {
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const X0 = -80, XL = 460, XC = X0 + XL / 2, XW = XL + 400;
  const seaMat = L(0x2f78a8);
  const seaG = new THREE.PlaneGeometry(XW, 320, 120, 40); const sp = seaG.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, rnd() * 0.7); seaG.computeVertexNormals();
  const sea = new THREE.Mesh(seaG, seaMat); sea.rotation.x = -Math.PI / 2; sea.position.set(XC, 0, 120); scene.add(sea);
  const land = new THREE.Mesh(new THREE.BoxGeometry(XW, 2, 260), L(0x6fa05a)); land.position.set(XC, 0, -152); scene.add(land);
  const beach = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.4, 10), L(0xe4d3a0)); beach.position.set(XC, 0, -20); scene.add(beach);
  const road = new THREE.Mesh(new THREE.BoxGeometry(XW, 1.1, 2.2), L(0x6b6f72)); road.position.set(XC, 0.5, -34); scene.add(road);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function inst(geo, material, n, place) {
    const m = new THREE.InstancedMesh(geo, material, n);
    for (let i = 0; i < n; i++) { dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); const c = place(i, dummy); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (c != null) m.setColorAt(i, col.set(c)); }
    scene.add(m); return m;
  }
  inst(new THREE.CylinderGeometry(1, 1, 1, 7), L(0xffffff), 70, (i, d) => {
    const sand = i % 2 === 0; d.position.set(X0 + rnd() * XL, 0.2, sand ? -14 - rnd() * 3 : -26 + rnd() * 3); d.scale.set(4 + rnd() * 7, 1, 3 + rnd() * 4); d.rotation.y = rnd() * 3; return sand ? 0xe4d3a0 : 0x6fa05a;
  });
  inst(new THREE.IcosahedronGeometry(1, 0), L(0xffffff), 90, (i, d) => {
    d.position.set(X0 + rnd() * XL, 0, -55 - rnd() * 140); d.scale.set(10 + rnd() * 16, 3 + rnd() * 6, 9 + rnd() * 14); d.rotation.y = rnd() * 3;
    return [0x5d9150, 0x7aa862, 0x4f7f46, 0x8aa86a][i % 4];
  });
  inst(new THREE.ConeGeometry(1, 3, 6), L(0xffffff), 420, (i, d) => {
    d.position.set(X0 + rnd() * XL, 1.4, -38 - rnd() * 60); const k = 0.8 + rnd() * 0.9; d.scale.set(k, k, k); return [0x2f6b3a, 0x3d7d44, 0x285c33][i % 3];
  });
  const houses = [];
  for (let c = 0; c < 9; c++) { const cx = X0 + 30 + c * 52 + rnd() * 16; for (let k = 0; k < 8; k++) houses.push([cx + (rnd() - 0.5) * 24, -28 - rnd() * 5 - (k % 2) * 8]); }
  inst(new THREE.BoxGeometry(2.6, 1.8, 2.2), L(0xffffff), houses.length, (i, d) => { d.position.set(houses[i][0], 1.4, houses[i][1]); return [0xf4efe3, 0xe8d8b8, 0xdfe6ea][i % 3]; });
  inst(new THREE.ConeGeometry(2.1, 1.3, 4), L(0xffffff), houses.length, (i, d) => { d.position.set(houses[i][0], 2.95, houses[i][1]); d.rotation.y = Math.PI / 4; return [0xb5523b, 0x8a4a3a, 0x5d6b78][i % 3]; });
  const boats = []; for (let i = 0; i < 34; i++) boats.push([X0 + rnd() * XL, 8 + rnd() * 70, rnd() * 3]);
  inst(new THREE.BoxGeometry(3.4, 0.8, 1.3), L(0xffffff), boats.length, (i, d) => { d.position.set(boats[i][0], 0.5, boats[i][1]); d.rotation.y = boats[i][2]; return i % 3 ? 0xf4efe3 : 0xc0392b; });
  inst(new THREE.BoxGeometry(1.2, 0.8, 0.9), L(0xdfe6ea), boats.length, (i, d) => { d.position.set(boats[i][0], 1.2, boats[i][1]); d.rotation.y = boats[i][2]; return null; });
  inst(new THREE.BoxGeometry(6, 0.12, 0.9), L(0xe8f4fb), boats.length, (i, d) => { const a = boats[i][2]; d.position.set(boats[i][0] - Math.cos(a) * 4.4, 0.35, boats[i][1] + Math.sin(a) * 4.4); d.rotation.y = a; return null; });
  // the boat the seeker studies: orange hull, white cabin, mast with a yellow flag
  const part = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const fb = new THREE.Group(); fb.position.set(...BOAT); fb.rotation.y = 0.5; scene.add(fb);
  part(fb, new THREE.BoxGeometry(3.8, 0.8, 1.5), L(0xe8742a), 0, 0, 0);
  part(fb, new THREE.BoxGeometry(0.4, 0.5, 1.2), L(0xe8742a), 2.05, 0.15, 0);
  part(fb, new THREE.BoxGeometry(1.4, 0.9, 1.1), L(0xf4efe3), -0.4, 0.85, 0);
  part(fb, new THREE.BoxGeometry(1.5, 0.12, 1.2), L(0x4a6f8a), -0.4, 1.36, 0);
  part(fb, new THREE.BoxGeometry(0.08, 2.2, 0.08), L(0x5b4a3a), 0.8, 1.5, 0);
  part(fb, new THREE.BoxGeometry(0.06, 0.45, 0.7), L(0xf3d34a), 0.8, 2.35, 0.36);
  // the yellow fast boat; each module moves it
  const sb = new THREE.Group(); sb.rotation.y = -Math.PI / 2; sb.scale.setScalar(1.3); sb.visible = false; scene.add(sb);
  part(sb, new THREE.BoxGeometry(3.2, 0.6, 1.2), L(0xf3c623), 0, 0, 0);
  part(sb, new THREE.BoxGeometry(0.9, 0.5, 0.9), L(0xf4efe3), -0.3, 0.55, 0);
  part(sb, new THREE.BoxGeometry(7, 0.1, 1.4), L(0xe8f4fb), -5.1, -0.1, 0);
  const lampMats = [];
  [40, 210, 330].forEach((x) => {
    const lh = new THREE.Group(); lh.position.set(x, 0, -17); scene.add(lh);
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.85 - k * 0.1, 0.95 - k * 0.1, 2, 10), L(k % 2 ? 0xc0392b : 0xf4efe3)); s.position.y = 1 + k * 2; lh.add(s); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 8), L(0xffe27a, { emissive: 0xffd35a, emissiveIntensity: 0.6 })); lamp.position.y = 8.45; lh.add(lamp); lampMats.push(lamp.material);
  });
  const cloudMat = L(0xffffff, { emissive: 0xc8d6e4, emissiveIntensity: 0.6 }), puffs = [];
  for (let c = 0; c < 40; c++) { const cx = X0 + rnd() * (XL + 60), cy = c % 3 === 0 ? 40 + rnd() * 6 : 58 + rnd() * 14, cz = (rnd() - 0.3) * 170, s = 2 + rnd() * 3; for (let k = 0; k < 5; k++) puffs.push([cx + (rnd() - 0.5) * 3.2 * s, cy + rnd() * 0.8 * s, cz + (rnd() - 0.5) * 1.6 * s, s * (0.8 + rnd() * 0.9)]); }
  inst(new THREE.IcosahedronGeometry(1, 0), cloudMat, puffs.length, (i, d) => { const [x, y, z, s] = puffs[i]; d.position.set(x, y, z); d.scale.set(s * 1.3, s, s); return null; });
  return { fb, sb, lampMats, cloudMat, sea, seaMat, L, part, boats };   // boats: [x, z, heading] of the moored boats
}
