/* boardBrain — two matching circuits: a fly's taste decision and the board's decision.
 * 12 s seamless loop. Phase 1: the negative input wins. Phase 2: a modulator switches on,
 * gates the negative pathway, and the output flips.
 * API: window.Art.boardBrain(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#07080a', RED = '#ff2d55', GOLD = '#ffd60a', CYAN = '#18e0ff', PURPLE = '#a970ff', WHITE = '#ffffff';
  var SANS = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
  var DW = 1280, DH = 720, LOOP = 12, T_STILL = 9;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
  }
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
  function begin(S) {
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

  // modulator level 0..1, periodic over LOOP; the decision follows it by 0.6 s
  function mod(t) {
    t = ((t % LOOP) + LOOP) % LOOP;
    return t < 5.5 ? 0 : t < 6.3 ? smooth((t - 5.5) / 0.8) : t < 11.4 ? 1 : 1 - smooth((t - 11.4) / 0.6);
  }
  function dec(t) { return mod(t - 0.6); }

  // ---- geometry (per side, relative to the side's left edge)
  var IN_Y = 196, HUB = [320, 384], HUB_R = 54, GATE = [320, 280], OUT_Y = 540, IN_R = 21;
  function bez(p0, p1, p2, p3) {
    return function (u) {
      var v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
      return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
    };
  }
  var W_POS = bez([120, IN_Y + IN_R], [120, 310], [220, 322], [276, 352]);
  var W_NEG = bez([320, IN_Y + IN_R], [320, 255], [320, 300], [320, HUB[1] - HUB_R]);
  var W_MOD = bez([520, IN_Y + IN_R], [520, 262], [420, 280], [GATE[0] + 16, GATE[1]]);
  var W_OUTP = bez([296, HUB[1] + HUB_R - 5], [270, 474], [170, 462], [170, OUT_Y - 29]);
  var W_OUTN = bez([344, HUB[1] + HUB_R - 5], [370, 474], [470, 462], [470, OUT_Y - 29]);
  var GATE_U = 0.5;     // where the gate sits along W_NEG

  var SIDES = [
    { ox: 0, title: 'FLY BRAIN', sub: 'taste circuit', hub: ['DECIDES'], neg: PURPLE,
      ins: [['SWEET'], ['BITTER'], ['HUNGER']], outs: ['EAT', 'REJECT'], tags: ['NOT HUNGRY', 'HUNGRY'] },
    { ox: 640, title: 'THE BOARD', sub: 'November 2026', hub: ['BOARD', 'DECIDES'], neg: RED,
      ins: [['RECORD', 'PROFITS'], ['SCANDAL'], ['GOVERNMENT', 'PRESSURE']], outs: ['KEEP CEO', 'REMOVE CEO'], tags: ['NOV 12', 'NOV 23'] }
  ];

  Art.boardBrain = function (el) {
    var raf = 0, running = false, t0 = 0, idleT = T_STILL, idleStill = true;
    var S = stage(el, function () { if (!running) draw(idleT, idleStill); });

    function wire(ctx, fn, color, alpha, from, to, dash) {
      ctx.strokeStyle = rgba(color, alpha); ctx.lineWidth = 2.2;
      ctx.setLineDash(dash ? [4, 8] : []);
      ctx.beginPath();
      for (var s = 0; s <= 32; s++) { var p = fn(from + (to - from) * s / 32); if (s) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    // deterministic, loop-periodic spikes: slot j fires at a fixed time if keep(time) allows it
    function spikes(ctx, t, fn, color, n, travel, seed, keep, stopAt) {
      var step = LOOP / n;
      for (var j = 0; j < n; j++) {
        var tau = j * step + hash(seed + j) * step * 0.6;
        var age = (((t - tau) % LOOP) + LOOP) % LOOP;
        if (age >= travel || hash(seed * 3.1 + j) > keep(tau)) continue;
        var u = age / travel;
        if (stopAt && u > stopAt.u && stopAt.blocked(tau + stopAt.u * travel)) continue;
        var p = fn(u), q = fn(Math.max(0, u - 0.07));
        ctx.strokeStyle = rgba(color, 0.45); ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p[0], p[1], 4.6, 0, 6.2832); ctx.fill();
      }
    }
    function glyph(ctx, kind, x, y, color) {
      ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath();
      if (kind === 0) { ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); }
      else if (kind === 1) { ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); }
      else { ctx.moveTo(x - 9, y + 1); ctx.bezierCurveTo(x - 4, y - 9, x + 4, y + 11, x + 9, y - 1); }
      ctx.stroke();
    }
    function pill(ctx, x, y, label, color, on) {
      var w = 236, h = 58, r = 29;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + r, y - h / 2); ctx.lineTo(x + w / 2 - r, y - h / 2);
      ctx.arc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x - w / 2 + r, y + h / 2); ctx.arc(x - w / 2 + r, y, r, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
      ctx.fillStyle = rgba(color, 0.2 * on); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = on > 0.5 ? rgba(color, 0.35 + 0.65 * on) : 'rgba(255,255,255,' + (0.18 + 0.3 * on).toFixed(3) + ')';
      ctx.stroke();
      type(ctx, 600, 24, 1.5); ctx.textAlign = 'center';
      ctx.fillStyle = on > 0.5 ? rgba(color, 0.4 + 0.6 * on) : 'rgba(255,255,255,' + (0.3 + 0.3 * on).toFixed(3) + ')';
      ctx.fillText(label, x + 1, y + 9);
    }

    function draw(t, still) {
      if (S.w < 40 || S.h < 40) return;
      var ctx = S.ctx, m = mod(t), d = dec(t);
      begin(S);
      ctx.textBaseline = 'alphabetic'; ctx.lineCap = 'round';

      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(640, 30); ctx.lineTo(640, 628); ctx.stroke();

      SIDES.forEach(function (sd, si) {
        ctx.save(); ctx.translate(sd.ox, 0);
        var seed = 100 + si * 500, colors = [GOLD, sd.neg, CYAN], xs = [120, 320, 520];

        ctx.textAlign = 'center';
        type(ctx, 600, 36, 6); ctx.fillStyle = WHITE; ctx.fillText(sd.title, 323, 58);
        type(ctx, 400, 19, 1); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText(sd.sub, 320, 86);

        // wires
        wire(ctx, W_POS, GOLD, 0.4, 0, 1);
        wire(ctx, W_NEG, sd.neg, 0.5, 0, GATE_U);
        wire(ctx, W_NEG, sd.neg, 0.5 - 0.36 * m, GATE_U, 1, m > 0.5);
        wire(ctx, W_MOD, CYAN, 0.18 + 0.5 * m, 0, 1);
        wire(ctx, W_OUTP, GOLD, 0.15 + 0.4 * d, 0, 1);
        wire(ctx, W_OUTN, sd.neg, 0.15 + 0.4 * (1 - d), 0, 1);

        // spikes
        spikes(ctx, t, W_POS, GOLD, 30, 1.3, seed + 1, function () { return 0.75; });
        spikes(ctx, t, W_NEG, sd.neg, 60, 1.1, seed + 2, function () { return 1; },
               { u: GATE_U, blocked: function (tt) { return mod(tt) > 0.5; } });
        spikes(ctx, t, W_MOD, CYAN, 54, 1.0, seed + 3, function (tau) { return mod(tau) > 0.5 ? 1 : 0; });
        spikes(ctx, t, W_OUTP, GOLD, 40, 0.9, seed + 4, function (tau) { return dec(tau) > 0.5 ? 0.9 : 0; });
        spikes(ctx, t, W_OUTN, sd.neg, 40, 0.9, seed + 5, function (tau) { return dec(tau) > 0.5 ? 0 : 0.9; });

        // gate where the modulator meets the negative pathway
        ctx.strokeStyle = rgba(CYAN, 0.3 + 0.7 * m); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(GATE[0] - 15, GATE[1]); ctx.lineTo(GATE[0] + 15, GATE[1]); ctx.stroke();
        ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(GATE[0] + 16, GATE[1], 6.5, 0, 6.2832); ctx.fill();
        ctx.fillStyle = rgba(CYAN, m); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();

        // inputs
        sd.ins.forEach(function (lines, n) {
          var on = n === 2 ? 0.3 + 0.7 * m : 1, col = colors[n];
          ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(xs[n], IN_Y, IN_R, 0, 6.2832); ctx.fill();
          ctx.fillStyle = rgba(col, 0.14 * on); ctx.fill();
          ctx.strokeStyle = rgba(col, on); ctx.lineWidth = 2; ctx.stroke();
          glyph(ctx, n, xs[n], IN_Y, rgba(col, on));
          type(ctx, 600, 23, 1.2); ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * on).toFixed(3) + ')';
          for (var k = 0; k < lines.length; k++) ctx.fillText(lines[k], xs[n] + 1, IN_Y - 34 - (lines.length - 1 - k) * 26);
        });

        // hub
        ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(HUB[0], HUB[1], HUB_R, 0, 6.2832); ctx.fill();
        ctx.fillStyle = rgba(sd.neg, 0.18 * (1 - d)); ctx.fill();
        ctx.fillStyle = rgba(GOLD, 0.18 * d); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = rgba(d > 0.5 ? GOLD : sd.neg, 0.7); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(HUB[0], HUB[1], HUB_R - 8, 0, 6.2832); ctx.stroke();
        type(ctx, 600, sd.hub.length > 1 ? 18 : 19, 1); ctx.textAlign = 'center'; ctx.fillStyle = WHITE;
        sd.hub.forEach(function (line, n) { ctx.fillText(line, HUB[0] + 1, HUB[1] + 7 + (n - (sd.hub.length - 1) / 2) * 21); });

        // outputs + context tag
        pill(ctx, 170, OUT_Y, sd.outs[0], GOLD, d);
        pill(ctx, 470, OUT_Y, sd.outs[1], sd.neg, 1 - d);
        type(ctx, 600, 23, 4); ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * (1 - d)).toFixed(3) + ')'; ctx.fillText(sd.tags[0], 322, 616);
        ctx.fillStyle = rgba(CYAN, d); ctx.fillText(sd.tags[1], 322, 616);
        ctx.restore();
      });

      ctx.textAlign = 'center';
      type(ctx, 400, 32, 0.3); ctx.fillStyle = WHITE;
      ctx.fillText('Same inputs. One extra signal. Opposite decision.', 640, 684);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      draw((Math.max(0, now - t0) / 1000) % LOOP, false);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      stop(); S.measure();
      if (reduced()) { draw(T_STILL, true); return; }
      running = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
    }
    S.measure();
    return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; idleStill = false; S.measure(); draw(t, false); } };
  };
})();
