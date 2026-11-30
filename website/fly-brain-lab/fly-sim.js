/* Fly-brain decision model: a tiny spiking network (leaky integrate-and-fire)
   whose wiring is inspired by real fruit-fly circuits (MN9 feeding neuron,
   LPLC2 looming detectors, the Giant Fiber escape neuron).
   Works in the browser (window.FlySim) and in Node (module.exports). */
(function (root) {
  "use strict";

  // col: 0 = senses, 1 = hubs, 2 = commands. y: 0..1 vertical slot.
  const NODES = [
    { id: "SUG",   label: "Sweet taste",       sub: "sugar neurons",      col: 0, y: 0.10, kind: "sense" },
    { id: "BIT",   label: "Bitter taste",      sub: "bitter neurons",     col: 0, y: 0.30, kind: "sense" },
    { id: "HUNG",  label: "Hunger",            sub: "body state",         col: 0, y: 0.50, kind: "mod" },
    { id: "LOOM",  label: "Looming shadow",    sub: "eyes",               col: 0, y: 0.70, kind: "sense" },
    { id: "DUST",  label: "Dust",              sub: "antenna touch",      col: 0, y: 0.90, kind: "sense" },
    { id: "FEEDH", label: "Feeding hub",       sub: "taste interneurons", col: 1, y: 0.0, kind: "inter" },
    { id: "BITH",  label: "Yuck hub",          sub: "bitter interneurons",col: 1, y: 0.2, kind: "inter" },
    { id: "LPLC2", label: "LPLC2",             sub: "loom detectors",     col: 1, y: 0.4, kind: "inter" },
    { id: "GF",    label: "Giant Fiber",       sub: "express escape",     col: 1, y: 0.6, kind: "inter" },
    { id: "SLOW",  label: "Backup path",       sub: "slow escape",        col: 1, y: 0.8, kind: "inter", tau: 0.25 },
    { id: "GROOMH",label: "Groom hub",         sub: "antenna circuit",    col: 1, y: 1.0, kind: "inter" },
    { id: "FEED",  label: "FEED",              sub: "MN9 · proboscis",    col: 2, y: 0.16, kind: "cmd", color: "#ffd60a" },
    { id: "WALK",  label: "WALK",              sub: "explore / leave",    col: 2, y: 0.40, kind: "cmd", color: "#18e0ff", bias: 0.62 },
    { id: "ESC",   label: "ESCAPE",            sub: "jump & fly away", col: 2, y: 0.66, kind: "cmd", color: "#ff2d55" },
    { id: "GROOM", label: "GROOM",             sub: "leg rubbing",        col: 2, y: 0.90, kind: "cmd", color: "#76ff03" },
  ];

  // [from, to, weight]  (negative = inhibitory)
  const EDGES = [
    ["SUG", "FEEDH", 1.5],
    ["HUNG", "FEEDH", 0.30],
    ["BIT", "BITH", 1.30],
    ["HUNG", "BITH", -0.95],
    ["BITH", "FEEDH", -1.6],
    ["BITH", "WALK", 0.55],
    ["FEEDH", "FEED", 1.8],
    ["LOOM", "LPLC2", 1.5],
    ["LPLC2", "GF", 2.4],
    ["GF", "ESC", 2.2],
    ["LPLC2", "SLOW", 0.9],
    ["SLOW", "ESC", 1.7],
    ["DUST", "GROOMH", 1.3],
    ["GROOMH", "GROOM", 1.5],
    // winner-take-all between actions
    ["FEED", "WALK", -1.4],
    ["FEED", "GROOM", -0.7],
    ["GROOM", "WALK", -1.4],
    ["GROOM", "FEED", -0.5],
    ["WALK", "FEED", -0.25],
    ["ESC", "FEED", -2.5],
    ["ESC", "WALK", -2.5],
    ["ESC", "GROOM", -2.5],
  ];

  const DT = 0.002;          // s
  const THRESH = 1.0;
  const GAIN = 60;           // input -> dv/dt
  const REFRACT = 0.012;     // s
  const RATE_TAU = 0.08;     // s, smoothing of firing rate
  const MAX_RATE = 60;       // Hz used to normalise rates to ~0..1

  function create() {
    const idx = {};
    NODES.forEach((n, i) => (idx[n.id] = i));
    const n = NODES.length;
    const s = {
      t: 0,
      v: new Float64Array(n).map(() => Math.random() * 0.5),
      refr: new Float64Array(n),
      rate: new Float64Array(n),        // normalised 0..~1.3
      lesion: new Uint8Array(n),
      input: { SUG: 0, BIT: 0, HUNG: 0.5, LOOM: 0, DUST: 0 },
      idx,
      spikes: [],                       // ids that spiked this step(s), consumed by UI
      behavior: "WALK",
      behaviorSince: 0,
      onBehavior: null,
    };
    return s;
  }

  function step(s, noise = 1) {
    const n = NODES.length;
    const I = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const node = NODES[i];
      I[i] = (node.bias || 0) + (s.input[node.id] || 0) * 1.0;
    }
    for (const [a, b, w] of EDGES) {
      const ia = s.idx[a], ib = s.idx[b];
      if (s.lesion[ia]) continue;
      I[ib] += w * s.rate[ia];
    }
    for (let i = 0; i < n; i++) {
      const node = NODES[i];
      const tau = node.tau || 0.05;
      const rDecay = Math.exp(-DT / RATE_TAU);
      s.rate[i] *= rDecay;
      if (s.lesion[i]) { s.v[i] = 0; continue; }
      if (s.refr[i] > 0) { s.refr[i] -= DT; continue; }
      const drive = Math.max(-2, I[i]) * GAIN + noise * (Math.random() - 0.5) * 18;
      s.v[i] += DT * (-s.v[i] / tau + drive);
      if (s.v[i] < -0.5) s.v[i] = -0.5;
      if (s.v[i] >= THRESH) {
        s.v[i] = 0;
        s.refr[i] = REFRACT;
        s.rate[i] += 1 / (RATE_TAU * MAX_RATE);
        s.spikes.push(i);
      }
    }
    s.t += DT;
    decide(s);
  }

  function r(s, id) { return s.rate[s.idx[id]]; }

  function decide(s) {
    const esc = r(s, "ESC"), feed = r(s, "FEED"), groom = r(s, "GROOM"), walk = r(s, "WALK");
    let next;
    if (esc > 0.3) next = "ESC";
    else {
      const best = [["FEED", feed], ["GROOM", groom], ["WALK", walk]].sort((a, b) => b[1] - a[1])[0];
      next = best[1] > 0.15 ? best[0] : "WALK";
    }
    const hold = s.behavior === "ESC" ? 0.9 : 0.35;
    if (next !== s.behavior && (next === "ESC" || s.t - s.behaviorSince > hold)) {
      const prev = s.behavior;
      s.behavior = next;
      s.behaviorSince = s.t;
      if (s.onBehavior) s.onBehavior(next, prev, s.t);
    }
  }

  function run(s, seconds, noise) {
    const steps = Math.round(seconds / DT);
    for (let k = 0; k < steps; k++) step(s, noise);
    if (s.spikes.length > 4000) s.spikes.length = 0;
  }

  function setLesion(s, id, on) { s.lesion[s.idx[id]] = on ? 1 : 0; if (on) s.rate[s.idx[id]] = 0; }

  const api = { NODES, EDGES, DT, create, step, run, setLesion, rate: r };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FlySim = api;
})(typeof window !== "undefined" ? window : globalThis);
