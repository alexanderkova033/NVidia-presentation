/* flyDecides — the decision experiment as a short scene (10 s seamless loop):
 * the fly feeds on a sugar droplet, a bird's shadow looms, the fly launches away,
 * while an inset shows which circuit is active. Needs flySprite.js loaded first.
 * API: window.Art.flyDecides(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#121212', RED = '#ff5a4e', GOLD = '#ffd60a', CYAN = '#6cc6ff', WHITE = '#ffffff';
  var SANS = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
  var DW = 1280, DH = 720, LOOP = 10, T_STILL = 2.4, TAU = Math.PI * 2;
  var FLY = [470, 400], DROP = [606, 400], T_JUMP = 5.9;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function band(t, a, b, fade) { return Math.min(clamp((t - a) / fade), clamp((b - t) / fade)); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + clamp(a).toFixed(3) + ')';
  }
  function stage(el, onResize) {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none';
    if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(c);
    var S = { canvas: c, ctx: c.getContext('2d'), w: 0, h: 0, dpr: 1 };
    S.measure = function () {
      var w = el.clientWidth || 1, h = el.clientHeight || 1, d = Math.min(window.devicePixelRatio || 1, 2);
      if (w === S.w && h === S.h && d === S.dpr) return false;
      S.w = w; S.h = h; S.dpr = d;
      c.width = Math.max(1, Math.round(w * d)); c.height = Math.max(1, Math.round(h * d));
      onResize();
      return true;
    };
    if (window.ResizeObserver) new ResizeObserver(function () { S.measure(); }).observe(el);
    window.addEventListener('resize', function () { S.measure(); });
    return S;
  }
  function type(ctx, weight, size, track) {
    ctx.font = weight + ' ' + size + 'px ' + SANS;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (track || 0) + 'px';
  }

  function birdShadow(ctx) {             // generic bird seen from below, head towards -y
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.bezierCurveTo(16, -60, 18, -30, 22, -22);
    ctx.bezierCurveTo(90, -40, 170, -20, 230, 30);
    ctx.bezierCurveTo(150, 22, 80, 30, 24, 36);
    ctx.bezierCurveTo(20, 60, 34, 96, 40, 118);
    ctx.lineTo(0, 100); ctx.lineTo(-40, 118);
    ctx.bezierCurveTo(-34, 96, -20, 60, -24, 36);
    ctx.bezierCurveTo(-80, 30, -150, 22, -230, 30);
    ctx.bezierCurveTo(-170, -20, -90, -40, -22, -22);
    ctx.bezierCurveTo(-18, -30, -16, -60, 0, -70);
    ctx.closePath();
  }

  Art.flyDecides = function (el) {
    var raf = 0, running = false, t0 = 0, idleT = T_STILL, idleStill = true;
    var S = stage(el, function () { if (!running) draw(idleT, idleStill); });

    function node(ctx, x, y, r, color, on, label, below) {
      ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(color, 0.12 + 0.6 * on); ctx.fill();
      ctx.strokeStyle = rgba(color, 0.4 + 0.6 * on); ctx.lineWidth = 1.4; ctx.stroke();
      if (on > 0.5) { ctx.strokeStyle = rgba(color, 0.35 * on); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.stroke(); }
      type(ctx, 600, 18, 0.8); ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * on).toFixed(3) + ')';
      ctx.fillText(label, x + 1, y + (below ? r + 28 : -r - 13));
    }
    function link(ctx, t, x1, y1, x2, y2, color, on, off) {
      ctx.strokeStyle = rgba(color, 0.2 + 0.5 * on); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (on < 0.3) return;
      for (var i = 0; i < 2; i++) {
        var u = (t * 1.7 + off + i * 0.5) % 1;
        ctx.fillStyle = rgba(color, on); ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, 4, 0, TAU); ctx.fill();
      }
    }

    function draw(t, still) {
      if (S.w < 40 || S.h < 40 || !Art.kit) return;
      var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH);
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = BG; ctx.fillRect(0, 0, S.w, S.h);
      ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();

      var feeding = band(t, 0.9, 5.0, 0.4), loom = smooth((t - 3.9) / 1.8) * (1 - smooth((t - 7.2) / 0.8));
      var gf = t < 5.5 ? 0 : t < 5.65 ? (t - 5.5) / 0.15 : Math.max(0, 1 - (t - 5.65) / 1.6);
      var escaping = band(t, T_JUMP - 0.15, 8.9, 0.3);

      // ---- lit floor so the shadow has something to fall on
      var floor = ctx.createRadialGradient(560, 400, 20, 560, 400, 470);
      floor.addColorStop(0, 'rgba(150,170,190,0.24)'); floor.addColorStop(0.6, 'rgba(150,170,190,0.10)'); floor.addColorStop(1, 'rgba(150,170,190,0)');
      ctx.fillStyle = floor; ctx.fillRect(60, -80, 1000, 960);

      // ---- sugar droplet
      var sh = 1 + (still ? 0 : 0.03 * Math.sin(t * 9) * feeding);
      ctx.fillStyle = 'rgba(255,214,10,0.14)'; ctx.beginPath(); ctx.arc(DROP[0], DROP[1], 30 * sh, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e9bf12'; ctx.beginPath(); ctx.arc(DROP[0], DROP[1], 18 * sh, 0, TAU); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(DROP[0] - 6, DROP[1] - 7, 4.5, 2.8, -0.6, 0, TAU); ctx.fill();
      type(ctx, 600, 18, 2); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,214,10,0.9)'; ctx.fillText('SUGAR', DROP[0] + 1, DROP[1] + 58);

      // ---- the fly
      var tau = t - T_JUMP, gone = tau > 0.85;
      if (!gone) {
        var dist = tau > 0 ? 2600 * tau * tau : 0, turn = smooth(tau / 0.18);
        var rot = Math.PI / 2 + (-0.927 - Math.PI / 2) * turn;
        var crouch = tau > 0 ? 0 : smooth((t - 5.5) / 0.3);
        var prob = smooth((t - 0.9) / 0.5) * (1 - smooth((t - 4.9) / 0.4));
        if (!still) prob *= 0.82 + 0.18 * Math.sin(t * 9);
        ctx.save();
        ctx.translate(FLY[0] + Math.sin(rot) * dist, FLY[1] - Math.cos(rot) * dist);
        ctx.rotate(rot); ctx.scale(2 * (1 - 0.06 * crouch), 2 * (1 - 0.06 * crouch));
        Art.kit.drawFly(ctx, { wing: tau > -0.05 ? 1.25 : 0.16 + 0.5 * crouch, blur: tau > -0.05, prob: prob, crouch: crouch });
        ctx.restore();
      }

      // ---- the bird's shadow sweeps over
      if (t > 3.6 && t < 8.7) {
        var u = (t - 3.6) / 5.0, grow = 0.6 + 2.0 * smooth((t - 3.6) / 2.3);
        ctx.save();
        ctx.translate(1150 - 1450 * u, -150 + 1050 * u); ctx.rotate(-2.2); ctx.scale(grow, grow);
        birdShadow(ctx);
        ctx.fillStyle = 'rgba(0,0,0,' + (0.8 * band(t, 3.6, 8.7, 0.6)).toFixed(3) + ')'; ctx.fill();
        ctx.restore();
      }

      // ---- status under the scene
      ctx.textAlign = 'center';
      function status(txt, color, a) { if (a > 0) { type(ctx, 600, 46, 6); ctx.fillStyle = rgba(color, a); ctx.fillText(txt, 474, 626); } }
      status('FEEDING', GOLD, band(t, 1.1, 4.1, 0.35));
      status('SHADOW LOOMING', CYAN, band(t, 4.2, 5.75, 0.25));
      status('ESCAPE', RED, band(t, T_JUMP - 0.1, 8.9, 0.3));
      var ra = band(t, T_JUMP, 8.9, 0.4);
      if (ra > 0) { type(ctx, 400, 28, 0.5); ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * ra).toFixed(3) + ')'; ctx.fillText('reaction ≈ milliseconds', 472, 676); }

      // ---- inset: the mini circuit
      ctx.fillStyle = 'rgba(18,18,18,0.9)'; ctx.fillRect(776, 24, 480, 316);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(776.5, 24.5, 480, 316);
      type(ctx, 600, 18, 3); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('INSIDE THE BRAIN', 800, 60);
      link(ctx, t, 878, 150, 1178, 150, GOLD, feeding, 0);
      link(ctx, t, 878, 250, 1022, 250, CYAN, loom, 0.3);
      link(ctx, t, 1058, 250, 1178, 250, RED, Math.max(gf, escaping * 0.6), 0.6);
      node(ctx, 862, 150, 16, GOLD, feeding, 'SUGAR NEURON');
      node(ctx, 1194, 150, 16, GOLD, feeding, 'FEED');
      node(ctx, 862, 250, 16, CYAN, loom, 'LOOM DETECTOR', true);
      node(ctx, 1040, 250, 19, RED, gf, 'GIANT FIBER', true);
      node(ctx, 1194, 250, 16, RED, escaping, 'ESCAPE', true);

      ctx.restore();
      // ---- fade through black at the loop point
      var fade = still ? 0 : Math.max(1 - smooth(t / 0.6), smooth((t - 9.3) / 0.7));
      if (fade > 0) { ctx.fillStyle = 'rgba(18,18,18,' + fade.toFixed(3) + ')'; ctx.fillRect(0, 0, DW, DH); }
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      draw((Math.max(0, now - t0) / 1000) % LOOP, false);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      stop(); S.measure();
      if (reduced()) { draw(T_STILL, true); return; }
      running = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
    }
    S.measure();
    return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; idleStill = false; S.measure(); draw(t, false); } };
  };
})();
