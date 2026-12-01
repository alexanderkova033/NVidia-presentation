/* flyBrain — generative fruit-fly connectome.
 * ~5,200 glowing points form two optic lobes + a central brain; a small spiking
 * simulation sends pulses along ~12,000 edges so the activity is never the same twice.
 * Artistic impression, not real FlyWire data.
 * API: window.Art.flyBrain(el, { counters: true, sway: true, lime: false, bg: '#07080a' }) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});

  var BG = '#07080a', GREEN = '#76ff03', GOLD = '#ffd60a', WHITE = '#ffffff';
  var FONT = '"Anton","Bebas Neue",Impact,Haettenschweiler,"Arial Narrow Bold","Arial Black",sans-serif';
  var NC = 2700, NO = 1250, N = NC + NO * 2;
  var CAP = 1500, LIT = 260, CELL = 0.035;
  var NEURONS = 139255, CONNECTIONS = 50000000;

  function prng(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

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

  function sprite(r, g, b) {
    var c = document.createElement('canvas');
    c.width = c.height = 48;
    var x = c.getContext('2d'), gr = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    var rgb = r + ',' + g + ',' + b;
    gr.addColorStop(0, 'rgba(' + rgb + ',1)');
    gr.addColorStop(0.18, 'rgba(' + rgb + ',0.85)');
    gr.addColorStop(0.42, 'rgba(' + rgb + ',0.2)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 48, 48);
    return c;
  }

  // ---- anatomy (normalised: x in [-0.94, 0.94], y in [-0.4, 0.4], y down)
  function ell(x, y, cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b <= 1; }
  function inCentral(x, y) {
    if (ell(x, y, 0, -0.42, 0.06, 0.1)) return false;       // notch between the hemispheres
    return ell(x, y, 0, -0.02, 0.37, 0.31) || ell(x, y, 0.2, -0.05, 0.27, 0.35) ||
           ell(x, y, -0.2, -0.05, 0.27, 0.35) || ell(x, y, 0, 0.25, 0.18, 0.15);
  }
  function inOptic(x, y, s) { return ell(x, y, s * 0.74, 0, 0.2, 0.4) || ell(x, y, s * 0.5, 0, 0.12, 0.24); }

  function buildModel() {
    var rnd = prng(NEURONS);
    function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) * 1.73; }
    var px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
    var size = new Float32Array(N), tier = new Uint8Array(N), rev = new Float32Array(N);
    var i, k, x, y, n = 0;

    // central brain: mirrored neuropil clusters + diffuse fill
    var clusters = [];
    while (clusters.length < 28) {
      x = 0.03 + rnd() * 0.44; y = -0.38 + rnd() * 0.74;
      if (!inCentral(x, y)) continue;
      var cr = 0.035 + rnd() * 0.07;
      clusters.push([x, y, cr], [-x, y, cr]);
    }
    while (n < NC) {
      if (rnd() < 0.65) {
        var c = clusters[(rnd() * clusters.length) | 0];
        x = c[0] + gauss() * c[2]; y = c[1] + gauss() * c[2];
      } else { x = (rnd() * 2 - 1) * 0.48; y = -0.41 + rnd() * 0.82; }
      if (!inCentral(x, y)) continue;
      px[n] = x; py[n] = y;
      pz[n] = gauss() * 0.1 * (1 - Math.min(1, (x / 0.47) * (x / 0.47)));
      n++;
    }
    // optic lobes: layered, columnar medulla + lobula bridge
    var layers = [0.3, 0.44, 0.58, 0.72, 0.86, 0.98];
    for (var side = -1; side <= 1; side += 2) {
      var end = n + NO;
      while (n < end) {
        if (rnd() < 0.7) {
          var rho = Math.min(1, Math.abs(layers[(rnd() * layers.length) | 0] + gauss() * 0.012));
          var th = (Math.floor(rnd() * 84) + 0.5) / 84 * Math.PI * 2 + gauss() * 0.004;
          x = side * 0.74 + 0.2 * rho * Math.cos(th); y = 0.4 * rho * Math.sin(th);
        } else {
          x = side * (0.38 + rnd() * 0.56); y = (rnd() * 2 - 1) * 0.4;
          if (!inOptic(x, y, side)) continue;
        }
        px[n] = x; py[n] = y; pz[n] = gauss() * 0.06;
        n++;
      }
    }
    for (i = 0; i < N; i++) {
      size[i] = 0.011 + rnd() * 0.009;
      k = rnd(); tier[i] = k < 0.55 ? 0 : k < 0.92 ? 1 : 2;
      k = rnd(); rev[i] = 2.4 * k * k;
    }

    // spatial hash
    var grid = {};
    function key(gx, gy) { return gx + gy * 128; }
    function cellOf(v, off) { return Math.floor((v + off) / CELL); }
    for (i = 0; i < N; i++) {
      k = key(cellOf(px[i], 1.2), cellOf(py[i], 0.6));
      (grid[k] || (grid[k] = [])).push(i);
    }
    function near(x, y, out) {
      var gx = cellOf(x, 1.2), gy = cellOf(y, 0.6);
      out.length = 0;
      for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) {
        var cell = grid[key(gx + a, gy + b)];
        if (cell) for (var q = 0; q < cell.length; q++) out.push(cell[q]);
      }
      return out;
    }

    var eA = [], eB = [], eLong = [], tmp = [];
    function add(a, b, lng) { if (a !== b) { eA.push(a); eB.push(b); eLong.push(lng ? 1 : 0); } }
    function d2(a, b) { var dx = px[a] - px[b], dy = py[a] - py[b]; return dx * dx + dy * dy; }
    // local wiring: 2 of the 6 nearest neighbours
    for (i = 0; i < N; i++) {
      var cand = near(px[i], py[i], tmp).filter(function (j) { return j !== i; });
      cand.sort(function (a, b) { return d2(i, a) - d2(i, b); });
      cand.length = Math.min(cand.length, 6);
      for (k = 0; k < 2 && cand.length; k++) add(i, cand.splice((rnd() * cand.length) | 0, 1)[0], false);
    }
    function nearestTo(x, y) {
      var c2 = near(x, y, tmp), best = -1, bd = 1e9;
      for (var q = 0; q < c2.length; q++) {
        var dx = px[c2[q]] - x, dy = py[c2[q]] - y, dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; best = c2[q]; }
      }
      return best;
    }
    function randCentral(sign) {
      for (var tries = 0; tries < 40; tries++) {
        var j = (rnd() * NC) | 0;
        if (!sign || px[j] * sign > 0.02) return j;
      }
      return (rnd() * NC) | 0;
    }
    // long range: optic lobe -> same-side central brain, feedback, and commissures
    for (k = 0; k < 1000; k++) { i = NC + ((rnd() * NO * 2) | 0); add(i, randCentral(px[i] < 0 ? -1 : 1), true); }
    for (k = 0; k < 250; k++) { i = NC + ((rnd() * NO * 2) | 0); add(randCentral(px[i] < 0 ? -1 : 1), i, true); }
    for (k = 0; k < 400; k++) {
      i = (rnd() * NC) | 0;
      var j2 = nearestTo(-px[i], py[i] + gauss() * 0.02);
      if (j2 >= 0) add(i, j2, true);
    }

    var E = eA.length;
    var M = { N: N, E: E, px: px, py: py, pz: pz, size: size, tier: tier, rev: rev,
              eA: new Int32Array(eA), eB: new Int32Array(eB), eLong: new Uint8Array(eLong),
              eDur: new Float32Array(E), eRev: new Float32Array(E),
              off: new Int32Array(N + 1), out: new Int32Array(E), near: near };
    for (k = 0; k < E; k++) {
      M.eDur[k] = Math.max(0.12, Math.sqrt(d2(eA[k], eB[k])) / 0.9);
      M.eRev[k] = Math.max(rev[eA[k]], rev[eB[k]]) + 0.9;
      M.off[eA[k] + 1]++;
    }
    for (i = 0; i < N; i++) M.off[i + 1] += M.off[i];
    var fill = new Int32Array(N);
    for (k = 0; k < E; k++) { M.out[M.off[eA[k]] + fill[eA[k]]++] = k; }
    return M;
  }

  var MODEL = null, SPR = null, SPR_LIME = null;

  Art.flyBrain = function (el, opts) {
    var showCounters = !(opts && opts.counters === false);
    var sway = !(opts && opts.sway === false);     // sway off = static geometry (GIF export)
    if (!MODEL) MODEL = buildModel();
    if (!SPR) SPR = [sprite(118, 255, 3), sprite(54, 150, 8), sprite(225, 255, 205), sprite(255, 255, 255), sprite(255, 214, 10)];
    // opts.lime / opts.bg: the site's #121212 + lime palette instead of the original neon green on near-black
    var lime = !!(opts && opts.lime), bg = (opts && opts.bg) || BG, G = lime ? '198,243,107' : '118,255,3';
    if (lime && !SPR_LIME) SPR_LIME = [sprite(198, 243, 107), sprite(110, 150, 50), sprite(240, 255, 215), sprite(255, 255, 255), sprite(255, 214, 10)];
    var spr = lime ? SPR_LIME : SPR;
    var M = MODEL;
    var qx = new Float32Array(N), qy = new Float32Array(N), qd = new Float32Array(N), qa = new Float32Array(N);
    var act = new Float32Array(N), refr = new Float32Array(N);
    var pe = new Int32Array(CAP), pp = new Float32Array(CAP), ps = new Float32Array(CAP), pcount = 0;
    var le = new Int32Array(LIT), ll = new Float32Array(LIT), lm = new Float32Array(LIT);
    var stimT = 0, tmp = [];
    var raf = 0, running = false, t0 = 0, last = 0, idle = function () { poster(); };
    var S = stage(el, function () { if (!running) idle(); });

    function resetSim() {
      pcount = 0; stimT = 0.2;
      act.fill(0); refr.fill(0);
      for (var i = 0; i < LIT; i++) { le[i] = (Math.random() * M.E) | 0; ll[i] = 0; lm[i] = 0.15 + Math.random() * 0.5; }
    }
    function fire(i, s) {
      if (refr[i] > 0) return;
      act[i] = 1; refr[i] = 0.45 + Math.random() * 0.5;
      for (var k = M.off[i]; k < M.off[i + 1]; k++) {
        var e = M.out[k];
        if (pcount < CAP && Math.random() < (M.eLong[e] ? 0.9 : 0.72)) {
          pe[pcount] = e; pp[pcount] = 0; ps[pcount] = s * 0.94; pcount++;
        }
      }
    }
    function step(dt) {
      var i, decay = Math.exp(-dt * 5);
      for (i = 0; i < N; i++) { if (refr[i] > 0) refr[i] -= dt; act[i] *= decay; }
      for (i = pcount - 1; i >= 0; i--) {
        pp[i] += dt / M.eDur[pe[i]];
        if (pp[i] >= 1) {
          var target = M.eB[pe[i]], s = ps[i];
          pcount--; pe[i] = pe[pcount]; pp[i] = pp[pcount]; ps[i] = ps[pcount];
          if (s > 0.2 && Math.random() < 0.6) fire(target, s);
        }
      }
      stimT -= dt;
      if (stimT <= 0) {               // a "flash of light" hits one eye, or the central brain stirs
        stimT = 0.6 + Math.random() * 0.8;
        var seed = Math.random() < 0.8 ? NC + ((Math.random() * NO * 2) | 0) : (Math.random() * NC) | 0;
        var grp = M.near(M.px[seed], M.py[seed], tmp);
        for (i = 0; i < grp.length && i < 36; i++) fire(grp[i], 1);
      }
      var spont = 30 * dt;
      while (spont > 0) { if (Math.random() < spont) fire((Math.random() * N) | 0, 0.8); spont -= 1; }
      for (i = 0; i < LIT; i++) {
        ll[i] += dt;
        if (ll[i] > lm[i]) { le[i] = (Math.random() * M.E) | 0; ll[i] = 0; lm[i] = 0.15 + Math.random() * 0.5; }
      }
    }

    function draw(t, still) {
      if (S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, w = S.w, h = S.h, dpr = S.dpr;
      var U = Math.min(h, w * 9 / 16);
      var cx = w / 2, cy = showCounters ? h * 0.43 : h * 0.5;
      var sc = Math.min(w * 0.44 / 0.94, h * (showCounters ? 0.33 : 0.4) / 0.42);
      var introDone = still || t > 3.4;
      var i, k, e, a, b;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

      // ---- projection: slow 3D sway + breathing, spiral-in during the intro
      var ya = (still || !sway) ? 0.1 : 0.22 * Math.sin(t * 0.35), xa = (still || !sway) ? 0 : 0.1 * Math.sin(t * 0.27 + 1);
      var cosA = Math.cos(ya), sinA = Math.sin(ya), sinB = Math.sin(xa);
      var br = sc * ((still || !sway) ? 1 : 1 + 0.012 * Math.sin(t * 1.3));
      for (i = 0; i < N; i++) {
        var X = M.px[i] * cosA + M.pz[i] * sinA, Y = M.py[i] + M.pz[i] * sinB;
        qd[i] = M.pz[i] * cosA - M.px[i] * sinA;
        if (introDone) { qa[i] = 1; }
        else {
          k = clamp((t - M.rev[i]) / 0.9);
          qa[i] = k;
          if (k < 1) {
            var inv = (1 - k) * (1 - k) * (1 - k), f = 1 + inv * 1.4, ang = inv * 0.9;
            var cs = Math.cos(ang), sn = Math.sin(ang), X2 = (X * cs - Y * sn) * f;
            Y = (X * sn + Y * cs) * f; X = X2;
          }
        }
        qx[i] = cx + X * br; qy[i] = cy + Y * br;
      }

      // ---- soft glow behind the three lobes
      var glowA = still ? 1 : clamp(t / 2.5);
      function glow(gx, gy, r) {
        var g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
        g.addColorStop(0, 'rgba(' + G + ',' + (0.13 * glowA).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + G + ',0)');
        ctx.fillStyle = g; ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
      }
      glow(cx, cy, br * 0.55); glow(cx - br * 0.72, cy, br * 0.42); glow(cx + br * 0.72, cy, br * 0.42);

      // ---- wiring
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(' + G + ',0.075)';
      ctx.beginPath();
      for (e = 0; e < M.E; e++) {
        if (!introDone && t < M.eRev[e]) continue;
        a = M.eA[e]; b = M.eB[e];
        ctx.moveTo(qx[a], qy[a]); ctx.lineTo(qx[b], qy[b]);
      }
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      if (introDone) {                 // flickering synapses
        ctx.lineWidth = 1.2;
        for (i = 0; i < LIT; i++) {
          var la = Math.sin(Math.PI * clamp(ll[i] / lm[i])) * 0.55;
          if (still) la = 0.25 + 0.3 * ((i * 37) % 10) / 10;
          if (la < 0.03) continue;
          a = M.eA[le[i]]; b = M.eB[le[i]];
          ctx.strokeStyle = 'rgba(190,255,130,' + la.toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(qx[a], qy[a]); ctx.lineTo(qx[b], qy[b]); ctx.stroke();
        }
      }

      // ---- neurons
      for (i = 0; i < N; i++) {
        if (qa[i] <= 0) continue;
        var s = M.size[i] * br * (1 + qd[i] * 1.6);
        ctx.globalAlpha = qa[i] * 0.85;
        ctx.drawImage(spr[M.tier[i]], qx[i] - s / 2, qy[i] - s / 2, s, s);
        if (act[i] > 0.05) {
          var s2 = s * (1.6 + act[i] * 2.6);
          ctx.globalAlpha = act[i];
          ctx.drawImage(spr[3], qx[i] - s2 / 2, qy[i] - s2 / 2, s2, s2);
        }
      }
      ctx.globalAlpha = 1;

      // ---- spikes travelling along the wiring (white = local, gold = long range)
      for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? 'rgba(255,214,10,0.55)' : 'rgba(255,255,255,0.4)';
        ctx.lineWidth = pass ? 1.6 : 1.1;
        ctx.beginPath();
        for (i = 0; i < pcount; i++) {
          e = pe[i];
          if (M.eLong[e] !== pass) continue;
          a = M.eA[e]; b = M.eB[e];
          var p1 = pp[i], p0 = Math.max(0, p1 - (pass ? 0.22 : 0.5));
          var hx = qx[a] + (qx[b] - qx[a]) * p1, hy = qy[a] + (qy[b] - qy[a]) * p1;
          ctx.moveTo(qx[a] + (qx[b] - qx[a]) * p0, qy[a] + (qy[b] - qy[a]) * p0);
          ctx.lineTo(hx, hy);
          var hs = br * (pass ? 0.03 : 0.018) * (0.5 + ps[i]);
          ctx.drawImage(spr[pass ? 4 : 3], hx - hs / 2, hy - hs / 2, hs, hs);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';

      // ---- counters
      if (!showCounters) return;
      var k1 = still ? 1 : clamp(t / 3.2), k2 = still ? 1 : clamp((t - 0.8) / 3.2);
      k1 = 1 - Math.pow(1 - k1, 3); k2 = 1 - Math.pow(1 - k2, 3);
      function counter(str, label, x, align, color, kk) {
        var size = U * 0.115, maxW = w * 0.43;
        ctx.font = size + 'px ' + FONT;
        var tw = ctx.measureText(str).width;
        if (tw > maxW) { size *= maxW / tw; ctx.font = size + 'px ' + FONT; }
        ctx.textAlign = align; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.14; ctx.strokeStyle = bg;
        var y = h * 0.865, bump = (kk > 0 && kk < 1) ? 1 + 0.02 * Math.sin(t * 40) : 1;
        ctx.save(); ctx.translate(x, y); ctx.scale(bump, bump);
        ctx.strokeText(str, 0, 0); ctx.fillStyle = color; ctx.fillText(str, 0, 0);
        ctx.restore();
        ctx.font = size * 0.36 + 'px ' + FONT;
        ctx.lineWidth = size * 0.06;
        ctx.strokeText(label, x, y + size * 0.74);
        ctx.fillStyle = WHITE; ctx.fillText(label, x, y + size * 0.74);
      }
      counter(fmt(NEURONS * k1), 'NEURONS', w * 0.04, 'left', GREEN, k1);
      counter('~' + fmt(CONNECTIONS * k2), 'CONNECTIONS', w * 0.96, 'right', GOLD, k2);
    }

    function poster() {               // settled static frame (reduced motion / before start)
      resetSim();
      for (var i = 0; i < 150; i++) step(1 / 60);
      draw(100, true);
    }
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var t = Math.max(0, now - t0) / 1000, dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (t > 2) step(dt);
      draw(t, false);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function start() {
      stop();
      S.measure();
      if (reduced()) { poster(); return; }
      resetSim();
      running = true;
      t0 = last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    S.measure();
    return {
      start: start,
      stop: stop,
      // offline stepping: advance the simulation by dt seconds, then draw time t
      advance: function (t, dt) {
        stop();
        for (var left = dt; left > 1e-6; left -= 1 / 60) step(Math.min(1 / 60, left));
        draw(t, false);
      },
      renderAt: function (t) {
        idle = function () {
          resetSim();
          var steps = Math.round(clamp((t - 2) / 3) * 180);
          for (var i = 0; i < steps; i++) step(1 / 60);
          draw(t, false);
        };
        stop(); S.measure(); idle();
      }
    };
  };
})();
