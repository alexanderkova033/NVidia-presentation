/* voteBg — quiet background for the quick-vote slide (light theme, no text):
 * a thin line drawing of a domed government building and a chip, joined by a dotted line;
 * one green marker drifts from the dome to the chip and back. Everything sits below y = 55%.
 * 10 s seamless loop. The dome is a generic one, not a drawing of a particular building.
 * API: window.Art.voteBg(el) -> { start(), stop(), renderAt(t) }
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var PAPER = '#F7F6F3', LINE = [201, 197, 189], SOFT = '#DEDBD4', GREEN = '#3F8F00';
  var DW = 1920, DH = 1080, LOOP = 10, BASE = 1010, DOME_X = 360, CHIP_X = 1580, MID_Y = BASE - 190;

  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function ink(k) {                       // line colour: a little darker when the marker is close (k = 0..1)
    return 'rgb(' + Math.round(LINE[0] - 70 * k) + ',' + Math.round(LINE[1] - 66 * k) + ',' + Math.round(LINE[2] - 60 * k) + ')';
  }

  Art.voteBg = function (el) {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none';
    if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(c);
    var ctx = c.getContext('2d'), raf = 0, running = false, t0 = 0, idleT = 2.5, w = 0, h = 0, dpr = 1;

    function draw(t) {
      var W = el.clientWidth || 1, H = el.clientHeight || 1, d = Math.min(window.devicePixelRatio || 1, 2);
      if (W !== w || H !== h || d !== dpr) { w = W; h = H; dpr = d; c.width = Math.round(W * d); c.height = Math.round(H * d); }
      if (w < 40 || h < 40) return;
      var k = Math.max(w / DW, h / DH), i;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w - DW * k) / 2, dpr * (h - DH * k));      // anchored to the bottom edge
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      var u = 0.5 - 0.5 * Math.cos(2 * Math.PI * (((t % LOOP) + LOOP) % LOOP) / LOOP);            // 0 at the dome, 1 at the chip
      var nearDome = Math.pow(1 - u, 3), nearChip = Math.pow(u, 3);
      ctx.strokeStyle = SOFT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, BASE); ctx.lineTo(DW, BASE); ctx.stroke();

      // the dome
      var cx = DOME_X;
      ctx.strokeStyle = ink(nearDome); ctx.lineWidth = 3;
      ctx.strokeRect(cx - 300, BASE - 120, 600, 120);
      ctx.beginPath(); for (i = 0; i < 13; i++) { ctx.moveTo(cx - 276 + i * 46, BASE - 104); ctx.lineTo(cx - 276 + i * 46, BASE - 14); } ctx.stroke();
      ctx.strokeRect(cx - 150, BASE - 190, 300, 70);
      ctx.beginPath(); for (i = 0; i < 9; i++) { ctx.moveTo(cx - 132 + i * 33, BASE - 178); ctx.lineTo(cx - 132 + i * 33, BASE - 132); } ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 128, BASE - 190); ctx.bezierCurveTo(cx - 128, BASE - 330, cx + 128, BASE - 330, cx + 128, BASE - 190); ctx.stroke();
      ctx.beginPath(); for (i = -2; i <= 2; i++) { ctx.moveTo(cx + i * 48, BASE - 190); ctx.quadraticCurveTo(cx + i * 34, BASE - 280, cx + i * 9, BASE - 296); } ctx.stroke();
      ctx.strokeRect(cx - 22, BASE - 348, 44, 54);
      ctx.beginPath(); ctx.moveTo(cx, BASE - 348); ctx.lineTo(cx, BASE - 392); ctx.stroke();

      // the chip
      var px = CHIP_X, py = MID_Y;
      ctx.strokeStyle = ink(nearChip);
      ctx.beginPath(); ctx.roundRect(px - 130, py - 130, 260, 260, 18); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(px - 74, py - 74, 148, 148, 8); ctx.stroke();
      ctx.beginPath();
      for (i = -3; i <= 3; i++) {
        ctx.moveTo(px + i * 34, py - 130); ctx.lineTo(px + i * 34, py - 168); ctx.moveTo(px + i * 34, py + 130); ctx.lineTo(px + i * 34, py + 168);
        ctx.moveTo(px - 130, py + i * 34); ctx.lineTo(px - 168, py + i * 34); ctx.moveTo(px + 130, py + i * 34); ctx.lineTo(px + 168, py + i * 34);
      }
      ctx.stroke();
      for (var r = -1; r <= 1; r++) for (var q = -1; q <= 1; q++) ctx.strokeRect(px + q * 40 - 14, py + r * 40 - 14, 28, 28);

      // the line between them, and the marker
      var x0 = DOME_X + 330, x1 = CHIP_X - 190, mx = x0 + (x1 - x0) * u;
      ctx.strokeStyle = ink(0); ctx.setLineDash([2, 14]); ctx.beginPath(); ctx.moveTo(x0, MID_Y); ctx.lineTo(x1, MID_Y); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(63,143,0,0.3)'; ctx.beginPath(); ctx.arc(mx, MID_Y, 22, 0, 7); ctx.stroke();
      ctx.fillStyle = GREEN; ctx.beginPath(); ctx.arc(mx, MID_Y, 11, 0, 7); ctx.fill();
    }
    function frame(now) { if (!running) return; raf = requestAnimationFrame(frame); draw((now - t0) / 1000); }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() { stop(); if (reduced()) { draw(2.5); return; } running = true; t0 = performance.now(); raf = requestAnimationFrame(frame); }
    if (window.ResizeObserver) new ResizeObserver(function () { if (!running) draw(idleT); }).observe(el);
    draw(idleT);
    return { start: start, stop: stop, renderAt: function (t) { stop(); idleT = t; draw(t); } };
  };
})();
