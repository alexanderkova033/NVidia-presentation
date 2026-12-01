/* actDivider — four quiet 4 s seamless loops to sit behind big act titles.
 * The centre is kept dark and calm for text; motion lives at the edges.
 *   I  gold, rising particles      II  green, GPU-core grid shimmer
 *   III red, scanlines and glitch  IV  cyan/green, neurons firing
 * A small fly mascot buzzes one lap and lands at y = 30% (needs flySprite.js; mascot: false hides it).
 * API: window.Art.actDivider(el, { act: 'I' | 'II' | 'III' | 'IV', mascot: true }) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#121212';
  var DW = 1280, DH = 720, LOOP = 4, FPS = 12.5;

  function prng(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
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
  function begin(S) {                    // full bleed: the 1280x720 design space covers the element
    var ctx = S.ctx, k = Math.max(S.w / DW, S.h / DH);
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = BG; ctx.fillRect(0, 0, S.w, S.h);
    ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
  }
  // 0 in the calm centre, 1 at the edges
  function calm(x, y) {
    var a = (x - 640) / 520, b = (y - 360) / 250;
    return clamp((a * a + b * b - 0.45) / 0.6);
  }
  var TAU = Math.PI * 2;

  // ---------- I: gold, rising particles
  var P1 = (function () {
    var r = prng(11), out = [];
    while (out.length < 120) {
      var p = { x: r() * DW, y: r() * DH, off: r(), rise: 50 + r() * 110, rad: 0.9 + r() * 1.4, streak: r() < 0.3 ? 10 + r() * 26 : 0 };
      p.c = calm(p.x, p.y - p.rise / 2);
      if (p.c > 0.15) out.push(p);
    }
    return out;
  })();
  function drawI(ctx, t) {
    ctx.lineWidth = 1;
    for (var k = 0; k < 4; k++) {                 // hairline horizon arcs
      ctx.strokeStyle = 'rgba(255,214,10,' + (0.16 - k * 0.03).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(640, 1780 - k * 26, 1160, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    }
    for (var i = 0; i < P1.length; i++) {
      var p = P1[i], ph = (t / LOOP + p.off) % 1, a = Math.sin(Math.PI * ph) * p.c, y = p.y - p.rise * ph;
      if (a < 0.04) continue;
      if (p.streak) {
        ctx.strokeStyle = 'rgba(255,214,10,' + (a * 0.3).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x, y + p.streak); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,214,10,' + (a * 0.85).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, y, p.rad, 0, TAU); ctx.fill();
    }
  }

  // ---------- II: green, GPU-core grid shimmer
  var CELL = 32, G2 = (function () {
    var r = prng(22), out = [];
    for (var y = 8; y < DH; y += CELL) for (var x = 0; x < DW; x += CELL) {
      var c = calm(x + CELL / 2, y + CELL / 2);
      if (c > 0.05) out.push({ x: x, y: y, c: c, ph: r(), k: r() < 0.7 ? 1 : 2, core: r() < 0.14 });
    }
    return out;
  })();
  function drawII(ctx, t) {
    var i, g;
    ctx.lineWidth = 1;
    for (i = 0; i < G2.length; i++) {
      g = G2[i];
      ctx.strokeStyle = 'rgba(118,255,3,' + (0.05 + 0.09 * g.c).toFixed(3) + ')';
      ctx.strokeRect(g.x + 4.5, g.y + 4.5, CELL - 9, CELL - 9);
    }
    for (i = 0; i < G2.length; i++) {
      g = G2[i];
      var sweep = 0.5 + 0.5 * Math.sin(TAU * (t / LOOP - (g.x + g.y) / 900));
      var tw = 0.5 + 0.5 * Math.sin(TAU * (g.k * t / LOOP + g.ph));
      var lvl = Math.round(g.c * sweep * sweep * (0.35 + 0.65 * tw) * 5) / 5;      // 6 flat steps
      if (lvl <= 0) continue;
      ctx.fillStyle = 'rgba(118,255,3,' + (lvl * (g.core ? 0.62 : 0.3)).toFixed(3) + ')';
      var inset = g.core ? 8 : 11;
      ctx.fillRect(g.x + inset, g.y + inset, CELL - inset * 2, CELL - inset * 2);
    }
  }

  // ---------- III: red, scanlines + glitch
  var GL3 = (function () {
    var r = prng(33), out = [];
    while (out.length < 20) {
      var e = { f: Math.floor(r() * LOOP * FPS), len: 2 + Math.floor(r() * 2), x: r() * DW, y: r() * DH, w: 80 + r() * 380, h: 3 + r() * 16, s: r() };
      if (calm(e.x + e.w / 2, e.y) > 0.6) out.push(e);
    }
    return out;
  })();
  function drawIII(ctx, t) {
    var total = Math.round(LOOP * FPS), f = Math.floor(t * FPS + 1e-6) % total, i;
    ctx.fillStyle = 'rgba(255,45,85,0.07)';
    for (var y = 0; y < DH; y += 6) ctx.fillRect(0, y, DW, 1);
    var by = (t / LOOP) * (DH + 160) - 80;                                   // one slow scan band per loop
    var grad = ctx.createLinearGradient(0, by - 50, 0, by + 50);
    grad.addColorStop(0, 'rgba(255,45,85,0)'); grad.addColorStop(0.5, 'rgba(255,45,85,0.13)'); grad.addColorStop(1, 'rgba(255,45,85,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, by - 50, DW, 100);
    var r = prng(900 + f);                                                   // static: reseeded per frame, periodic
    for (i = 0; i < 150; i++) {
      var sx = r() * DW, sy = Math.floor(r() * DH / 6) * 6, sw = 2 + r() * 16, c = calm(sx, sy);
      if (c < 0.5) continue;
      ctx.fillStyle = 'rgba(255,45,85,' + (0.18 + 0.3 * r()).toFixed(3) + ')';
      ctx.fillRect(sx, sy, sw, 1);
    }
    for (i = 0; i < GL3.length; i++) {                                       // glitch bars
      var e = GL3[i], age = (f - e.f + total) % total;
      if (age >= e.len) continue;
      var shift = (age % 2 ? -1 : 1) * (10 + e.s * 30);
      ctx.fillStyle = 'rgba(255,45,85,0.42)'; ctx.fillRect(e.x + shift, e.y, e.w, e.h);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(e.x + shift * 0.4, e.y + e.h, e.w * 0.6, 1);
    }
    var hole = ctx.createRadialGradient(640, 360, 120, 640, 360, 560);       // keep the centre dark
    hole.addColorStop(0, 'rgba(18,18,18,0.96)'); hole.addColorStop(1, 'rgba(18,18,18,0)');
    ctx.save(); ctx.translate(640, 360); ctx.scale(1, 0.6); ctx.translate(-640, -360);
    ctx.fillStyle = hole; ctx.fillRect(-200, -400, DW + 400, DH + 800); ctx.restore();
  }

  // ---------- IV: cyan/green, neurons firing
  var NET4 = (function () {
    var r = prng(44), nodes = [], edges = [], i, j;
    while (nodes.length < 78) {
      var n = { x: 20 + r() * (DW - 40), y: 20 + r() * (DH - 40) };
      n.c = calm(n.x, n.y);
      if (n.c > 0.5) nodes.push(n);
    }
    for (i = 0; i < nodes.length; i++) {
      var order = [];
      for (j = 0; j < nodes.length; j++) if (j !== i) order.push([Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y), j]);
      order.sort(function (a, b) { return a[0] - b[0]; });
      for (j = 0; j < 2; j++) if (order[j][0] < 260) edges.push({ a: i, b: order[j][1], off: r(), on: r() < 0.6 });
    }
    return { nodes: nodes, edges: edges };
  })();
  function drawIV(ctx, t) {
    var N = NET4.nodes, E = NET4.edges, i, e, a, b, flash = new Float32Array(N.length);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(24,224,255,0.2)';
    ctx.beginPath();
    for (i = 0; i < E.length; i++) { a = N[E[i].a]; b = N[E[i].b]; ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
    for (i = 0; i < E.length; i++) {
      e = E[i];
      if (!e.on) continue;
      var u = (t / LOOP + e.off) % 1;
      a = N[e.a]; b = N[e.b];
      if (u < 0.3) {
        var k = u / 0.3, px = a.x + (b.x - a.x) * k, py = a.y + (b.y - a.y) * k, k0 = Math.max(0, k - 0.25);
        ctx.strokeStyle = 'rgba(118,255,3,0.55)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(a.x + (b.x - a.x) * k0, a.y + (b.y - a.y) * k0); ctx.lineTo(px, py); ctx.stroke();
        ctx.fillStyle = '#76ff03'; ctx.beginPath(); ctx.arc(px, py, 2.2, 0, TAU); ctx.fill();
      } else if (u < 0.55) flash[e.b] = Math.max(flash[e.b], 1 - (u - 0.3) / 0.25);
    }
    for (i = 0; i < N.length; i++) {
      var n = N[i], fl = flash[i];
      if (fl > 0) {
        ctx.strokeStyle = 'rgba(24,224,255,' + (fl * 0.8).toFixed(3) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(n.x, n.y, 4 + (1 - fl) * 12, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = fl > 0.4 ? '#ffffff' : 'rgba(24,224,255,' + (0.45 + 0.4 * n.c).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(n.x, n.y, fl > 0.4 ? 3 : 2.3, 0, TAU); ctx.fill();
    }
  }

  // ---------- mascot: the fly buzzes one lap and lands just above the title band
  var LAND = [640, 214];
  function lap(u) {
    return [LAND[0] + 330 * Math.sin(TAU * u) + 70 * Math.sin(3 * TAU * u),
            LAND[1] - 62 * (1 - Math.cos(TAU * u)) - 13 * (1 - Math.cos(2 * TAU * u))];
  }
  function mascot(ctx, t) {
    if (!Art.kit) return;
    var x = LAND[0], y = LAND[1], rot = 0, flying = t >= 1.5 && t < 3.6, wing = 0.16;
    if (flying) {
      var u = (t - 1.5) / 2.1; u = u * u * (3 - 2 * u);
      var p = lap(u), q = lap(u + 0.004), edge = Math.min(u, 1 - u) / 0.1;
      x = p[0]; y = p[1];
      rot = Math.atan2(q[0] - p[0], -(q[1] - p[1]));
      if (rot > Math.PI * 0.75 && u < 0.5) rot -= TAU;
      if (edge < 1) rot *= edge * edge * (3 - 2 * edge);
    } else if ((t > 0.45 && t < 0.75) || (t > 3.72 && t < 3.95)) {
      wing = 0.16 + 0.3 * Math.max(0, Math.sin(t * 44));       // twitch while landed
    }
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(0.78, 0.78);
    Art.kit.drawFly(ctx, { wing: flying ? 1.25 : wing, blur: flying });
    ctx.restore();
  }

  var DRAW = { I: drawI, II: drawII, III: drawIII, IV: drawIV };

  Art.actDivider = function (el, opts) {
    var fn = DRAW[(opts && opts.act) || 'I'] || drawI, withMascot = !(opts && opts.mascot === false);
    var raf = 0, running = false, t0 = 0, idleT = 1.5;
    var S = stage(el, function () { if (!running) draw(idleT); });
    function draw(t) {
      if (S.w < 40 || S.h < 40) return;
      begin(S);
      t = ((t % LOOP) + LOOP) % LOOP;
      fn(S.ctx, t);
      S.ctx.globalAlpha = 1;
      if (withMascot) mascot(S.ctx, t);
    }
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      draw(Math.max(0, now - t0) / 1000);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      stop(); S.measure();
      if (reduced()) { draw(1.5); return; }
      running = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
    }
    S.measure();
    return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; S.measure(); draw(t); } };
  };
})();
