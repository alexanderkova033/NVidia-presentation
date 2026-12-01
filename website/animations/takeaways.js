/* takeaways — "Three things to take home", for the light deck theme.
 * The lab's fly flies in, lands on each picture as it appears, then flies up and becomes the full stop of the title.
 * Needs flySprite.js loaded first. Pictures are the stills of cpuGpu, boardBrain and stockStory.
 * Plays once (~11 s) and holds.
 * API: window.Art.takeaways(el, { base: 'path/to/media/' }) -> { start(), stop(), renderAt(t), ready: Promise }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var C = { paper: '#F7F6F3', ink: '#16181B', text: '#3A3D42', dim: '#7A7E85', rule: '#D9D6D0', green: '#3F8F00', red: '#D23B2E', blue: '#1C6FB0', white: '#FFFFFF' };
  var BODY = '"Segoe UI", system-ui, sans-serif', BLACK = '"Segoe UI Black", "Arial Black", sans-serif', SEMI = '"Segoe UI Semibold", "Segoe UI", sans-serif';
  var DW = 1920, DH = 1080, T_END = 11, T_STILL = 20, W = 544, H = 306, Y0 = 262, TITLE = 'Three things to take home';
  var CARDS = [
    [108, 'cpuGpu.png', 'The machine', 'AI runs on chips that do thousands of sums at once.', C.green],
    [688, 'boardBrain.png', 'The brain', 'Add one signal and a decision can flip.', C.blue],
    [1268, 'stockStory.png', 'The power', 'One company can hinge on one person, and on governments.', C.red]
  ];
  // flight legs: [take-off time, landing time]; the card under each landing appears as the fly touches down
  var LEGS = [[0.8, 2.4], [3.6, 4.8], [6.0, 7.2], [8.4, 9.8]];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function bez(p, u) {
    var v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
    return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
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

  Art.takeaways = function (el, opts) {
    var base = (opts && opts.base) || '../../presentation/media/';
    var raf = 0, running = false, t0 = 0, idleT = T_STILL, endX = 0;
    var S = stage(el, function () { if (!running) draw(idleT); });
    var pics = [], ready = Promise.all(CARDS.map(function (c, i) {
      return new Promise(function (res) {
        var im = new Image();
        if (opts && opts.cors) im.crossOrigin = 'anonymous';
        im.onload = im.onerror = res; im.src = base + c[1]; pics[i] = im;
      });
    })).then(function () { if (!running) draw(idleT); });

    function route() {                    // landings on the top-right of each picture, then the end of the title
      var s = CARDS.map(function (c) { return [c[0] + W - 52, Y0 + 2]; });   // perched on the top edge, so it hides nothing
      s.push([endX + 24, 152]);
      return [
        [[-60, 236], [150, 206], [420, 204], s[0]],                          // in along the gap between title and pictures
        [s[0], [s[0][0] + 150, s[0][1] - 110], [s[1][0] - 190, s[1][1] - 100], s[1]],
        [s[1], [s[1][0] + 150, s[1][1] - 110], [s[2][0] - 190, s[2][1] - 100], s[2]],
        [s[2], [s[2][0] + 90, s[2][1] - 200], [s[3][0] + 520, s[3][1] - 60], s[3]]
      ];
    }

    function draw(t) {
      if (S.w < 40 || S.h < 40 || !Art.kit) return;
      var ctx = S.ctx, k = Math.min(S.w / DW, S.h / DH), i;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.fillStyle = C.paper; ctx.fillRect(0, 0, S.w, S.h);
      ctx.setTransform(S.dpr * k, 0, 0, S.dpr * k, S.dpr * (S.w - DW * k) / 2, S.dpr * (S.h - DH * k) / 2);
      ctx.textBaseline = 'alphabetic'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      function T(str, x, y, font, color, align) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(str, x, y); }
      function wrap(str, x, y, maxW, lh, font, color) {
        ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left';
        var words = str.split(' '), line = '';
        words.forEach(function (w) { var tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = tt; });
        if (line) ctx.fillText(line, x, y);
      }

      T('To remember', 108, 92, '600 32px ' + SEMI, C.green);
      T(TITLE, 106, 168, '600 62px ' + SEMI, C.ink);
      ctx.font = '600 62px ' + SEMI; endX = 106 + ctx.measureText(TITLE).width;
      var R = route();

      // ---- cards: an empty outline until the fly lands on it
      CARDS.forEach(function (c, n) {
        var a = smooth((t - LEGS[n][1]) / 0.5), col = c[4];
        if (a < 1) {
          ctx.globalAlpha = 1 - a; ctx.strokeStyle = C.rule; ctx.lineWidth = 3; ctx.setLineDash([10, 12]);
          ctx.strokeRect(c[0] + 1.5, Y0 + 1.5, W - 3, H + 7); ctx.setLineDash([]);
          ctx.fillStyle = C.rule; ctx.beginPath(); ctx.arc(c[0] + 34, Y0 + H + 78, 34, 0, 7); ctx.fill();
          T(String(n + 1), c[0] + 34, Y0 + H + 94, '900 44px ' + BLACK, C.white, 'center');
          ctx.globalAlpha = 1;
        }
        if (a <= 0) return;
        ctx.save(); ctx.globalAlpha = a;
        var lift = (1 - a) * 14;
        ctx.shadowColor = 'rgba(0,0,0,0.16)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
        ctx.fillStyle = '#121212'; ctx.fillRect(c[0], Y0 + lift, W, H);
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        if (pics[n] && pics[n].complete && pics[n].naturalWidth) ctx.drawImage(pics[n], c[0], Y0 + lift, W, H);
        ctx.fillStyle = col; ctx.fillRect(c[0], Y0 + H + lift, W, 10);
        ctx.beginPath(); ctx.arc(c[0] + 34, Y0 + H + 78, 34, 0, 7); ctx.fill();
        T(String(n + 1), c[0] + 34, Y0 + H + 94, '900 44px ' + BLACK, C.white, 'center');
        T(c[2], c[0] + 86, Y0 + H + 96, '900 50px ' + BLACK, col);
        ctx.globalAlpha = smooth((t - LEGS[n][1] - 0.25) / 0.5);
        wrap(c[3], c[0], Y0 + H + 166, W, 46, '400 35px ' + BODY, C.text);
        ctx.restore();
      });

      // ---- the fly: where it is, and the dotted trail it has flown so far
      var leg = -1, u = 0;
      for (i = 0; i < LEGS.length; i++) { if (t >= LEGS[i][0]) { leg = i; u = smooth((t - LEGS[i][0]) / (LEGS[i][1] - LEGS[i][0])); } }
      if (leg < 0) return;
      ctx.strokeStyle = 'rgba(22,24,27,0.42)'; ctx.lineWidth = 3.5; ctx.setLineDash([2, 13]);
      ctx.beginPath();
      for (i = 0; i <= leg; i++) {
        var upTo = i < leg ? 1 : u;
        for (var s = 0; s <= 40; s++) { var p = bez(R[i], upTo * s / 40); if (i === 0 && s === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }
      }
      ctx.stroke(); ctx.setLineDash([]);
      var at = bez(R[leg], u), ahead = bez(R[leg], Math.min(1, u + 0.02)), flying = u > 0.001 && u < 0.999;
      var last = leg === LEGS.length - 1, landed = !flying;
      var sc = last ? 1.05 - 0.43 * u : 1.05, rot = flying ? Math.atan2(ahead[0] - at[0], -(ahead[1] - at[1])) : last ? 0.5 : -0.35;
      if (flying) { var settle = Math.min(u, 1 - u) / 0.12; if (settle < 1) rot = rot * smooth(settle) + (u > 0.5 ? (last ? 0.5 : -0.35) : (leg === 0 ? 1.2 : -0.35)) * (1 - smooth(settle)); }
      ctx.fillStyle = 'rgba(0,0,0,' + (landed ? 0.16 : 0.07) + ')';
      ctx.beginPath(); ctx.ellipse(at[0] + 8, at[1] + (landed ? 14 : 34), 46 * sc, 24 * sc, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(rot); ctx.scale(sc, sc);
      var twitch = landed && !last && Math.sin(t * 2.6) > 0.94 ? 0.3 : 0;
      Art.kit.drawFly(ctx, { wing: flying ? 1.2 : 0.12 + twitch, blur: flying, paper: true });
      ctx.restore();
      T('Hearings: Dec 1–3 2026. Stock ≈ $151 (Nov 30), about 38% below its peak.', 108, 1040, '400 19px ' + BODY, C.dim);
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
    return { start: start, stop: stop, ready: ready, renderAt: function (t) { stop(); idleT = t; S.measure(); draw(t); } };
  };
})();
