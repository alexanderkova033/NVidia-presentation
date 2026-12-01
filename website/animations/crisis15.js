/* crisis15 — "In 15 days NVIDIA lost its CEO and took him back", for the light deck theme.
 * The calendar ticks from Nov 8 to Nov 23; under it the share price draws on the same day columns;
 * an empty chair counts the days without Huang as CEO (Colette Kress was interim CEO); each key day stamps a newswire slip.
 * Real figures: -14% during the day and -4.3% at the close on Nov 12, low $125.53 on Nov 20, +31% on Nov 23.
 * The daily prices in between are NOT real: they only give the line a shape, and the frame says so.
 * Plays once (~14.5 s) and holds.
 * API: window.Art.crisis15(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var C = { paper: '#F7F6F3', ink: '#16181B', text: '#3A3D42', dim: '#7A7E85', rule: '#D9D6D0', tile: '#ECEAE5', green: '#3F8F00', red: '#D23B2E', white: '#FFFFFF' };
  var BODY = '"Segoe UI", system-ui, sans-serif', BLACK = '"Segoe UI Black", "Arial Black", sans-serif', SEMI = '"Segoe UI Semibold", "Segoe UI", sans-serif', MONO = 'Consolas, "Courier New", monospace';
  var DW = 1920, DH = 1080, T_END = 14.5, T_STILL = 20;
  var X0 = 108, TW = 100, PITCH = 108, TY = 214, TH = 104, BAR_Y = 474, CY0 = 806, CY1 = 566, PMIN = 118, PMAX = 212;
  var KEY = { 8: C.ink, 12: C.red, 17: C.red, 23: C.green }, DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  // when the story reaches each day (seconds); it lingers on the key days
  var TAU = { 8: 1.2, 9: 2.9, 10: 3.4, 11: 3.9, 12: 4.4, 13: 6.5, 14: 6.9, 15: 7.25, 16: 7.7, 17: 8.2, 18: 9.9, 19: 10.4, 20: 10.9, 21: 12.0, 22: 12.35, 23: 12.8 };
  var PX = { 9: 206, 10: 203, 11: 190, 12: 181.8, 13: 171, 16: 160, 17: 146, 18: 139, 19: 131, 20: 127, 23: 166.4 }, TRADING = [9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 23];
  var SLIPS = [
    [8, 108, -1.1, C.ink, 'HUANG APOLOGISES', 'Public apology for being unfaithful. Reports of a link to Chinese intelligence: alleged, not proven.'],
    [12, 548, 0.9, C.red, 'CEO RESIGNS', 'Finance chief Colette Kress takes over.'],
    [17, 988, -0.7, C.red, 'BOARD: NO RETURN', '“No intention” of bringing him back.'],
    [23, 1428, 1.0, C.green, 'REINSTATED', 'After “input from senior levels of the United States government.”']
  ];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function cx(d) { return X0 + (d - 8) * PITCH + TW / 2; }
  function Y(p) { return CY0 - (p - PMIN) / (PMAX - PMIN) * (CY0 - CY1); }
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

  Art.crisis15 = function (el) {
    var raf = 0, running = false, t0 = 0, idleT = T_STILL;
    var S = stage(el, function () { if (!running) draw(idleT); });

    function draw(t) {
      if (S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH), d, i;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.fillStyle = C.paper; ctx.fillRect(0, 0, S.w, S.h);
      ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
      ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      function T(str, x, y, font, color, align) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(str, x, y); }
      function wrap(str, x, y, maxW, lh, font, color) {
        ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left';
        var words = str.split(' '), line = '';
        words.forEach(function (w) { var tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = tt; });
        if (line) ctx.fillText(line, x, y);
      }
      function since(day) { return t - TAU[day]; }                 // seconds since the story reached that day

      var upto = 7; for (d = 8; d <= 23; d++) if (t >= TAU[d]) upto = d;
      T('Act 4 · The crisis', 108, 92, '600 32px ' + SEMI, C.green);
      T('In 15 days NVIDIA lost its CEO and took him back.', 106, 168, '600 62px ' + SEMI, C.ink);

      // ---- calendar
      for (d = 8; d <= 23; d++) {
        var x = X0 + (d - 8) * PITCH, wk = (d - 8) % 7 === 0 || (d - 8) % 7 === 6, past = d <= upto, on = KEY[d] && past;
        ctx.fillStyle = C.tile; ctx.fillRect(x, TY, TW, TH);
        if (wk) { ctx.save(); ctx.beginPath(); ctx.rect(x, TY, TW, TH); ctx.clip(); ctx.strokeStyle = '#DDDAD3'; ctx.lineWidth = 2; ctx.beginPath(); for (var q = -TH; q < TW; q += 14) { ctx.moveTo(x + q, TY + TH); ctx.lineTo(x + q + TH, TY); } ctx.stroke(); ctx.restore(); }
        if (on) {
          var pop = 1 + 0.12 * (1 - smooth(since(d) / 0.35));
          ctx.save(); ctx.translate(x + TW / 2, TY + TH / 2); ctx.scale(pop, pop); ctx.fillStyle = KEY[d]; ctx.fillRect(-TW / 2, -TH / 2, TW, TH); ctx.restore();
        }
        T(String(d), x + TW / 2, TY + 54, (on ? '900 44px ' + BLACK : '600 36px ' + SEMI), on ? C.white : past ? C.text : '#A8A49C', 'center');
        T(DOW[(d - 8) % 7], x + TW / 2, TY + 88, '600 18px ' + SEMI, on ? 'rgba(255,255,255,.85)' : '#A8A49C', 'center');
      }
      // where the story is: a frame that slides from day to day
      var pos = 8;
      if (upto >= 8) { pos = upto; if (upto > 8) pos = upto - 1 + smooth(since(upto) / 0.28); }
      if (t >= TAU[8] - 0.4) {
        ctx.globalAlpha = clamp((t - (TAU[8] - 0.4)) / 0.4);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.strokeRect(X0 + (pos - 8) * PITCH - 5, TY - 5, TW + 10, TH + 10);
        ctx.globalAlpha = 1;
      }

      // ---- the chair: his jacket is on it until Nov 12, gone for 11 days, back on Nov 23
      function chair(x, col, jacket) {
        ctx.save(); ctx.translate(x, BAR_Y); ctx.scale(1.2, 1.2); ctx.strokeStyle = col; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-30, -2); ctx.lineTo(30, -2); ctx.moveTo(0, -2); ctx.lineTo(0, -30); ctx.moveTo(-28, -32); ctx.lineTo(30, -32); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-34, -92, 16, 60, 7); ctx.stroke();
        if (jacket > 0.01) {
          ctx.globalAlpha = jacket; ctx.translate(0, -18 * (1 - jacket));
          ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(-46, -98, 40, 58, 9); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-8, -92); ctx.lineTo(8, -52); ctx.lineTo(-2, -48); ctx.lineTo(-14, -80); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = C.paper; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-26, -96); ctx.lineTo(-26, -44); ctx.moveTo(-36, -96); ctx.lineTo(-26, -82); ctx.lineTo(-16, -96); ctx.stroke();
        }
        ctx.restore(); ctx.globalAlpha = 1;
      }
      var x12 = X0 + 4 * PITCH, gone = upto >= 12 && upto < 23, back = upto >= 23;
      if (upto >= 12) {
        var barEnd = back ? X0 + 15 * PITCH - 8 : X0 + (pos - 8) * PITCH + TW;
        ctx.fillStyle = C.red; ctx.fillRect(x12, BAR_Y, Math.max(0, barEnd - x12), 10);
      }
      if (t >= TAU[8]) {
        var jacket = back ? smooth(since(23) / 0.6) : upto >= 12 ? 1 - smooth(since(12) / 0.5) : 1;
        chair(X0 + (pos - 8) * PITCH + TW / 2, back ? C.green : gone ? C.red : C.ink, jacket);
      }
      if (gone) T('DAY ' + (upto - 11) + ' WITHOUT HUANG', X0 + (pos - 8) * PITCH + TW / 2 + 62, BAR_Y - 36, '900 34px ' + BLACK, C.red);
      if (back) {
        ctx.globalAlpha = smooth(since(23) / 0.5);
        T('11 days without Huang as CEO', x12, BAR_Y - 22, '900 34px ' + BLACK, C.red);
        T('He’s back.', cx(23) - 84, BAR_Y - 62, '900 34px ' + BLACK, C.green, 'right');
        ctx.globalAlpha = 1;
      }

      // ---- share price on the same day columns (weekends: market closed)
      ctx.strokeStyle = C.rule; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X0, CY0 + 8); ctx.lineTo(X0 + 15 * PITCH + TW, CY0 + 8); ctx.stroke();
      T('SHARE PRICE', X0, CY1 - 10, '600 20px ' + SEMI, C.dim);
      T('Line shape is illustrative. The labelled figures are the real ones.', X0, CY0 + 36, '400 19px ' + BODY, C.dim);
      for (i = 1; i < TRADING.length; i++) {
        var a = TRADING[i - 1], b = TRADING[i], u = smooth((t - (TAU[b] - 0.45)) / 0.45);
        if (u <= 0) break;
        ctx.strokeStyle = b === 23 ? C.green : b >= 12 ? C.red : C.ink; ctx.lineWidth = 7; ctx.setLineDash(b - a > 1 && b !== 23 ? [4, 12] : []);
        ctx.beginPath(); ctx.moveTo(cx(a), Y(PX[a])); ctx.lineTo(cx(a) + (cx(b) - cx(a)) * u, Y(PX[a]) + (Y(PX[b]) - Y(PX[a])) * u); ctx.stroke(); ctx.setLineDash([]);
      }
      TRADING.forEach(function (dd) { if (t >= TAU[dd]) { ctx.fillStyle = dd === 23 ? C.green : dd >= 12 ? C.red : C.ink; ctx.beginPath(); ctx.arc(cx(dd), Y(PX[dd]), 9, 0, 7); ctx.fill(); } });
      var w12 = smooth((since(12) - 0.3) / 0.5);
      if (w12 > 0) {
        var yLow = Y(181.8) + (Y(163.4) - Y(181.8)) * w12;
        ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx(12), Y(181.8)); ctx.lineTo(cx(12), yLow); ctx.moveTo(cx(12) - 12, yLow); ctx.lineTo(cx(12) + 12, yLow); ctx.stroke();
        ctx.globalAlpha = smooth((since(12) - 0.7) / 0.4);
        T('−14% during the day', cx(12) - 14, Y(163.4) + 46, '900 28px ' + BLACK, C.red);
        T('−4.3% at the close', cx(12) - 14, Y(163.4) + 78, '600 24px ' + SEMI, C.text);
        ctx.globalAlpha = 1;
      }
      if (since(20) > 0.15) {
        ctx.globalAlpha = smooth((since(20) - 0.15) / 0.4);
        T('Low: $125.53', cx(20) + 12, Y(127) - 58, '900 28px ' + BLACK, C.red, 'right'); T('Nov 20', cx(20) + 12, Y(127) - 28, '600 22px ' + SEMI, C.text, 'right');
        ctx.globalAlpha = 1;
      }
      if (since(23) > 0) {
        var up = smooth(since(23) / 0.9);
        T('+' + Math.round(31 * up) + '%', cx(23) + 4, Y(166.4) - 48, '900 54px ' + BLACK, C.green, 'right');
        ctx.globalAlpha = smooth((since(23) - 0.5) / 0.4); T('in one day', cx(23) + 4, Y(166.4) - 18, '600 24px ' + SEMI, C.text, 'right'); ctx.globalAlpha = 1;
      }

      // ---- newswire slips: stamped down as each key day arrives
      SLIPS.forEach(function (s) {
        var st = since(s[0]) - 0.15;
        if (st <= 0) return;
        var land = smooth(st / 0.28), sc = 1.22 - 0.22 * land;
        ctx.save(); ctx.globalAlpha = clamp(st / 0.12); ctx.translate(s[1] + 200, 958); ctx.rotate(s[2] * Math.PI / 180 * land); ctx.scale(sc, sc);
        ctx.shadowColor = 'rgba(0,0,0,' + (0.13 * land).toFixed(3) + ')'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
        ctx.fillStyle = C.white; ctx.fillRect(-200, -92, 400, 184); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = s[3]; ctx.fillRect(-200, -92, 10, 184);
        T('NEWSWIRE · NOV ' + s[0] + ' 2026', -172, -58, '700 19px ' + MONO, C.dim);
        T(s[4], -172, -16, '900 34px ' + BLACK, s[3]);
        wrap(s[5], -172, 20, 352, 27, '400 21px ' + BODY, C.text);
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      if (!running) return;
      var t = Math.max(0, now - t0) / 1000;
      if (t > T_END) { running = false; raf = 0; draw(T_STILL); return; }
      raf = requestAnimationFrame(frame);
      draw(t);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      stop(); S.measure(); idleT = T_STILL;
      if (reduced()) { draw(T_STILL); return; }
      running = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
    }
    S.measure();
    return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; S.measure(); draw(t); } };
  };
})();
