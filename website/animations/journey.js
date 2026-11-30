/* journey — Jensen Huang's path as a route on a stylised, Pacific-centred dot map.
 * Plays once (~10 s) and holds. Coastlines are hand-simplified: a diagram, not a survey map.
 * API: window.Art.journey(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#07080a', GREEN = '#76ff03', GOLD = '#ffd60a', WHITE = '#ffffff';
  var SANS = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
  var DW = 1280, DH = 720;
  var LON0 = 95, LAT0 = 68, PPD = 5.79, MX = 32, MY = 96;   // map frame: 95E..305E, 68N..8N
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
    ctx.font = weight + ' ' + size + 'px ' + SANS;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (track || 0) + 'px';
  }

  // ---- simplified land outlines, [lon (0..360 east), lat]
  var LAND = [
    // East Asia mainland
    [[95,72],[180,69],[190,66.5],[187,64.5],[179,62.5],[170,60],[164,59.5],[163,57.5],[162,55],[160,53],[156.8,51],
     [155.6,54],[155.8,57],[159,60],[163.5,61.8],[160,61.5],[156,61],[152,59],[143,59.3],[138,56],[137.5,54],[141,53],
     [140.5,50],[138,46.5],[135.5,44],[132,43],[130.5,42.3],[129.5,40.5],[127.5,39.5],[129.3,37],[129.3,35.2],
     [126.5,34.4],[126.3,37],[125,38],[124.6,39.8],[121.5,39],[122,40.5],[119,39.5],[117.8,38.5],[119,37.3],
     [122.5,37.3],[120.5,36],[119.3,35],[120.8,33],[121.8,31],[121.8,29.5],[120.5,27.5],[119.3,25.5],[117.5,23.8],
     [114.2,22.3],[110.5,21.2],[110,20.3],[108.5,21.6],[106.7,20.5],[105.8,19],[107.5,16.5],[109.3,13],[109,11.5],
     [106.8,10.3],[105,8.7],[104.8,10.2],[102.8,11.8],[100.9,13.3],[100,11.5],[99.3,9.2],[100.5,7],[103.4,1.5],
     [101.3,2.8],[100.3,5.8],[98.3,8.3],[98.6,12],[97.6,16.5],[95,16]],
    [[108.7,20],[110.6,20.1],[110.9,19],[109.6,18.2],[108.6,19]],                                   // Hainan
    [[121.5,25.3],[122,24.6],[121.4,23],[120.8,21.9],[120.1,23],[120.6,24.4],[121,25.1]],            // Taiwan
    [[141.9,45.4],[145.3,43.8],[143.2,42],[140.3,41.6],[140,43.2]],                                  // Hokkaido
    [[141.4,41.4],[142,39.5],[141,37.5],[140.8,35.7],[139,34.8],[136.8,34.4],[135.2,33.6],[133,33.2],[131,34],
     [131.3,34.8],[133.2,35.6],[136,35.7],[136.8,37.2],[138.5,37.4],[139.8,39.5],[140,40.6]],        // Honshu + Shikoku
    [[131,33.9],[131.8,32.8],[131,31.3],[130.2,31.3],[129.8,33.2]],                                  // Kyushu
    [[142.1,54.3],[143.3,52],[143.2,49.3],[142.6,46.6],[142,46],[142,50],[141.8,53]],                // Sakhalin
    [[120.6,18.5],[122.2,18.4],[122.2,16.5],[121.6,14.2],[124,13],[123.9,12.6],[120.6,14.3],[120,16.2]], // Luzon
    [[123,11.2],[125.5,11.6],[125.5,9.8],[126.5,7.5],[125.5,6.2],[124,7],[122.2,7.3],[123.2,9.6]],   // Visayas + Mindanao
    // North + Central America
    [[203,72],[192.5,68.3],[194,66.5],[192,65.6],[195,64.5],[199,64.6],[196,63],[194.5,61.5],[198,59],[202,58.7],
     [201.5,57],[197,55],[202,56.5],[206,58.5],[208,60.5],[212,60],[214,60.2],[220,59.8],[224,58],[226.5,56],
     [229.5,54.3],[232,51.5],[235,49.3],[235.3,48.3],[236,46.2],[235.6,43],[235.8,40.4],[237.5,37.8],[238.2,36.6],
     [239.5,34.5],[241.8,34],[242.8,32.6],[244,30.5],[245.8,27.8],[248,24.8],[250.2,22.9],[250.6,24.2],[248.7,26.7],
     [247.2,29.5],[245.3,31.5],[247.5,30.5],[249.5,27.5],[252,24.8],[254.3,21.5],[254.5,20],[257.5,18],[260,16.8],
     [263.5,15.7],[265.5,16.2],[267.8,14.5],[270.5,13.2],[272.5,13],[274.5,11],[277,8.3],[280,7.5],[282.5,8],
     [282.8,9],[280.2,9.6],[277.5,9.2],[276.3,11],[276.6,15],[272,15.8],[271.5,16.2],[272.3,18.5],[273.2,21.5],
     [270,21.3],[269.5,19],[268,18.5],[265.5,18.5],[264,19],[262.7,21.5],[262.3,25],[262.8,27.8],[265.3,29.4],
     [268,29.6],[270.5,29.2],[271.5,30.3],[274.5,30],[276,29.9],[277.3,29],[277.3,27.5],[278.2,25.8],[279,25.2],
     [279.9,25.8],[279.9,27],[278.7,30.5],[279,32],[281,33.8],[284.4,35.2],[284,37],[286,39.5],[286,40.6],
     [290,41.6],[289.2,43.5],[293,44.8],[295,43.6],[300,45.7],[300.2,47],[295.3,47.2],[293.5,49],[300,50.2],
     [304.4,51.5],[304.4,52],[302,54],[298.5,56.5],[295.5,60.3],[290,58.5],[292,61],[282,62.4],[281.8,58.5],
     [283.5,55],[281,51.3],[277.5,55],[274.5,56.8],[267.5,58.8],[265.5,61],[269,64],[272,66],[278,68.5],[280,72]],
    [[284,65],[290,62.8],[295.5,62],[298,66.5],[292,70],[282,72],[280,69.5]],                         // Baffin
    [[275,22],[277,23.1],[282,21.5],[285.8,20.2],[282.5,19.9],[279,21.6]],                           // Cuba
    [[285.6,19.8],[291.6,18.6],[291,18.2],[285.5,18.3]],                                             // Hispaniola
    [[301,47.6],[304.5,46.8],[306.5,48.5],[304,51.5]]                                                // Newfoundland
  ];
  var ISLETS = [[204.5,19.6],[203.6,20.8],[202,21.4],[200.4,22],[194,53.9],[188,52.8],[183,51.8],[178,51.8],[173,52.8]];

  function X(lon) { return MX + (lon - LON0) * PPD; }
  function Y(lat) { return MY + (LAT0 - lat) * PPD; }
  function inside(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  var DOTS = (function () {
    var out = [], step = 1.5, i;
    for (var lat = 67.25; lat > 8; lat -= step) for (var lon = 95.75; lon < 305; lon += step) {
      for (i = 0; i < LAND.length; i++) if (inside(LAND[i], lon, lat)) { out.push(X(lon), Y(lat)); break; }
    }
    for (i = 0; i < ISLETS.length; i++) out.push(X(ISLETS[i][0]), Y(ISLETS[i][1]));
    return out;
  })();

  var STOPS = [
    { lon: 120.2, lat: 23.0, bx: -16, by: -12 },   // Tainan
    { lon: 276.4, lat: 37.3, bx: 16, by: -12 },    // Oneida, Kentucky
    { lon: 236.7, lat: 44.6, bx: -18, by: -8 },    // Corvallis, Oregon
    { lon: 238.1, lat: 37.3, bx: -18, by: 6 }      // San Jose
  ];
  var LEGS = [{ a: 0, b: 1, t0: 1.2, t1: 3.4, lift: 230, side: 0 }, { a: 1, b: 2, t0: 4.2, t1: 5.4, lift: 60, side: 0 },
              { a: 2, b: 3, t0: 6.2, t1: 6.9, lift: 0, side: -16 }];
  var T = [0.5, 3.4, 5.4, 6.9, 8.4];
  var COLS = [
    { year: '1963', place: 'TAINAN, TAIWAN', desc: ['Born'] },
    { year: '~1973', place: 'KENTUCKY, USA', desc: ['Sent to boarding school', 'at age 9'] },
    { year: '1984', place: 'OREGON STATE', desc: ['Electrical engineering', 'degree'] },
    { year: '1993', place: 'SAN JOSE, CALIFORNIA', desc: ['NVIDIA founded', 'in a Denny’s booth'] },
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
      type(ctx, 600, 18, 4); ctx.fillStyle = GREEN; ctx.fillText('THE JOURNEY', MX, 34);
      type(ctx, 400, 36, 0); ctx.fillStyle = WHITE; ctx.fillText('Jensen Huang, 1963 – 2025', MX, 76);

      // ---- map
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      for (i = 0; i < DOTS.length; i += 2) ctx.fillRect(DOTS[i] - 1.4, DOTS[i + 1] - 1.4, 2.8, 2.8);
      ctx.textAlign = 'center'; type(ctx, 400, 15, 6); ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillText('PACIFIC OCEAN', X(190), Y(31));

      // ---- route
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      LEGS.forEach(function (l) {
        var u = still ? 1 : smooth((t - l.t0) / (l.t1 - l.t0));
        if (u <= 0) return;
        for (var pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? GREEN : 'rgba(118,255,3,0.16)'; ctx.lineWidth = pass ? 2.4 : 7;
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
          ctx.strokeStyle = 'rgba(118,255,3,' + (0.7 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 1;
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
      var lineY = 496, cw = DW / 5;
      function cx(n) { return cw / 2 + n * cw; }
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
        type(ctx, 400, 54, 0); ctx.fillStyle = col; ctx.fillText(c.year, x, 574 + rise);
        type(ctx, 600, 19, 0.8); ctx.fillStyle = WHITE; ctx.fillText(c.place, x, 610 + rise);
        type(ctx, 400, 21, 0); ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (k = 0; k < c.desc.length; k++) ctx.fillText(c.desc[k], x, 644 + k * 27 + rise);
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
