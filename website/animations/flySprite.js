/* flySprite — the shared top-down Drosophila, in the flat scientific-plate style of the fly-brain lab:
 * banded tan abdomen, bristled thorax with scutellum, stippled red compound eyes, veined wings,
 * three-segment legs, antennae with aristae. No glow, no cartoon highlights.
 * Load before flyZoom.js, flyDecides.js and actDivider.js.
 * window.Art.kit.drawFly(ctx, opts): draws in local units, thorax at the origin, head up,
 * roughly 110 wide by 125 tall. Scale/rotate/translate the context first.
 *   opts.wing   wing spread in radians (0.12 folded .. 1.2 flying)
 *   opts.blur   draw ghosted wings (in flight)
 *   opts.prob   proboscis extension 0..1
 *   opts.crouch 0..1 legs pulled in
 *   opts.head / opts.eyes / opts.body  alpha multipliers 0..1
 *   opts.outline  0..1 keeps a pale head outline when the head itself is faded out
 *   opts.paper  true when drawing on a light background (darker wing lines)
 */
(function () {
  'use strict';
  var Art = (window.Art = window.Art || {});
  var TAU = Math.PI * 2;
  var LEGS = [   // per leg: coxa, femur end, tibia end, tarsus tip (right side)
    [[9, -22], [24, -34], [33, -50], [36, -61]],
    [[13, -8], [33, -6], [47, 6], [56, 12]],
    [[11, 2], [27, 20], [37, 42], [40, 55]]
  ];
  var BRISTLES = [[6, -21], [10, -13], [7, -3], [11, 1], [4, 11]];

  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }

  function wing(ctx, side, ang, alpha, paper) {
    ctx.save();
    ctx.translate(side * 6, -13); ctx.scale(side, 1); ctx.rotate(-ang);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(11, 16, 13, 54, 1, 70); ctx.bezierCurveTo(-11, 60, -9, 18, 0, 0);
    var ink = paper ? '70,88,104,' : '228,236,245,';   // darker wing lines when the fly sits on a light page
    ctx.fillStyle = (paper ? 'rgba(150,175,195,' : 'rgba(205,225,240,') + ((paper ? 0.28 : 0.2) * alpha).toFixed(3) + ')'; ctx.fill();
    ctx.strokeStyle = 'rgba(' + ink + (0.75 * alpha).toFixed(3) + ')'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.strokeStyle = 'rgba(' + ink + (0.45 * alpha).toFixed(3) + ')'; ctx.lineWidth = 0.6;
    ctx.beginPath();                                  // longitudinal veins L2-L5 and the two crossveins
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, 30, 7, 60);
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, 36, 2, 69);
    ctx.moveTo(-1, 4); ctx.quadraticCurveTo(-4, 36, -4, 66);
    ctx.moveTo(-2, 6); ctx.quadraticCurveTo(-8, 28, -8, 50);
    ctx.moveTo(1.6, 27); ctx.lineTo(-3, 27);
    ctx.moveTo(-4, 45); ctx.lineTo(-8, 43);
    ctx.stroke();
    ctx.restore();
  }

  function drawFly(ctx, o) {
    o = o || {};
    var wingA = o.wing == null ? 0.12 : o.wing, crouch = o.crouch || 0, prob = o.prob || 0;
    var aBody = o.body == null ? 1 : o.body, aHead = o.head == null ? 1 : o.head, aEyes = o.eyes == null ? 1 : o.eyes;
    var base = ctx.globalAlpha, s, i, k;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (aBody > 0.01) {
      ctx.globalAlpha = base * aBody;
      // legs: femur, tibia, tarsus, each thinner than the last
      var pull = 1 - 0.5 * crouch, widths = [2.6, 2.0, 1.3];
      ctx.strokeStyle = '#3b2c1b'; ctx.fillStyle = '#3b2c1b';
      for (s = -1; s <= 1; s += 2) for (i = 0; i < 3; i++) {
        var L = LEGS[i], p = [];
        for (k = 0; k < 4; k++) p.push([s * (L[0][0] + (L[k][0] - L[0][0]) * (k ? pull : 1)), L[0][1] + (L[k][1] - L[0][1]) * (k ? pull : 1)]);
        for (k = 0; k < 3; k++) { ctx.lineWidth = widths[k]; ctx.beginPath(); ctx.moveTo(p[k][0], p[k][1]); ctx.lineTo(p[k + 1][0], p[k + 1][1]); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(p[1][0], p[1][1], 1.5, 0, TAU); ctx.arc(p[2][0], p[2][1], 1.2, 0, TAU); ctx.fill();
      }
      // abdomen: pale tan with dark tergite bands
      ctx.save();
      ell(ctx, 0, 30, 15.5, 27); ctx.fillStyle = '#d9b67a'; ctx.fill(); ctx.clip();
      ctx.fillStyle = '#5a3d1e';
      for (i = 0; i < 5; i++) ctx.fillRect(-17, 15.5 + i * 8.6, 34, 2.6 + i * 0.7);
      ctx.fillStyle = 'rgba(70,44,18,0.6)'; ctx.fillRect(-17, 50.5, 34, 8);
      ctx.fillStyle = 'rgba(255,240,210,0.18)'; ctx.fillRect(-1.2, 4, 2.4, 46);
      ctx.restore();
      ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 0.9;
      ell(ctx, 0, 30, 15.5, 27); ctx.stroke();
      // thorax, scutellum, bristles
      ell(ctx, 0, -9, 16.5, 20); ctx.fillStyle = '#c39552'; ctx.fill(); ctx.stroke();
      ell(ctx, 0, 9.5, 9, 5.5); ctx.fillStyle = '#b58645'; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(100,68,30,0.55)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-5, -25); ctx.lineTo(-5, 6); ctx.moveTo(5, -25); ctx.lineTo(5, 6); ctx.stroke();
      ctx.strokeStyle = '#2e2112';
      ctx.beginPath();
      for (s = -1; s <= 1; s += 2) for (i = 0; i < BRISTLES.length; i++) { ctx.moveTo(s * BRISTLES[i][0], BRISTLES[i][1]); ctx.lineTo(s * (BRISTLES[i][0] + 3.2), BRISTLES[i][1] + 5); }
      ctx.stroke();
      // wings: folded over the abdomen at rest, spread and ghosted in flight
      if (o.blur) { for (s = -1; s <= 1; s += 2) { wing(ctx, s, wingA - 0.38, 0.4, o.paper); wing(ctx, s, wingA + 0.3, 0.4, o.paper); wing(ctx, s, wingA, 0.75, o.paper); } }
      else { wing(ctx, -1, wingA, 1, o.paper); wing(ctx, 1, wingA, 1, o.paper); }
    }

    // head: can fade out (flyZoom) to reveal the brain underneath
    if (aHead > 0.01) {
      ctx.globalAlpha = base * aHead;
      if (prob > 0.01) {
        ctx.strokeStyle = '#a67f45'; ctx.lineWidth = 4.4;
        ctx.beginPath(); ctx.moveTo(0, -43); ctx.lineTo(0, -44 - 16 * prob); ctx.stroke();
        ell(ctx, 0, -45 - 16 * prob, 4.8, 3); ctx.fillStyle = '#8a6532'; ctx.fill();
      }
      for (s = -1; s <= 1; s += 2) {                  // antennae with aristae
        ctx.strokeStyle = '#b58645'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(s * 3.5, -44.5); ctx.lineTo(s * 5.5, -49.5); ctx.stroke();
        ctx.strokeStyle = '#3b2c1b'; ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.moveTo(s * 5.5, -49.5); ctx.lineTo(s * 10.5, -56);
        ctx.moveTo(s * 7.5, -52); ctx.lineTo(s * 10, -51.5); ctx.moveTo(s * 9, -54); ctx.lineTo(s * 7.6, -56.5); ctx.stroke();
      }
      ell(ctx, 0, -35, 13.5, 10.5); ctx.fillStyle = '#cfa566'; ctx.fill();
      ctx.fillStyle = '#3b2c1b';
      ctx.beginPath(); ctx.arc(0, -31, 0.9, 0, TAU); ctx.arc(-2.2, -28.8, 0.9, 0, TAU); ctx.arc(2.2, -28.8, 0.9, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = base * Math.max(aHead, 0.55 * (o.outline || 0));
    if (ctx.globalAlpha > 0.01) {
      ell(ctx, 0, -35, 13.5, 10.5);
      ctx.strokeStyle = aHead > 0.5 ? '#4a3520' : 'rgba(255,255,255,0.7)'; ctx.lineWidth = aHead > 0.5 ? 0.9 : 0.7; ctx.stroke();
    }
    if (aEyes > 0.01) {
      ctx.globalAlpha = base * aEyes;
      for (s = -1; s <= 1; s += 2) {
        ctx.save();
        ell(ctx, s * 12.5, -36, 7.4, 10.8, s * 0.2); ctx.fillStyle = '#b3122e'; ctx.fill(); ctx.clip();
        ctx.fillStyle = 'rgba(60,4,16,0.4)';            // facet stipple
        for (var r = 0; r < 9; r++) for (var c = 0; c < 7; c++) {
          ctx.beginPath(); ctx.arc(s * 12.5 - 7.5 + c * 2.5 + (r % 2) * 1.25, -46 + r * 2.4, 0.55, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; ell(ctx, s * 14.5, -40, 2.2, 4, s * 0.4); ctx.fill();
        ctx.restore();
        ell(ctx, s * 12.5, -36, 7.4, 10.8, s * 0.2); ctx.strokeStyle = '#6e0c1d'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    ctx.globalAlpha = base;
  }

  Art.kit = { drawFly: drawFly };
})();
