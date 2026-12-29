// GW 101 · Topic 7 "Performance: external conditions": a 3D clip with captions and a voice-over, made for desktop screens.
// How conditions outside the seeker change its picture: light and sun glint, haze, fog and rain, heat shimmer, and a busy
// background. General ideas only; the scene is the shared coastline and its boats under watch.
import * as THREE from 'three';
import { buildAtlasMissile } from '/assets/atlas_missile.js';
import { mountPlayer, smooth, fade, keyAt } from '/assets/clip_player.js';
import { buildCoast, BOAT as BOAT_AT } from '/assets/eo101_coast.js';

const DUR = 104;
const CHAPTERS = [
  { name: 'Intro', t: 0 }, { name: 'Light', t: 8 }, { name: 'Air & weather', t: 30 }, { name: 'Heat shimmer', t: 56 },
  { name: 'Background', t: 72 }, { name: 'Summary', t: 90 },
];
const CUES = [
  [0, 4, 'Topic 7 looks at conditions outside the seeker that change how well it sees.'],
  [4, 8, 'The seeker can work perfectly, and its picture can still suffer.'],
  [8, 12, 'Visible cameras depend on light. Bright, even daylight gives the clearest picture.'],
  [12, 16.5, 'When the sun is low, the light is weaker and redder, and colours look different.'],
  [16.5, 21, 'Sunlight glinting off the water can dazzle the camera and wash out part of the picture.'],
  [21, 25.5, 'Looking toward the sun is hardest. Looking with the sun behind is easiest.'],
  [25.5, 30, 'At night, a visible camera needs moonlight or street lights, while infrared keeps working.'],
  [30, 34.5, 'Air is never perfectly clear. Tiny droplets and dust scatter light, adding a veil of haze.'],
  [34.5, 39, 'Haze lowers contrast, so distant objects fade into the background.'],
  [39, 43.5, 'The farther away an object is, the more air its light must pass through.'],
  [43.5, 48, 'Fog and low cloud can hide the view completely.'],
  [48, 52, 'Rain scatters and absorbs light too, and drops on the dome blur the picture.'],
  [52, 56, 'Infrared copes better with light haze, but thick fog and heavy rain affect both.'],
  [56, 60.5, 'Over warm ground or sea, pockets of air at different temperatures bend light unevenly.'],
  [60.5, 65, 'This heat shimmer makes distant objects wobble and blur, even through a perfect lens.'],
  [65, 68.5, 'It is worst low over hot surfaces, and when looking a long way.'],
  [68.5, 72, 'A narrow view magnifies the shimmer, along with everything else.'],
  [72, 76, 'The background matters too. On a calm sea, a boat stands out clearly.'],
  [76, 80.5, 'Rough water adds whitecaps and bright patches, and a small boat can hide among them.'],
  [80.5, 85, 'Near the shore, buildings, rocks and waves make an even busier scene.'],
  [85, 90, 'This clutter makes objects harder to pick out, for a person or for a computer.'],
  [90, 94.5, 'So the same seeker can perform very differently from one day to the next.'],
  [94.5, 99, 'Operators plan around this, choosing the time, the viewing angle and the sensor.'],
  [99, 104.1, 'Carrying both visible and infrared helps when conditions are hard for one of them.'],
];
const TITLES = [
  [0, 4, 'Performance: external conditions', 'GW 101 \u00b7 Topic 7'],
  [8, 10.4, '1 \u00b7 Light and the sun', ''], [30, 32.4, '2 \u00b7 Air and weather', ''], [56, 58.4, '3 \u00b7 Heat shimmer', ''],
  [72, 74.4, '4 \u00b7 The background', ''],
];
const LABELS = [
  { text: 'EO seeker', dy: 60, show: [[4.2, 7.8]] },
  { text: 'Rain on the dome blurs the view', dy: 60, show: [[48.4, 51.8]] },
];
const LOCAL = [[4.75, 0.1, 0], [4.8, 0.2, 0]];
const KEYS = [
  [0, [10, 2.4, -9], [0.5, -0.6, 0]], [4, [8, 1.4, -5.5], [2.5, 0, 0]],
  [8, [-10, 8, -18], [18, -4, 8]], [46.5, [-10.5, 8.2, -18.5], [18, -4, 8]],
  [48.2, [6.6, 1.2, -3.6], [4.4, 0, 0]], [51.6, [6.2, 1.0, -3.2], [4.4, 0, 0]],
  [53.6, [-10.5, 8.2, -18.5], [18, -4, 8]], [89, [-11, 8.5, -19], [18, -4, 8]],
  [92, [10, 2.4, -9], [1, -0.4, 0]], [104, [11, 3, -10], [1, -0.4, 0]],
];
const SPEED = 1.5, ALT = 26, MZ = 12, X_START = -20;
const BOAT = new THREE.Vector3(...BOAT_AT), SHORE = new THREE.Vector3(BOAT_AT[0] - 12, 1.2, -12);
const ROWS = [
  ['Light', 'Low sun, glare and night weaken visible pictures'],
  ['Haze and fog', 'Lower contrast; thick fog hides everything'],
  ['Rain', 'Scatters light and wets the dome'],
  ['Heat shimmer', 'Distant objects wobble and blur'],
  ['Background', 'Waves and busy shores hide small objects'],
];

