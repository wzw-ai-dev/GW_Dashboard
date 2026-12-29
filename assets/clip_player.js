// GW University clip player: captions, a voice-over, title cards, part labels and controls for a 3D lesson clip.
// A clip is driven only by its time, so play, pause, scrubbing and chapter jumps all show the same frame.
// Each topic module passes a clip definition, written on its own "story" clock:
//   { dur, chapters: [{ name, t }], cues: [[from, to, text, spoken?]], titles: [[from, to, title, subtitle]],
//     labels: [{ text, dy, show: [[from, to, dy?], ...] }],   (dy: stem length in px, negative = below)
//     setup(ctx) -> { camera, render(t), labelAt(i, t, outVector3) (world position), resize?(W, H) } }
// ctx = { THREE, renderer, stage, root }. All text goes in with textContent.
// Voice-over: recorded lines from assets/voice/<clip id>.json (made by tools/make_voice.py with a neural voice).
// A caption with no recording is read by the browser's own speech engine instead.
// Pacing: every caption is given as long as its line takes to say, plus a breath, so the real running time is longer
// than the story clock; animation between captions keeps its story pace. If a line runs long, the clip waits for it.
import * as THREE from 'three';

export const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const fade = (t, a, b, f = 0.5) => Math.min(smooth(a, a + f, t), 1 - smooth(b - f, b, t));
// Camera keys [time, [x,y,z] position, [x,y,z] look-at]; eases between neighbouring keys.
export function keyAt(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, p0, l0] = keys[i], [t1, p1, l1] = keys[i + 1], k = smooth(t0, t1, t);
  return [p0.map((v, j) => v + (p1[j] - v) * k), l0.map((v, j) => v + (l1[j] - v) * k)];
}

