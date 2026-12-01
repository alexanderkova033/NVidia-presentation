/* titleBg — background for the title slide: the living fly connectome on the right ~55%,
 * a faint share-price line drawing across the bottom, and a calm dark left ~45% for white title text.
 * Needs flyBrain.js loaded first. The loop is 7 s; export crossfades the tail into the head.
 * API: window.Art.titleBg(el) -> { start(), stop(), renderAt(t), advance(t, dt) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var BG = '#121212', LOOP = 7;
  // the year in one line: rise, peak, crash, partial recovery (stylised, like stockStory)
  var PTS = [[0, 0.30], [0.08, 0.36], [0.16, 0.33], [0.26, 0.52], [0.34, 0.60], [0.42, 0.50], [0.50, 0.62], [0.58, 0.74], [0.66, 0.92],
             [0.72, 0.80], [0.77, 0.70], [0.81, 0.18], [0.85, 0.22], [0.89, 0.50], [0.94, 0.44], [1, 0.40]];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(k) { k = clamp(k); return k * k * (3 - 2 * k); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  Art.titleBg = function (el) {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none';
    if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(c);                                   // first canvas in the element = the one that is shown and exported
    var host = document.createElement('div');            // the connectome renders here, out of sight, and is copied in
    host.style.cssText = 'position:absolute;left:45%;top:0;width:55%;height:100%;visibility:hidden;pointer-events:none';
    el.appendChild(host);
    var brain = Art.flyBrain(host, { counters: false, sway: false, lime: true, bg: BG });
    var src = host.querySelector('canvas'), ctx = c.getContext('2d');
    var raf = 0, running = false, t0 = 0, last = 0, w = 0, h = 0, dpr = 1, simT = 100;

    function measure() {
      var W = el.clientWidth || 1, H = el.clientHeight || 1, d = Math.min(window.devicePixelRatio || 1, 2);
      if (W === w && H === h && d === dpr) return;
      w = W; h = H; dpr = d; c.width = Math.round(W * d); c.height = Math.round(H * d);
    }
    function compose(phase) {                            // phase 0..1 through the loop
      measure();
      if (w < 40 || h < 40) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
      var bx = w * 0.45, breathe = 0.86 + 0.14 * Math.sin(phase * Math.PI * 2);
      if (src.width > 1) { ctx.globalAlpha = breathe; ctx.drawImage(src, bx, 0, w * 0.55, h); ctx.globalAlpha = 1; }
      var fade = ctx.createLinearGradient(bx, 0, bx + w * 0.2, 0);          // the brain emerges out of the dark side
      fade.addColorStop(0, BG); fade.addColorStop(1, 'rgba(18,18,18,0)');
      ctx.fillStyle = fade; ctx.fillRect(bx - 1, 0, w * 0.2 + 2, h);
      // the stock line: draws across, holds, fades away before the loop restarts
      var draw = smooth(phase / 0.62), alpha = 0.34 * (1 - smooth((phase - 0.84) / 0.14));
      if (draw > 0 && alpha > 0.005) {
        var y0 = h * 0.97, yh = h * 0.2, n = 240, upto = Math.floor(n * draw);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        function at(k) {
          var x = k / n, s = 0; while (s < PTS.length - 2 && PTS[s + 1][0] < x) s++;
          var a = PTS[s], b = PTS[s + 1], u = (x - a[0]) / (b[0] - a[0]);
          return [x * w, y0 - (a[1] + (b[1] - a[1]) * u + 0.012 * Math.sin(k * 1.7) + 0.008 * Math.sin(k * 0.61)) * yh];
        }
        ctx.strokeStyle = 'rgba(198,243,107,' + alpha.toFixed(3) + ')'; ctx.lineWidth = Math.max(2, h * 0.0028);
        ctx.beginPath();
        for (var k = 0; k <= upto; k++) { var p = at(k); if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
        ctx.stroke();
        if (draw < 1) { var tip = at(upto); ctx.fillStyle = 'rgba(255,255,255,' + (alpha * 2.2).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(tip[0], tip[1], h * 0.005, 0, 7); ctx.fill(); }
      }
    }
    function advance(t, dt) {                            // offline stepping (export): t in seconds, any origin
      simT += dt; brain.advance(simT, dt);
      compose((((t % LOOP) + LOOP) % LOOP) / LOOP);
    }
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      advance((now - t0) / 1000, dt);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      stop();
      if (reduced()) { settle(); return; }
      running = true; t0 = last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function settle() { for (var i = 0; i < 60; i++) brain.advance(simT += 0.05, 0.05); compose(0.7); }
    if (window.ResizeObserver) new ResizeObserver(function () { if (!running) compose(0.7); }).observe(el);
    settle();
    return { start: start, stop: stop, advance: advance, renderAt: function (t) { stop(); advance(t, 0.04); } };
  };
})();
