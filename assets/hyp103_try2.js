// GW 103 · Topic 2 "Try it yourself": a wedge in supersonic air. Change the Mach number and the wedge angle and watch the
// oblique shock lean in or out, or jump off the tip as a bow shock when the wedge is too steep. Exact oblique-shock
// relations for a perfect gas, gamma = 1.4; the detached shock is drawn schematically. Carried over from the earlier
// course page courses/hypersonics/shocks.html. The page markup comes from _hyp_try2_html() in app.py.
const G = 1.4, D = Math.PI / 180;
const thetaOf = (b, M) => Math.atan(2 / Math.tan(b) * (M * M * Math.sin(b) ** 2 - 1) / (M * M * (G + Math.cos(2 * b)) + 2));
function weakBeta(th, M) {
  const mu = Math.asin(1 / M);
  let lo = mu, hi = Math.PI / 2;
  for (let i = 0; i < 60; i++) { const a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618; if (thetaOf(a, M) < thetaOf(b, M)) lo = a; else hi = b; }
  const bmax = (lo + hi) / 2, tmax = thetaOf(bmax, M); if (tmax < th) return { beta: null, tmax };
  lo = mu; hi = bmax;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (thetaOf(m, M) < th) lo = m; else hi = m; }
  return { beta: (lo + hi) / 2, tmax };
}
const rhoRatio = (Mn) => (G + 1) * Mn * Mn / ((G - 1) * Mn * Mn + 2);
const tRatio = (Mn) => (2 * G * Mn * Mn - (G - 1)) * ((G - 1) * Mn * Mn + 2) / ((G + 1) ** 2 * Mn * Mn);
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, k))));

