// Automated checks for the whole project.   Run from the repo root:  node tests/run-all.js
//   1. Fly-brain model: every lab experiment produces the behaviour the slides promise
//   2. Website: every page's scripts parse and load without console errors (desktop, iPad, phone sizes)
//   3. Quiz & game data: right shape, facts match the deck
//   4. Deck: builds, has the expected slides, every link/media file it points to exists
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const req = (m) => require(path.join(ROOT, "presentation", "node_modules", m));
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));

let pass = 0, fail = 0;
const results = [];
function check(name, ok, detail = "") { (ok ? pass++ : fail++); results.push(`${ok ? "  PASS" : "✗ FAIL"}  ${name}${detail ? "  — " + detail : ""}`); }
const section = (t) => results.push(`\n${t}`);

(async () => {
  // ------------------------------------------------------------ 1. fly-brain model
  section("1 · Fly-brain model (20 runs per experiment)");
  const F = require(path.join(ROOT, "website", "fly-brain-lab", "fly-sim.js"));
  function trial(input, { lesion = [], loom = false, T = 3 } = {}) {
    const out = { counts: {}, rts: [] };
    for (let k = 0; k < 20; k++) {
      const s = F.create();
      Object.assign(s.input, { SUG: 0, BIT: 0, HUNG: 0.5, LOOM: 0, DUST: 0 });
      F.run(s, 1.0, 1);
      Object.assign(s.input, input);
      lesion.forEach((id) => F.setLesion(s, id, true));
      let rt = null; const t0 = s.t, seen = {};
      s.onBehavior = (b) => { if (b === "ESC" && rt === null) rt = (s.t - t0) * 1000; };
      for (let i = 0; i < T / 0.05; i++) {
        if (loom) { const t = s.t - t0; s.input.LOOM = t < 0.6 ? (1.4 * t) / 0.6 : t < 2 ? 1.4 : 0; }
        F.run(s, 0.05, 1); seen[s.behavior] = (seen[s.behavior] || 0) + 1;
      }
      const top = loom ? (rt === null ? "noESC" : "ESC") : Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0];
      out.counts[top] = (out.counts[top] || 0) + 1;
      if (rt !== null) out.rts.push(rt);
    }
    out.rt = out.rts.length ? out.rts.reduce((a, b) => a + b) / out.rts.length : null;
    return out;
  }
  const atLeast = (r, beh, n = 18) => (r.counts[beh] || 0) >= n;
  const fmt = (r) => JSON.stringify(r.counts) + (r.rt ? ` rt≈${Math.round(r.rt)}ms` : "");
  let r;
  r = trial({}); check("No stimulus → WALK", atLeast(r, "WALK"), fmt(r));
  r = trial({ SUG: 0.8, HUNG: 0.5 }); check("Exp 1 taste test: sugar → FEED", atLeast(r, "FEED"), fmt(r));
  r = trial({ SUG: 0.8, BIT: 0.8, HUNG: 0.1 }); check("Exp 2 poisoned dessert (fed) → WALK away", atLeast(r, "WALK"), fmt(r));
  r = trial({ SUG: 0.8, BIT: 0.8, HUNG: 1 }); check("Exp 3 starving + poisoned → FEED (hunger flips it)", atLeast(r, "FEED"), fmt(r));
  r = trial({ DUST: 0.9 }); check("Dust → GROOM (clear majority; free-play only)", atLeast(r, "GROOM", 15), fmt(r));
  const intact = trial({ SUG: 0.8, HUNG: 0.6 }, { loom: true });
  check("Exp 4 dinner vs danger → ESCAPE", atLeast(intact, "ESC", 20), fmt(intact));
  const cut = trial({ SUG: 0.8, HUNG: 0.6 }, { loom: true, lesion: ["GF"] });
  check("Exp 5 Giant Fiber cut → still escapes", atLeast(cut, "ESC", 20), fmt(cut));
  check("Exp 5 … but slower than intact", cut.rt > intact.rt + 100, `${Math.round(intact.rt)}ms → ${Math.round(cut.rt)}ms`);
  r = trial({ SUG: 0.8, HUNG: 0.6 }, { loom: true, lesion: ["LPLC2"] }); check("Loom detectors cut → no escape", atLeast(r, "noESC", 20), fmt(r));

  // ------------------------------------------------------------ 2. website
  section("2 · Website pages");
  const pages = ["index.html", "fly-brain-lab/index.html", "board-brain/index.html", "trade-the-crisis/index.html", "quiz/index.html", "quiz/index.html?stage"];
  for (const p of pages) {
    const file = path.join(ROOT, "website", p.split("?")[0]);
    if (!p.includes("?")) {
      const html = fs.readFileSync(file, "utf8");
      let ok = true, msg = "";
      for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); } catch (e) { ok = false; msg = e.message; } }
      check(`${p}: inline scripts parse`, ok, msg);
      const refs = [...html.matchAll(/(?:href|src)="([^"#?:]+\.(?:css|js|html))"/g)].map((m) => m[1]).filter((u) => !u.startsWith("http"));
      const missing = refs.filter((u) => !fs.existsSync(path.join(path.dirname(file), u)));
      check(`${p}: local links/scripts exist`, missing.length === 0, missing.join(", "));
    }
    if (!CHROME) { check(`${p}: browser load`, false, "Chrome/Edge not found"); continue; }
    for (const [label, size] of [["desktop", "1600,900"], ["iPad", "820,1180"], ["phone", "390,844"]]) {
      // Chrome writes page console messages to stderr
      const url = "file:///" + file.replace(/\\/g, "/") + (p.includes("?") ? "?" + p.split("?")[1] : "");
      const run = spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--enable-logging=stderr", "--v=0", `--window-size=${size}`, "--virtual-time-budget=2500", "--dump-dom", url], { encoding: "utf8", timeout: 60000 });
      const log = String(run.stderr || "");
      const errors = log.split("\n").filter((l) => /Uncaught|SyntaxError|TypeError|ReferenceError/.test(l));
      check(`${p} [${label}] loads without script errors`, errors.length === 0, errors[0] ? errors[0].slice(0, 160) : "");
    }
  }

  // ------------------------------------------------------------ 3. quiz & game data
  section("3 · Quiz & game content");
  const quiz = fs.readFileSync(path.join(ROOT, "website", "quiz", "index.html"), "utf8");
  const Q = new Function(quiz.match(/const QUESTIONS = (\[[\s\S]*?\n  \]);/)[1].replace(/^/, "return "))();
  check("Quiz has 10 questions", Q.length === 10, `${Q.length}`);
  check("Every quiz question has 4 answers + an explanation", Q.every((q) => q.a.length === 4 && q.why && q.q), "");
  check("No duplicate answers within a question", Q.every((q) => new Set(q.a).size === 4));
  const trade = fs.readFileSync(path.join(ROOT, "website", "trade-the-crisis", "index.html"), "utf8");
  const ups = [...trade.matchAll(/\bup:\s*(true|false)/g)].map((m) => m[1] === "true");
  check("Trading game has 6 rounds", ups.length === 6, `${ups.length} rounds`);
  check("Trading game answers match the real stock moves (down, down, up, down, up, down)", JSON.stringify(ups) === JSON.stringify([false, false, true, false, true, false]), JSON.stringify(ups));
  const deckSrc = fs.readFileSync(path.join(ROOT, "presentation", "build-deck.js"), "utf8");
  for (const fact of ["139,255", "115.8", "31%", "Nov 12", "Nov 23", "Colette Kress", "5,460", "158,000"]) {
    check(`Fact "${fact}" appears in the deck`, deckSrc.includes(fact));
  }
  check("Quiz's revenue answer matches the deck ($115.8B ≈ $116B)", quiz.includes("$116 billion") && quiz.includes("$115.8B"));
  check("Quiz's neuron answer matches the deck (139,255)", quiz.includes("139,255"));
  check("Allegation is always labelled as alleged in the deck", (deckSrc.match(/intelligence asset/g) || []).length <= (deckSrc.match(/[Aa]lleg/g) || []).length);

  // ------------------------------------------------------------ 4. deck
  section("4 · PowerPoint deck");
  const out = path.join(ROOT, "presentation", "_test_build.pptx");
  try { execFileSync(process.execPath, [path.join(ROOT, "presentation", "build-deck.js")], { env: { ...process.env, DECK_OUT: out }, stdio: "pipe", timeout: 180000 }); check("Deck builds", fs.existsSync(out)); }
  catch (e) { check("Deck builds", false, String(e.stderr).slice(0, 200)); }
  if (fs.existsSync(out)) {
    const JSZip = req("jszip");
    const zip = await JSZip.loadAsync(fs.readFileSync(out));
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    check("Deck has 28 slides (26 shown + 2 hidden presenter slides)", slides.length === 28, `${slides.length}`);
    let hiddenCount = 0, links = [], placeholders = 0, timing = 0;
    for (const f of slides) {
      const xml = await zip.file(f).async("string");
      if (xml.includes('show="0"')) hiddenCount++;
      if (xml.includes("<p:timing")) timing++;
      if (/lorem|ipsum|TODO|\[insert/i.test(xml)) placeholders++;
      const rels = await zip.file(f.replace("slides/", "slides/_rels/") + ".rels").async("string");
      for (const m of rels.matchAll(/Target="([^"]+)" TargetMode="External"/g)) links.push(m[1]);
    }
    check("2 presenter slides are hidden", hiddenCount === 2, `${hiddenCount}`);
    check("No placeholder text left", placeholders === 0);
    check("Entrance/click animations on remaining text slides", timing >= 6, `${timing} slides`);
    const local = [...new Set(links.filter((u) => !/^https?:/.test(u)))];
    check("Deck has no links to local files (everything opens online)", local.length === 0, local.join(", "));
    const online = [...new Set(links.filter((u) => /^https?:/.test(u)))];
    check("Online links use the GitHub Pages address", online.length >= 4 && online.every((u) => u.startsWith("https://alexanderkova033.github.io/NVidia-presentation/website/")), online.join(", "));
    const site = "https://alexanderkova033.github.io/NVidia-presentation/website/";
    const missingPages = online.filter((u) => !fs.existsSync(path.join(ROOT, "website", u.slice(site.length).split(/[?#]/)[0] || "index.html")));
    check("Every online button points at a page that exists in website/", missingPages.length === 0, missingPages.join(", "));
    const mediaRefs = [...deckSrc.matchAll(/(?:media|photo)\("([^"]+)"\)/g)].map((m) => m[1]);
    const missingMedia = mediaRefs.filter((f) => !fs.existsSync(path.join(ROOT, "presentation", "media", f)) && !fs.existsSync(path.join(ROOT, "presentation", "media", "photos", f)));
    check(`All ${mediaRefs.length} images/animations used by the deck exist`, missingMedia.length === 0, missingMedia.join(", "));
    fs.unlinkSync(out);
  }

  console.log(results.join("\n"));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
