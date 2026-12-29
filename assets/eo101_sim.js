// GW 101 · Topic 6 "Try it yourself": a live seeker view over the coastline. Learners change the seeker's internal
// settings (field of view, resolution, frame rate, sensitivity, stabilisation) and the light level, and see the picture change.
// Illustrative numbers only, not any real system's. The page markup comes from _sim_html() in app.py.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { buildCoast, BOAT, FAST } from '/assets/eo101_coast.js';

const RES = [[16, 9], [32, 18], [64, 36], [128, 72], [320, 180], [640, 360], [1280, 720]];
const FPS = [1, 2, 5, 10, 25, 60];
const SENS = ['Low', 'Medium', 'High'];
const MAX_GAIN = [1.6, 4, 12], NOISE = [0.55, 0.32, 0.12];
const DEFAULTS = { fov: 55, res: 4, fps: 4, light: 100, sens: 1, stab: true };
const BOAT_LEN = 3.8, FAST_LEN = 3.2 * 1.3, FAST_SPEED = 10;
const fovOf = (v) => 3 * Math.pow(50 / 3, v / 100);   // slider 0..100 -> 3..50 degrees, evenly by ratio

function mountSim(root) {
  const canvas = root.querySelector('.sim-view'), stage = root.querySelector('.cl-stage');
  const tag = root.querySelector('.sim-tag'), insetBox = root.querySelector('.sim-inset');
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (err) { root.classList.add('cl-nogl'); return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  // ---- the world ----
  const SKY = new THREE.Color(0x8fc0ee), FOGC = new THREE.Color(0xa9cdee), DUSK = new THREE.Color(0x1c2438);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.set(30, 60, 40).normalize().multiplyScalar(80); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const { sb, lampMats, cloudMat } = buildCoast(THREE, scene); sb.visible = true;
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  const M = new THREE.Vector3(100, 26, 12), AIM = new THREE.Vector3(BOAT[0] - 5, 0.8, BOAT[2]);

  // the field-of-view wedge, seen only in the outside view
  const wedgeG = new THREE.BufferGeometry(); wedgeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
  const wedge = new THREE.Mesh(wedgeG, new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  const edgeG = new THREE.BufferGeometry(); edgeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  const edges = new THREE.LineSegments(edgeG, new THREE.LineBasicMaterial({ color: 0xffd35a, fog: false }));
  wedge.frustumCulled = edges.frustumCulled = false; scene.add(wedge, edges);

  const seek = new THREE.PerspectiveCamera(20, 16 / 9, 0.5, 900);
  const outCam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 900);
  const nose = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
  const corner = [0, 1, 2, 3].map(() => new THREE.Vector3()), NDC = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

  // the seeker's picture: drawn small into a render target, then stretched to the screen with blocky pixels,
  // brightened as much as the detector's sensitivity allows, with grain where it has to boost a weak signal
  let rt = new THREE.WebGLRenderTarget(16, 9, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const blit = new THREE.ShaderMaterial({
    uniforms: { map: { value: rt.texture }, gain: { value: 1 }, noise: { value: 0 }, seed: { value: 0 }, cells: { value: new THREE.Vector2(16, 9) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float gain, noise, seed; uniform vec2 cells; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(map, vUv).rgb * gain;
        vec2 cell = floor(vUv * max(cells, vec2(320.0, 180.0)));
        c += (h(cell + seed) - 0.5) * noise;
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false, toneMapped: true,
  });
  const quadScene = new THREE.Scene(), quadCam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blit); quad.frustumCulled = false; quadScene.add(quad);

  // ---- settings ----
  const S = Object.assign({}, DEFAULTS);
  const stabBtn = root.querySelector('[data-k="stab"]');
  function readControls() {
    S.fov = +$('fov').value; S.res = +$('res').value; S.fps = +$('fps').value; S.light = +$('light').value; S.sens = +$('sens').value;
    S.stab = stabBtn.getAttribute('aria-pressed') === 'true';
    const [w, h] = RES[S.res];
    if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); blit.uniforms.cells.value.set(w, h); }
    const set = (k, txt) => { out(k).textContent = txt; $(k).setAttribute('aria-valuetext', txt); };
    set('fov', `${fovOf(S.fov).toFixed(fovOf(S.fov) < 10 ? 1 : 0)}\u00b0`); set('res', `${w} \u00d7 ${h} pixels`);
    set('fps', `${FPS[S.fps]} per second`); set('light', S.light >= 85 ? 'Bright day' : S.light >= 50 ? 'Overcast' : S.light >= 20 ? 'Dusk' : 'Nearly dark');
    set('sens', SENS[S.sens]);
    stabBtn.textContent = S.stab ? 'Stabilisation: on' : 'Stabilisation: off';
    shoot = true;
  }
  root.querySelectorAll('input[type="range"]').forEach((el) => el.addEventListener('input', readControls));
  stabBtn.addEventListener('click', () => { stabBtn.setAttribute('aria-pressed', String(stabBtn.getAttribute('aria-pressed') !== 'true')); readControls(); });
  root.querySelector('[data-k="reset"]').addEventListener('click', () => {
    ['fov', 'res', 'fps', 'light', 'sens'].forEach((k) => { $(k).value = DEFAULTS[k]; });
    stabBtn.setAttribute('aria-pressed', 'true'); readControls();
  });

  function placeWedge() {
    seek.updateMatrixWorld(); seek.updateProjectionMatrix();
    NDC.forEach(([x, y], i) => { corner[i].set(x, y, 0.5).unproject(seek).sub(nose).normalize().multiplyScalar(70).add(nose); });
    const p = wedgeG.attributes.position, e = edgeG.attributes.position;
    for (let i = 0; i < 4; i++) {
      const a = corner[i], b = corner[(i + 1) % 4];
      p.setXYZ(i * 3, nose.x, nose.y, nose.z); p.setXYZ(i * 3 + 1, a.x, a.y, a.z); p.setXYZ(i * 3 + 2, b.x, b.y, b.z);
      e.setXYZ(i * 2, nose.x, nose.y, nose.z); e.setXYZ(i * 2 + 1, a.x, a.y, a.z); e.setXYZ(8 + i * 2, a.x, a.y, a.z); e.setXYZ(9 + i * 2, b.x, b.y, b.z);
    }
    p.needsUpdate = e.needsUpdate = true;
  }

  function readouts(dist) {
    const vf = seek.fov * Math.PI / 180, width = 2 * dist * Math.tan(vf / 2) * seek.aspect;
    const [w, h] = RES[S.res], px = BOAT_LEN / width * w;
    out('area').textContent = `About ${Math.max(1, Math.round(width / BOAT_LEN))} boat-lengths across`;
    out('px').textContent = px < 1 ? 'Less than 1 pixel' : `About ${Math.round(px)} pixel${Math.round(px) === 1 ? '' : 's'}`;
    const lit = Math.min(1, (0.08 + 0.92 * S.light / 100) * MAX_GAIN[S.sens]);
    // what the pixels allow, made worse when the picture is too dark or grainy to read
    let lv = px < 1.5 ? 0 : px < 5 ? 1 : px < 14 ? 2 : 3;
    lv -= lit < 0.3 ? 3 : lit < 0.55 ? 2 : lit < 0.8 ? 1 : 0;
    out('tell').textContent = ['Nothing: it is lost in the picture', 'Detect: something is there', 'Recognise: it is a boat', 'Identify: its colour, cabin and mast'][Math.max(0, lv)];
    const gap = FAST_SPEED / FPS[S.fps] / FAST_LEN;
    out('gap').textContent = gap < 0.25 ? 'Smooth: a tiny step each picture' : `Jumps about ${gap < 1 ? gap.toFixed(1) : Math.round(gap)} boat-length${gap >= 0.95 && gap < 1.5 ? '' : 's'}`;
    const rate = w * h * FPS[S.fps], rel = Math.max(0, Math.min(1, (Math.log10(rate) - 2.2) / (Math.log10(1280 * 720 * 60) - 2.2)));
    out('data').textContent = rel < 0.3 ? 'Low' : rel < 0.6 ? 'Medium' : rel < 0.85 ? 'High' : 'Very high';
    root.querySelector('.sim-meter i').style.width = `${Math.round(8 + 92 * rel)}%`;
  }

  // ---- drawing ----
  let W = 0, H = 0, shoot = true, lastShot = -1, running = false, onScreen = false, t0 = performance.now();
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    if (w === W && h === H) return;
    W = w; H = h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false); shoot = true;
  }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    resize();
    const t = (now - t0) / 1000;
    // the world
    const lightK = 0.08 + 0.92 * S.light / 100;
    hemi.intensity = 1.15 * lightK; sun.intensity = 2.3 * lightK; rim.intensity = 1.0 * lightK; cloudMat.emissiveIntensity = 0.6 * lightK;
    scene.background.copy(SKY).lerp(DUSK, 1 - lightK); scene.fog.color.copy(FOGC).lerp(DUSK, 1 - lightK);
    lampMats.forEach((m) => { m.emissiveIntensity = 0.6 + (1 - lightK) * 1.6; });
    sb.position.set(FAST[0], FAST[1], FAST[2] + ((t * FAST_SPEED) % 140) - 70);
    ms.group.position.set(M.x, M.y + Math.sin(t * 1.1) * 0.12, M.z); ms.group.rotation.x = Math.sin(t * 0.7) * 0.03;
    // the seeker points at the orange boat; without stabilisation every small shake of the platform reaches the picture
    nose.set(4.75, 0, 0); ms.group.localToWorld(nose);
    dir.subVectors(AIM, nose).normalize();
    if (!S.stab) { const a = 0.0045; dir.y += a * (Math.sin(t * 31) + 0.6 * Math.sin(t * 47 + 2)); dir.z += a * (Math.sin(t * 27 + 1) + 0.6 * Math.sin(t * 41)); dir.normalize(); }
    ms.aimSeeker(tmp.copy(dir));
    seek.position.copy(nose); seek.lookAt(tmp.copy(nose).addScaledVector(dir, 50)); seek.fov = fovOf(S.fov); seek.aspect = 16 / 9; seek.updateProjectionMatrix();
    // a new picture only as often as the frame rate allows
    const fps = FPS[S.fps];
    if (shoot || t - lastShot >= 1 / fps - 0.004) {
      shoot = false; lastShot = t;
      wedge.visible = edges.visible = false;
      const fn = scene.fog.near, ff = scene.fog.far; scene.fog.near = 320; scene.fog.far = 900;
      renderer.setRenderTarget(rt); renderer.render(scene, seek); renderer.setRenderTarget(null);
      scene.fog.near = fn; scene.fog.far = ff;
      const gain = Math.min(1 / lightK, MAX_GAIN[S.sens]) * (1 - 0.3 * (1 - lightK));   // even a sensitive detector shows that it is dark
      blit.uniforms.gain.value = gain;
      blit.uniforms.noise.value = 0.02 + NOISE[S.sens] * Math.pow(1 - lightK, 1.4);
      blit.uniforms.seed.value = (blit.uniforms.seed.value + 17.13) % 997;
      readouts(nose.distanceTo(AIM));
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.render(quadScene, quadCam);
    // outside view, bottom left
    const cr = canvas.getBoundingClientRect(), ir = insetBox.getBoundingClientRect();
    const iw = ir.width, ih = ir.height, ix = ir.left - cr.left, iy = cr.bottom - ir.bottom;
    if (iw > 2 && ih > 2) {
      placeWedge(); wedge.visible = edges.visible = true;
      outCam.aspect = iw / ih; outCam.updateProjectionMatrix();
      outCam.position.set(M.x - 16, M.y + 10, M.z - 24); outCam.lookAt(M.x + 26, M.y - 7, M.z + 12);
      renderer.setScissorTest(true); renderer.setScissor(ix, iy, iw, ih); renderer.setViewport(ix, iy, iw, ih);
      renderer.render(scene, outCam); renderer.setScissorTest(false);
    }
    const txt = `Seeker view \u00b7 ${RES[S.res][0]} \u00d7 ${RES[S.res][1]} \u00b7 ${fps} per second`;
    if (tag.textContent !== txt) tag.textContent = txt;
  }
  function update() {
    const want = onScreen && !document.hidden;
    if (want && !running) { running = true; shoot = true; requestAnimationFrame(frame); } else if (!want) running = false;
  }
  new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; update(); }, { threshold: 0.05 }).observe(stage);
  document.addEventListener('visibilitychange', update);
  readControls();
}

document.querySelectorAll('[data-sim="eo101-sim"]').forEach(mountSim);