function setup({ renderer, stage }) {
  const pipBox = document.createElement('div'); pipBox.className = 'cl-pip';
  const pipCanvas = document.createElement('canvas'), glare = document.createElement('div'), pipTag = document.createElement('span');
  Object.assign(glare.style, { position: 'absolute', inset: '0', opacity: '0', pointerEvents: 'none', mixBlendMode: 'screen',
    background: 'radial-gradient(circle at 62% 66%, rgba(255,255,240,1) 0, rgba(255,246,214,.85) 12%, rgba(255,236,190,.35) 32%, transparent 58%)' });
  pipBox.append(pipCanvas, glare, pipTag); stage.appendChild(pipBox);
  const pipR = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
  pipR.outputColorSpace = THREE.SRGBColorSpace; pipR.toneMapping = THREE.ACESFilmicToneMapping; pipR.toneMappingExposure = 1.05;
  // heat shimmer: an SVG ripple filter laid over the seeker view
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
  const fid = 'eo7-shimmer-' + Math.random().toString(36).slice(2, 8);
  const filt = document.createElementNS(NS, 'filter'); filt.id = fid; filt.setAttribute('x', '0'); filt.setAttribute('y', '0'); filt.setAttribute('width', '1'); filt.setAttribute('height', '1');
  const turb = document.createElementNS(NS, 'feTurbulence'); turb.setAttribute('type', 'fractalNoise'); turb.setAttribute('baseFrequency', '0.012 0.09'); turb.setAttribute('numOctaves', '2');
  const disp = document.createElementNS(NS, 'feDisplacementMap'); disp.setAttribute('in', 'SourceGraphic'); disp.setAttribute('xChannelSelector', 'R'); disp.setAttribute('yChannelSelector', 'G');
  filt.append(turb, disp); svg.appendChild(filt); stage.appendChild(svg);
  // rain over the whole picture, and the summary card
  const rainC = document.createElement('canvas'); Object.assign(rainC.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', opacity: '0' });
  stage.insertBefore(rainC, stage.querySelector('.cl-cap')); const gr = rainC.getContext('2d');
  const card = document.createElement('canvas'); card.className = 'cl-spec';
  Object.assign(card.style, { left: '10%', right: 'auto', width: '80%', top: '7%', height: '66%' }); stage.appendChild(card);
  const gc = card.getContext('2d');
  let CW = 1, CH = 1, RW = 1, RH = 1, PW = 0, PH = 0, PR = 0;

  // ---- world ----
  const SKY = new THREE.Color(0x8fc0ee), FOGC = new THREE.Color(0xa9cdee), LOW = new THREE.Color(0xe8a878), NIGHT = new THREE.Color(0x0a1322);
  const HAZE = new THREE.Color(0xc9d0d4), RAIN = new THREE.Color(0x6b7782);
  const scene = new THREE.Scene(); scene.background = SKY.clone(); scene.fog = new THREE.Fog(0xa9cdee, 90, 340);
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x40705a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x78aaff, 1.0); rim.position.set(-30, 10, -30); scene.add(rim);
  const { sb, lampMats, cloudMat, L } = buildCoast(THREE, scene);
  sb.rotation.y = 0.2; sb.position.set(SHORE.x + 4, 0.5, -9);
  // whitecaps for rough water, around the orange boat
  let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const capMat = L(0xffffff, { emissive: 0xdfe9f2, emissiveIntensity: 0.5, transparent: true, opacity: 0 });
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.35), capMat, 420), dm = new THREE.Object3D();
  for (let i = 0; i < 420; i++) {
    dm.position.set(BOAT.x - 60 + rnd() * 110, 0.62, -10 + rnd() * 110); dm.rotation.y = rnd() * 0.6 - 0.3; const k = 0.35 + rnd() * 0.9; dm.scale.set(k * 1.8, 1, k);
    dm.updateMatrix(); caps.setMatrixAt(i, dm.matrix);
  }
  caps.visible = false; scene.add(caps);
  const ms = buildAtlasMissile(THREE, { booster: false }); scene.add(ms.group);
  const pipCam = new THREE.PerspectiveCamera(10, 4 / 3, 0.5, 900);
  const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 700);
  const mPos = new THREE.Vector3(), nose = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
  const sunHigh = new THREE.Vector3(30, 60, 40).normalize(), sunLow = new THREE.Vector3(80, 9, 30).normalize(), sunBack = new THREE.Vector3(-70, 22, -30).normalize();
  const col = new THREE.Color();

  function drawRain(t, a) {
    const w = RW, h = RH; gr.clearRect(0, 0, w, h);
    gr.strokeStyle = 'rgba(220,230,240,.55)'; gr.lineWidth = Math.max(1, w / 900);
    let s = (Math.floor(t * 30) * 9301 + 49297) % 233280;
    gr.beginPath();
    for (let i = 0; i < 260 * a; i++) {
      s = (s * 9301 + 49297) % 233280; const x = s / 233280 * w * 1.2;
      s = (s * 9301 + 49297) % 233280; const y = s / 233280 * h;
      gr.moveTo(x, y); gr.lineTo(x - w * 0.012, y + h * 0.05);
    }
    gr.stroke();
  }
  function drawCard(a) {
    const w = CW, h = CH;
    gc.clearRect(0, 0, w, h); gc.fillStyle = 'rgba(13,18,22,.9)'; gc.fillRect(0, 0, w, h);
    gc.strokeStyle = '#e3b34a'; gc.lineWidth = Math.max(2, h * 0.008); gc.strokeRect(1, 1, w - 2, h - 2);
    gc.textBaseline = 'middle'; gc.textAlign = 'center';
    gc.font = `800 ${Math.round(h * 0.085)}px Jost, sans-serif`; gc.fillStyle = '#e3b34a'; gc.fillText('EXTERNAL CONDITIONS AT A GLANCE', w / 2, h * 0.13);
    ROWS.forEach(([name, text], i) => {
      const y = h * (0.3 + i * 0.145), k = Math.min(1, Math.max(0, (a - i * 0.12) * 3));
      gc.globalAlpha = k;
      gc.fillStyle = 'rgba(255,255,255,.06)'; gc.fillRect(w * 0.05, y - h * 0.06, w * 0.9, h * 0.12);
      gc.textAlign = 'left'; gc.font = `700 ${Math.round(h * 0.06)}px Jost, sans-serif`; gc.fillStyle = '#cbbd92'; gc.fillText(name, w * 0.08, y);
      gc.font = `500 ${Math.round(h * 0.055)}px Jost, sans-serif`; gc.fillStyle = '#d9e2d6'; gc.fillText(text, w * 0.34, y);
      gc.globalAlpha = 1;
    });
  }

  function render(t) {
    mPos.set(X_START + t * SPEED, ALT + Math.sin(t * 1.1) * 0.12, MZ);
    ms.group.position.copy(mPos); ms.group.rotation.x = Math.sin(t * 0.7) * 0.03;
    ms.mat.glass.emissive.set(0x9fc4ff); ms.mat.glass.emissiveIntensity = fade(t, 48.2, 52, 0.6) * 0.25;

    // light: high sun, then low sun ahead (glare), then the sun behind, then night
    const low = fade(t, 12, 25.4, 1.6), back = smooth(23, 24.4, t) * (1 - smooth(25.2, 26, t)), night = fade(t, 25.6, 30.4, 1.4);
    const glint = fade(t, 16.6, 23.2, 1.0);
    tmp.copy(sunHigh).lerp(sunLow, low).lerp(sunBack, back).normalize(); sun.position.copy(tmp).multiplyScalar(80);
    sun.color.set(0xfff1d6).lerp(col.set(0xff9a5a), low * 0.8);
    // air and weather
    const haze = fade(t, 30.4, 56, 1.4) * (1 - 0.55 * smooth(52, 54, t)), fog = fade(t, 43.6, 48.2, 1.0), rain = fade(t, 48, 52.2, 0.8);
    const rough = fade(t, 76, 90, 1.2);
    scene.background.copy(SKY).lerp(LOW, low * 0.55).lerp(NIGHT, night).lerp(HAZE, haze * 0.9).lerp(RAIN, rain * 0.8);
    scene.fog.color.copy(FOGC).lerp(LOW, low * 0.4).lerp(NIGHT, night).lerp(HAZE, haze).lerp(RAIN, rain * 0.8);
    const thick = Math.max(haze * 0.75, fog, rain * 0.85);
    scene.fog.near = 90 - 84 * thick; scene.fog.far = 340 - 270 * thick;
    const dim = Math.max(night * 0.85, low * 0.35);
    hemi.intensity = 1.15 * (1 - dim) * (1 - rain * 0.3); sun.intensity = 2.3 * (1 - night) * (1 - low * 0.3) * (1 - Math.max(fog, rain) * 0.6); rim.intensity = 1.0 * (1 - dim);
    cloudMat.emissiveIntensity = 0.6 * (1 - dim);
    lampMats.forEach((m) => { m.emissiveIntensity = 0.6 + night * 1.6; });
    caps.visible = rough > 0.01; capMat.opacity = rough * 0.75;
    sb.visible = t > 80 && t < 90.5;

    // the seeker watches the orange boat, then the busy shore
    nose.set(4.75, 0, 0); ms.group.localToWorld(nose);
    const shore = smooth(80.4, 82, t);
    aim.copy(BOAT).lerp(SHORE, shore);
    dir.subVectors(aim, nose).normalize(); ms.aimSeeker(tmp.copy(dir));
    const dist = nose.distanceTo(aim), fill = 2 * Math.atan(5 / dist) * 180 / Math.PI;
    const wide = smooth(39.2, 41.5, t) * (1 - smooth(43.2, 44.5, t)), narrow = smooth(68.6, 70, t) * (1 - smooth(71.6, 72.4, t));
    let fov = fill * (1.6 + 3.4 * wide - 0.9 * narrow);
    if (t >= 72) fov = fill * (2.6 + 0.6 * shore);

    const [cp, cl] = keyAt(KEYS, t);
    cam.position.set(mPos.x + cp[0], mPos.y + cp[1], mPos.z + cp[2]); cam.lookAt(mPos.x + cl[0], mPos.y + cl[1], mPos.z + cl[2]);
    renderer.render(scene, cam);

    const pipOn = Math.max(fade(t, 10.4, 29.8, 0.6), fade(t, 32.4, 55.8, 0.6), fade(t, 58.4, 71.8, 0.6), fade(t, 74.4, 89.6, 0.6));
    pipBox.style.opacity = pipOn.toFixed(2); pipBox.style.visibility = pipOn > 0.01 ? 'visible' : 'hidden';
    const shim = fade(t, 58.6, 72, 1.0);
    if (pipOn > 0.01) {
      pipBox.style.width = '40%';
      const cw = Math.max(1, pipCanvas.clientWidth), ch = Math.max(1, pipCanvas.clientHeight), pr = Math.min(window.devicePixelRatio || 1, 2);
      if (cw !== PW || ch !== PH || pr !== PR) { PW = cw; PH = ch; PR = pr; pipR.setPixelRatio(pr); pipR.setSize(PW, PH, false); }
      pipCam.position.copy(nose); pipCam.lookAt(tmp.copy(nose).addScaledVector(dir, 50));
      pipCam.fov = fov; pipCam.aspect = PW / PH; pipCam.updateProjectionMatrix();
      // the seeker looks a long way through the air: its fog is set by the haze, fog and rain
      const fn = scene.fog.near, ff = scene.fog.far;
      const pthick = Math.max(haze, rain * 0.8);
      scene.fog.near = 320 - 300 * pthick - 16 * fog; scene.fog.far = Math.max(40, 900 - 680 * pthick - 160 * fog);
      if (fog > 0.01) { scene.fog.near = scene.fog.near * (1 - fog) + 2 * fog; scene.fog.far = scene.fog.far * (1 - fog) + 60 * fog; }
      pipR.render(scene, pipCam);
      scene.fog.near = fn; scene.fog.far = ff;
      glare.style.opacity = glint.toFixed(2);
      const blur = rain * 1.6 + shim * 0.5;
      if (shim > 0.01) {
        turb.setAttribute('seed', String(Math.floor(t * 18) % 500));
        disp.setAttribute('scale', (shim * (6 + 8 * narrow) * Math.min(PR, 2)).toFixed(1));
        pipCanvas.style.filter = `url(#${fid})${blur > 0.05 ? ` blur(${blur.toFixed(2)}px)` : ''}`;
      } else pipCanvas.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : (glint > 0.01 ? `brightness(${(1 + glint * 0.35).toFixed(2)}) contrast(${(1 - glint * 0.3).toFixed(2)})` : '');
      const txt = t < 30 ? (night > 0.4 ? 'Seeker view \u00b7 visible light, night' : glint > 0.4 ? 'Seeker view \u00b7 facing the sun, glint off the water'
          : back > 0.4 ? 'Seeker view \u00b7 sun behind' : low > 0.4 ? 'Seeker view \u00b7 low sun' : 'Seeker view \u00b7 bright daylight')
        : t < 56 ? (rain > 0.4 ? 'Seeker view \u00b7 rain' : fog > 0.4 ? 'Seeker view \u00b7 fog' : wide > 0.4 ? 'Seeker view \u00b7 haze, wider view' : t >= 52 ? 'Seeker view \u00b7 light haze' : 'Seeker view \u00b7 haze')
        : t < 72 ? (narrow > 0.4 ? 'Seeker view \u00b7 heat shimmer, narrow view' : shim > 0.3 ? 'Seeker view \u00b7 heat shimmer' : 'Seeker view')
        : shore > 0.4 ? 'Seeker view \u00b7 busy shoreline' : rough > 0.3 ? 'Seeker view \u00b7 rough sea' : 'Seeker view \u00b7 calm sea';
      if (pipTag.textContent !== txt) pipTag.textContent = txt;
    }

    const ro = fade(t, 48, 52.2, 0.8); rainC.style.opacity = ro.toFixed(2);
    if (ro > 0.01) drawRain(t, ro);
    const co = fade(t, 91, 104.4, 0.8); card.style.opacity = co.toFixed(2); card.style.visibility = co > 0.01 ? 'visible' : 'hidden';
    if (co > 0.01) drawCard((t - 91) / 2.5);
  }
  return {
    camera: cam, render,
    labelAt(i, t, out) { out.set(...LOCAL[i]); return ms.group.localToWorld(out); },
    resize() {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      CW = Math.max(1, card.clientWidth * pr); CH = Math.max(1, card.clientHeight * pr); card.width = CW; card.height = CH;
      RW = Math.max(1, rainC.clientWidth * pr); RH = Math.max(1, rainC.clientHeight * pr); rainC.width = RW; rainC.height = RH;
      PW = 0;
    },
  };
}

document.querySelectorAll('[data-clip="eo101-external"]').forEach((root) => mountPlayer(root, { dur: DUR, chapters: CHAPTERS, cues: CUES, titles: TITLES, labels: LABELS, setup }));