const fmt = (s) => { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const WORDS_PER_SEC = 2.0, CUE_PAD = 1.6;   // estimate for lines without a recording: about 120 words a minute
const LINE_PAD = 1.5, MAX_HOLD = 8;          // breath after a recorded line; longest wait for a slow line
const wordCount = (s) => s.replace(/(\d),(\d)/g, '$1$2').split(/[\s\u2013\u2014-]+/).filter(Boolean)
  .reduce((n, w) => n + (/^\d{4,}$/.test(w) ? 3 : 1), 0);
// light clean-up so the browser's speech engine reads captions naturally
const spoken = (s) => s.replace(/\bEO\b/g, 'E.O.').replace(/\bIR\b/g, 'I.R.').replace(/\bIMU\b/g, 'I.M.U.')
  .replace(/(\d)\s*\u2013\s*(\d)/g, '$1 to $2').replace(/\bkm\b/g, 'kilometres').replace(/\u00b7/g, ',').replace(/\u2019/g, "'");

// ---- the browser's speech engine, shared by the page (fallback only) ----
const TTS = (() => {
  const ok = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voice = null, current = null, owner = null;
  function pick() {
    if (!ok) return;
    const vs = speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
    const score = (v) => (/natural/i.test(v.name) ? 6 : 0) + (/online/i.test(v.name) ? 1 : 0) + (/google/i.test(v.name) ? 3 : 0) + (v.localService ? 0 : 0.5);
    voice = vs.sort((a, b) => score(b) - score(a))[0] || null;
  }
  if (ok) { pick(); speechSynthesis.addEventListener?.('voiceschanged', pick); }
  return {
    ok,
    speak(text, who, onDone) {
      if (!ok) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(spoken(text));
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
      u.rate = 0.92;
      const done = () => { if (current === u) { current = null; onDone(); } };
      u.onend = done; u.onerror = done;
      current = u; owner = who;
      speechSynthesis.speak(u);
    },
    stop(who) { if (!ok || (who && owner !== who)) return; current = null; owner = null; speechSynthesis.cancel(); },
  };
})();
window.addEventListener('pagehide', () => TTS.stop());

export function mountPlayer(root, clip) {
  const $ = (s) => root.querySelector(s);
  const stage = $('.cl-stage'), view = $('.cl-view');
  const cap = $('.cl-cap'), ttl = $('.cl-ttl b'), sub = $('.cl-ttl span'), ttlBox = $('.cl-ttl'), labelsEl = $('.cl-labels');
  const playBtn = $('.cl-play'), bigBtn = $('.cl-big'), bigTxt = $('.cl-big span'), ccBtn = $('.cl-cc'), restartBtn = $('.cl-restart'), voBtn = $('.cl-vo');
  const bar = $('.cl-bar'), timeEl = $('.cl-time'), chapEl = $('.cl-chap');
  const SDUR = clip.dur, clipId = root.dataset.clip;
  const cues = clip.cues.map((c) => [c[0], Math.min(c[1], SDUR), c[2], c[3]]).sort((a, b) => a[0] - b[0]);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true }); }
  catch (e) { root.classList.add('cl-nogl'); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  let inst;
  try { inst = clip.setup({ THREE, renderer, stage, root }); }
  catch (e) { root.classList.add('cl-nogl'); console.error(e); return; }

  // ---- recorded voice lines ----
  let lines = null;   // caption text -> { file, dur }
  const audios = new Map();
  const lineFor = (i) => (lines && lines[cues[i][2]]) || null;
  function audioFor(i) {
    const ln = lineFor(i); if (!ln) return null;
    let a = audios.get(i);
    if (!a) { a = new Audio('/assets/voice/' + encodeURIComponent(ln.file)); a.preload = 'auto'; audios.set(i, a); }
    return a;
  }

  // ---- pacing: map real time to story time, giving each caption the time its line needs ----
  let knots = [[0, 0], [SDUR, SDUR]], DUR = SDUR, cueReal = [], chapters = [];
  const storyAt = (r) => { for (let i = 1; i < knots.length; i++) { const [s0, r0] = knots[i - 1], [s1, r1] = knots[i]; if (r <= r1) return r1 > r0 ? s0 + (s1 - s0) * (r - r0) / (r1 - r0) : s1; } return SDUR; };
  const realAt = (s) => { for (let i = 1; i < knots.length; i++) { const [s0, r0] = knots[i - 1], [s1, r1] = knots[i]; if (s <= s1) return s1 > s0 ? r0 + (r1 - r0) * (s - s0) / (s1 - s0) : r1; } return knots[knots.length - 1][1]; };
  const cueAt = (r) => cueReal.findIndex(([a, b]) => r >= a && r < b);
  function pace() {
    const need = (i) => { const ln = lineFor(i); return ln ? ln.dur + LINE_PAD : wordCount(cues[i][3] || cues[i][2]) / WORDS_PER_SEC + CUE_PAD; };
    const k = [[0, 0]]; let ks = 0, kr = 0;
    cues.forEach((c, i) => {
      if (c[0] > ks) { kr += c[0] - ks; ks = c[0]; k.push([ks, kr]); }
      if (c[1] <= ks) return;
      kr += Math.max(c[1] - ks, need(i)); ks = c[1]; k.push([ks, kr]);
    });
    if (ks < SDUR) { kr += SDUR - ks; k.push([SDUR, kr]); }
    knots = k; DUR = Math.ceil(kr);
    cueReal = cues.map((c) => [realAt(c[0]), realAt(c[1])]);
    chapters = clip.chapters.map((c) => ({ name: c.name, r: realAt(c.t) }));
    bar.max = String(DUR); root.dataset.duration = String(DUR);
    const ticks = chapters.slice(1).map((c) => { const p = (c.r / DUR * 100).toFixed(2); return `transparent calc(${p}% - 1px),#0d1216 calc(${p}% - 1px) calc(${p}% + 1px),transparent calc(${p}% + 1px)`; });
    bar.style.setProperty('--ticks', ticks.length ? 'linear-gradient(90deg,' + ticks.join(',') + ')' : 'linear-gradient(transparent,transparent)');
  }
  pace();

  const labs = (clip.labels || []).map((d) => {
    const el = document.createElement('div'); el.className = 'cl-lab' + (d.dy < 0 ? ' dn' : '');
    const s = document.createElement('span'); s.textContent = d.text; el.style.setProperty('--s', Math.abs(d.dy) + 'px');
    el.append(s, document.createElement('i')); labelsEl.appendChild(el); return { d, el };
  });

  const v = new THREE.Vector3();
  let W = 1, H = 1, ccOn = true;
  const chapterAt = (r) => chapters.reduce((a, c) => (r >= c.r - 0.01 ? c : a), chapters[0]);
  function draw(r) {
    const t = storyAt(r);
    inst.render(t);
    const ci = cueAt(r), ctext = ci >= 0 ? cues[ci][2] : '';
    if (cap.textContent !== ctext) cap.textContent = ctext;
    cap.style.visibility = ccOn && ctext ? 'visible' : 'hidden';
    const tt = (clip.titles || []).find((x) => t >= x[0] && t < x[1]);
    if (tt) {
      if (ttl.textContent !== tt[2]) { ttl.textContent = tt[2]; sub.textContent = tt[3] || ''; }
      ttlBox.style.opacity = (tt[0] === 0 ? 1 - smooth(tt[1] - 0.4, tt[1], t) : fade(t, tt[0], tt[1], 0.4)).toFixed(2);
    } else ttlBox.style.opacity = '0';
    labs.forEach((lb, i) => {
      let op = 0, dy = lb.d.dy;
      lb.d.show.forEach(([a, b, wdy]) => { const o = fade(t, a, b, 0.5); if (o > op) { op = o; if (wdy != null) dy = wdy; } });   // a window may set its own stem length
      lb.el.style.opacity = op.toFixed(2);
      if (op <= 0) return;
      if (lb.dy !== dy) { lb.dy = dy; lb.el.classList.toggle('dn', dy < 0); lb.el.style.setProperty('--s', Math.abs(dy) + 'px'); }
      inst.labelAt(i, t, v); v.project(inst.camera);
      lb.el.style.transform = 'translate(' + ((v.x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - v.y) / 2 * H).toFixed(1) + 'px)';
    });
    bar.value = r.toFixed(1);
    bar.style.setProperty('--p', (r / DUR * 100).toFixed(2) + '%');
    timeEl.textContent = fmt(r) + ' / ' + fmt(DUR);
    const ch = chapterAt(r);
    if (chapEl.textContent !== ch.name) chapEl.textContent = ch.name;
  }

  // ---- voice-over ----
  const canSpeak = () => !!lines || TTS.ok;
  let voiceOn = localStorage.getItem('gw-voice') !== 'off', spokenIdx = -2, speaking = false, holdFrom = 0, cur = null;
  if (voBtn) { voBtn.hidden = !TTS.ok; voBtn.setAttribute('aria-pressed', String(voiceOn)); }
  function hush() {   // stop the voice completely (seek, voice off)
    if (cur) { cur.pause(); cur.currentTime = 0; cur = null; }
    TTS.stop(root); speaking = false; spokenIdx = -2;
  }
  function pauseVoice() {   // pause: a recording keeps its place; a browser-spoken line starts again on resume
    if (cur) cur.pause(); else { TTS.stop(root); speaking = false; spokenIdx = -2; }
  }
  function resumeVoice() {
    if (cur && voiceOn && spokenIdx === cueAt(t) && !cur.ended) { speaking = true; cur.play().catch(() => { speaking = false; }); }
  }
  function voiceTick() {   // called while playing: start a caption's line once, when it comes up
    if (!voiceOn || !canSpeak()) return;
    const ci = cueAt(t);
    if (ci === spokenIdx) return;
    if (cur) { cur.pause(); cur = null; }
    TTS.stop(root);
    spokenIdx = ci; speaking = false; holdFrom = 0;
    if (ci < 0) return;
    const a = audioFor(ci);
    if (a) {
      cur = a; a.currentTime = 0; speaking = true;
      a.onended = () => { if (cur === a) speaking = false; };
      a.onerror = () => { if (cur === a) speaking = false; };
      a.play().catch(() => { if (cur === a) speaking = false; });
      if (ci + 1 < cues.length) audioFor(ci + 1);   // load the next line early
    } else if (TTS.ok) {
      TTS.speak(cues[ci][3] || cues[ci][2], root, () => { speaking = false; });
      speaking = true;   // set after speak(): cancelling the previous line may report its end straight away
    }
  }

  // ---- playback (t is real time) ----
  let t = 0, playing = false, last = 0, dirty = true;
  function setPlaying(on) {
    if (on && t >= DUR - 0.05) { t = 0; hush(); }
    playing = on; last = performance.now();
    playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play'); playBtn.classList.toggle('on', on);
    bigBtn.hidden = on; bigTxt.textContent = t >= DUR - 0.05 ? 'Replay' : t > 0 ? 'Resume' : 'Play';
    if (on) { window.dispatchEvent(new CustomEvent('gw-clip-play', { detail: root })); resumeVoice(); } else pauseVoice();
    dirty = true;
  }
  function seek(s) { t = Math.max(0, Math.min(DUR, s)); hush(); dirty = true; if (!playing) bigTxt.textContent = t >= DUR - 0.05 ? 'Replay' : t > 0 ? 'Resume' : 'Play'; }
  window.addEventListener('gw-clip-play', (e) => { if (e.detail !== root && playing) setPlaying(false); });   // one clip plays at a time
  playBtn.addEventListener('click', () => setPlaying(!playing));
  bigBtn.addEventListener('click', () => setPlaying(true));
  view.addEventListener('click', () => setPlaying(!playing));
  restartBtn.addEventListener('click', () => { seek(0); setPlaying(true); });
  ccBtn.addEventListener('click', () => { ccOn = !ccOn; ccBtn.setAttribute('aria-pressed', String(ccOn)); dirty = true; });
  if (voBtn) voBtn.addEventListener('click', () => {
    voiceOn = !voiceOn; voBtn.setAttribute('aria-pressed', String(voiceOn)); localStorage.setItem('gw-voice', voiceOn ? 'on' : 'off');
    hush();
  });
  bar.addEventListener('input', () => seek(parseFloat(bar.value)));
  root.addEventListener('keydown', (e) => {
    if (e.target === bar) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); setPlaying(!playing); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seek(t + 5); } else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(t - 5); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setPlaying(false); });

  // load the recorded lines, then re-pace the clip to their real lengths (keeping the current story position)
  if (clipId) fetch('/assets/voice/' + encodeURIComponent(clipId) + '.json').then((r) => (r.ok ? r.json() : null)).then((m) => {
    if (!m || !m.lines) return;
    const s = storyAt(t); lines = m.lines; hush(); pace(); t = realAt(s);
    if (voBtn) voBtn.hidden = false;
    dirty = true;
  }).catch(() => {});

  function resize() {
    W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
    renderer.setSize(W, H, false);
    inst.camera.aspect = W / H; inst.camera.fov = W / H < 1 ? 58 : 40; inst.camera.updateProjectionMatrix();
    if (inst.resize) inst.resize(W, H);
    dirty = true;
  }
  new ResizeObserver(resize).observe(stage); resize();
  new IntersectionObserver((en) => { if (!en[0].isIntersecting && playing) setPlaying(false); }, { threshold: 0.1 }).observe(stage);   // pause when scrolled away

  function frame(now) {
    if (playing) {
      voiceTick();
      let nt = t + Math.min(0.1, (now - last) / 1000); last = now;
      const ci = cueAt(t);
      if (voiceOn && speaking && ci >= 0 && ci === spokenIdx && nt >= cueReal[ci][1] - 0.02) {   // the line is still playing: wait for it
        if (!holdFrom) holdFrom = now;
        if ((now - holdFrom) / 1000 < MAX_HOLD) nt = Math.max(t, cueReal[ci][1] - 0.02); else speaking = false;
      }
      t = nt;
      if (t >= DUR) { t = DUR; setPlaying(false); }
      dirty = true;
    }
    if (dirty) { dirty = false; draw(t); }
    requestAnimationFrame(frame);
  }
  root.classList.add('cl-ready');
  draw(0);
  requestAnimationFrame(frame);
}
