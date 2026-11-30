/* stockStory — a stylised share-price line that draws itself once (~10 s).
 * Shape is illustrative, not exact prices; November 2026 is stretched on the x axis.
 * API: window.Art.stockStory(el, { calm: false }) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});

  var BG = '#07080a', GREEN = '#76ff03', RED = '#ff2d55', GOLD = '#ffd60a', WHITE = '#ffffff';
  var FONT = '"Anton","Bebas Neue",Impact,Haettenschweiler,"Arial Narrow Bold","Arial Black",sans-serif';

  // [x, price] — x is screen progress (0..0.97), not linear time.
  var PTS = [
    [0.00, 138], [0.05, 150], [0.10, 146], [0.16, 168], [0.21, 178], [0.26, 196], [0.30, 207],
    [0.34, 196], [0.38, 184], [0.42, 176], [0.46, 190], [0.50, 204], [0.54, 214], [0.58, 230], [0.62, 243],
    [0.65, 232], [0.68, 224], [0.70, 216], [0.715, 203], [0.725, 197],
    [0.76, 128], [0.78, 133], [0.80, 130], [0.835, 170],
    [0.87, 163], [0.91, 158], [0.94, 154], [0.97, 151]
  ];
  var XMAX = 0.97, PMIN = 100, PMAX = 260, M = 720;
  var X_FIRST = 0.30, X_PEAK = 0.62, X_CRASH0 = 0.725, X_CRASH1 = 0.76, X_TROUGH = 0.80, X_SPIKE = 0.835;
  var X_NOV = 0.69;
  // [time s, x reached]
  var KEYS = [[0, 0], [2.4, 0.30], [2.8, 0.31], [4.6, 0.62], [5.1, 0.63], [5.9, 0.722], [6.2, 0.725],
              [6.55, 0.76], [7.4, 0.80], [7.8, 0.835], [8.2, 0.845], [9.6, 0.97]];
  var CRASH_KEY = 7;                 // index of the key the crash segment ends on
  var T1 = 2.4, T2 = 4.6, T3 = 6.3, T_LOW = 6.55, T4 = 7.8, T5 = 9.6, T_STILL = 12;

  function prng(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeOutBack(k) { var c = 1.70158; k -= 1; return 1 + (c + 1) * k * k * k + c * k * k; }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function stage(el, onResize) {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none';
    if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(c);
    var S = { canvas: c, ctx: c.getContext('2d'), w: 0, h: 0, dpr: 1 };
    S.measure = function () {
      var w = el.clientWidth || 1, h = el.clientHeight || 1;
      var d = Math.min(window.devicePixelRatio || 1, 2);
      if (w === S.w && h === S.h && d === S.dpr) return false;
      S.w = w; S.h = h; S.dpr = d;
      c.width = Math.max(1, Math.round(w * d));
      c.height = Math.max(1, Math.round(h * d));
      onResize();
      return true;
    };
    if (window.ResizeObserver) new ResizeObserver(function () { S.measure(); }).observe(el);
    window.addEventListener('resize', function () { S.measure(); });
    return S;
  }

  function buildSeries() {
    var rnd = prng(20261130), lat = [], i;
    for (i = 0; i < 512; i++) lat.push(rnd() * 2 - 1);
    function vn(x) {
      var k = Math.floor(x), f = x - k;
      f = f * f * (3 - 2 * f);
      return lat[k % 512] * (1 - f) + lat[(k + 1) % 512] * f;
    }
    var beats = [X_FIRST, X_PEAK, X_CRASH0, X_CRASH1, X_TROUGH, X_SPIKE, XMAX];
    var price = new Float32Array(M);
    for (var j = 0; j < M; j++) {
      var x = j / (M - 1) * XMAX, s = 0;
      while (s < PTS.length - 2 && PTS[s + 1][0] < x) s++;
      var a = PTS[s], b = PTS[s + 1];
      var base = a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]));
      var n = vn(x * 60) * 0.6 + vn(x * 150 + 50) * 0.3 + vn(x * 400 + 120) * 0.15;
      var env = Math.min(1, x / 0.03);
      for (i = 0; i < beats.length; i++) env = Math.min(env, Math.abs(x - beats[i]) / 0.03);
      if (x > X_CRASH0 && x < X_CRASH1) env *= 0.12;
      price[j] = base + n * 5 * env;
    }
    return price;
  }

  function progressAt(t) {
    if (t <= 0) return 0;
    for (var i = 1; i < KEYS.length; i++) {
      if (t < KEYS[i][0]) {
        var a = KEYS[i - 1], b = KEYS[i], k = (t - a[0]) / (b[0] - a[0]);
        k = i === CRASH_KEY ? k * k : k * k * (3 - 2 * k);
        return a[1] + (b[1] - a[1]) * k;
      }
    }
    return XMAX;
  }

  Art.stockStory = function (el, opts) {
    // calm: the projector look - no glitch, lighter shake and flash, less glow, larger small type
    var calm = !!(opts && opts.calm), TXT = calm ? 1.3 : 1, BIG = calm ? 1.12 : 1;
    var price = buildSeries();
    var sx = new Float32Array(M), sy = new Float32Array(M);
    var G = null, U = 1, raf = 0, running = false, t0 = 0, idleT = T_STILL, idleStill = true;
    var shards = (function () {
      var rnd = prng(1112), out = [];
      for (var i = 0; i < 46; i++) out.push({ r: rnd(), vx: rnd() - 0.5, vy: rnd(), rot: rnd() * 6, sz: 0.5 + rnd() });
      return out;
    })();
    var S = stage(el, function () { layout(); if (!running) draw(idleT, idleStill); });

    function X(x) { return G.l + x * (G.r - G.l); }
    function Y(p) { return G.b - (p - PMIN) / (PMAX - PMIN) * (G.b - G.t); }
    function I(x) { return x / XMAX * (M - 1); }
    function px(f) { var i = Math.min(M - 2, Math.floor(f)); return sx[i] + (sx[i + 1] - sx[i]) * (f - i); }
    function py(f) { var i = Math.min(M - 2, Math.floor(f)); return sy[i] + (sy[i + 1] - sy[i]) * (f - i); }

    function layout() {
      var w = S.w, h = S.h, ctx = S.ctx;
      U = Math.min(h, w * 9 / 16);
      G = { l: w * 0.04, r: w * 0.96, t: h * 0.20, b: h * 0.88 };
      for (var j = 0; j < M; j++) { sx[j] = X(j / (M - 1) * XMAX); sy[j] = Y(price[j]); }
      G.fillG = ctx.createLinearGradient(0, G.t, 0, G.b);
      G.fillG.addColorStop(0, 'rgba(118,255,3,0.30)'); G.fillG.addColorStop(1, 'rgba(118,255,3,0)');
      G.fillR = ctx.createLinearGradient(0, G.t, 0, G.b);
      G.fillR.addColorStop(0, 'rgba(255,45,85,0.42)'); G.fillR.addColorStop(1, 'rgba(255,45,85,0.04)');
      G.vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
      G.vig.addColorStop(0, 'rgba(255,45,85,0)'); G.vig.addColorStop(1, 'rgba(255,45,85,0.4)');
    }

    function trace(ctx, a, b) {
      ctx.moveTo(px(a), py(a));
      for (var i = Math.ceil(a); i <= Math.floor(b); i++) ctx.lineTo(sx[i], sy[i]);
      ctx.lineTo(px(b), py(b));
    }

    // segs: [[text, color], ...]; align 'left' | 'center' | 'right'. Returns final font size.
    function rich(ctx, segs, x, y, size, align, maxW) {
      var full = '', i;
      for (i = 0; i < segs.length; i++) full += segs[i][0];
      ctx.font = size + 'px ' + FONT;
      var tw = ctx.measureText(full).width;
      if (maxW && tw > maxW) { size = size * maxW / tw; ctx.font = size + 'px ' + FONT; tw = maxW; }
      var cx = align === 'right' ? x - tw : align === 'center' ? x - tw / 2 : x;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = BG;
      ctx.strokeText(full, cx, y);
      for (i = 0; i < segs.length; i++) {
        ctx.fillStyle = segs[i][1];
        ctx.fillText(segs[i][0], cx, y);
        cx += ctx.measureText(segs[i][0]).width;
      }
      return size;
    }

    function draw(t, still) {
      if (!G || S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, w = S.w, h = S.h, dpr = S.dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);

      var prog = progressAt(t), fi = I(prog);
      var tipX = px(fi), tipY = py(fi);
      var i0 = Math.min(M - 2, Math.floor(fi));
      var tipP = price[i0] + (price[i0 + 1] - price[i0]) * (fi - i0);
      var inRed = prog > X_CRASH0 + 0.001 && prog < X_TROUGH + 0.004;

      ctx.save();
      if (!still && t > 6.2 && t < 7.2) {
        var amp = U * (calm ? 0.008 : 0.024) * Math.pow(1 - (t - 6.2), 2);
        ctx.translate((Math.random() * 2 - 1) * amp, (Math.random() * 2 - 1) * amp);
      }

      // ---- grid + November band
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      for (var gp = 120; gp <= 240; gp += 40) { ctx.moveTo(G.l, Y(gp)); ctx.lineTo(G.r, Y(gp)); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.moveTo(G.l, G.b); ctx.lineTo(G.r, G.b); ctx.stroke();
      var band = clamp((prog - X_NOV) / 0.03);
      if (band > 0) {
        ctx.globalAlpha = band;
        ctx.fillStyle = 'rgba(255,45,85,0.06)';
        ctx.fillRect(X(X_NOV), G.t * 0.6, G.r - X(X_NOV), G.b - G.t * 0.6);
        ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(255,45,85,0.5)';
        ctx.beginPath(); ctx.moveTo(X(X_NOV), G.t * 0.6); ctx.lineTo(X(X_NOV), G.b); ctx.stroke();
        ctx.setLineDash([]);
        rich(ctx, [['NOVEMBER 2026 · ZOOMED IN', 'rgba(255,45,85,0.9)']],
             (X(X_NOV) + G.r) / 2, G.b + U * 0.04, U * 0.03 * TXT, 'center', G.r - X(X_NOV));
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 0.45;
      rich(ctx, [['2025', WHITE]], X(0.13), G.b + U * 0.04, U * 0.03 * TXT, 'center');
      if (prog > 0.45) rich(ctx, [['2026', WHITE]], X(0.47), G.b + U * 0.04, U * 0.03 * TXT, 'center');
      ctx.globalAlpha = 1;

      // ---- the line (green / red crash / green)
      var segs = [[0, I(X_CRASH0), GREEN, G.fillG], [I(X_CRASH0), I(X_TROUGH), RED, G.fillR], [I(X_TROUGH), M - 1, GREEN, G.fillG]];
      var s, a, b;
      for (s = 0; s < segs.length; s++) {
        a = segs[s][0]; b = Math.min(segs[s][1], fi);
        if (b <= a) continue;
        ctx.beginPath(); trace(ctx, a, b);
        ctx.lineTo(px(b), G.b); ctx.lineTo(px(a), G.b); ctx.closePath();
        ctx.fillStyle = segs[s][3]; ctx.fill();
      }
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (s = 0; s < segs.length; s++) {
        a = segs[s][0]; b = Math.min(segs[s][1], fi);
        if (b <= a) continue;
        ctx.strokeStyle = segs[s][2];
        if (!calm) {
          ctx.globalAlpha = 0.16; ctx.lineWidth = U * 0.026;
          ctx.beginPath(); trace(ctx, a, b); ctx.stroke();
        }
        ctx.globalAlpha = calm ? 0.16 : 0.3; ctx.lineWidth = U * (calm ? 0.011 : 0.014);
        ctx.beginPath(); trace(ctx, a, b); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = Math.max(2, U * 0.0065);
        ctx.beginPath(); trace(ctx, a, b); ctx.stroke();
      }

      // ---- beats
      function slam(tt) {
        if (still) return { a: 1, s: 1 };
        var k = (t - tt) / 0.28;
        if (k <= 0) return null;
        return { a: Math.min(1, k * 2.5), s: 1 + (1 - easeOutBack(Math.min(1, k))) * 0.9 };
      }
      function marker(x, y, color) {
        ctx.fillStyle = BG; ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, U * 0.005);
        ctx.beginPath(); ctx.arc(x, y, U * 0.011, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      function leader(x1, y1, x2, y2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(1, U * 0.002);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      var m, bx, by, sz, yy;

      // 1 — first $5 trillion company
      m = slam(T1);
      if (m) {
        bx = X(X_FIRST); by = py(I(X_FIRST));
        ctx.globalAlpha = m.a;
        leader(bx, by - U * 0.014, bx, by - U * 0.034);
        marker(bx, by, GREEN);
        ctx.save();
        var maxW1 = Math.min(bx - G.l, X(0.52) - bx) * 2;
        ctx.translate(bx, by - U * 0.07); ctx.scale(m.s, m.s);
        sz = rich(ctx, [['FIRST ', WHITE], ['$5 TRILLION', GOLD], [' COMPANY', WHITE]], 0, 0, U * 0.064 * BIG, 'center', maxW1);
        ctx.globalAlpha = m.a * 0.75;
        rich(ctx, [['OCT 2025', WHITE]], 0, -sz * 0.5 - U * 0.024 * TXT, U * 0.032 * TXT, 'center');
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // 2 — peak
      m = slam(T2);
      if (m) {
        bx = X(X_PEAK); by = py(I(X_PEAK));
        ctx.globalAlpha = m.a;
        leader(bx, by - U * 0.014, bx, by - U * 0.03);
        marker(bx, by, GREEN);
        ctx.save();
        ctx.translate(bx, by - U * 0.075); ctx.scale(m.s, m.s);
        sz = rich(ctx, [['PEAK ', WHITE], ['~$243', GREEN]], 0, 0, U * 0.082 * BIG, 'center', (G.r - G.l) * 0.29);
        ctx.globalAlpha = m.a * 0.75;
        rich(ctx, [['OCT 2026', WHITE]], 0, -sz * 0.5 - U * 0.022 * TXT, U * 0.032 * TXT, 'center');
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // 3 — CEO resigns
      m = slam(T3);
      if (m) {
        bx = X(0.728); yy = Y(143);
        ctx.save();
        ctx.globalAlpha = m.a;
        var jit = still ? 0 : U * 0.006 * clamp(1 - (t - T3) / 0.7);
        ctx.translate(bx + (Math.random() * 2 - 1) * jit, yy + (Math.random() * 2 - 1) * jit);
        ctx.scale(m.s, m.s);
        rich(ctx, [['NOV 12: ', WHITE], ['CEO RESIGNS', RED]], 0, 0, U * 0.098 * BIG, 'right', bx - G.l - U * 0.01);
        ctx.restore();
      }
      if (still || t >= T_LOW) marker(X(X_CRASH1), py(I(X_CRASH1)), RED);
      // 4 — reinstated
      m = slam(T4);
      if (m) {
        bx = X(X_SPIKE); by = py(I(X_SPIKE));
        if (!still && t - T4 < 0.7) {
          var q = (t - T4) / 0.7;
          ctx.strokeStyle = 'rgba(118,255,3,' + (1 - q).toFixed(3) + ')';
          ctx.lineWidth = 1 + U * 0.008 * (1 - q);
          ctx.beginPath(); ctx.arc(bx, by, U * (0.02 + q * 0.2), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = m.a;
        marker(bx, by, GREEN);
        ctx.save();
        var maxW4 = G.r - X(0.755);
        ctx.font = U * 0.085 + 'px ' + FONT;
        sz = Math.min(U * 0.085, U * 0.085 * maxW4 / ctx.measureText('REINSTATED').width);
        yy = by - U * 0.032 - sz / 2;
        leader(bx, by - U * 0.014, bx, yy + sz * 0.45);
        ctx.translate(G.r, yy); ctx.scale(m.s, m.s);
        rich(ctx, [['REINSTATED', GREEN]], 0, 0, sz, 'right', maxW4);
        ctx.globalAlpha = m.a * 0.85;
        rich(ctx, [['NOV 23', WHITE]], 0, -sz * 0.5 - U * 0.022 * TXT, U * 0.036 * TXT, 'right');
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // 5 — today
      m = slam(T5);
      if (m) {
        by = sy[M - 1];
        ctx.save();
        ctx.globalAlpha = m.a * 0.85;
        rich(ctx, [['TODAY', WHITE]], G.r, by + U * 0.05 * TXT, U * 0.036 * TXT, 'right');
        ctx.globalAlpha = m.a;
        ctx.translate(G.r, by + U * (0.125 + (TXT - 1) * 0.06)); ctx.scale(m.s, m.s);
        rich(ctx, [['~$151', GOLD]], 0, 0, U * 0.1, 'right', G.r - X(0.865));
        ctx.restore();
      }

      // ---- crash shards
      if (!still && t > 6.25 && t < 7.8) {
        var ia = I(X_CRASH0), ib = I(X_CRASH1);
        ctx.fillStyle = RED;
        for (var n = 0; n < shards.length; n++) {
          var sh = shards[n], tau = t - (6.25 + sh.r * 0.3);
          if (tau <= 0 || tau > 1.2) continue;
          var f = ia + (ib - ia) * sh.r;
          ctx.save();
          ctx.globalAlpha = 1 - tau / 1.2;
          ctx.translate(px(f) + sh.vx * U * 0.5 * tau, py(f) - sh.vy * U * 0.22 * tau + U * 0.8 * tau * tau);
          ctx.rotate(sh.rot + tau * 7);
          ctx.fillRect(-U * 0.007 * sh.sz, -U * 0.002, U * 0.014 * sh.sz, U * 0.004 * sh.sz + 1);
          ctx.restore();
        }
      }

      // ---- tip
      var tipC = inRed ? RED : GREEN;
      var pulse = still ? 1 : 1 + 0.35 * Math.sin(t * 5);
      ctx.globalAlpha = 0.3; ctx.fillStyle = tipC;
      ctx.beginPath(); ctx.arc(tipX, tipY, U * 0.026 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = WHITE;
      ctx.beginPath(); ctx.arc(tipX, tipY, U * 0.0095, 0, Math.PI * 2); ctx.fill();

      // ---- ticker
      ctx.globalAlpha = 0.6;
      rich(ctx, [['NVDA · SHARE PRICE (STYLISED)', WHITE]], G.l, h * 0.055, U * 0.03 * TXT, 'left', (G.r - G.l) * 0.4);
      ctx.globalAlpha = 1;
      rich(ctx, [['$' + Math.round(tipP), tipC]], G.l, h * 0.055 + U * 0.085, U * 0.115, 'left');
      ctx.restore();

      if (still) return;
      // ---- full-screen crash / recovery effects
      if (t > T3 && t < 7.8) {
        ctx.globalAlpha = clamp((t - T3) / 0.15) * clamp((7.8 - t) / 0.4) * (calm ? 0.5 : 1);
        ctx.fillStyle = G.vig; ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      if (t > T3 && t < T3 + 0.6) {
        ctx.fillStyle = 'rgba(255,45,85,' + ((calm ? 0.1 : 0.26) * (1 - (t - T3) / 0.6)).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
      }
      if (t > T4 && t < T4 + 0.4) {
        ctx.fillStyle = 'rgba(118,255,3,' + (0.2 * (1 - (t - T4) / 0.4)).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
      }
      if (!calm && t > 6.25 && t < 6.95) {      // glitch: displaced horizontal slices
        var W = S.canvas.width, H = S.canvas.height, power = 1 - (t - 6.25) / 0.7;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        for (var gl = 0; gl < 6; gl++) {
          var gy = Math.floor(Math.random() * H), gh = Math.floor(4 + Math.random() * H * 0.07);
          ctx.drawImage(S.canvas, 0, gy, W, gh, (Math.random() - 0.5) * W * 0.07 * power, gy, W, gh);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      draw(Math.max(0, now - t0) / 1000, false);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function start() {
      stop();
      S.measure();
      if (reduced()) { draw(T_STILL, true); return; }
      running = true;
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    }

    S.measure();
    return {
      start: start,
      stop: stop,
      renderAt: function (t) { stop(); idleT = t; idleStill = false; S.measure(); draw(t, false); }
    };
  };
})();
