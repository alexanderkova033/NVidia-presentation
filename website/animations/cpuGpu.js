/* cpuGpu — "1 GENIUS vs 10,000 KIDS"
 * Two 100x100 grids (10,000 tiny jobs each) reveal the same picture.
 * CPU: one fast cursor, cell by cell. GPU: every cell at once.
 * API: window.Art.cpuGpu(el, { sheen: true }) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});

  var BG = '#07080a', GREEN = '#76ff03', RED = '#ff2d55', GOLD = '#ffd60a', WHITE = '#ffffff';
  var FONT = '"Anton","Bebas Neue",Impact,Haettenschweiler,"Arial Narrow Bold","Arial Black",sans-serif';
  var N = 100, TOTAL = N * N;
  var T_GO = 1.0, GPU_DUR = 0.75, T_END = 7.2, T_LOOP = 9.0, CPU_RATE = 140;
  var T_DONE = T_GO + GPU_DUR;
  var FLICK = ['#10140d', '#10140d', '#2a5a06', '#4fae05', '#76ff03', '#d8ffb0'];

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
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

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

  // The picture both sides are computing: a glowing "AI" on a plasma field.
  function buildImage() {
    var c = document.createElement('canvas');
    c.width = c.height = N;
    var x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    var size = 84;
    x.font = size + 'px ' + FONT;
    var m = x.measureText('AI').width;
    if (m > 80) { size = Math.floor(size * 80 / m); x.font = size + 'px ' + FONT; }
    x.fillText('AI', N / 2, N / 2 + size * 0.37);
    var d = x.getImageData(0, 0, N, N).data;
    var mask = new Uint8Array(TOTAL), i;
    for (i = 0; i < TOTAL; i++) mask[i] = d[i * 4] > 110 ? 1 : 0;
    var cols = new Array(TOTAL);
    for (i = 0; i < TOTAL; i++) {
      var px = i % N, py = (i / N) | 0;
      if (mask[i]) {
        var edge = (px > 0 && !mask[i - 1]) || (px < N - 1 && !mask[i + 1]) ||
                   (py > 0 && !mask[i - N]) || (py < N - 1 && !mask[i + N]);
        if (edge) { cols[i] = GOLD; continue; }
        var k = clamp((py - 18) / 64);           // white at top -> green at bottom
        cols[i] = 'rgb(' + Math.round(255 - 137 * k) + ',255,' + Math.round(255 - 252 * k) + ')';
      } else {
        var v = 0.5 + 0.5 * Math.sin(px * 0.13 + Math.sin(py * 0.09) * 2.2) * Math.cos(py * 0.11 - px * 0.05);
        var ring = 0.5 + 0.5 * Math.sin(Math.sqrt((px - 50) * (px - 50) + (py - 50) * (py - 50)) * 0.42);
        var b = 0.07 + 0.2 * v + 0.1 * ring;
        cols[i] = 'rgb(' + Math.round(118 * b) + ',' + Math.round(255 * b) + ',' + Math.round(3 + 30 * b) + ')';
      }
    }
    return cols;
  }

  Art.cpuGpu = function (el, opts) {
    var sheen = !(opts && opts.sheen === false);   // sheen off = far smaller GIF export
    var img = buildImage();
    var resolveAt = new Float32Array(TOTAL), sorted;
    (function () {
      var rnd = prng(7);
      for (var i = 0; i < TOTAL; i++) {
        var dx = ((i % N) - 49.5) / 49.5, dy = (((i / N) | 0) - 49.5) / 49.5;
        var dist = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 1.3);
        resolveAt[i] = T_GO + GPU_DUR * (0.06 + 0.5 * dist + 0.44 * rnd());
      }
      sorted = Array.prototype.slice.call(resolveAt).sort(function (a, b) { return a - b; });
    })();
    function gpuCount(t) {
      var lo = 0, hi = TOTAL;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (sorted[mid] <= t) lo = mid + 1; else hi = mid; }
      return lo;
    }

    var L = null, raf = 0, running = false, t0 = 0, idleT = T_END, idleStill = true;
    var S = stage(el, function () { layout(); if (!running) draw(idleT, idleStill); });

    function layer(lit) {
      var c = document.createElement('canvas');
      c.width = c.height = L.sizePx;
      var x = c.getContext('2d'), cp = L.cellPx, g = L.gap;
      for (var i = 0; i < TOTAL; i++) {
        x.fillStyle = lit ? img[i] : '#10140d';
        x.fillRect((i % N) * cp, ((i / N) | 0) * cp, cp - g, cp - g);
      }
      return c;
    }
    function layout() {
      var w = S.w, h = S.h, dpr = S.dpr;
      var P = Math.min(w * 0.40, h * 0.56);
      var cellPx = Math.max(1, Math.floor(P * dpr / N));
      var sizePx = cellPx * N, size = sizePx / dpr;
      function snap(v) { return Math.round(v * dpr) / dpr; }
      L = {
        cellPx: cellPx, sizePx: sizePx, size: size, gap: cellPx >= 4 ? 1 : 0,
        U: Math.min(h, w * 9 / 16),
        top: snap(h * 0.255), xL: snap(w * 0.26 - size / 2), xR: snap(w * 0.74 - size / 2)
      };
      L.full = layer(true);
      L.dim = layer(false);
    }

    function fit(ctx, str, size, maxW) {
      ctx.font = size + 'px ' + FONT;
      var m = ctx.measureText(str).width;
      if (maxW && m > maxW) { size = size * maxW / m; ctx.font = size + 'px ' + FONT; }
      return size;
    }
    function text(ctx, str, x, y, size, color, maxW) {
      fit(ctx, str, size, maxW);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = color; ctx.fillText(str, x, y);
    }

    function draw(t, still) {
      if (!L || S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, w = S.w, h = S.h, dpr = S.dpr, U = L.U;
      var size = L.size, top = L.top, mid = top + size / 2, cp = L.cellPx;
      var cxL = L.xL + size / 2, cxR = L.xR + size / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
      ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);

      var intro = still ? 1 : clamp(t / 0.35);
      var td = t - T_DONE;
      var cpuN = t < T_GO ? 0 : Math.min(TOTAL, Math.floor((Math.min(t, T_END) - T_GO) * CPU_RATE));
      var gpuN = gpuCount(t);

      // ---- headings
      var pop = 1 + (1 - intro) * (1 - intro) * 0.7;
      function heading(cx, big, color, sub) {
        ctx.save();
        ctx.globalAlpha = intro;
        ctx.translate(cx, top - U * 0.135); ctx.scale(pop, pop);
        text(ctx, big, 0, 0, U * 0.135, color, size);
        ctx.restore();
        ctx.globalAlpha = intro * 0.8;
        text(ctx, sub, cx, top - U * 0.036, U * 0.038, WHITE, size);
        ctx.globalAlpha = 1;
      }
      heading(cxL, 'CPU', WHITE, '1 GENIUS · ONE AT A TIME');
      heading(cxR, 'GPU', GREEN, '10,000 KIDS · ALL AT ONCE');

      // ---- CPU panel
      ctx.drawImage(L.dim, L.xL, top, size, size);
      var rows = Math.floor(cpuN / N), rem = cpuN % N, cs = cp / dpr;
      if (rows > 0) ctx.drawImage(L.full, 0, 0, L.sizePx, rows * cp, L.xL, top, size, rows * cs);
      if (rem > 0 && rows < N) ctx.drawImage(L.full, 0, rows * cp, rem * cp, cp, L.xL, top + rows * cs, rem * cs, cs);
      if (t >= T_GO && cpuN < TOTAL) {
        var cy = top + rows * cs, cx = L.xL + rem * cs;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(L.xL, cy, size, cs);
        for (var k = 1; k <= 10 && rem - k >= 0; k++) {
          ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * (1 - k / 11)).toFixed(3) + ')';
          ctx.fillRect(cx - k * cs, cy, cs, cs);
        }
        var cur = Math.max(cs * 2.6, 7);
        ctx.shadowColor = WHITE; ctx.shadowBlur = U * 0.03;
        ctx.fillStyle = WHITE;
        ctx.fillRect(cx + cs / 2 - cur / 2, cy + cs / 2 - cur / 2, cur, cur);
        ctx.shadowBlur = 0;
      }

      // ---- GPU panel
      if (t < T_GO) {
        ctx.drawImage(L.dim, L.xR, top, size, size);
      } else if (t < T_DONE + 0.14) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        var ox = Math.round(L.xR * dpr), oy = Math.round(top * dpr), g = L.gap;
        for (var i = 0; i < TOTAL; i++) {
          var r = resolveAt[i];
          if (t >= r + 0.12) ctx.fillStyle = img[i];
          else if (t >= r) ctx.fillStyle = WHITE;
          else ctx.fillStyle = FLICK[(Math.random() * FLICK.length) | 0];
          ctx.fillRect(ox + (i % N) * cp, oy + ((i / N) | 0) * cp, cp - g, cp - g);
        }
        ctx.restore();
      } else {
        ctx.drawImage(L.full, L.xR, top, size, size);
        if (!still && sheen) {    // slow sheen so the finished side stays alive
          ctx.save();
          ctx.beginPath(); ctx.rect(L.xR, top, size, size); ctx.clip();
          ctx.globalCompositeOperation = 'lighter';
          var gx = L.xR + (((t * 0.45) % 1.8) - 0.4) * size;
          var sg = ctx.createLinearGradient(gx - size * 0.25, top, gx + size * 0.25, top + size * 0.5);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.16)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg; ctx.fillRect(L.xR, top, size, size);
          ctx.restore();
        }
      }

      // ---- frames
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.strokeRect(L.xL - 3, top - 3, size + 6, size + 6);
      ctx.strokeStyle = 'rgba(118,255,3,0.6)'; ctx.strokeRect(L.xR - 3, top - 3, size + 6, size + 6);

      // ---- GPU finish effects
      if (td >= 0) {
        if (!still && td < 0.4) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,255,255,' + (0.6 * (1 - td / 0.4)).toFixed(3) + ')';
          ctx.fillRect(L.xR, top, size, size);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (!still && td < 0.9) {
          var q = td / 0.9;
          ctx.strokeStyle = 'rgba(118,255,3,' + (1 - q).toFixed(3) + ')';
          ctx.lineWidth = 1 + U * 0.012 * (1 - q);
          ctx.beginPath(); ctx.arc(cxR, mid, size * 0.5 + q * U * 1.1, 0, Math.PI * 2); ctx.stroke();
        }
        var sk = still ? 1 : clamp(td / 0.3);
        var sc = 2.2 - 1.2 * easeOutBack(sk);
        // after a beat the stamp tucks into the bottom of the panel so the picture shows
        var tuck = still ? 1 : clamp((td - 1.1) / 0.45); tuck = tuck * tuck * (3 - 2 * tuck);
        sc *= 1 - 0.48 * tuck;
        ctx.save();
        ctx.globalAlpha = still ? 1 : clamp(td / 0.1);
        ctx.translate(cxR, mid + size * 0.37 * tuck); ctx.rotate(-0.12 * (1 - tuck * 0.6)); ctx.scale(sc, sc);
        var fs = fit(ctx, 'DONE!', U * 0.17, size * 0.8);
        var tw = ctx.measureText('DONE!').width;
        ctx.fillStyle = 'rgba(7,8,10,0.82)';
        ctx.fillRect(-tw / 2 - fs * 0.22, -fs * 0.62, tw + fs * 0.44, fs * 1.24);
        ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2, fs * 0.05);
        ctx.strokeRect(-tw / 2 - fs * 0.22, -fs * 0.62, tw + fs * 0.44, fs * 1.24);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = GOLD; ctx.fillText('DONE!', 0, fs * 0.04);
        ctx.restore();
      }

      // ---- progress bars + counters
      var barY = top + size + U * 0.024, barH = U * 0.014;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(L.xL, barY, size, barH); ctx.fillRect(L.xR, barY, size, barH);
      ctx.fillStyle = WHITE; ctx.fillRect(L.xL, barY, size * cpuN / TOTAL, barH);
      ctx.fillStyle = GREEN; ctx.fillRect(L.xR, barY, size * gpuN / TOTAL, barH);

      var cY = barY + barH + U * 0.05, sY = cY + U * 0.058;
      text(ctx, fmt(cpuN) + ' / 10,000', cxL, cY, U * 0.058, WHITE, size);
      text(ctx, fmt(gpuN) + ' / 10,000', cxR, cY, U * 0.058, GREEN, size);
      if (t >= T_GO) {
        if (td >= 0) {
          var blink = still ? 1 : 0.55 + 0.45 * Math.sin(t * 9);
          ctx.globalAlpha = blink;
          text(ctx, 'STILL WORKING… ' + Math.floor(cpuN / 100) + '%', cxL, sY, U * 0.042, RED, size);
          ctx.globalAlpha = 1;
          text(ctx, 'FINISHED IN A FLASH', cxR, sY, U * 0.042, GOLD, size);
        } else {
          ctx.globalAlpha = 0.6;
          text(ctx, 'WORKING…', cxL, sY, U * 0.042, WHITE, size);
          text(ctx, 'WORKING…', cxR, sY, U * 0.042, WHITE, size);
          ctx.globalAlpha = 1;
        }
      }

      // ---- centre: VS / GO!
      var gapW = L.xR - (L.xL + size);
      var go = !still && t >= T_GO && t < T_GO + 0.55;
      ctx.save();
      ctx.translate(w / 2, mid);
      if (go) {
        var gk = (t - T_GO) / 0.55;
        ctx.globalAlpha = 1 - gk * gk; ctx.scale(1 + gk * 0.25, 1 + gk * 0.25);
        text(ctx, 'GO!', 0, 0, Math.min(U * 0.13, gapW * 0.5), WHITE, gapW * 0.72);
      } else {
        ctx.globalAlpha = intro;
        text(ctx, 'VS', 0, 0, Math.min(U * 0.11, gapW * 0.45), GOLD, gapW * 0.9);
      }
      ctx.restore();

      // ---- loop fade
      if (!still && t > T_LOOP - 0.45) {
        ctx.globalAlpha = clamp((t - (T_LOOP - 0.45)) / 0.45);
        ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      draw((Math.max(0, now - t0) / 1000) % T_LOOP, false);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function start() {
      stop();
      S.measure();
      if (reduced()) { draw(T_END, true); return; }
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