function mount(root) {
  const $ = (k) => root.querySelector(`[data-k="${k}"]`), out = (k) => root.querySelector(`[data-o="${k}"]`);
  const cv = root.querySelector('.hyp-wedge'), W = 900, H = 360, OX = 190, OY = 300, U = 150;
  let st = null, raf = 0, last = 0, clock = 0, onScreen = true;

  function compute() {
    const M = +$('mach').value, th = +$('theta').value * D, { beta, tmax } = weakBeta(th, M);
    let r = null;
    if (beta) {
      const Mn = M * Math.sin(beta), rr = rhoRatio(Mn), sx = Math.cos(beta), sy = Math.sin(beta);
      const ux = U * sx * sx + U * sy / rr * sy, uy = U * sx * sy - U * sy / rr * sx;
      r = { Mn, rr, tr: tRatio(Mn), ux, uy, sp: Math.hypot(ux, uy) / U };
    }
    st = { M, th, beta, tmax, r };
    out('mach').textContent = `Mach ${M.toFixed(1)}`; $('mach').setAttribute('aria-valuetext', `Mach ${M.toFixed(1)}`);
    out('theta').textContent = `${$('theta').value}\u00b0`; $('theta').setAttribute('aria-valuetext', `${$('theta').value} degrees`);
    out('beta').textContent = beta ? `${(beta / D).toFixed(1)}\u00b0` : 'Detached';
    out('gap').textContent = beta ? `${((beta - th) / D).toFixed(1)}\u00b0` : `Wedge over ${(tmax / D).toFixed(0)}\u00b0`;
    out('rho').textContent = r ? `\u00d7 ${r.rr.toFixed(2)}` : 'Bow shock';
    out('temp').textContent = r ? `\u00d7 ${r.tr.toFixed(2)}` : 'Bow shock';
    out('spd').textContent = r ? `${Math.round(r.sp * 100)}%` : 'Bow shock';
    root.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(+b.dataset.m - M) < 0.05)));
  }

  function draw() {
    const pr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.max(1, cv.clientWidth) * pr);
    if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
    const ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    const { M, th, beta, r } = st, L = W - OX, tipY = OY, endY = OY - L * Math.tan(th);
    ctx.fillStyle = '#0b1014'; ctx.fillRect(0, 0, W, H);
    // shock and shock layer
    const heat = r ? Math.log(r.tr) / Math.log(8) : 0.85;
    const hot = mix([156, 196, 255], [255, 122, 58], heat), cold = [156, 196, 255];
    let shockX;   // where a streak at height y meets the shock
    if (beta) {
      const sy = OY - L * Math.tan(beta);
      ctx.fillStyle = `rgba(${hot[0]},${hot[1]},${hot[2]},${0.12 + 0.3 * heat})`;
      ctx.beginPath(); ctx.moveTo(OX, OY); ctx.lineTo(W, Math.max(sy, -400)); ctx.lineTo(W, endY); ctx.closePath(); ctx.fill();
      shockX = (y) => OX + (OY - y) / Math.tan(beta);
    } else {
      const sx0 = OX - 14 - 70 / M;   // a detached bow shock, drawn schematically
      shockX = (y) => sx0 + Math.pow((OY - y) / 70, 2) * 16 * Math.min(2.5, M / 2);
      ctx.fillStyle = `rgba(${hot[0]},${hot[1]},${hot[2]},0.35)`;
      ctx.beginPath(); ctx.moveTo(shockX(OY), OY); for (let y = OY; y >= 0; y -= 6) ctx.lineTo(shockX(y), y); ctx.lineTo(W, 0); ctx.lineTo(W, endY); ctx.lineTo(OX, OY); ctx.closePath(); ctx.fill();
    }
    // air streaks
    const sp = 52;
    for (let y = 22; y < OY - 6; y += 26) {
      for (let k = 0; k < W / sp + 2; k++) {
        let x = ((clock * U + k * sp + y * 1.7) % (W + sp)) - sp, px = x, py = y, vx = U, vy = 0, c = cold;
        const xs = shockX(y);
        if (x > xs) {
          const tau = (x - xs) / U;
          if (r) { vx = r.ux; vy = r.uy; } else { const s = 0.4; vx = U * s * Math.cos(th); vy = -U * s * Math.sin(th); }
          px = xs + vx * tau; py = y + vy * tau; c = hot;
          const surf = px > OX ? OY - (px - OX) * Math.tan(th) : OY;
          if (py > surf - 4) py = surf - 4;
        }
        if (px < 0 || px > W || py < 0) continue;
        const len = 6 + 12 * Math.hypot(vx, vy) / U, a = Math.atan2(vy, vx);
        ctx.strokeStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * len, py - Math.sin(a) * len); ctx.lineTo(px, py); ctx.stroke();
      }
    }
    // the shock line
    ctx.strokeStyle = '#f06050'; ctx.lineWidth = 3.5; ctx.beginPath();
    if (beta) { ctx.moveTo(OX, OY); ctx.lineTo(W, OY - L * Math.tan(beta)); }
    else { ctx.moveTo(shockX(OY), OY); for (let y = OY; y >= 0; y -= 6) ctx.lineTo(shockX(y), y); }
    ctx.stroke();
    // wedge and plate
    ctx.fillStyle = '#5d6c76'; ctx.beginPath(); ctx.moveTo(OX, OY); ctx.lineTo(W, endY); ctx.lineTo(W, OY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3c4a53'; ctx.fillRect(0, OY, W, H - OY);
    // angle marks
    ctx.strokeStyle = '#cbbd92'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(OX, OY); ctx.lineTo(OX + 200, OY); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(OX, OY, 120, -th, 0); ctx.stroke();
    ctx.font = '600 14px Jost, sans-serif'; ctx.fillStyle = '#cbbd92'; ctx.fillText(`wedge ${(th / D).toFixed(0)}\u00b0`, OX + 126, OY - 6);
    if (beta) { ctx.strokeStyle = '#f06050'; ctx.beginPath(); ctx.arc(OX, OY, 175, -beta, 0); ctx.stroke(); ctx.fillStyle = '#f06050'; ctx.fillText(`shock ${(beta / D).toFixed(1)}\u00b0`, OX + 178 * Math.cos(beta / 2) + 6, OY - 178 * Math.sin(beta / 2)); }
    ctx.fillStyle = '#d9e2d6'; ctx.font = '700 26px Jost, sans-serif'; ctx.fillText(`Mach ${M.toFixed(1)}`, 22, 40);
    ctx.font = '600 14px Jost, sans-serif'; ctx.fillStyle = '#8e9c93';
    ctx.fillText(beta ? 'Attached oblique shock: it starts at the sharp tip' : 'Too steep for this speed: the shock jumps off the tip as a bow shock', 22, 64);
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; clock += dt;
    draw(); raf = onScreen ? requestAnimationFrame(loop) : 0;
  }
  const kick = () => { if (!raf && onScreen) { last = 0; raf = requestAnimationFrame(loop); } };
  ['mach', 'theta'].forEach((k) => $(k).addEventListener('input', () => { compute(); draw(); }));
  root.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { $('mach').value = b.dataset.m; compute(); draw(); }));
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; kick(); }).observe(cv);
  window.addEventListener('resize', draw);
  compute(); draw(); kick();
}

document.querySelectorAll('[data-try="hyp103-2"]').forEach(mount);
