/* trillionScale — $5 trillion as a physical thing: a stack of $100 bills rising from the ground,
 * past the tallest building, Everest, an airliner and the ISS, to about 5,460 km.
 * The camera zooms out so the stack always fills the view; the Earth is drawn to true scale,
 * so its curve appears by itself. Load earthLand.js first for the realistic globe (it falls back to a plain one). Plays once (~10 s) and holds.
 *   5e12 / 100 = 5e10 bills x 0.109 mm = 5,450 km (shown as ~5,460 km, about 13x the ISS)
 *   5e12 seconds / 31,557,600 = ~158,400 years
 * API: window.Art.trillionScale(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#121212', LIME = '#c6f36b', GOLD = '#ffd60a', WHITE = '#ffffff', DIM = 'rgba(255,255,255,0.55)';
  var DISPLAY = '"Archivo","Franklin Gothic Heavy","Arial Black",Impact,sans-serif';
  var LABEL = '"Archivo Narrow","Franklin Gothic Medium Cond","Arial Narrow",sans-serif';
  var DW = 1280, DH = 720, TAU = Math.PI * 2;
  var GX = 660, GY = 610, TOP = 150;           // stack foot and where its tip is held on screen
  var H0 = 0.02, H1 = 5460, R_EARTH = 6371;    // km
  var T_RISE0 = 0.7, T_RISE1 = 8.3, T_END = 10.4, T_STILL = 12;
  var MARKS = [
    { h: 0.828, text: 'TALLEST BUILDING', sub: '828 m', kind: 'tower' },
    { h: 8.849, text: 'EVEREST', sub: '8.8 km', kind: 'peak' },
    { h: 11, text: 'AIRLINER', sub: '11 km', kind: 'plane' },
    { h: 100, text: 'EDGE OF SPACE', sub: '100 km', kind: 'line' },
    { h: 400, text: 'SPACE STATION', sub: '400 km', kind: 'iss' }
  ];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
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
  function type(ctx, family, weight, size, track) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (track || 0) + 'px';
  }
  function altitude(km) {
    if (km < 1) return fmt(km * 1000) + ' m';
    if (km < 100) return km.toFixed(1) + ' km';
    return fmt(km) + ' km';
  }

  // ---- the Earth as seen from the side, with the stack's foot (California) on the top limb.
  // Orthographic globe: Natural Earth land mask, latitude-banded land colour, noise clouds, day-side lighting.
  var TEX_R = 760, earthTex = null;
  function hash3(i, j, k) {
    var n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise3(x, y, z) {
    var i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    function L(a, b, t) { return a + (b - a) * t; }
    return L(L(L(hash3(i, j, k), hash3(i + 1, j, k), u), L(hash3(i, j + 1, k), hash3(i + 1, j + 1, k), u), v),
             L(L(hash3(i, j, k + 1), hash3(i + 1, j, k + 1), u), L(hash3(i, j + 1, k + 1), hash3(i + 1, j + 1, k + 1), u), v), w);
  }
  function fbm(x, y, z) { return noise3(x, y, z) * 0.5 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.27 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15 + noise3(x * 8.7, y * 8.7, z * 8.7) * 0.08; }
  function vec(lat, lon) { var a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]; }
  function buildEarth() {
    var land = Art.earthLand;
    if (!land) return null;
    var cols = land.cols, rows = land.rows.length, mask = new Uint8Array(cols * rows), r, c;
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) mask[r * cols + c] = (parseInt(land.rows[r].charAt(c >> 2), 16) >> (3 - (c & 3))) & 1;
    function landAt(lat, lon) {                    // bilinear, so coasts are soft rather than blocky
      var fx = (lon + 180) / land.step - 0.5, fy = (90 - lat) / land.step - 0.5;
      var x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
      function m(x, y) { y = y < 0 ? 0 : y >= rows ? rows - 1 : y; return mask[y * cols + ((x % cols) + cols) % cols]; }
      return (m(x0, y0) * (1 - ax) + m(x0 + 1, y0) * ax) * (1 - ay) + (m(x0, y0 + 1) * (1 - ax) + m(x0 + 1, y0 + 1) * ax) * ay;
    }
    // basis: up = the stack's foot (San Jose), forward = towards the viewer (over Brazil / the Atlantic)
    var P = vec(37.3, -121.9), C = vec(-8, -48), d = C[0] * P[0] + C[1] * P[1] + C[2] * P[2];
    var F = [C[0] - d * P[0], C[1] - d * P[1], C[2] - d * P[2]], fl = Math.hypot(F[0], F[1], F[2]);
    F = [F[0] / fl, F[1] / fl, F[2] / fl];
    var R = [P[1] * F[2] - P[2] * F[1], P[2] * F[0] - P[0] * F[2], P[0] * F[1] - P[1] * F[0]];
    var Lx = -0.34, Ly = 0.6, Lz = 0.72, ll = Math.hypot(Lx, Ly, Lz); Lx /= ll; Ly /= ll; Lz /= ll;
    var size = TEX_R * 2, cv = document.createElement('canvas'); cv.width = cv.height = size;
    var x2 = cv.getContext('2d'), img = x2.createImageData(size, size), px = img.data;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var sx = (x + 0.5 - TEX_R) / TEX_R, sy = (TEX_R - y - 0.5) / TEX_R, rr = sx * sx + sy * sy;
      if (rr > 1) continue;
      var sz = Math.sqrt(1 - rr);
      var wx = sx * R[0] + sy * P[0] + sz * F[0], wy = sx * R[1] + sy * P[1] + sz * F[1], wz = sx * R[2] + sy * P[2] + sz * F[2];
      var lat = Math.asin(wz) * 180 / Math.PI, lon = Math.atan2(wy, wx) * 180 / Math.PI, al = Math.abs(lat);
      var f = landAt(lat, lon), ld = smooth((f - 0.25) / 0.5), n1 = fbm(wx * 5 + 9, wy * 5 + 3, wz * 5 + 7);
      // ocean: deep blue, paler on the shelves
      var cr = 10 + 22 * f, cg = 44 + 60 * f, cb = 104 + 60 * f;
      if (ld > 0) {
        var arid = smooth((al - 12) / 8) * (1 - smooth((al - 30) / 8)) * smooth((n1 - 0.35) / 0.3);
        var lr = 52 + 104 * arid + 30 * (n1 - 0.5), lg = 98 + 34 * arid + 36 * (n1 - 0.5), lb = 48 + 38 * arid;
        var ice = smooth((al - 62 + 10 * (n1 - 0.5)) / 9);
        lr += (236 - lr) * ice; lg += (240 - lg) * ice; lb += (244 - lb) * ice;
        cr += (lr - cr) * ld; cg += (lg - cg) * ld; cb += (lb - cb) * ld;
      } else {
        var seaIce = smooth((al - 70) / 8); cr += (225 - cr) * seaIce; cg += (232 - cg) * seaIce; cb += (240 - cb) * seaIce;
      }
      // clouds: wisps stretched along the latitude bands
      var cl = fbm(wx * 3.1 + 40, wy * 3.1 + 17, wz * 6.5 + 5) * 0.75 + fbm(wx * 9 + 2, wy * 9 + 8, wz * 14 + 1) * 0.25;
      var ca = smooth((cl - 0.5) / 0.16) * 0.82;
      cr += (246 - cr) * ca; cg += (248 - cg) * ca; cb += (250 - cb) * ca;
      // light: sun up and to the left, a little ocean glint, blue haze towards the limb
      var diff = Math.max(0, sx * Lx + sy * Ly + sz * Lz), lit = 0.07 + 1.02 * Math.pow(diff, 0.8);
      cr *= lit; cg *= lit; cb *= lit;
      var haze = Math.pow(1 - sz, 2.6) * (0.25 + 0.75 * diff);
      cr += (120 - cr) * haze * 0.75; cg += (178 - cg) * haze * 0.75; cb += (255 - cb) * haze * 0.75;
      var o = (y * size + x) * 4, edge = clamp((1 - Math.sqrt(rr)) * TEX_R);
      px[o] = cr > 255 ? 255 : cr; px[o + 1] = cg > 255 ? 255 : cg; px[o + 2] = cb > 255 ? 255 : cb; px[o + 3] = 255 * edge;
    }
    x2.putImageData(img, 0, 0);
    return cv;
  }
  var STARS = (function () {
    var out = [], a = 12345;
    function rnd() { a = (Math.imul(a, 1664525) + 1013904223) | 0; return (a >>> 0) / 4294967296; }
    for (var i = 0; i < 150; i++) out.push([rnd() * DW, rnd() * DH, 0.6 + rnd() * 1.1, 0.25 + rnd() * 0.6]);
    return out;
  })();
  var GROUND = '#24402a';

  Art.trillionScale = function (el) {
    var raf = 0, running = false, t0 = 0, idleT = T_STILL, idleStill = true;
    var S = stage(el, function () { if (!running) draw(idleT, idleStill); });

    function draw(t, still) {
      if (S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH), i;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = BG; ctx.fillRect(0, 0, S.w, S.h);
      ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();
      if (still) t = T_STILL;
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.textBaseline = 'alphabetic';

      // stack height grows at a steady rate on a log scale; the camera keeps its tip at TOP
      var rise = smooth((t - T_RISE0) / (T_RISE1 - T_RISE0));
      var H = Math.exp(Math.log(H0) + (Math.log(H1) - Math.log(H0)) * rise);
      var s = (GY - TOP) / H;                         // pixels per km
      function Y(h) { return GY - h * s; }

      // ---- space, sky and the Earth, all true scale (flat until the view is thousands of km tall)
      var re = R_EARTH * s, atm = 100 * s, i2;
      if (earthTex === null) earthTex = buildEarth() || false;
      var starA = smooth((H - 60) / 500);
      if (starA > 0) {
        for (i2 = 0; i2 < STARS.length; i2++) {
          ctx.fillStyle = 'rgba(255,255,255,' + (STARS[i2][3] * starA).toFixed(3) + ')';
          ctx.fillRect(STARS[i2][0], STARS[i2][1], STARS[i2][2], STARS[i2][2]);
        }
      }
      // the 100 km shell of air: fills the whole view near the ground, shrinks to a thin blue line from space
      var sky;
      if (re > 60000) { sky = ctx.createLinearGradient(0, GY - atm, 0, GY); }
      else { sky = ctx.createRadialGradient(GX, GY + re, re, GX, GY + re, re + Math.max(atm, 5)); }
      if (re > 60000) { sky.addColorStop(0, 'rgba(70,120,200,0)'); sky.addColorStop(0.55, 'rgba(70,120,200,0.14)'); sky.addColorStop(1, 'rgba(84,138,214,0.34)'); }
      else { sky.addColorStop(0, 'rgba(130,190,255,0.7)'); sky.addColorStop(0.35, 'rgba(86,150,240,0.28)'); sky.addColorStop(1, 'rgba(86,150,240,0)'); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, DW, DH);
      if (re > 60000) {
        ctx.fillStyle = GROUND; ctx.fillRect(0, GY, DW, DH - GY);
        ctx.fillStyle = 'rgba(150,200,255,0.35)'; ctx.fillRect(0, GY - 1, DW, 1.5);
      } else {
        ctx.fillStyle = GROUND; ctx.beginPath(); ctx.arc(GX, GY + re, re, 0, TAU); ctx.fill();
        if (earthTex && re < 9000) {
          ctx.globalAlpha = smooth((9000 - re) / 5000);
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(earthTex, GX - re, GY, re * 2, re * 2);
          ctx.globalAlpha = 1;
        }
      }

      // ---- decade rules: 1 m ... 1,000 km
      type(ctx, LABEL, 600, 15, 1.5); ctx.textAlign = 'right';
      for (var d = -3; d <= 3; d++) {
        var hd = Math.pow(10, d), yd = Y(hd), gap = GY - yd;
        if (gap < 46 || yd < 96) continue;
        var a = clamp((gap - 46) / 40) * clamp((yd - 96) / 40);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.1 * a).toFixed(3) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(GX + 30, yd); ctx.lineTo(DW - 110, yd); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,' + (0.4 * a).toFixed(3) + ')';
        ctx.fillText(altitude(hd), DW - 40, yd + 5);
      }

      // ---- landmarks, all at their true height
      for (i = 0; i < MARKS.length; i++) {
        var m = MARKS[i], ym = Y(m.h), px = m.h * s;
        if (H < m.h * 0.45) continue;
        var am = clamp((H / m.h - 0.45) / 0.35) * clamp((px - 40) / 30);   // fades in, then out when it sinks to the ground
        if (i === MARKS.length - 1 && rise >= 1) am = Math.max(am, 1);
        if (am <= 0.01) continue;
        var lx = GX + 150;
        ctx.globalAlpha = am;
        if (m.kind === 'tower') {
          var bw = Math.max(1.2, 0.07 * s);
          ctx.fillStyle = '#5b5b5b';
          ctx.beginPath(); ctx.moveTo(lx - bw, GY); ctx.lineTo(lx - bw * 0.55, GY - px * 0.45); ctx.lineTo(lx - bw * 0.2, GY - px * 0.8);
          ctx.lineTo(lx, ym); ctx.lineTo(lx + bw * 0.2, GY - px * 0.8); ctx.lineTo(lx + bw * 0.55, GY - px * 0.45); ctx.lineTo(lx + bw, GY); ctx.closePath(); ctx.fill();
        } else if (m.kind === 'peak') {
          var mw = 6 * s; lx += 70;
          ctx.fillStyle = '#3d423e';
          ctx.beginPath(); ctx.moveTo(lx - mw, GY); ctx.lineTo(lx - mw * 0.45, GY - px * 0.5); ctx.lineTo(lx - mw * 0.2, GY - px * 0.42);
          ctx.lineTo(lx, ym); ctx.lineTo(lx + mw * 0.3, GY - px * 0.55); ctx.lineTo(lx + mw * 0.6, GY - px * 0.3); ctx.lineTo(lx + mw, GY); ctx.closePath(); ctx.fill();
          lx -= 70;
        } else if (m.kind === 'plane') {
          var ax = lx - 60 + ((t * 46) % 150);
          ctx.fillStyle = WHITE;
          ctx.beginPath(); ctx.moveTo(ax + 13, ym); ctx.lineTo(ax + 6, ym - 2.2); ctx.lineTo(ax - 11, ym - 2.2); ctx.lineTo(ax - 15, ym - 8);
          ctx.lineTo(ax - 12, ym - 8); ctx.lineTo(ax - 8, ym - 2.2); ctx.lineTo(ax - 8, ym + 1.5); ctx.lineTo(ax + 9, ym + 1.5); ctx.closePath(); ctx.fill();
          ctx.fillRect(ax - 4, ym, 9, 1.6);
        } else if (m.kind === 'iss') {
          ctx.fillStyle = WHITE; ctx.fillRect(lx - 14, ym - 1, 28, 2); ctx.fillRect(lx - 3, ym - 4, 6, 8);
          ctx.fillStyle = '#6cc6ff'; ctx.fillRect(lx - 16, ym - 7, 7, 14); ctx.fillRect(lx + 9, ym - 7, 7, 14);
        } else {
          ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(108,198,255,0.7)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(GX + 30, ym); ctx.lineTo(lx + 60, ym); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(lx + 70, ym); ctx.lineTo(lx + 104, ym); ctx.stroke();
        ctx.textAlign = 'left';
        type(ctx, LABEL, 700, 21, 2); ctx.fillStyle = WHITE; ctx.fillText(m.text, lx + 114, ym + 3);
        type(ctx, LABEL, 600, 18, 1); ctx.fillStyle = DIM; ctx.fillText(m.sub, lx + 114, ym + 25);
        ctx.globalAlpha = 1;
      }

      // ---- the stack
      var sw = Math.max(5, 0.000156 * s);           // a bill is 156 mm wide; never thinner than 5 px
      ctx.fillStyle = '#9fc257'; ctx.fillRect(GX - sw / 2, TOP, sw, GY - TOP);
      ctx.fillStyle = LIME; ctx.fillRect(GX - sw / 2, TOP, sw, 3);
      ctx.strokeStyle = 'rgba(18,18,18,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath();                                // banding, so it reads as a stack rather than a pole
      for (var yy = GY - ((t * 90) % 9); yy > TOP + 4; yy -= 9) { ctx.moveTo(GX - sw / 2, yy); ctx.lineTo(GX + sw / 2, yy); }
      ctx.stroke();
      ctx.strokeStyle = LIME; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(GX + sw / 2 + 6, TOP); ctx.lineTo(GX + 150, TOP); ctx.stroke();
      ctx.textAlign = 'left';
      type(ctx, DISPLAY, 900, 46, -0.5); ctx.fillStyle = LIME;
      ctx.fillText(rise >= 1 ? '≈ 5,460 km' : altitude(H), GX + 162, TOP + 16);
      var endA = still ? 1 : smooth((t - 8.5) / 0.6);
      if (endA > 0) {
        ctx.globalAlpha = endA; type(ctx, LABEL, 700, 22, 1.5); ctx.fillStyle = WHITE;
        ctx.fillText('≈ 13 × THE SPACE STATION’S HEIGHT', GX + 164, TOP + 50);
        ctx.globalAlpha = 1;
      }

      // ---- left column: the money
      var money = rise >= 1 ? 5e12 : H / H1 * 5e12;
      type(ctx, LABEL, 700, 20, 3); ctx.fillStyle = DIM; ctx.fillText('A STACK OF $100 BILLS', 56, 86);
      type(ctx, DISPLAY, 900, 50, -1); ctx.fillStyle = WHITE;
      var mtxt = '$' + fmt(money), mw2 = ctx.measureText(mtxt).width;
      if (mw2 > 560) type(ctx, DISPLAY, 900, 50 * 560 / mw2, -1);
      ctx.fillText(mtxt, 54, 146);
      type(ctx, LABEL, 600, 20, 1); ctx.fillStyle = DIM;
      ctx.fillText(fmt(money / 100) + ' bills, each 0.109 mm thick', 56, 178);

      var yearsA = still ? 1 : smooth((t - 9.0) / 0.7);
      if (yearsA > 0) {
        ctx.globalAlpha = yearsA;
        ctx.fillStyle = BG; ctx.fillRect(40, 372, 540, 190);
        ctx.fillStyle = GOLD; ctx.fillRect(56, 388, 64, 4);
        type(ctx, LABEL, 700, 26, 1.5); ctx.fillStyle = WHITE; ctx.fillText('COUNTING $1 PER SECOND', 56, 434);
        type(ctx, DISPLAY, 900, 68, -1.5); ctx.fillStyle = GOLD; ctx.fillText('~158,000 years', 53, 506);
        type(ctx, LABEL, 600, 20, 1); ctx.fillStyle = DIM; ctx.fillText('without stopping to sleep', 56, 540);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    function frame(now) {
      if (!running) return;
      var t = Math.max(0, now - t0) / 1000;
      if (t > T_END) { running = false; raf = 0; draw(T_STILL, true); return; }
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
