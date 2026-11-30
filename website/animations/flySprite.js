/* flySprite — shared drawing of the stylised top-down fruit fly (tan body, red compound
 * eyes, translucent wings). Load before flyZoom.js, flyDecides.js and actDivider.js.
 * window.Art.kit.drawFly(ctx, opts): draws in local units, thorax at the origin, head up,
 * roughly 60 wide by 120 tall. Scale/rotate/translate the context first.
 *   opts.wing   wing spread in radians (0.16 folded .. 1.25 flying)
 *   opts.blur   draw ghosted wings (in flight)
 *   opts.prob   proboscis extension 0..1
 *   opts.crouch 0..1 legs pulled in
 *   opts.head / opts.eyes / opts.body  alpha multipliers 0..1
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var TAU = Math.PI * 2;

  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }

  var LEGS = [[[10, -20], [25, -33], [33, -52]], [[14, -8], [34, -5], [48, 8]], [[12, 4], [30, 22], [40, 48]]];

  function wing(ctx, side, ang, alpha) {
    ctx.save();
    ctx.translate(side * 7, -12); ctx.rotate(-side * ang);
    ell(ctx, 0, 33, 10.5, 33);
    ctx.fillStyle = 'rgba(190,225,255,' + (0.17 * alpha).toFixed(3) + ')'; ctx.fill();
    ctx.strokeStyle = 'rgba(235,245,255,' + (0.55 * alpha).toFixed(3) + ')'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.strokeStyle = 'rgba(235,245,255,' + (0.3 * alpha).toFixed(3) + ')'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, 3); ctx.quadraticCurveTo(-side * 6, 34, -side * 4, 61);
    ctx.moveTo(0, 3); ctx.lineTo(0, 65);
    ctx.moveTo(0, 3); ctx.quadraticCurveTo(side * 7, 30, side * 5, 58);
    ctx.moveTo(-side * 4.5, 36); ctx.lineTo(side * 5.5, 31);
    ctx.stroke();
    ctx.restore();
  }

  function drawFly(ctx, o) {
    o = o || {};
    var wingA = o.wing == null ? 0.16 : o.wing, crouch = o.crouch || 0, prob = o.prob || 0;
    var aBody = o.body == null ? 1 : o.body, aHead = o.head == null ? 1 : o.head, aEyes = o.eyes == null ? 1 : o.eyes;
    var base = ctx.globalAlpha, s, i;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (aBody > 0.01) {
      ctx.globalAlpha = base * aBody;
      // legs
      ctx.strokeStyle = '#4a3823'; ctx.lineWidth = 1.7;
      var k = 1 - 0.38 * crouch;
      ctx.beginPath();
      for (s = -1; s <= 1; s += 2) for (i = 0; i < 3; i++) {
        var L = LEGS[i];
        ctx.moveTo(s * L[0][0], L[0][1]);
        ctx.lineTo(s * (L[0][0] + (L[1][0] - L[0][0]) * k), L[0][1] + (L[1][1] - L[0][1]) * k);
        ctx.lineTo(s * (L[0][0] + (L[2][0] - L[0][0]) * k), L[0][1] + (L[2][1] - L[0][1]) * k);
      }
      ctx.stroke();
      // abdomen with bands
      ctx.save();
      ell(ctx, 0, 30, 15, 26); ctx.fillStyle = '#c79a55'; ctx.fill(); ctx.clip();
      ctx.fillStyle = '#6b4a24';
      for (i = 0; i < 5; i++) ctx.fillRect(-16, 15 + i * 9, 32, 3.2 + i * 0.5);
      ctx.fillStyle = 'rgba(60,38,16,0.55)'; ctx.fillRect(-16, 49, 32, 10);
      ctx.restore();
      ell(ctx, 0, 30, 15, 26); ctx.strokeStyle = '#5c4020'; ctx.lineWidth = 0.9; ctx.stroke();
      // thorax
      ell(ctx, 0, -8, 16, 20); ctx.fillStyle = '#b98a4a'; ctx.fill(); ctx.stroke();
      ell(ctx, -3, -13, 7, 10); ctx.fillStyle = 'rgba(240,210,150,0.3)'; ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,28,0.6)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-5, -24); ctx.lineTo(-5, 8); ctx.moveTo(5, -24); ctx.lineTo(5, 8); ctx.stroke();
      // wings
      if (o.blur) { for (s = -1; s <= 1; s += 2) { wing(ctx, s, wingA - 0.4, 0.45); wing(ctx, s, wingA + 0.3, 0.45); wing(ctx, s, wingA, 0.7); } }
      else { wing(ctx, -1, wingA, 1); wing(ctx, 1, wingA, 1); }
    }

    // head (can go translucent to reveal the brain)
    if (aHead > 0.01) {
      ctx.globalAlpha = base * aHead;
      if (prob > 0.01) {
        ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(0, -43); ctx.lineTo(0, -44 - 16 * prob); ctx.stroke();
        ell(ctx, 0, -45 - 16 * prob, 3.4, 2.2); ctx.fillStyle = '#a17c45'; ctx.fill();
      }
      ctx.strokeStyle = '#5c4020'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-4, -44); ctx.lineTo(-7.5, -50); ctx.moveTo(4, -44); ctx.lineTo(7.5, -50); ctx.stroke();
      ell(ctx, 0, -34, 14, 11); ctx.fillStyle = '#c9a061'; ctx.fill();
    }
    ctx.globalAlpha = base * Math.max(aHead, 0.55 * (o.outline == null ? 0 : o.outline));
    if (ctx.globalAlpha > 0.01) { ell(ctx, 0, -34, 14, 11); ctx.strokeStyle = aHead > 0.5 ? '#5c4020' : 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.7; ctx.stroke(); }
    if (aEyes > 0.01) {
      ctx.globalAlpha = base * aEyes;
      for (s = -1; s <= 1; s += 2) {
        ell(ctx, s * 12, -35, 7.2, 10.6, s * 0.22); ctx.fillStyle = '#d81e3f'; ctx.fill();
        ctx.strokeStyle = '#7a0f22'; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.fillStyle = 'rgba(110,10,30,0.55)';
        for (i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(s * (10.5 + (i % 3) * 2.2), -41 + Math.floor(i / 3) * 5 + (i % 3), 0.7, 0, TAU); ctx.fill(); }
        ell(ctx, s * 13.5, -39, 1.8, 3, s * 0.4); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
      }
    }
    ctx.globalAlpha = base;
  }

  Art.kit = { drawFly: drawFly };
})();
