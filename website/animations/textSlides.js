/* textSlides — four animated slides for the light deck theme, each playing once and holding:
 *   Art.bets       slide 6   the company's pulse: nearly flat in the 1990s, then each bet is a bigger beat
 *   Art.money      slide 11  one day at NVIDIA, and four years of revenue as growing stacks
 *   Art.risks      slide 12  money that goes in circles, and China
 *   Art.questions  slide 21  four open questions, revealed one at a time
 *   Art.whyfly     bridge    why a fly: three links between the fly and NVIDIA
 * All text is baked in. Figures and wording come from the deck's fact sheet; nothing here is measured or looked up.
 * API: window.Art.<name>(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var C = { paper: '#F7F6F3', ink: '#16181B', text: '#3A3D42', dim: '#7A7E85', rule: '#D9D6D0', tile: '#ECEAE5', green: '#3F8F00', red: '#D23B2E', blue: '#1C6FB0', gold: '#B8860B', white: '#FFFFFF' };
  var BODY = '"Segoe UI", system-ui, sans-serif', BLACK = '"Segoe UI Black", "Arial Black", sans-serif', SEMI = '"Segoe UI Semibold", "Segoe UI", sans-serif';
  var DW = 1920, DH = 1080, T_STILL = 99;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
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

  // drawing helpers bound to one context
  function kit(ctx) {
    var K = {
      T: function (str, x, y, font, color, align) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(str, x, y); },
      wrap: function (str, x, y, maxW, lh, font, color, align) {
        ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left';
        var words = str.split(' '), line = '';
        words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; });
        if (line) ctx.fillText(line, x, y);
        return y;
      },
      head: function (act, title) { K.T(act, 108, 88, '600 32px ' + SEMI, C.green); K.wrap(title, 106, 158, 1710, 66, '600 54px ' + SEMI, C.ink); },
      source: function (str) { K.T(str, 108, 1046, '400 19px ' + BODY, C.dim); },
      card: function (x, y, w, h, bar) {
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.11)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
        ctx.fillStyle = C.white; ctx.fillRect(x, y, w, h); ctx.restore();
        if (bar) { ctx.fillStyle = bar; ctx.fillRect(x, y, 10, h); }
      },
      ghost: function (x, y, w, h) { ctx.strokeStyle = C.rule; ctx.lineWidth = 3; ctx.setLineDash([10, 12]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]); },
      // run fn at alpha a, risen into place
      appear: function (a, fn) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 16); fn(); ctx.restore(); },
      arrowHead: function (x, y, ang, col, s) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s, -s * 0.6); ctx.lineTo(-s, s * 0.6); ctx.closePath(); ctx.fill(); ctx.restore(); },
      // draw the first fraction u of a polyline
      part: function (pts, u) {
        var len = 0, i, d = [];
        for (i = 1; i < pts.length; i++) { d.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); len += d[i - 1]; }
        var left = len * clamp(u);
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (i = 1; i < pts.length && left > 0; i++) {
          var k = Math.min(1, left / d[i - 1]);
          ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
          left -= d[i - 1];
        }
        ctx.stroke();
      }
    };
    return K;
  }

  function make(T_END, draw) {
    return function (el) {
      var raf = 0, running = false, t0 = 0, idleT = T_STILL;
      var S = stage(el, function () { if (!running) paint(idleT); });
      function paint(t) {
        if (S.w < 40 || S.h < 40) return;
        var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH);
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
        ctx.globalAlpha = 1; ctx.fillStyle = C.paper; ctx.fillRect(0, 0, S.w, S.h);
        ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
        ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        draw(ctx, kit(ctx), t);
        ctx.globalAlpha = 1;
      }
      function frame(now) {
        if (!running) return;
        var t = Math.max(0, now - t0) / 1000;
        if (t > T_END) { running = false; raf = 0; paint(T_STILL); return; }
        raf = requestAnimationFrame(frame);
        paint(t);
      }
      function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
      function start() {
        stop(); S.measure(); idleT = T_STILL;
        if (reduced()) { paint(T_STILL); return; }
        running = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
      }
      S.measure();
      return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; S.measure(); paint(t); } };
    };
  }

  // ===================================================================== bets (slide 6)
  Art.bets = make(12, function (ctx, K, t) {
    K.head('Act 1 · The man', 'His company nearly died. Then he bet it on GPUs, years before AI needed them.');
    var Y0 = 560, X = [330, 800, 1230, 1660], AMP = [0, 46, 120, 250], COL = [C.red, C.ink, C.blue, C.green];
    function beat(x, a) { return [[x - 46, Y0], [x - 26, Y0 + a * 0.22], [x, Y0 - a], [x + 24, Y0 + a * 0.34], [x + 44, Y0]]; }
    var SEG = [
      [[108, Y0], [210, Y0], [222, Y0 - 10], [234, Y0 + 6], [246, Y0], [X[0] + 44, Y0]],          // a last weak flutter
      [[X[0] + 44, Y0]].concat(beat(X[1], AMP[1])),
      [[X[1] + 44, Y0]].concat(beat(X[2], AMP[2])),
      [[X[2] + 44, Y0]].concat(beat(X[3], AMP[3]), [[1812, Y0]])
    ];
    var DRAW = [[0.6, 2.4], [4.0, 5.0], [6.2, 7.2], [8.4, 10.0]], SHOW = [2.2, 4.8, 7.0, 9.4];
    ctx.strokeStyle = C.rule; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(108, Y0); ctx.lineTo(1812, Y0); ctx.stroke();
    SEG.forEach(function (pts, i) {
      var u = (t - DRAW[i][0]) / (DRAW[i][1] - DRAW[i][0]);
      if (u <= 0) return;
      ctx.strokeStyle = COL[i]; ctx.lineWidth = 7; K.part(pts, u);
    });
    // the countdown that nearly ran out: it drains, and stops at 30
    var k = smooth((t - 0.6) / 2.2), days = Math.round(90 - 60 * k), cx = X[0], cy = 392, r = 96;
    ctx.strokeStyle = C.tile; ctx.lineWidth = 20; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = C.red; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.25 - 0.17 * k)); ctx.stroke();
    var throb = t > 0.6 && t < 3.4 ? 1 + 0.04 * Math.sin(t * 9) : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(throb, throb);
    K.T(String(days), 0, 22, '900 84px ' + BLACK, C.red, 'center'); K.T('DAYS LEFT', 0, 56, '700 20px ' + SEMI, C.red, 'center');
    ctx.restore();
    var CARDS = [
      ['1990s', 'The first chip flops', '“30 days from going out of business.”', 'his own phrase'],
      ['2006', 'The bet: CUDA', 'GPUs can now do any maths. Investors call it a waste.'],
      ['2012', 'AlexNet', 'A breakthrough image-recognition AI, trained on two NVIDIA gaming cards.'],
      ['2022', 'ChatGPT', 'The AI boom runs on NVIDIA chips.']
    ];
    CARDS.forEach(function (c, n) {
      var x = X[n] - 195, a = smooth((t - SHOW[n]) / 0.45);
      if (a < 1) { ctx.globalAlpha = 1 - a; K.ghost(x, 690, 390, 290); K.T(c[0], x + 28, 760, '900 56px ' + BLACK, C.rule); ctx.globalAlpha = 1; }
      K.appear(a, function () {
        K.card(x, 690, 390, 290, COL[n]);
        K.T(c[0], x + 34, 760, '900 56px ' + BLACK, COL[n]);
        K.T(c[1], x + 34, 806, '600 30px ' + SEMI, C.ink);
        var y = K.wrap(c[2], x + 34, 850, 330, 33, '400 25px ' + BODY, C.text);
        if (c[3]) K.T(c[3], x + 34, y + 34, 'italic 400 21px ' + BODY, C.dim);
        ctx.strokeStyle = COL[n]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X[n], Y0 + (n ? AMP[n] * 0.34 + 10 : 14)); ctx.lineTo(X[n], 690); ctx.stroke();
      });
    });
    var b = smooth((t - 10.4) / 0.6);                // how long the bet took to pay off
    if (b > 0) {
      ctx.globalAlpha = b; ctx.strokeStyle = C.dim; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(X[1], 258); ctx.lineTo(X[1], 244); ctx.lineTo(X[3], 244); ctx.lineTo(X[3], 258); ctx.stroke();
      ctx.fillStyle = C.paper; ctx.fillRect((X[1] + X[3]) / 2 - 240, 226, 480, 36);
      K.T('16 years from the bet to the boom', (X[1] + X[3]) / 2, 254, '600 28px ' + SEMI, C.text, 'center');
      ctx.globalAlpha = 1;
    }
    K.source('NVIDIA history; interviews with Jensen Huang; Krizhevsky et al. (2012)');
  });

  // ===================================================================== money (slide 11)
  Art.money = make(11, function (ctx, K, t) {
    K.head('Act 2 · The machine', 'Last quarter NVIDIA took in $115.8 billion. That’s more than a billion dollars a day.');
    // one day at NVIDIA: the hand goes round once, and the counter passes a billion before the day is over
    K.card(108, 300, 640, 640, C.green);
    K.T('A TYPICAL DAY LAST QUARTER', 148, 362, '700 24px ' + SEMI, C.dim);
    var day = 0.85 * smooth((t - 0.8) / 8.4), cx = 428, cy = 560, r = 128, ang = -Math.PI / 2 + Math.PI * 2 * day;
    ctx.strokeStyle = C.tile; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    if (day > 0.002) { ctx.strokeStyle = C.green; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, ang); ctx.stroke(); }
    ctx.strokeStyle = C.ink; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * 92, cy + Math.sin(ang) * 92); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.fill();
    K.T('midnight', cx, cy - r - 26, '600 20px ' + SEMI, C.dim, 'center');
    K.T('+$' + fmt(1e9 * day / 0.85), 428, 790, '900 60px ' + BLACK, C.green, 'center');
    K.T('taken in as the day goes by', 428, 834, '400 26px ' + BODY, C.text, 'center');
    K.T('more than $1 billion, every day of the quarter', 428, 896, '400 22px ' + BODY, C.dim, 'center');
    // four years as stacks: one slab = $5 billion
    var DATA = [['FY2023', 27.0, 0.6, 1.6], ['FY2024', 60.9, 1.8, 3.0], ['FY2025', 130.5, 3.2, 4.8], ['FY2026', 215.9, 5.0, 7.2]], BASE = 900, X0 = 900, PITCH = 232, SW = 168;
    ctx.strokeStyle = C.rule; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(860, BASE + 4); ctx.lineTo(1812, BASE + 4); ctx.stroke();
    DATA.forEach(function (d, n) {
      var x = X0 + n * PITCH, total = Math.round(d[1] / 5), u = clamp((t - d[2]) / (d[3] - d[2])), slabs = Math.floor(total * u + 1e-6), last = n === 3;
      K.T(d[0], x + SW / 2, BASE + 44, '600 28px ' + SEMI, u > 0 ? C.text : '#B8B4AC', 'center');
      if (u <= 0) return;
      for (var k = 0; k < slabs; k++) {
        var y = BASE - 10 - k * 12.6;
        ctx.fillStyle = last ? C.green : '#8CB85C'; ctx.beginPath(); ctx.roundRect(x, y, SW, 10, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 8, y + 2, SW - 16, 2);
      }
      var value = u >= 1 ? d[1] : Math.min(d[1], slabs * 5);
      K.T('$' + value.toFixed(1) + 'B', x + SW / 2, BASE - slabs * 12.6 - 18, '900 ' + (last ? 50 : 38) + 'px ' + BLACK, last ? C.green : C.ink, 'center');
    });
    var e = smooth((t - 7.5) / 0.8);                 // 8x in three years
    if (e > 0) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.setLineDash([4, 10]);
      ctx.beginPath();
      for (var s = 0; s <= 40 * e; s++) {
        var q = s / 40, v = 1 - q, px = v * v * (X0 + SW / 2) + 2 * v * q * 1240 + q * q * (X0 + 3 * PITCH - 20), py = v * v * (BASE - 5 * 12.6 - 80) + 2 * v * q * 380 + q * q * 330;
        if (s) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = smooth((t - 8.0) / 0.5);
      K.T('8×', 1150, 432, '900 96px ' + BLACK, C.ink, 'center'); K.T('in three years', 1150, 470, '600 26px ' + SEMI, C.text, 'center');
      ctx.globalAlpha = 1;
    }
    K.T('Yearly revenue. One slab = $5 billion.', 1812, BASE + 92, '400 21px ' + BODY, C.dim, 'right');
    K.source('NVIDIA annual results FY2023–FY2026; Q3 FY2027 results (Nov 17 2026)');
  });

  // ===================================================================== risks (slide 12)
  Art.risks = make(12.5, function (ctx, K, t) {
    K.head('Act 2 · The machine', 'Two things could knock it over: money that goes in circles, and China.');
    function bez(p, u) { var v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]; }
    function curve(p, u) { ctx.beginPath(); for (var s = 0; s <= 40 * clamp(u); s++) { var q = bez(p, s / 40); if (s) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
    // --- risk 1: the loop
    K.card(108, 250, 830, 700, C.gold);
    K.T('1', 152, 322, '900 56px ' + BLACK, C.gold); K.T('Money that goes in circles', 204, 316, '600 36px ' + SEMI, C.ink);
    var L = [300, 600], R = [760, 600];
    var TOP = [[L[0] + 30, L[1] - 86], [400, 400], [660, 400], [R[0] - 34, R[1] - 90]], BOT = [[R[0] - 30, R[1] + 86], [660, 800], [400, 800], [L[0] + 34, L[1] + 90]];
    var uTop = smooth((t - 1.6) / 0.8), uBot = smooth((t - 3.8) / 0.8);
    ctx.lineWidth = 9;
    if (uTop > 0) { ctx.strokeStyle = C.gold; curve(TOP, uTop); if (uTop >= 1) K.arrowHead(R[0] - 30, R[1] - 84, 1.02, C.gold, 30); }
    if (uBot > 0) { ctx.strokeStyle = C.ink; curve(BOT, uBot); if (uBot >= 1) K.arrowHead(L[0] + 30, L[1] + 84, 1.02 + Math.PI, C.ink, 30); }
    [[L, 'NVIDIA', C.green, 0.7], [R, 'ITS CUSTOMERS', C.ink, 1.1]].forEach(function (n) {
      var a = smooth((t - n[3]) / 0.4); if (a <= 0) return;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(n[0][0], n[0][1]); ctx.scale(0.8 + 0.2 * a, 0.8 + 0.2 * a);
      ctx.fillStyle = n[2]; ctx.beginPath(); ctx.arc(0, 0, 92, 0, 7); ctx.fill();
      var lines = n[1].split(' '); lines.forEach(function (ln, k) { K.T(ln, 0, 10 + (k - (lines.length - 1) / 2) * 30, '900 ' + (lines.length > 1 ? 24 : 30) + 'px ' + BLACK, C.white, 'center'); });
      ctx.restore();
    });
    ctx.globalAlpha = smooth((t - 2.2) / 0.4); K.T('NVIDIA invests in them', 530, 376, '600 27px ' + SEMI, C.gold, 'center');
    ctx.globalAlpha = smooth((t - 4.4) / 0.4); K.T('they buy NVIDIA chips', 530, 832, '600 27px ' + SEMI, C.ink, 'center');
    ctx.globalAlpha = smooth((t - 4.9) / 0.6); K.T('?', 530, 650, '900 150px ' + BLACK, '#CFCBC3', 'center');
    K.T('If NVIDIA hands you money to buy NVIDIA chips, are those sales real?', 523, 872, 'italic 600 23px ' + SEMI, C.text, 'center');
    ctx.globalAlpha = 1;
    if (t > 4.6 && t < 12.2) {                       // one coin going round and round, fading out before the hold
      ctx.globalAlpha = clamp((12.2 - t) / 0.5);
      var lap = ((t - 4.6) * 0.42) % 1, q = lap < 0.5 ? bez(TOP, lap * 2) : bez(BOT, (lap - 0.5) * 2);
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(q[0], q[1], 17, 0, 7); ctx.fill();
      ctx.strokeStyle = C.white; ctx.lineWidth = 3; ctx.stroke(); K.T('$', q[0], q[1] + 8, '900 22px ' + BLACK, C.white, 'center');
      ctx.globalAlpha = 1;
    }
    [['$100B', 'OpenAI plan', '(later paused)', 2.6], ['$5B', 'in Intel', '', 3.0], ['$20B', 'Groq deal', '(an AI-chip start-up)', 3.4]].forEach(function (d, k) {
      K.appear(smooth((t - d[3]) / 0.4), function () {
        var x = 152 + k * 262;
        K.T(d[0], x, 912, '900 32px ' + BLACK, C.gold); ctx.font = '900 32px ' + BLACK; var w = ctx.measureText(d[0]).width;
        K.T(d[1], x + w + 10, 912, '400 23px ' + BODY, C.text);
        if (d[2]) K.T(d[2], x, 938, 'italic 400 20px ' + BODY, C.dim);
      });
    });
    // --- risk 2: China
    var c2 = smooth((t - 6.0) / 0.5);
    if (c2 < 1) { ctx.globalAlpha = 1 - c2; K.ghost(982, 250, 830, 700); K.T('2', 1026, 322, '900 56px ' + BLACK, C.rule); ctx.globalAlpha = 1; }
    K.appear(c2, function () {
      K.card(982, 250, 830, 700, C.red);
      K.T('2', 1026, 322, '900 56px ' + BLACK, C.red); K.T('China', 1078, 316, '600 36px ' + SEMI, C.ink);
      K.T('The US treats top AI chips like weapons.', 1026, 372, '400 26px ' + BODY, C.text);
    });
    if (c2 > 0.9) {
      var ry = 580, open = smooth((t - 7.9) / 0.7), chipX = 1026 + 96 * smooth((t - 6.8) / 0.8) + 150 * open;
      ctx.strokeStyle = C.tile; ctx.lineWidth = 60; ctx.beginPath(); ctx.moveTo(1026, ry); ctx.lineTo(1768, ry); ctx.stroke();
      ctx.strokeStyle = C.white; ctx.lineWidth = 4; ctx.setLineDash([24, 22]); ctx.beginPath(); ctx.moveTo(1040, ry); ctx.lineTo(1760, ry); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(chipX - 62, ry - 42, 124, 84, 10); ctx.fill();          // the H200 chip
      ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.beginPath(); for (var p = 0; p < 4; p++) { ctx.moveTo(chipX - 40 + p * 27, ry - 42); ctx.lineTo(chipX - 40 + p * 27, ry - 56); ctx.moveTo(chipX - 40 + p * 27, ry + 42); ctx.lineTo(chipX - 40 + p * 27, ry + 56); } ctx.stroke();
      K.T('H200', chipX, ry + 12, '900 30px ' + BLACK, C.white, 'center');
      // the toll gate, seen from above: a striped arm across the road that swings aside to lie along it
      ctx.save(); ctx.translate(1451, ry - 70); ctx.rotate(-Math.PI / 2 * open);
      for (var g = 0; g < 5; g++) { ctx.fillStyle = g % 2 ? C.white : C.red; ctx.fillRect(-11, g * 28, 22, 28); }
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.strokeRect(-11, 0, 22, 140); ctx.restore();
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(1451, ry - 70, 15, 0, 7); ctx.fill();
      ctx.globalAlpha = smooth((t - 7.6) / 0.4); K.T('Dec 2025: H200 sales allowed', 1026, ry - 150, '600 23px ' + SEMI, C.text);
      ctx.globalAlpha = smooth((t - 8.4) / 0.4); K.T('25%', 1451, ry + 118, '900 54px ' + BLACK, C.red, 'center'); K.T('cut for the US government', 1451, ry + 150, '600 22px ' + SEMI, C.text, 'center');
      var ch = smooth((t - 9.2) / 0.4);
      if (ch > 0) {
        ctx.globalAlpha = ch;
        ctx.fillStyle = C.red; ctx.beginPath(); ctx.roundRect(1640, ry - 46, 130, 92, 10); ctx.fill(); K.T('CHINA', 1705, ry + 11, '900 28px ' + BLACK, C.white, 'center');
        var push = smooth((t - 9.6) / 0.5);
        if (push > 0) {
          ctx.strokeStyle = C.red; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(1630, ry + 4); ctx.lineTo(1630 - 80 * push, ry + 4); ctx.stroke(); K.arrowHead(1624 - 80 * push, ry + 4, Math.PI, C.red, 26);
          ctx.globalAlpha = push; K.T('pushes back', 1705, ry + 110, '600 23px ' + SEMI, C.red, 'center');
        }
      }
      var z = smooth((t - 10.4) / 0.35);
      if (z > 0) {
        ctx.save(); ctx.globalAlpha = z; ctx.translate(1026, 868); ctx.scale(1.25 - 0.25 * z, 1.25 - 0.25 * z); K.T('$0', 0, 0, '900 130px ' + BLACK, C.red); ctx.restore();
        ctx.globalAlpha = smooth((t - 10.7) / 0.4); K.T('is what the outlook assumes', 1250, 824, '600 30px ' + SEMI, C.ink); K.T('from Chinese data centres', 1250, 862, '600 30px ' + SEMI, C.ink);
      }
      ctx.globalAlpha = 1;
    }
    K.source('Company announcements Sept–Dec 2025; US export rules; NVIDIA outlook Nov 2026');
  });

  // ===================================================================== questions (slide 21)
  var Q_ICON = [
    function (ctx, x, y, c) {                        // a keyhole: what stays private?
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y - 16, 28, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 13, y - 2); ctx.lineTo(x + 13, y - 2); ctx.lineTo(x + 24, y + 50); ctx.lineTo(x - 24, y + 50); ctx.closePath(); ctx.fill();
    },
    function (ctx, x, y, c) {                        // a seesaw: one side weighs far more than the other
      ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x + 24, y + 54); ctx.lineTo(x - 24, y + 54); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(x, y + 16); ctx.rotate(0.26);
      ctx.beginPath(); ctx.moveTo(-62, 0); ctx.lineTo(62, 0); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(22, -52, 46, 46, 6); ctx.fill();          // the heavy side
      ctx.beginPath(); ctx.roundRect(-60, -26, 22, 20, 4); ctx.fill();         // the light side
      ctx.restore();
    },
    function (ctx, x, y, c) {                        // a ruler that bends at one end
      ctx.save(); ctx.translate(x, y + 6);
      ctx.strokeStyle = c; ctx.lineWidth = 26; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(-62, 26); ctx.lineTo(-6, 26); ctx.quadraticCurveTo(40, 26, 56, -36); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.beginPath();
      for (var k = 0; k < 5; k++) { ctx.moveTo(-54 + k * 12, 13); ctx.lineTo(-54 + k * 12, k % 2 ? 22 : 27); }
      ctx.moveTo(21, 9); ctx.lineTo(29, 15); ctx.moveTo(38, -8); ctx.lineTo(48, -4); ctx.moveTo(43, -28); ctx.lineTo(53, -26);
      ctx.stroke(); ctx.restore(); ctx.lineCap = 'round';
    },
    function (ctx, x, y, c) {                        // a chain that has come apart
      ctx.strokeStyle = c; ctx.lineWidth = 12;
      ctx.save(); ctx.translate(x - 36, y + 4); ctx.rotate(-0.3); ctx.beginPath(); ctx.roundRect(-30, -19, 60, 38, 19); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(x + 36, y - 4); ctx.rotate(-0.3); ctx.beginPath(); ctx.roundRect(-30, -19, 60, 38, 19); ctx.stroke(); ctx.restore();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 4, y - 36); ctx.lineTo(x - 10, y - 52); ctx.moveTo(x + 8, y - 34); ctx.lineTo(x + 18, y - 48); ctx.moveTo(x + 4, y + 36); ctx.lineTo(x + 10, y + 52); ctx.moveTo(x - 8, y + 34); ctx.lineTo(x - 18, y + 48); ctx.stroke();
    }
  ];
  Art.questions = make(12.5, function (ctx, K, t) {
    K.head('Was it right?', 'Four questions nobody has answered yet.');
    var Q = [
      ['Is a CEO’s private life everyone’s business?', 'If the boss of a strategic company is allegedly close to a suspected foreign intelligence asset, is it national security?', C.blue],
      ['Power at work', 'Reuters reported a relationship with an NVIDIA employee. Why do companies restrict relationships between bosses and staff?', C.gold],
      ['Do rules bend for giants?', 'The US was to get a 25% cut of chip sales to China. Megaspeed, a company NVIDIA had already stopped selling to, was blacklisted by the US on Nov 23.', C.red],
      ['Can the board be trusted?', 'Nov 17: “no intention to reinstate.” Nov 23: reinstated. Investors have sued.', C.green]
    ];
    Q.forEach(function (q, n) {                      // one at a time, with a pause for the presenter to talk
      var x = 108 + (n % 2) * 868, y = 236 + Math.floor(n / 2) * 372, w = 836, h = 340, a = smooth((t - (0.7 + n * 2.7)) / 0.5);
      if (a < 1) { ctx.globalAlpha = 1 - a; K.ghost(x, y, w, h); K.T(String(n + 1), x + 44, y + 96, '900 80px ' + BLACK, C.rule); ctx.globalAlpha = 1; }
      K.appear(a, function () {
        K.card(x, y, w, h, q[2]);
        ctx.fillStyle = '#F1EFEA'; ctx.beginPath(); ctx.arc(x + 122, y + 124, 84, 0, 7); ctx.fill();
        Q_ICON[n](ctx, x + 122, y + 118, q[2]);
        K.T(String(n + 1), x + 122, y + 286, '900 54px ' + BLACK, q[2], 'center');
        var qy = K.wrap(q[0], x + 240, y + 84, 560, 50, '900 42px ' + BLACK, q[2]);
        K.wrap(q[1], x + 240, qy + 56, 556, 37, '400 27px ' + BODY, C.text);
      });
    });
    ctx.globalAlpha = smooth((t - 11.3) / 0.6);
    K.T('No right answers. What do you think?', 1812, 1000, '600 28px ' + SEMI, C.ink, 'right');
    ctx.globalAlpha = 1;
    K.source('NYT, Reuters, CNBC reporting; US Commerce/DOJ statement (Nov 17 2026); Commerce blacklist (Nov 23 2026)');
  });
  // ===================================================================== whyfly (bridge slide)
  // "Why a fly? It's NVIDIA's story in miniature." Three cards, one at a time, then the power comparison.
  Art.whyfly = make(11, function (ctx, K, t) {
    K.T('Act 3 · The brain', 108, 88, '600 32px ' + SEMI, C.green);
    K.T('Why a fly? It’s NVIDIA’s story in miniature.', 106, 158, '600 54px ' + SEMI, C.ink);
    var X = [108, 688, 1268], W = 544, Y = 232, H = 660, COL = [C.green, C.blue, C.red], AT = [0.7, 3.2, 5.7];
    function dot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    function seg(a, b, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    function frame(n, title) {
      var x = X[n];
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.11)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6; ctx.fillStyle = C.white; ctx.fillRect(x, Y, W, H); ctx.restore();
      ctx.fillStyle = COL[n]; ctx.fillRect(x, Y, W, 10);
      K.T(String(n + 1), x + 34, Y + 86, '900 60px ' + BLACK, COL[n]); K.T(title, x + 84, Y + 80, '900 40px ' + BLACK, COL[n]);
    }
    var BODIES = [
      function (x, u) {                                // neurons -> a neural network -> a GPU
        frame(0, 'AI copies brains');
        var n = [[x + 70, Y + 190], [x + 130, Y + 150], [x + 150, Y + 240], [x + 92, Y + 288], [x + 190, Y + 196]];
        [[0, 1], [1, 4], [0, 2], [2, 3], [2, 4], [0, 3]].forEach(function (e) { seg(n[e[0]], n[e[1]], '#B9CFA0', 3); });
        n.forEach(function (p, i) { dot(p[0], p[1], 11 + (u < 2.4 ? 2.5 * Math.max(0, Math.sin(u * 5 - i)) : 0), C.green); });
        K.T('neurons', x + 130, Y + 346, '600 22px ' + SEMI, C.dim, 'center');
        var a = smooth((u - 0.5) / 0.5);
        ctx.globalAlpha *= a;
        var L = [[x + 300, [170, 230, 290]], [x + 370, [150, 210, 270, 330]], [x + 440, [200, 260]]];
        L.forEach(function (l, i) { if (i < 2) l[1].forEach(function (p) { L[i + 1][1].forEach(function (q) { seg([l[0], Y + p], [L[i + 1][0], Y + q], C.rule, 2); }); }); });
        L.forEach(function (l) { l[1].forEach(function (p) { dot(l[0], Y + p, 11, C.ink); }); });
        K.T('neural network', x + 370, Y + 376, '600 22px ' + SEMI, C.dim, 'center');
        seg([x + 214, Y + 226], [x + 262, Y + 226], C.ink, 5); K.arrowHead(x + 278, Y + 226, 0, C.ink, 20);
        ctx.globalAlpha *= smooth((u - 1.0) / 0.5);
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(x + 206, Y + 422, 132, 92, 10); ctx.fill();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.beginPath(); for (var p = -2; p <= 2; p++) { ctx.moveTo(x + 272 + p * 24, Y + 422); ctx.lineTo(x + 272 + p * 24, Y + 407); ctx.moveTo(x + 272 + p * 24, Y + 514); ctx.lineTo(x + 272 + p * 24, Y + 529); } ctx.stroke();
        K.T('GPU', x + 272, Y + 479, '900 30px ' + BLACK, C.white, 'center');
        seg([x + 370, Y + 392], [x + 318, Y + 420], C.ink, 4);
        K.wrap('AI “neural networks” are loosely modelled on neurons like these. They run on NVIDIA GPUs: Huang’s 2006 bet.', x + 34, Y + 572, W - 68, 31, '400 24px ' + BODY, C.text);
      },
      function (x, u) {                                // a wall of microscope images becomes a wiring map
        frame(1, 'AI mapped it');
        var shown = Math.floor(45 * clamp(u / 0.9));
        for (var i = 0; i < 45; i++) {
          var r = Math.floor(i / 9), c = i % 9;
          ctx.fillStyle = i < shown ? ((r * 7 + c * 3) % 4 === 0 ? '#C9D9E8' : (r + c) % 2 ? '#DDE6EE' : '#EEF2F6') : '#F4F3F0';
          ctx.fillRect(x + 40 + c * 52, Y + 130 + r * 34, 46, 28);
        }
        var a = smooth((u - 0.7) / 0.4), base = ctx.globalAlpha;
        ctx.globalAlpha = base * a;
        K.T('21 million', x + 272, Y + 356, '900 54px ' + BLACK, C.blue, 'center'); K.T('microscope images', x + 272, Y + 388, '600 24px ' + SEMI, C.text, 'center');
        ctx.globalAlpha = base * smooth((u - 1.2) / 0.4);
        seg([x + 272, Y + 404], [x + 272, Y + 430], C.ink, 5); K.arrowHead(x + 272, Y + 448, Math.PI / 2, C.ink, 20);
        K.T('139,255', x + 272, Y + 506, '900 54px ' + BLACK, C.ink, 'center'); K.T('neurons mapped', x + 272, Y + 538, '600 24px ' + SEMI, C.text, 'center');
        K.wrap('Turning the pictures into a wiring map took AI: the kind of maths GPUs do.', x + 34, Y + 590, W - 68, 31, '400 24px ' + BODY, C.text);
        ctx.globalAlpha = base;
      },
      function (x, u) {                                // the express wire, cut; the backup carries on
        frame(2, 'Cut the express wire');
        var base = ctx.globalAlpha;
        function pair(y, a, b, cutLabel, backLabel, v) {
          var cut = smooth((v - 0.4) / 0.25), back = smooth((v - 0.7) / 0.5);
          ctx.globalAlpha = base;
          K.T(a, x + 40, y - 46, '600 22px ' + SEMI, C.dim); K.T(b, x + W - 40, y - 46, '600 22px ' + SEMI, C.dim, 'right');
          dot(x + 60, y, 15, C.ink); dot(x + W - 60, y, 15, C.ink);
          var gap = 40 * cut;
          seg([x + 76, y], [x + 272 - gap, y], cut > 0.5 ? '#9A9A9A' : C.ink, 9); seg([x + 272 + gap, y], [x + W - 76, y], cut > 0.5 ? '#9A9A9A' : C.ink, 9);
          if (cut > 0) {
            ctx.globalAlpha = base * cut;
            dot(x + 272, y, 30, C.red); ctx.strokeStyle = C.white; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(x + 258, y - 13); ctx.lineTo(x + 280, y + 6); ctx.moveTo(x + 286, y - 13); ctx.lineTo(x + 264, y + 6); ctx.stroke();
            ctx.beginPath(); ctx.arc(x + 262, y + 12, 5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 282, y + 12, 5, 0, 7); ctx.stroke();
            K.T(cutLabel, x + 272, y - 80, '900 24px ' + BLACK, C.red, 'center');
          }
          if (back > 0) {
            ctx.globalAlpha = base;
            ctx.strokeStyle = C.red; ctx.lineWidth = 5; ctx.setLineDash([3, 11]); ctx.beginPath();
            for (var s = 0; s <= 40 * back; s++) {
              var q = s / 40, w2 = 1 - q, px = w2 * w2 * w2 * (x + 70) + 3 * w2 * w2 * q * (x + 150) + 3 * w2 * q * q * (x + 394) + q * q * q * (x + W - 70), py = y + 14 + 3 * w2 * q * 82;
              if (s) ctx.lineTo(px, py); else ctx.moveTo(px, py);
            }
            ctx.stroke(); ctx.setLineDash([]);
            ctx.globalAlpha = base * smooth((back - 0.6) / 0.4); K.T(backLabel, x + 272, y + 104, '600 22px ' + SEMI, C.red, 'center');
          }
          ctx.globalAlpha = base;
        }
        pair(Y + 220, 'shadow', 'escape', 'Giant Fiber', 'slower backup route', u);
        pair(Y + 440, 'NVIDIA', 'keeps running', 'Nov 12: Huang out', 'interim CEO', u - 0.9);
        if (u > 0.9) { ctx.globalAlpha = base * smooth((u - 0.9) / 0.4); K.T('THE PERSON', x + 40, Y + 360, '700 18px ' + SEMI, C.red); ctx.globalAlpha = base; }
        K.wrap('One key wire. Cut it, and a slower backup takes over.', x + 34, Y + 590, W - 68, 31, '400 24px ' + BODY, C.text);
      }
    ];
    X.forEach(function (x, n) {
      var a = smooth((t - AT[n]) / 0.5);
      if (a < 1) { ctx.globalAlpha = 1 - a; K.ghost(x, Y, W, H); K.T(String(n + 1), x + 34, Y + 86, '900 60px ' + BLACK, C.rule); ctx.globalAlpha = 1; }
      K.appear(a, function () { BODIES[n](x, t - AT[n]); });
      ctx.globalAlpha = 1;
    });
    // the power comparison: the brain is a tick, the rack is a bar that keeps on growing
    var b = smooth((t - 8.2) / 0.5);
    if (b > 0) {
      ctx.globalAlpha = b;
      dot(140, 966, 20, C.gold); ctx.fillStyle = C.gold; ctx.fillRect(131, 984, 18, 10);
      K.T('A brain: 20 W.', 180, 978, '900 34px ' + BLACK, C.ink);
      ctx.fillStyle = C.gold; ctx.fillRect(900, 956, 3, 26);
      var r = smooth((t - 8.9) / 1.3);
      ctx.globalAlpha = smooth((t - 8.8) / 0.4); K.T('One AI rack: 100,000+ W.', 436, 978, '900 34px ' + BLACK, C.red);
      ctx.fillStyle = C.red; ctx.fillRect(916, 956, 896 * r, 26);
      ctx.globalAlpha = smooth((t - 10.1) / 0.5); K.T('drawn to scale, the bar for a brain would be too thin to see', 1812, 1010, '400 19px ' + BODY, C.dim, 'right');
      ctx.globalAlpha = 1;
    }
    K.source('FlyWire Consortium, Nature (2024); von Reyn et al. (2014); NVIDIA releases Nov 12 2026');
  });
})();
