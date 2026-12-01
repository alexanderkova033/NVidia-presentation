/* flyZoom — a powers-of-ten dive: whole fruit fly -> head -> glowing brain -> one neuron
 * -> one spike. Plays once (~9 s) and holds. Needs flySprite.js loaded first.
 * API: window.Art.flyZoom(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#121212', GREEN = '#c6f36b', GOLD = '#ffd60a', CYAN = '#6cc6ff', WHITE = '#ffffff';
  var SANS = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
  var DW = 1280, DH = 720, CX = 640, CY = 310, TAU = Math.PI * 2;
  var T_END = 9.0, T_STILL = 10.5, S_END = 420;
  var UM_PER_UNIT = 27.8;                 // the fly is ~3 mm long = 108 local units
  var NEURON = [4.5, -34];                // the neuron we dive into (fly-local units)

  function prng(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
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

  // ---- brain points in fly-local units (same anatomy as flyBrain.js, scaled into the head)
  function ell(x, y, cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b <= 1; }
  function inCentral(x, y) {
    if (ell(x, y, 0, -0.42, 0.06, 0.1)) return false;
    return ell(x, y, 0, -0.02, 0.37, 0.31) || ell(x, y, 0.2, -0.05, 0.27, 0.35) || ell(x, y, -0.2, -0.05, 0.27, 0.35) || ell(x, y, 0, 0.25, 0.18, 0.15);
  }
  var BS = 13, BRAIN = (function () {
    var r = prng(139255), pts = [], x, y;
    while (pts.length < 760) { x = (r() * 2 - 1) * 0.48; y = -0.41 + r() * 0.82; if (inCentral(x, y)) pts.push([x * BS, y * BS - 35, r()]); }
    var layers = [0.3, 0.44, 0.58, 0.72, 0.86, 0.98];
    for (var side = -1; side <= 1; side += 2) for (var i = 0; i < 380; i++) {
      var rho = layers[(r() * 6) | 0] + (r() - 0.5) * 0.03, th = (Math.floor(r() * 84) + 0.5) / 84 * TAU;
      pts.push([(side * 0.74 + 0.2 * rho * Math.cos(th)) * BS, 0.4 * rho * Math.sin(th) * BS - 35, r()]);
    }
    return pts;
  })();

  // ---- the neuron, in final-zoom screen pixels relative to the screen centre
  var SOMA = [-300, 20], SOMA_R = 30;
  var DEND = (function () {
    var r = prng(77), segs = [];
    function grow(x, y, ang, len, depth) {
      var bend = (r() - 0.5) * 0.5, x2 = x + Math.cos(ang + bend) * len, y2 = y + Math.sin(ang + bend) * len;
      segs.push([x, y, x2, y2, depth]);
      if (depth >= 4) return;
      var n = r() < 0.75 ? 2 : 1;
      for (var i = 0; i < n; i++) grow(x2, y2, ang + (i ? 0.55 : -0.45) + (r() - 0.5) * 0.3, len * (0.66 + r() * 0.12), depth + 1);
    }
    [2.1, 2.6, 3.14, 3.7, 4.2, 1.55, 4.75].forEach(function (a) {
      grow(SOMA[0] + Math.cos(a) * SOMA_R, SOMA[1] + Math.sin(a) * SOMA_R, a, 62, 1);
    });
    return segs;
  })();
  var AX = [[-270, 20], [-150, -42], [130, 70], [300, -10]];
  function axon(u) {
    var v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
    return [a * AX[0][0] + b * AX[1][0] + c * AX[2][0] + d * AX[3][0], a * AX[0][1] + b * AX[1][1] + c * AX[2][1] + d * AX[3][1]];
  }
  var BOUTONS = [[384, -92], [408, -38], [410, 22], [380, 78]];

  // camera keyframes: [t, scale, focusX, focusY]; scale is interpolated in log space
  var CAM = [[0, 3.0, 0, 5], [1.8, 3.2, 0, 5], [3.6, 17, 0, -35], [5.4, 20, 0, -35], [7.0, S_END, NEURON[0], NEURON[1]]];
  function camera(t) {
    if (t <= 0) return CAM[0].slice(1);
    for (var i = 1; i < CAM.length; i++) if (t < CAM[i][0]) {
      var a = CAM[i - 1], b = CAM[i], k = smooth((t - a[0]) / (b[0] - a[0]));
      var s = Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * k);
      // keep the focus glued to its target as scale grows: blend in proportion to the zoom done
      var z = a[1] === b[1] ? k : (s - a[1]) / (b[1] - a[1]);
      z = Math.pow(z, 0.35);
      return [s, a[2] + (b[2] - a[2]) * z, a[3] + (b[3] - a[3]) * z];
    }
    return CAM[CAM.length - 1].slice(1);
  }

  var CAPS = [
    { a: 0.4, b: 2.7, segs: [['1', GREEN], [' fruit fly', WHITE]] },
    { a: 3.0, b: 4.7, segs: [['1', GREEN], [' brain the size of a poppy seed', WHITE]] },
    { a: 4.9, b: 6.5, segs: [['139,255', GREEN], [' neurons', WHITE]] },
    { a: 7.5, b: 99, segs: [['1 spike', GOLD], [' = 1 decision signal', WHITE]] }
  ];

  Art.flyZoom = function (el) {
    var raf = 0, running = false, t0 = 0, idleT = T_STILL, idleStill = true;
    var S = stage(el, function () { if (!running) draw(idleT, idleStill); });

    function draw(t, still) {
      if (S.w < 40 || S.h < 40 || !Art.kit) return;
      var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH), i;
      var bx = S.dpr * k, ox = S.dpr * (S.w - DW * k) / 2, oy = S.dpr * (S.h - DH * k) / 2;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = BG; ctx.fillRect(0, 0, S.w, S.h);
      ctx.setTransform(bx, 0, 0, bx, ox, oy);
      if (still) t = T_STILL;

      var cam = camera(t), sc = cam[0], fx = cam[1], fy = cam[2];
      var flyA = 1 - smooth((t - 5.5) / 0.8);
      var headA = 1 - 0.86 * smooth((t - 2.5) / 1.2);
      var brainA = smooth((t - 2.7) / 1.0) * (1 - 0.72 * smooth((t - 6.0) / 1.0));
      var neuA = smooth((t - 5.9) / 0.9);

      // ---- the fly
      if (flyA > 0.01) {
        ctx.save();
        ctx.translate(CX, CY); ctx.scale(sc, sc); ctx.translate(-fx, -fy);
        ctx.globalAlpha = flyA;
        var tw = t < 2 ? 0.16 + 0.1 * Math.max(0, Math.sin(t * 22)) * (Math.sin(t * 2.3) > 0.7 ? 1 : 0) : 0.16;
        Art.kit.drawFly(ctx, { wing: tw, head: headA, eyes: 0.3 + 0.7 * headA, outline: 1 });
        ctx.restore();
      }

      // ---- the brain inside the head
      if (brainA > 0.01) {
        ctx.save(); ctx.translate(CX, CY); ctx.scale(sc, sc); ctx.translate(-fx, -fy);
        ctx.fillStyle = 'rgba(198,243,107,' + (0.07 * brainA * (1 - smooth((t - 5.5) / 0.7))).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(0, -35, 0.42 * BS, 0.36 * BS, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-0.74 * BS, -35, 0.2 * BS, 0.4 * BS, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0.74 * BS, -35, 0.2 * BS, 0.4 * BS, 0, 0, TAU); ctx.fill();
        ctx.restore();
        var rad = Math.min(3, 1.0 + sc * 0.03), tick = Math.floor(t * 6);
        for (i = 0; i < BRAIN.length; i++) {
          var p = BRAIN[i], px = CX + (p[0] - fx) * sc, py = CY + (p[1] - fy) * sc;
          if (px < -10 || px > DW + 10 || py < -10 || py > DH + 10) continue;
          var fire = !still && hash(i * 7.3 + tick) > 0.965;
          ctx.fillStyle = fire ? WHITE : p[2] < 0.1 ? 'rgba(230,255,210,' + (0.9 * brainA).toFixed(3) + ')' : 'rgba(198,243,107,' + ((0.45 + 0.4 * p[2]) * brainA).toFixed(3) + ')';
          ctx.globalAlpha = fire ? brainA : 1;
          ctx.beginPath(); ctx.arc(px, py, fire ? rad * 1.7 : rad, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // ---- one neuron
      if (neuA > 0.01) {
        var ns = sc / S_END;
        ctx.save();
        ctx.translate(CX + (NEURON[0] - fx) * sc, CY + (NEURON[1] - fy) * sc); ctx.scale(ns, ns);
        ctx.globalAlpha = neuA; ctx.lineCap = 'round';
        for (i = 0; i < DEND.length; i++) {
          var d = DEND[i];
          ctx.strokeStyle = 'rgba(198,243,107,' + (0.95 - d[4] * 0.14).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.8, 3.4 - d[4] * 0.6);
          ctx.beginPath(); ctx.moveTo(d[0], d[1]); ctx.lineTo(d[2], d[3]); ctx.stroke();
        }
        ctx.strokeStyle = GREEN; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(AX[0][0], AX[0][1]); ctx.bezierCurveTo(AX[1][0], AX[1][1], AX[2][0], AX[2][1], AX[3][0], AX[3][1]); ctx.stroke();
        var su = (t - 7.5) / 1.0, arrived = clamp((t - 8.5) / 0.4);
        ctx.lineWidth = 1.6;
        for (i = 0; i < BOUTONS.length; i++) {
          var b = BOUTONS[i];
          ctx.strokeStyle = GREEN;
          ctx.beginPath(); ctx.moveTo(AX[3][0], AX[3][1]); ctx.quadraticCurveTo((AX[3][0] + b[0]) / 2 + 12, AX[3][1] + (b[1] - AX[3][1]) * 0.3, b[0], b[1]); ctx.stroke();
          ctx.fillStyle = arrived > 0 ? GOLD : BG; ctx.strokeStyle = arrived > 0 ? GOLD : GREEN;
          ctx.beginPath(); ctx.arc(b[0], b[1], 6.5, 0, TAU); ctx.fill(); ctx.stroke();
          if (arrived > 0 && !still && t < 9.6) {
            var q = clamp((t - 8.5) / 1.1);
            ctx.strokeStyle = 'rgba(255,214,10,' + (0.8 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(b[0], b[1], 6.5 + q * 26, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.6;
          }
        }
        // soma
        ctx.fillStyle = '#232b17'; ctx.strokeStyle = GREEN; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(SOMA[0], SOMA[1], SOMA_R, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(198,243,107,0.35)'; ctx.beginPath(); ctx.arc(SOMA[0] - 4, SOMA[1] - 3, 11, 0, TAU); ctx.fill();
        // the spike
        if (su > 0 && su < 1) {
          for (i = 0; i < 14; i++) {
            var uu = su - i * 0.012;
            if (uu < 0) break;
            var sp = axon(uu);
            ctx.fillStyle = 'rgba(255,255,255,' + (1 - i / 14).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(sp[0], sp[1], 7 - i * 0.35, 0, TAU); ctx.fill();
          }
          var head = axon(su);
          ctx.strokeStyle = 'rgba(255,214,10,0.8)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(head[0], head[1], 13, 0, TAU); ctx.stroke();
        }
        // quiet annotations
        var la = smooth((t - 7.0) / 0.6);
        if (la > 0) {
          ctx.globalAlpha = neuA * la * 0.75; ctx.fillStyle = WHITE; ctx.textAlign = 'center'; type(ctx, 600, 20, 3);
          ctx.fillText('DENDRITES', -455, -168); ctx.fillText('CELL BODY', SOMA[0], SOMA[1] + 72); ctx.fillText('AXON', 0, -30);
        }
        ctx.restore();
      }

      // ---- scale bar
      var um = 150 / sc * UM_PER_UNIT;
      var label = um >= 1000 ? (um / 1000).toFixed(1) + ' mm' : um >= 100 ? Math.round(um / 10) * 10 + ' µm' : Math.round(um) + ' µm';
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(48, 70); ctx.lineTo(48, 78); ctx.lineTo(198, 78); ctx.lineTo(198, 70); ctx.stroke();
      ctx.textAlign = 'left'; type(ctx, 600, 24, 1); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillText(label, 48, 58);

      // ---- captions
      for (i = 0; i < CAPS.length; i++) {
        var c = CAPS[i], ca = still ? (i === CAPS.length - 1 ? 1 : 0) : Math.min(clamp((t - c.a) / 0.45), clamp((c.b - t) / 0.35));
        if (ca <= 0) continue;
        type(ctx, 400, 54, 0);
        var full = '', w = 0, j;
        for (j = 0; j < c.segs.length; j++) full += c.segs[j][0];
        w = ctx.measureText(full).width;
        var x = 640 - w / 2;
        ctx.globalAlpha = ca; ctx.textAlign = 'left';
        for (j = 0; j < c.segs.length; j++) { ctx.fillStyle = c.segs[j][1]; ctx.fillText(c.segs[j][0], x, 676); x += ctx.measureText(c.segs[j][0]).width; }
        ctx.globalAlpha = 1;
      }
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    function frame(now) {
      if (!running) return;
      var t = Math.max(0, now - t0) / 1000;
      if (t > T_END + 1.2) { running = false; raf = 0; draw(T_STILL, true); return; }
      raf = requestAnimationFrame(frame);
      draw(t, false);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      stop(); S.measure();
      idleT = T_STILL; idleStill = true;
      if (reduced()) { draw(T_STILL, true); return; }
      running = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
    }
    S.measure();
    return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; idleStill = false; S.measure(); draw(t, false); } };
  };
})();
