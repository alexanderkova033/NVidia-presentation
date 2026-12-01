/* journey — Jensen Huang's path as a route on a stylised, Pacific-centred dot map.
 * Plays once (~10 s) and holds. The land dots come from Natural Earth 1:110m data (public domain).
 * API: window.Art.journey(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#121212', GREEN = '#c6f36b', GOLD = '#ffd60a', WHITE = '#ffffff';
  var SANS = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
  var DISPLAY = '"Archivo","Franklin Gothic Heavy","Arial Black",Impact,sans-serif';
  var DW = 1280, DH = 720;
  var LON0 = 100, LAT0 = 72, PPD = 4.7, MX = 0, MY = 96;  // full-bleed map: 100E eastwards, 72N..0N
  var STORY_W = 832;                                      // the story stays in the left 65%; the right is free for a portrait
  var T_END = 10.2, T_STILL = 12;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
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
  function begin(S) {                    // clear, then draw in a letterboxed 1280x720 design space
    var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH);
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = BG; ctx.fillRect(0, 0, S.w, S.h);
    ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
  }
  function type(ctx, weight, size, track) {
    ctx.font = weight + ' ' + size + 'px ' + (weight >= 900 ? DISPLAY : SANS);
    if ('letterSpacing' in ctx) ctx.letterSpacing = (track || 0) + 'px';
  }

  // ---- land as a dot grid, rasterised from Natural Earth 1:110m land (public domain).
  // One hex string per row of 0.75-degree cells, west to east from 100E, north to south from 72N.
  var LAND_STEP = 0.75, LAND_COLS = 363;
  var LAND_ROWS = [
    'fffffffffe1107ffe0000000000000000000000000000fcffffe03dc1fffff000000fffffffffff800000000000',
    'ffffffffffbffffffcfe00000070000000f4000000000007ffff003f0ffffff0000007ffffffffbc00000000000',
    'ffffffffffffffffffff0000000000003fffff0000048000fffff03f00ffbfff00003ffffffffff800000000000',
    'ffffffffffffffffffffffe3ff8000007fffffffc3ffffe1ffffc3efc07c07ff800011ffffffffc000000000000',
    'fffffffffffffffffffffffffff00007ffffffffffffffffdc3c0007f8fc03fe000007fffffffc0000000000000',
    'fffffffffffffffffffffffffffe0001ffffffffffffffff811fc1fff8fc0e7ff0001ffffffe000000000000000',
    'ffffffffffffffffffffffffffff8000fffffffffffffffffffffffffffc083ffc001ffffffc000000000000000',
    'fffffffffffffffffffffffffffffe031fffffffffffffffffffffffff6000ffff001ffffff000000e000000000',
    'ffffffffffffffffffffffffffeffe1ffffffffffffffffffffffffffe8000ff1e000ffffe00003ffe000000000',
    'ffffffffffffffffffffffffffc0f807fffffffffffffffffffffffffcf03fffc00007fff800001fff000000006',
    'ffffffffffffffffffffffffff0000000ffffffffffffffffffffffff8fc007ff00007fff0000007f800000000e',
    'ffffffffffffffffffffffffff8003803fffffffffffffffffffffffc0c0003f700003ffe00000000000000003e',
    'ffffffffffffffffffffffffffc00001ffffffffffffffffffffffff00180007800000ffc0000000000000001fe',
    'fffffffffffffffffffff7fff0000003fffffffffffffffffffffffc00009fc00000007fc0000000000000007fe',
    'ffffffffffffffffffe0c7ff80000003ffffbffffffffffffffffff800001ff00000003fc0000000000000007fe',
    'ffffffffffffffffffc01fec00000001ffff787ffffffffffffffff800001ffc0000000380000000000000003fe',
    'ffffffffffffffffdf807800000000001ffce000fffffffffffffff000001ffc1800000000000000000000003fe',
    'ffffffffffffff000c01f0000000000017fc00003ffffffffffffff800003ffe1c00000000000000000000003e6',
    'fffffffffffffc000003e000000000000078000000fffffffffffffe00001ffffe0000000000000000001c00002',
    'fffffffffffff800000ff0000000000000ce000000fffffffffffffe00000fffff0000000000000000001f0000a',
    'ffffffffffffe000003ff0000000000003000000003ffffffffffffff80007ffff8000000000000000001e00030',
    'ffffffffffff8000003fe000000000001e000000001ffffffffffffffe000fffffc000000000000000001f00072',
    'ffffffffffff0000003fc0000000000060000000000ffffffffffffffff83ffffff000000000000000004f80032',
    'ffffffffffff8000003f800000000000000000000007fffffffffffffff87ffffffc0000000000000001e3c0038',
    'fffffffffffffc80003f000000000000000000000063fffffffffffffff87fffffff0000000000000003c1e00be',
    'fffffffffffffec0001c000000000000000000000023fffffffffffffffc3fffffff0000000000000003cff07fe',
    'ffffffffffffffc0001c000000000000000000000000fffffffffffffffc3fffffff00000000000000038ff8ffe',
    'fffffffffffffcc00010000000000000000000000000ffffffffffffffff7ffffffd800000000000000003f9ffe',
    'fffffffffffffcc000000000000000000000000000013fffffffffffffffffffffe300000000000000000f07ffe',
    'fffffffffffffce000000000000000000000000000007fffffffffffffffffffc4078000000000000000001fffe',
    'fffffffffffffc8000000000000000000000000000001bffffffffffffffffff3107e00000000000000000ffffe',
    'fffffffffffff880000000000000000000000000000001fffffffffffffffffdf00ff00000000000000007ffffe',
    'fffffffffffff080000000000000000000000000000007fffffffffffffffffbf00ed00000000000000003ffffe',
    'ffffffffffffe0c0000000000000000000000000000007fffffffffffffffffff000300000000000000000ffffe',
    'ffffffffffffe000000000000000000000000000000007fffffffffffffffffffa400000000000000000007fffe',
    'ffffffffffffc000000000000000000000000000000007ffffffffffffffffffffc00000000000000000007fffe',
    'ffffffffffff0080000000000000000000000000000007ffffffffffffffffff9c000000000000000000007fffe',
    'fffffffffffe01f8000000000000000000000000000007fffffffffffffffffc30000000000000000000007ff8e',
    'fffffffffffc03f0000000000000000000000000000007fffffffffffffffff800000000000000000003fffe006',
    'ffffffffff8006c0000000000000000000000000000007fffffffffffffffff000000000000000000001fffe022',
    'ffffffffff000600000000000000000000000000000007fffffffffffffffff800000000000000000001fffc020',
    'ffffffffff000600000000000000000000000000000007ffffffffffffffffc000000000000000000001fff0020',
    'ffffffe7fc000700000000000000000000000000000007ffffffffffffffff0000000000000000000001ffe0030',
    'ffffffc438000700000000000000000000000000000003fffffffffffffffe0000000000000000000003ffc0030',
    'fffffe003c000600000000000000000000000000000003fffffffffffffffe0000000000000000000003ffe0000',
    'ffffff803e000e00000000000000000000000000000001fffffffffffffff80000000000000000000001ffc0000',
    'fffffffc0e003e00000000000000000000000000000000fffffffffffffff80000000000000000000001ff00010',
    'fffffff01e00fc00000000000000000000000000000000fffffffffffffffc0000000000000000000000300fff8',
    'ffffffc01e06fc000000000000000000000000000000007ffffffffffffffc0000000000000000000000107fff8',
    'ffffffc01c1ff8000000000000000000000000000000003ffffffffffffff800000000000000000000003fffff8',
    'ffffffe0007580000000000000000000000000000000000fffffffffffffe000000000000000000000007fffff0',
    'ffffffe000dc000000000000000000000000000000000003ffffffffffff800000000000000000000000ffffff8',
    'fffffff000c0000000000000000000000000000000000003ffffffffffff000000000000000000000003ffffffe',
    'fffffff800c0000000000000000000000000000000000001fffffffffffe000000000000000000000003ffffffe',
    'fffffff80000000000000000000000000000000000000001cffffffffffc000000000000000000000003ffffffe',
    'fffffff80000000000000000000000000000000000000000cffffffffefc000000000000000000000003ffffffe',
    'fffffff8000000000000000000000000000000000000000047fffff9601c000000000000000000000003ffffffe',
    'fffffff8000000000000000000000000000000000000000027ffffe0000e00000000000000000000000fffffffe',
    'fffffff0000000000000000000000000000000000000000033ffffc0000e00000000000000000000001fffffffe',
    'ffffffe0000000000000000000000000000000000000000039ffff80000f00000000000000000000007fffffffe',
    'ffffffe000000000000000000000000000000000000000000cffff8000077000000000000000000000ffffffffe',
    'ffffffc00000000000000000000000000000000000000000047fff8000030000000000000000000001ffffffffe',
    'ffffff880000000000000000000000000000000000000000063fff8000002000000000000000000001ffffffffe',
    'ffffff980000000000000000000000000000000000000000021fff0000002000000000000000000003ffffffffe',
    'fffffe180000000000000000000000000000000000000000018fff0000000000000000000000000007ffffffffe',
    'fffff81000000000000000000000000000000000000000000007ff00001f0000000000000000000007ffffffffe',
    'ffffc00000000000000000000000000000000000000000000003ff000023e00000000000000000000fffffffffe',
    'ffc4000000000000000000000000000000000000000000000003ff800e00300000000000000000000fffffffffe',
    'ff84000000000000000000000000000000000000000000000003ff803e001e00000000000000000007ffffffffe',
    'ff0e000000000000000000000000000000100000000000000003ffc03c000050000000000000000007ffffffffe',
    'ff0c000000000000000000000000000000000000000000000001ffc07c00003c000000000000000007ffffffffe',
    'ff08000c000000000000000000000000000000000000000000007ff3fc0031f8600000000000000007ffffffffe',
    'ff80001c000000000000000000000000000000000000000000001ffff8000000000000000000000007ffffffffe',
    'ffc0001c0000000000000000000000000000000000000000000007fff8000000000000000000000007ffffffffe',
    'ffe000180000000000000000000000000000000000000000000000f7f0000000000000000000000007ffffffffe',
    'fff00018000000000000000000000000000000000000000000000001ffe0000000000000000000000fffffffffe',
    'fff00018000000000000000000000000000000000000000000000000fff0000000000000000000001fffffffffe',
    'fff0000f0000000000000000000000000000000000000000000000003fe0000000000000000000000fffffffffe',
    '7ff0001900000000000000000000000000000000000000000000000003e0000000000000000000000fffffffffe',
    '1ff0000040000000000000000000000000000000000000000000000001e0000000000000000000000fffffffffe',
    '0ff0000440000000000000000000000000000000000000000000000000e00034000000000000000007ffffffffe',
    '0fe0000400000000000000000000000000000000000000000000000000e003ff000000000000000001ffffffffe',
    '0380004300000000000000000000000000000000000000000000000000f003effe8000000000000001ffffffffe',
    '030000822000000000000000000000000000000000000000000000000018c7efffc0000000000000007fffffffe',
    '00000000600000000000000000000000000000000000000000000000001f3fffffc0000000000000007fffffffe',
    '00000003e0000000000000000000000000000000000000000000000000033ffffff0000000000000007fffffffe',
    '80000004c0000000000000000000000000000000000000000000000000001ffffff8000000000000003fffffffe',
    'e0000300c0000000000000000000000000000000000000000000000000001ffffffc000000000000000fffffffe',
    'f000078000000000000000000000000000000000000000000000000000001fffffffe000000000000007ffe07fe',
    '70001f8000000000000000000000000000000000000000000000000000000ffffffff800000000000001e1803fe',
    '78001f0000000000000000000000000000000000000000000000000000001ffffffffc00000000000000000003e',
    '38003e0000000000000000000000000000000000000000000000000000001ffffffffe00000000000000000001e',
    '3801ff0000000000000000000000000000000000000000000000000000003ffffffffe00000000000000000000e',
    'ec01ff0000000000000000000000000000000000000000000000000000003ffffffffe00000000000000000001e',
    'f00fff8084000000000000000000000000000000000000000000000000007fffffffff00000000000000000001e',
    'f80ffe110400000000000000000000000000000000000000000000000000fffffffffe00000000000000000001e'
  ];

  function X(lon) { return MX + (lon - LON0) * PPD; }
  function Y(lat) { return MY + (LAT0 - lat) * PPD; }
  var DOTS = (function () {
    var out = [];
    for (var r = 0; r < LAND_ROWS.length; r++) for (var c = 0; c < LAND_COLS; c++) {
      if ((parseInt(LAND_ROWS[r].charAt(c >> 2), 16) >> (3 - (c & 3))) & 1) {
        out.push(X(LON0 + (c + 0.5) * LAND_STEP), Y(LAT0 - (r + 0.5) * LAND_STEP));
      }
    }
    return out;
  })();

  var STOPS = [
    { lon: 120.2, lat: 23.0, bx: -16, by: -12 },   // Tainan
    { lon: 276.4, lat: 37.3, bx: 16, by: -12 },    // Oneida, Kentucky
    { lon: 236.7, lat: 44.6, bx: -18, by: -8 },    // Corvallis, Oregon
    { lon: 238.1, lat: 37.3, bx: -18, by: 6 }      // San Jose
  ];
  var LEGS = [{ a: 0, b: 1, t0: 1.2, t1: 3.4, lift: 190, side: 0 }, { a: 1, b: 2, t0: 4.2, t1: 5.4, lift: 46, side: 0 },
              { a: 2, b: 3, t0: 6.2, t1: 6.9, lift: 0, side: -13 }];
  var T = [0.5, 3.4, 5.4, 6.9, 8.4];
  var COLS = [
    { year: '1963', place: 'TAINAN, TAIWAN', desc: ['Born'] },
    { year: '~1973', place: 'KENTUCKY, USA', desc: ['Sent to boarding', 'school at age 9'] },
    { year: '1984', place: 'OREGON STATE', desc: ['Electrical', 'engineering degree'] },
    { year: '1993', place: 'SAN JOSE, CA', desc: ['NVIDIA founded in', 'a Denny’s booth'] },
    { year: '2025', place: '$5 TRILLION', desc: ['First company ever', 'to reach that value'] }
  ];
  STOPS.forEach(function (s) { s.x = X(s.lon); s.y = Y(s.lat); });
  LEGS.forEach(function (l) {
    var a = STOPS[l.a], b = STOPS[l.b];
    l.cx = (a.x + b.x) / 2 + l.side; l.cy = (a.y + b.y) / 2 - l.lift;
    l.at = function (u) {
      var v = 1 - u;
      return [v * v * a.x + 2 * v * u * l.cx + u * u * b.x, v * v * a.y + 2 * v * u * l.cy + u * u * b.y];
    };
  });

  Art.journey = function (el) {
    var raf = 0, running = false, t0 = 0, idleT = T_STILL, idleStill = true;
    var S = stage(el, function () { if (!running) draw(idleT, idleStill); });

    function draw(t, still) {
      if (S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, i, k;
      begin(S);
      ctx.textBaseline = 'alphabetic';

      // ---- title
      ctx.textAlign = 'left';
      type(ctx, 600, 18, 4); ctx.fillStyle = GREEN; ctx.fillText('THE JOURNEY', 32, 34);
      type(ctx, 900, 34, -0.5); ctx.fillStyle = WHITE; ctx.fillText('Jensen Huang, 1963 – 2025', 32, 76);

      // ---- map
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      for (i = 0; i < DOTS.length; i += 2) ctx.fillRect(DOTS[i] - 1.15, DOTS[i + 1] - 1.15, 2.3, 2.3);
      ctx.textAlign = 'center'; type(ctx, 400, 15, 6); ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillText('PACIFIC OCEAN', X(190), Y(31));

      // ---- route
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      LEGS.forEach(function (l) {
        var u = still ? 1 : smooth((t - l.t0) / (l.t1 - l.t0));
        if (u <= 0) return;
        for (var pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? GREEN : 'rgba(198,243,107,0.16)'; ctx.lineWidth = pass ? 2.4 : 7;
          ctx.beginPath(); ctx.moveTo(STOPS[l.a].x, STOPS[l.a].y);
          for (var s = 1; s <= 48; s++) { var p = l.at(u * s / 48); ctx.lineTo(p[0], p[1]); }
          ctx.stroke();
        }
        if (u < 1) { var h = l.at(u); ctx.fillStyle = WHITE; ctx.beginPath(); ctx.arc(h[0], h[1], 4.5, 0, 6.2832); ctx.fill(); }
      });

      // ---- stops
      var a5 = still ? 1 : clamp((t - T[4]) / 0.5);
      STOPS.forEach(function (s, n) {
        var a = still ? 1 : clamp((t - T[n]) / 0.4);
        if (a <= 0) return;
        var col = n === 3 && a5 > 0.5 ? GOLD : GREEN;
        if (!still && t - T[n] < 0.9) {            // arrival ring
          var q = (t - T[n]) / 0.9;
          ctx.strokeStyle = 'rgba(198,243,107,' + (0.7 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(s.x, s.y, 7 + q * 20, 0, 6.2832); ctx.stroke();
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = BG; ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(s.x, s.y, 8.5, 0, 6.2832); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(s.x, s.y, 3.6, 0, 6.2832); ctx.fill();
        type(ctx, 600, 20, 0); ctx.textAlign = 'center';
        ctx.fillText(n === 3 && a5 > 0.5 ? '4 · 5' : String(n + 1), s.x + s.bx * 1.5 + (n === 3 && a5 > 0.5 ? -18 : 0), s.y + s.by * 1.5 + 7);
        ctx.globalAlpha = 1;
      });
      if (a5 > 0) {                                 // the $5 trillion marker
        var s4 = STOPS[3];
        ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.globalAlpha = a5;
        ctx.beginPath(); ctx.arc(s4.x, s4.y, 15, 0, 6.2832); ctx.stroke();
        if (!still && t - T[4] < 1.4) {
          var q5 = (t - T[4]) / 1.4;
          ctx.globalAlpha = 0.8 * (1 - q5);
          ctx.beginPath(); ctx.arc(s4.x, s4.y, 12 + q5 * 46, 0, 6.2832); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // ---- timeline
      var lineY = 496, cw = (STORY_W - 32) / 5;
      function cx(n) { return 32 + cw / 2 + n * cw; }
      var prog = 0;
      if (still) prog = 4;
      else {
        for (i = 0; i < 3; i++) if (t > LEGS[i].t0) prog = i + smooth((t - LEGS[i].t0) / (LEGS[i].t1 - LEGS[i].t0));
        if (t > 7.6) prog = 3 + smooth((t - 7.6) / 0.8);
      }
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.moveTo(cx(0), lineY); ctx.lineTo(cx(4), lineY); ctx.stroke();
      if (prog > 0) {
        ctx.lineWidth = 1.6; ctx.strokeStyle = GREEN;
        ctx.beginPath(); ctx.moveTo(cx(0), lineY); ctx.lineTo(cx(0) + prog * cw, lineY); ctx.stroke();
      }
      COLS.forEach(function (c, n) {
        var a = still ? 1 : clamp((t - T[n]) / 0.5), col = n === 4 ? GOLD : GREEN, x = cx(n);
        ctx.fillStyle = BG; ctx.strokeStyle = a > 0 ? col : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, lineY, 15, 0, 6.2832); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; type(ctx, 600, 18, 0);
        ctx.fillStyle = a > 0 ? col : 'rgba(255,255,255,0.35)'; ctx.fillText(String(n + 1), x, lineY + 6.5);
        if (a <= 0) return;
        var rise = (1 - smooth(a)) * 8;
        ctx.globalAlpha = a;
        type(ctx, 900, 46, -1); ctx.fillStyle = col; ctx.fillText(c.year, x, 570 + rise);
        type(ctx, 700, 15, 0.5); ctx.fillStyle = WHITE; ctx.fillText(c.place, x, 606 + rise);
        type(ctx, 400, 16.5, 0); ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (k = 0; k < c.desc.length; k++) ctx.fillText(c.desc[k], x, 636 + k * 23 + rise);
        ctx.globalAlpha = 1;
      });
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    function frame(now) {
      if (!running) return;
      var t = Math.max(0, now - t0) / 1000;
      if (t > T_END + 1.5) { running = false; raf = 0; draw(T_STILL, true); return; }   // finished: hold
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
