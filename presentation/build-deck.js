// Builds presentation/NVIDIA_Presentation.pptx
// Run from repo root:  node presentation/build-deck.js
//
// Design rules ("slides scream the point"):
//  * Every content slide title is the TAKEAWAY SENTENCE, not a topic label.
//  * Four acts, each opened by a full-bleed divider; an act tracker sits in every footer.
//  * Entrance animations are added after writing (post-processing the XML):
//    objects named "anim-<beat>-…" fade up, "wipe-<beat>-…" wipe in from the left;
//    beats play automatically, one after another, when the slide appears.
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");
const QRCode = require("qrcode");
const { applyTheme } = require("./apply_theme.js");

const ROOT = path.join(__dirname, "..");
const OUT = process.env.DECK_OUT || path.join(__dirname, "NVIDIA_Presentation.pptx");
const MEDIA = path.join(__dirname, "media");
const ONLINE = "https://alexanderkova033.github.io/NVidia-presentation/website/";
const LOCAL = "../website/"; // relative to the .pptx -> works offline from the repo folder

const media = (name) => {
  for (const ext of [".gif", ".png", ".jpg"]) { const p = path.join(MEDIA, name + ext); if (fs.existsSync(p)) return p; }
  return null;
};
const photo = (file) => path.join(MEDIA, "photos", file);

// ---------------------------------------------------------------- theme
const THEME = {
  name: "Silicon Noir",
  headFontFace: "Bahnschrift SemiBold Condensed",
  bodyFontFace: "Segoe UI",
  colors: {
    dk1: "0B0D10", lt1: "FFFFFF", dk2: "14171C", lt2: "A3A9B1",
    accent1: "76FF03", accent2: "FF2D55", accent3: "FFD60A", accent4: "18E0FF", accent5: "B14CFF", accent6: "5C636B",
    hlink: "76FF03", folHlink: "18E0FF",
  },
};
const K = { bg: "0B0D10", panel: "14171C", line: "2A2F37", green: "76FF03", red: "FF2D55", gold: "FFD60A", cyan: "18E0FF", purple: "B14CFF", white: "FFFFFF", text: "E3E6EA", dim: "A3A9B1", faint: "5C636B", black: "000000" };
const HEAD = THEME.headFontFace, BODY = THEME.bodyFontFace, BIG = "Bahnschrift SemiBold Condensed";
const W = 13.333, H = 7.5, M = 0.6;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "NVIDIA & Jensen Huang: The Rise, the Crisis, the Brain";
pres.subject = "Class presentation";
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };

const ACTS = ["I · THE MAN", "II · THE MACHINE", "III · THE CRISIS", "IV · THE BRAIN"];
const ACT_COLOR = [K.gold, K.green, K.red, K.cyan];

pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: K.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.72, w: W - 2 * M, h: 1.05, fontFace: HEAD, fontSize: 36, color: K.white, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: W - M - 0.6, y: H - 0.42, w: 0.6, h: 0.28, color: K.faint, fontSize: 11, fontFace: BODY, align: "right" },
});
pres.defineSlideMaster({ title: "FULL", background: { color: K.bg }, objects: [] });

// ---------------------------------------------------------------- helpers
let beat = 0, n = 0, slideCount = 0;
const dividerSlides = new Set();
const nextBeat = () => ++beat;
const nm = (kind, b = beat) => `${kind}-${b}-${++n}`; // kind: anim | wipe | static
const T = (o) => ({ isTextBox: true, margin: 0, ...o });

function newSlide(section, { master = "CONTENT", act = null, kicker = null, title = null, source = null } = {}) {
  beat = 0; slideCount++;
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  if (title) s.addText(title, { placeholder: "title" });
  if (kicker) s.addText(kicker.toUpperCase(), T({ x: M, y: 0.36, w: 8, h: 0.3, fontFace: HEAD, fontSize: 14, color: act !== null ? ACT_COLOR[act] : K.green, charSpacing: 3, objectName: nm("static") }));
  if (act !== null) actTracker(s, act);
  if (source) s.addText("Source: " + source, T({ x: M, y: H - 0.42, w: 8.6, h: 0.28, fontFace: BODY, fontSize: 10, color: K.faint, objectName: nm("static") }));
  return s;
}
function actTracker(s, act) {
  const runs = [];
  ACTS.forEach((a, i) => {
    runs.push({ text: a, options: { color: i === act ? ACT_COLOR[act] : "3D434C", bold: i === act } });
    if (i < ACTS.length - 1) runs.push({ text: "   ", options: { color: K.faint } });
  });
  s.addText(runs, T({ x: W - M - 6.4, y: 0.36, w: 6.4, h: 0.3, fontFace: HEAD, fontSize: 12, align: "right", charSpacing: 1, objectName: nm("static") }));
}
function text(s, str, o) { const b = o.beat ?? nextBeat(); s.addText(str, T({ fontFace: BODY, fontSize: 18, color: K.text, valign: "top", ...o, objectName: nm(o.kind || "anim", b) })); return b; }
function bigText(s, runs, o) {
  const b = o.beat ?? nextBeat();
  const arr = (Array.isArray(runs) ? runs : [{ text: runs }]).map((r) => ({ text: r.text, options: { color: r.color || o.color || K.white, fontFace: BIG, fontSize: r.size || o.size, bold: false } }));
  s.addText(arr, T({ x: o.x ?? M, y: o.y, w: o.w ?? W - 2 * M, h: o.h, align: o.align || "left", valign: o.valign || "middle", fit: "none", objectName: nm(o.kind || "anim", b) }));
  return b;
}
function panel(s, { x, y, w, h, color = K.line, fill = K.panel, b }) {
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color, width: 1.25 }, objectName: nm("anim", b) });
}
// stat/info card: accent number or heading + body
function card(s, { x, y, w, h, color, head, body, headSize = 30, bodySize = 16, icon = null }) {
  const b = nextBeat();
  panel(s, { x, y, w, h, color, b });
  s.addText(head, T({ x: x + 0.28, y: y + 0.22, w: w - 0.56, h: 0.7, fontFace: BIG, fontSize: headSize, color, valign: "top", objectName: nm("anim", b) }));
  s.addText(body, T({ x: x + 0.28, y: y + 0.22 + headSize / 72 + 0.22, w: w - 0.56, h: h - (headSize / 72 + 0.6), fontFace: BODY, fontSize: bodySize, color: K.text, valign: "top", paraSpaceAfter: 4, objectName: nm("anim", b) }));
  return b;
}
function row(s, y, h, items, { cols = items.length, gap = 0.3, x0 = M, width = W - 2 * M } = {}) {
  const w = (width - gap * (cols - 1)) / cols;
  items.forEach((it, i) => card(s, { x: x0 + (i % cols) * (w + gap), y: y + Math.floor(i / cols) * (h + gap), w, h, ...it }));
}
function image(s, file, box, { kind = "anim", alt = "", b } = {}) {
  if (!file) return false;
  s.addImage({ path: file, ...box, altText: alt, objectName: nm(kind, b ?? nextBeat()) });
  return true;
}
function veil(s, box, transparency) { s.addShape(pres.shapes.RECTANGLE, { ...box, fill: { color: K.bg, transparency }, line: { type: "none" }, objectName: nm("static") }); }
function button(s, label, url, { x, y, w, h = 0.62, color = K.green, ink = K.black, b }) {
  s.addText(label.toUpperCase(), T({ x, y, w, h, fill: { color }, color: ink, fontFace: HEAD, fontSize: 20, align: "center", valign: "middle", hyperlink: { url, tooltip: url }, objectName: nm("anim", b ?? nextBeat()) }));
}
function credit(s, str, { x = M, y = H - 0.42, w = 8.6 } = {}) { s.addText(str, T({ x, y, w, h: 0.28, fontFace: BODY, fontSize: 9, color: K.faint, objectName: nm("static") })); }

// Act divider: full-bleed loop + big act title (centre band kept clear by the artist)
function divider(section, act, title, question, fallbackColor) {
  const s = newSlide(section, { master: "FULL" });
  dividerSlides.add(slideCount);
  const art = media("actDivider-" + ["I", "II", "III", "IV"][act]);
  if (art) image(s, art, { x: 0, y: 0, w: W, h: H }, { kind: "static" });
  s.addText("ACT " + ["I", "II", "III", "IV"][act], T({ x: 0, y: 2.55, w: W, h: 0.6, fontFace: HEAD, fontSize: 26, color: fallbackColor, align: "center", charSpacing: 8, objectName: nm("anim", nextBeat()) }));
  bigText(s, title, { x: 0, w: W, y: 3.1, h: 1.5, size: 80, align: "center" });
  text(s, question, { x: 0, w: W, y: 4.75, h: 0.6, fontSize: 24, color: K.dim, align: "center" });
  return s;
}

// ================================================================ CONTENT
// ---------- 1 TITLE
pres.addSection({ title: "Opening" });
{
  const s = newSlide("Opening", { master: "FULL" });
  if (image(s, media("actDivider-II"), { x: 0, y: 0, w: W, h: H }, { kind: "static" })) veil(s, { x: 0, y: 0, w: W, h: H }, 45);
  s.addText("CLASS PRESENTATION · DECEMBER 2026", T({ x: M, y: 3.0, w: 8, h: 0.35, fontFace: HEAD, fontSize: 16, color: K.green, charSpacing: 4, objectName: nm("anim", nextBeat()) }));
  bigText(s, [{ text: "NVIDIA " }, { text: "& JENSEN HUANG", color: K.green }], { y: 3.35, h: 1.4, size: 84 });
  bigText(s, [{ text: "The rise. ", color: K.gold }, { text: "The crisis. ", color: K.red }, { text: "The brain.", color: K.cyan }], { y: 4.75, h: 0.85, size: 46 });
  text(s, "How the world's most valuable chip company — and the man who built it — had the wildest month in tech history.", { x: M, y: 5.75, w: 7.6, h: 1.0, fontSize: 20, color: K.dim });
  s.addNotes("Welcome. Hook: 'Hands up if you've heard of NVIDIA. Keep it up if you know what they make.' In November 2026, the world's most valuable chip company lost its CEO and got him back 11 days later. Today: who he is, how NVIDIA got so big, what happened, and what a fruit fly's brain can teach us about decisions. Games along the way, quiz at the end.");
}

// ---------- 2 REAL OR FAKE (opener)
const HEADLINES = [
  { t: "Board says it will NOT bring the CEO back — then reinstates him 6 days later", real: true },
  { t: "NVIDIA to name its next AI chip after Taylor Swift", real: false },
  { t: "NVIDIA stock jumps 31% in a single day — its best day since 2003", real: true },
  { t: "Scientists run an entire fruit-fly brain inside a computer", real: true },
  { t: "NVIDIA buys TikTok to train its AI on dance videos", real: false },
  { t: "NVIDIA made more than $1 billion in revenue per day last quarter", real: true },
];
function realFake(section, reveal) {
  const s = newSlide(section, {
    kicker: reveal ? "Real or fake? · The answers" : "Warm-up · Real or fake?",
    title: reveal ? "Four were real. The truth sounded faker than the fakes." : "Real or fake? Four of these headlines are true.",
  });
  const cols = 3, gap = 0.3, w = (W - 2 * M - gap * 2) / 3, h = 2.25;
  HEADLINES.forEach((hd, i) => {
    const x = M + (i % cols) * (w + gap), y = 2.05 + Math.floor(i / cols) * (h + gap), b = nextBeat();
    const col = reveal ? (hd.real ? K.green : K.red) : K.line;
    panel(s, { x, y, w, h, color: col, b });
    s.addText(String(i + 1).padStart(2, "0"), T({ x: x + 0.28, y: y + 0.22, w: 0.8, h: 0.5, fontFace: BIG, fontSize: 28, color: K.gold, objectName: nm("anim", b) }));
    s.addText(hd.t, T({ x: x + 0.28, y: y + 0.85, w: w - 0.56, h: h - 1.0, fontFace: BODY, fontSize: 18, bold: true, color: K.white, valign: "top", objectName: nm("anim", b) }));
    if (reveal) s.addText(hd.real ? "REAL" : "FAKE", T({ x: x + w - 1.55, y: y + 0.2, w: 1.3, h: 0.48, fontFace: HEAD, fontSize: 20, color: hd.real ? K.black : K.white, fill: { color: hd.real ? K.green : K.red }, align: "center", valign: "middle", rotate: hd.real ? 0 : -5, charSpacing: 2, objectName: nm("anim", b) }));
  });
  return s;
}
realFake("Opening", false).addNotes("1 minute. Read the headlines; class shouts REAL or FAKE. Don't reveal: 'Remember your guesses — you'll get the answers after Act III.'");

// ---------- 3 AGENDA
{
  const s = newSlide("Opening", { kicker: "Roadmap", title: "Four acts, four questions — then a quiz with a winner" });
  const items = [
    ["I", "THE MAN", "Who is Jensen Huang?", K.gold, "≈ 6 min"],
    ["II", "THE MACHINE", "How did NVIDIA get so big?", K.green, "≈ 8 min"],
    ["III", "THE CRISIS", "What happened in November 2026 — and was it right?", K.red, "≈ 12 min"],
    ["IV", "THE BRAIN", "What can a fly's brain teach us about decisions and AI?", K.cyan, "≈ 8 min"],
  ];
  items.forEach(([num, name, q, col, t], i) => {
    const y = 2.0 + i * 1.1, b = nextBeat();
    s.addText(num, T({ x: M, y, w: 1.1, h: 0.95, fontFace: BIG, fontSize: 54, color: col, valign: "middle", objectName: nm("anim", b) }));
    s.addText(name, T({ x: M + 1.2, y, w: 3.4, h: 0.95, fontFace: HEAD, fontSize: 30, color: K.white, valign: "middle", charSpacing: 2, objectName: nm("anim", b) }));
    s.addText(q, T({ x: M + 4.7, y, w: 5.9, h: 0.95, fontFace: BODY, fontSize: 20, color: K.text, valign: "middle", objectName: nm("anim", b) }));
    s.addText(t, T({ x: W - M - 1.4, y, w: 1.4, h: 0.95, fontFace: BODY, fontSize: 16, color: K.dim, align: "right", valign: "middle", objectName: nm("anim", b) }));
    s.addShape(pres.shapes.LINE, { x: M, y: y + 1.02, w: W - 2 * M, h: 0, line: { color: K.line, width: 1 }, objectName: nm("wipe", b) });
  });
  text(s, "+ live fly-brain experiment · trading game · class vote · 10-question phone quiz", { x: M, y: 6.55, w: W - 2 * M, h: 0.4, fontSize: 16, color: K.green });
  s.addNotes("Give the map: four acts, each answers one question. Tell them there are games and a quiz with a winner, so they should pay attention.");
}

// ================================================================ ACT I
pres.addSection({ title: "Act I · The Man" });
divider("Act I · The Man", 0, "THE MAN IN THE LEATHER JACKET", "Who is Jensen Huang?", K.gold)
  .addNotes("Act I. Before the scandal makes sense, you need to know why one man matters so much to a $4 trillion company.");

// ---------- profile
{
  const s = newSlide("Act I · The Man", { act: 0, kicker: "Profile", title: "Jensen Huang co-founded NVIDIA at 30 — and ran it for 33 years" });
  image(s, photo("jensen-stanford-portrait.jpg"), { x: M, y: 1.95, w: 3.75, h: 5.0 }, { alt: "Jensen Huang speaking at Stanford, April 2026" });
  credit(s, "Photo: Anders Eidesvik, Stanford, Apr 30 2026 · CC BY 4.0 · Wikimedia Commons", { x: M, y: 7.0, w: 5.5 });
  const facts = [
    ["BORN", "1963 · Tainan, Taiwan", K.gold],
    ["EDUCATION", "Electrical engineering — Oregon State (1984), Stanford (master's, 1992)", K.gold],
    ["BEFORE NVIDIA", "Chip designer at AMD and LSI Logic", K.gold],
    ["NVIDIA", "Co-founder 1993 · CEO for 33 years · board member", K.green],
    ["TRADEMARK", "The black leather jacket — worn at almost every keynote", K.cyan],
  ];
  facts.forEach(([k, v, col], i) => {
    const y = 1.95 + i * 0.98, b = nextBeat();
    s.addText(k, T({ x: 4.85, y, w: 2.3, h: 0.85, fontFace: HEAD, fontSize: 18, color: col, charSpacing: 2, valign: "middle", objectName: nm("anim", b) }));
    s.addText(v, T({ x: 7.2, y, w: W - M - 7.2, h: 0.85, fontFace: BODY, fontSize: 19, color: K.white, valign: "middle", objectName: nm("anim", b) }));
    s.addShape(pres.shapes.LINE, { x: 4.85, y: y + 0.9, w: W - M - 4.85, h: 0, line: { color: K.line, width: 1 }, objectName: nm("wipe", b) });
  });
  s.addNotes("Jensen Huang was born in 1963 in Tainan, Taiwan. He studied electrical engineering at Oregon State and later got a master's from Stanford. He designed chips at AMD and LSI Logic, then co-founded NVIDIA in 1993 at age 30 and led it for 33 years. His black leather jacket is so famous it's basically a logo.");
}

// ---------- journey
{
  const s = newSlide("Act I · The Man", { act: 0, kicker: "The journey", title: "From a Kentucky boarding school to the top of the tech world" });
  const art = media("journey");
  if (art) image(s, art, { x: (W - 9.6) / 2, y: 1.75, w: 9.6, h: 5.4 }, { alt: "Animated map of Jensen Huang's journey" });
  else {
    const stops = [
      ["1963", "Born in Tainan, Taiwan"],
      ["~1973", "Sent to the US at 9 — ends up at a strict boarding school in rural Kentucky"],
      ["Teens", "Works at Denny's: dishwasher, busboy, waiter"],
      ["1984", "Engineering degree, Oregon State"],
      ["1993", "Founds NVIDIA — the idea took shape in a Denny's booth"],
      ["2025", "Leads the first $5 trillion company"],
    ];
    stops.forEach(([y0, t], i) => {
      const x = M + (i % 3) * 4.1, y = 2.1 + Math.floor(i / 3) * 2.45;
      card(s, { x, y, w: 3.8, h: 2.1, color: i === 5 ? K.green : K.gold, head: y0, body: t, headSize: 34, bodySize: 17 });
    });
  }
  s.addNotes("His parents sent him and his brother to the US when he was about 9. Through a mix-up they ended up at Oneida Baptist Institute, a strict boarding school in rural Kentucky. As a teenager he worked at Denny's — washing dishes, bussing tables. He says that job taught him hard work. Decades later, NVIDIA's founding idea was hashed out in a Denny's booth in San Jose.");
}

// ---------- founding & survival
{
  const s = newSlide("Act I · The Man", { act: 0, kicker: "1993 – 1999", title: "NVIDIA started in a Denny's booth — and nearly died before it took off", source: "NVIDIA corporate history; interviews with Jensen Huang" });
  row(s, 2.05, 2.25, [
    { color: K.gold, head: "1993", body: "Three engineers — Jensen Huang, Chris Malachowsky and Curtis Priem — start NVIDIA to make 3D graphics chips for PCs and games." },
    { color: K.red, head: "“30 DAYS”", body: "Huang often says the young company was “30 days from going out of business” after its first chip flopped. A risky new chip saved it." },
    { color: K.green, head: "1999", body: "NVIDIA goes public and launches the GeForce 256, marketed as the world's first “GPU” (graphics processing unit)." },
  ]);
  bigText(s, [{ text: "LESSON: ", color: K.gold }, { text: "near-failure shaped a CEO who bets the whole company on big ideas." }], { y: 4.75, h: 1.2, size: 30 });
  s.addNotes("1993: Jensen and two engineers, Chris Malachowsky and Curtis Priem, start NVIDIA — famously planned over meals at a Denny's. Their first product struggled; Jensen still says they were '30 days from going out of business'. In 1999 they launched the GeForce 256, marketed as the first GPU, and went public. That near-death experience is part of why he takes huge bets.");
}

// ---------- the big bet
{
  const s = newSlide("Act I · The Man", { act: 0, kicker: "The bet", title: "His biggest bet: turning gaming chips into science machines", source: "NVIDIA (CUDA, 2006); Krizhevsky, Sutskever & Hinton, “AlexNet” (2012)" });
  const steps = [
    ["2006", "CUDA", "NVIDIA lets programmers use GPUs for any kind of maths — not just games. Wall Street thought it was a waste of money.", K.gold],
    ["2012", "AlexNet", "Researchers train a breakthrough image-recognition AI on two NVIDIA gaming GPUs. Modern deep learning begins.", K.green],
    ["2022", "ChatGPT", "The AI boom explodes. Almost every big AI model is trained on NVIDIA chips.", K.cyan],
    ["2025", "$5 TRILLION", "NVIDIA becomes the most valuable company ever.", K.red],
  ];
  const y = 2.35, w = (W - 2 * M - 0.3 * 3) / 4;
  s.addShape(pres.shapes.LINE, { x: M, y: y + 0.32, w: W - 2 * M, h: 0, line: { color: K.dim, width: 2, endArrowType: "triangle" }, objectName: nm("wipe", nextBeat()) });
  steps.forEach(([yr, name, body, col], i) => {
    const x = M + i * (w + 0.3), b = nextBeat();
    s.addShape(pres.shapes.OVAL, { x: x, y: y + 0.17, w: 0.3, h: 0.3, fill: { color: col }, line: { type: "none" }, objectName: nm("anim", b) });
    s.addText(yr, T({ x, y: y + 0.65, w, h: 0.6, fontFace: BIG, fontSize: 36, color: col, objectName: nm("anim", b) }));
    s.addText(name, T({ x, y: y + 1.25, w, h: 0.5, fontFace: HEAD, fontSize: 22, color: K.white, charSpacing: 1, objectName: nm("anim", b) }));
    s.addText(body, T({ x, y: y + 1.8, w: w - 0.1, h: 2.1, fontFace: BODY, fontSize: 16, color: K.text, valign: "top", objectName: nm("anim", b) }));
  });
  s.addNotes("In 2006 NVIDIA released CUDA, software that lets scientists use graphics chips for any maths. Investors thought it was wasted money. In 2012, researchers trained AlexNet — a breakthrough image AI — on two NVIDIA gaming cards. That kicked off modern AI. When ChatGPT arrived in 2022, NVIDIA was the only company ready. The bet paid off: in 2025 NVIDIA became the first $5 trillion company.");
}

// ---------- leadership style -> key-person risk
{
  const s = newSlide("Act I · The Man", { act: 0, kicker: "Leadership", title: "A famous, hands-on leader — so NVIDIA depends on one man", source: "Interviews with Jensen Huang (2024–2025)" });
  row(s, 2.05, 2.15, [
    { color: K.gold, head: "~60", body: "people report directly to him — far more than most CEOs (he has said he avoids layers of managers)." },
    { color: K.gold, head: "NO 1:1s", body: "He says he skips private one-on-one meetings and gives feedback in front of the group." },
    { color: K.gold, head: "ROCK STAR", body: "Fans ask him to sign laptops and even body parts at events. He is NVIDIA's public face." },
  ]);
  const b = nextBeat();
  panel(s, { x: M, y: 4.55, w: W - 2 * M, h: 1.75, color: K.red, b });
  s.addText([{ text: "KEY-PERSON RISK  ", options: { fontFace: BIG, fontSize: 28, color: K.red } }, { text: "When a company is built around one leader, anything that happens to that leader can shake the whole company. Remember this for Act III.", options: { fontFace: BODY, fontSize: 19, color: K.white } }], T({ x: M + 0.3, y: 4.7, w: W - 2 * M - 0.6, h: 1.45, valign: "middle", objectName: nm("anim", b) }));
  s.addNotes("Jensen runs NVIDIA in an unusual way: around 60 direct reports, no regular one-on-ones, very visible. That works brilliantly — until something happens to the leader. Investors call this 'key-person risk'. Keep it in mind: in Act III it becomes real.");
}

// ================================================================ ACT II
pres.addSection({ title: "Act II · The Machine" });
divider("Act II · The Machine", 1, "THE MACHINE", "How did NVIDIA get so big?", K.green)
  .addNotes("Act II: how NVIDIA became the most valuable company on Earth.");

// ---------- shovels
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "Business model", title: "NVIDIA sells the shovels of the AI gold rush" });
  image(s, photo("gpu-dies.jpg"), { x: 6.9, y: 1.95, w: 5.83, h: 3.28 }, { alt: "Close-up of NVIDIA GPU chips" });
  credit(s, "Photo: Fritzchens Fritz · NVIDIA Turing GPU dies · CC0 · Wikimedia Commons", { x: 6.9, y: 5.3, w: 5.9 });
  text(s, "In the 1849 gold rush, the people who got reliably rich sold shovels and jeans.", { x: M, y: 2.0, w: 5.9, h: 1.0, fontSize: 21, color: K.dim });
  bigText(s, [{ text: "In the AI rush, the shovel is the ", size: 36 }, { text: "GPU", color: K.green, size: 36 }, { text: ".", size: 36 }], { x: M, y: 3.0, w: 5.9, h: 1.3, size: 36 });
  text(s, "OpenAI, Microsoft, Google, Meta, Amazon and Anthropic all race to build AI — and buy huge numbers of NVIDIA chips to do it.", { x: M, y: 4.4, w: 5.9, h: 1.3, fontSize: 19 });
  s.addNotes("Gold-rush metaphor. Whoever wins the AI race, NVIDIA gets paid, because everyone needs its chips. That's the core of the business.");
}

// ---------- CPU vs GPU
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "Why GPUs?", title: "GPUs win at AI because they do thousands of sums at the same time" });
  if (!image(s, media("cpuGpu"), { x: (W - 9.2) / 2, y: 1.85, w: 9.2, h: 5.18 }, { alt: "Animation: CPU vs GPU filling 10,000 jobs" })) {
    row(s, 2.2, 2.2, [
      { color: K.cyan, head: "CPU", body: "A few super-smart cores. One task after another." },
      { color: K.green, head: "GPU", body: "Thousands of simple cores doing maths at the same time." },
      { color: K.gold, head: "AI", body: "Trillions of simple multiplications — perfect for GPUs." },
    ]);
  }
  s.addNotes("A CPU is like one genius solving problems one by one. A GPU is like 10,000 kids each doing one easy sum at the same time. AI is trillions of easy sums, so the kids win. Watch the animation: same 10,000 jobs, the GPU finishes while the CPU has barely started.");
}

// ---------- revenue chart
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "Growth", title: "NVIDIA's yearly revenue grew 8× in three years", source: "NVIDIA annual results, fiscal years ending late January" });
  s.addChart(pres.charts.BAR, [{ name: "Revenue ($B)", labels: ["FY2023", "FY2024", "FY2025", "FY2026"], values: [27.0, 60.9, 130.5, 215.9] }], {
    x: M, y: 1.85, w: 8.3, h: 5.1, barDir: "col", barGapWidthPct: 45,
    chartColors: [K.faint, K.faint, "4FAE00", K.green], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '"$"0.0"B"',
    dataLabelColor: K.white, dataLabelFontSize: 16, dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: K.dim, catAxisLabelFontSize: 14, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, catAxisLineShow: false, showLegend: false,
    objectName: nm("anim", nextBeat()),
  });
  card(s, { x: 9.3, y: 1.95, w: W - M - 9.3, h: 2.25, color: K.green, head: "$215.9B", body: "revenue in fiscal 2026 (Feb 2025 – Jan 2026)", headSize: 40 });
  card(s, { x: 9.3, y: 4.45, w: W - M - 9.3, h: 2.25, color: K.gold, head: "≈ 8×", body: "growth since fiscal 2023, the year ChatGPT launched", headSize: 40 });
  s.addNotes("This is the AI boom in one chart. Fiscal 2023: 27 billion dollars. Fiscal 2026: almost 216 billion. Eight times more in three years — extremely rare for a company this big.");
}

// ---------- $5T
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "October 29, 2025", title: "NVIDIA became the first company ever worth $5 trillion" });
  bigText(s, "$5,000,000,000,000", { y: 2.0, h: 1.9, size: 104, color: K.gold, align: "center", x: 0, w: W });
  row(s, 4.35, 2.0, [
    { color: K.gold, head: "> GERMANY", body: "Worth more than the whole yearly economy of Germany, Japan or India." },
    { color: K.green, head: "~17×", body: "Roughly 17 times bigger than three years earlier (about $300B in late 2022)." },
    { color: K.cyan, head: "1 OF 1", body: "No company in history had reached this value before." },
  ]);
  s.addNotes("October 29, 2025: the first company ever worth five trillion dollars. That's more than the yearly economy of Germany, Japan or India.");
}

// ---------- Q3
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "Latest results · Aug–Oct 2026", title: "Last quarter NVIDIA made $115.8 billion — over $1 billion a day", source: "NVIDIA Q3 fiscal 2027 results, Nov 17 2026" });
  bigText(s, "$115.8B", { y: 1.95, h: 2.0, size: 130, color: K.gold, align: "center", x: 0, w: W });
  row(s, 4.3, 2.05, [
    { color: K.green, head: "+103%", body: "more than double the same quarter a year earlier" },
    { color: K.green, head: "93%", body: "comes from data centres — the giant AI computer warehouses ($107.6B)" },
    { color: K.cyan, head: "$130B", body: "NVIDIA's forecast for next quarter — assuming zero China data-centre sales" },
  ]);
  s.addNotes("August to October 2026: 115.8 billion dollars in three months, up 103%. 107.6 billion of it from data centres. And they expect 130 billion next quarter.");
}

// ---------- Vera Rubin
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "The newest chip", title: "Its newest AI computer is named after a dark-matter pioneer" });
  image(s, photo("vera-rubin.jpg"), { x: M, y: 2.0, w: 5.6, h: 4.45 }, { alt: "Astronomer Vera Rubin measuring spectra, 1974" });
  credit(s, "Photo: Vera Rubin measuring spectra, 1974 · NOIRLab/NSF/AURA · CC BY 4.0", { x: M, y: 6.5, w: 6 });
  const x = 6.6, w = W - M - x;
  card(s, { x, y: 2.0, w, h: 1.35, color: K.green, head: "VERA RUBIN NVL72", body: "Successor to “Blackwell”. Started shipping in fall 2026.", headSize: 26, bodySize: 14 });
  card(s, { x, y: 3.55, w, h: 1.35, color: K.green, head: "72 GPUs IN ONE RACK", body: "Wired together to act like one giant chip.", headSize: 26, bodySize: 14 });
  card(s, { x, y: 5.1, w, h: 1.35, color: K.gold, head: "THE NAME", body: "Her galaxy measurements gave key evidence for dark matter.", headSize: 26, bodySize: 14 });
  s.addNotes("Vera Rubin is NVIDIA's newest AI platform — 72 GPUs in a rack that acts like one chip. It's named after astronomer Vera Rubin, whose measurements of spinning galaxies gave key evidence that dark matter exists.");
}

// ---------- deals
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "Follow the money", title: "NVIDIA invests in its own customers — critics call it “circular money”", source: "Company announcements Sept–Dec 2025; press reports" });
  const hub = { x: W / 2, y: 4.35 };
  const nodes = [
    { name: "OPENAI", amt: "$100B plan (Sept 2025, later reported stalled)", x: 2.9, y: 2.75 },
    { name: "INTEL", amt: "$5B stake (Sept 2025)", x: W - 2.9, y: 2.75 },
    { name: "GROQ", amt: "$20B deal (Dec 2025)", x: W / 2, y: 6.4 },
  ];
  const bHub = nextBeat();
  nodes.forEach((p) => {
    const b = nextBeat();
    const right = p.x > hub.x, down = p.y > hub.y;
    s.addShape(pres.shapes.LINE, { x: Math.min(hub.x, p.x), y: Math.min(hub.y, p.y), w: Math.abs(p.x - hub.x) || 0.001, h: Math.abs(p.y - hub.y), flipV: !down && right, line: { color: K.gold, width: 3, ...(right || down ? { endArrowType: "triangle" } : { beginArrowType: "triangle" }) }, objectName: nm("wipe", b) });
    const lx = down ? p.x + 0.25 : p.x - 2.2, ly = down ? p.y - 1.0 : p.y - 1.15;
    s.addText([{ text: p.name + "\n", options: { fontFace: BIG, fontSize: 30, color: K.white } }, { text: p.amt, options: { fontFace: BODY, fontSize: 14, color: K.gold } }], T({ x: lx, y: ly, w: 4.4, h: 1.0, align: down ? "left" : "center", valign: "bottom", objectName: nm("anim", b) }));
  });
  s.addShape(pres.shapes.OVAL, { x: hub.x - 1.0, y: hub.y - 1.0, w: 2.0, h: 2.0, fill: { color: "10190A" }, line: { color: K.green, width: 3 }, objectName: nm("anim", bHub) });
  s.addText("NVIDIA", T({ x: hub.x - 1.0, y: hub.y - 1.0, w: 2.0, h: 2.0, fontFace: BIG, fontSize: 30, color: K.green, align: "center", valign: "middle", objectName: nm("anim", bHub) }));
  const b = nextBeat();
  panel(s, { x: M, y: 4.85, w: 4.2, h: 1.55, color: K.red, b });
  s.addText([{ text: "THE WORRY\n", options: { fontFace: BIG, fontSize: 22, color: K.red } }, { text: "NVIDIA gives money to companies… who use it to buy NVIDIA chips.", options: { fontFace: BODY, fontSize: 15, color: K.white } }], T({ x: M + 0.25, y: 4.95, w: 3.8, h: 1.35, valign: "top", objectName: nm("anim", b) }));
  s.addNotes("NVIDIA reinvests its profits into other companies — including customers. A 100 billion dollar plan with OpenAI (announced 2025, later reported stalled), 5 billion in Intel, a 20 billion deal with Groq. Critics: if NVIDIA funds its customers who then buy NVIDIA chips, are the sales as strong as they look? Ask the class: smart or risky?");
}

// ---------- China
{
  const s = newSlide("Act II · The Machine", { act: 1, kicker: "Geopolitics", title: "Washington treats AI chips as weapons — China is the battlefield", source: "US export rules 2025; NVIDIA Q3 FY2027 outlook" });
  row(s, 2.05, 2.6, [
    { color: K.cyan, head: "USA", body: "Limits sales of top AI chips to China for national-security reasons. Dec 2025: allows H200 chip sales — with the US government taking a 25% cut." },
    { color: K.red, head: "CHINA", body: "Pushes its own companies away from NVIDIA chips and builds its own." },
    { color: K.gold, head: "$0", body: "China data-centre sales NVIDIA expects next quarter. Once its biggest growth market." },
  ]);
  bigText(s, [{ text: "Keep this in mind: ", color: K.dim }, { text: "China comes back in Act III.", color: K.red }], { y: 5.0, h: 0.9, size: 30 });
  s.addNotes("The US treats advanced AI chips almost like weapons technology. In December 2025 it allowed H200 sales to China with the government taking a 25% cut, but China pushed back. NVIDIA now assumes zero China data-centre revenue. China returns in the scandal.");
}

// ================================================================ ACT III
pres.addSection({ title: "Act III · The Crisis" });
divider("Act III · The Crisis", 2, "THEN… NOVEMBER 2026", "What happened — and was it right?", K.red)
  .addNotes("Pause. Let it go quiet for two seconds. 'And then came November.'");

// ---------- timeline
{
  const s = newSlide("Act III · The Crisis", { act: 2, kicker: "15 days", title: "In 15 days, NVIDIA lost its CEO — and then took him back", source: "NVIDIA releases Nov 12 & 23 2026; NYT, CNBC, Reuters reporting" });
  const evs = [
    ["NOV 8", K.red, "Jensen Huang publicly apologises for being unfaithful to his wife."],
    ["REPORTS", K.red, "The New York Times reports US officials believe a person involved is a Chinese intelligence asset. ALLEGED — NOT PROVEN."],
    ["NOV 12", K.red, "Huang RESIGNS as CEO and board member. CFO Colette Kress becomes interim CEO."],
    ["NOV 17", K.red, "Board: it does NOT intend to bring him back. NVIDIA creates a national-security oversight committee."],
    ["NOV 23", K.green, "Board REVERSES and reinstates Huang “after input from senior levels of the United States government.”"],
  ];
  evs.forEach(([d, col, t], i) => {
    const y = 1.95 + i * 0.97, b = nextBeat();
    s.addShape(pres.shapes.OVAL, { x: M + 0.02, y: y + 0.3, w: 0.26, h: 0.26, fill: { color: col }, line: { type: "none" }, objectName: nm("anim", b) });
    s.addText(d, T({ x: M + 0.5, y, w: 1.9, h: 0.85, fontFace: BIG, fontSize: 30, color: col, valign: "middle", objectName: nm("anim", b) }));
    s.addText(t, T({ x: M + 2.5, y, w: W - 2 * M - 2.5, h: 0.85, fontFace: BODY, fontSize: 19, color: K.white, valign: "middle", objectName: nm("anim", b) }));
  });
  s.addShape(pres.shapes.LINE, { x: M + 0.15, y: 2.3, w: 0, h: 3.9, line: { color: K.line, width: 2 }, objectName: nm("static") });
  s.addNotes("Stick to the facts. Nov 8: Huang apologised publicly for being unfaithful. The New York Times reported US officials believe one person involved is a Chinese intelligence asset — an allegation, not proven. Nov 12: he resigned; CFO Colette Kress became interim CEO. Nov 17: the board said it would not bring him back. Nov 23: it reversed, citing input from senior US government officials. An independent board investigation is still ongoing. We won't speculate about anyone's private life.");
}

// ---------- trade game
{
  const s = newSlide("Act III · The Crisis", { act: 2, kicker: "Game · 4 teams · ≈4 min", title: "How did investors react? Your team trades the real headlines" });
  row(s, 2.1, 1.7, [
    { color: K.green, head: "BUY", body: "you think the stock goes UP", headSize: 40 },
    { color: K.red, head: "SELL", body: "you think the stock goes DOWN", headSize: 40 },
    { color: K.dim, head: "HOLD", body: "play it safe — no win, no loss", headSize: 40 },
  ]);
  text(s, "6 real headlines from November 2026 · bet 100–300 · huge moves pay double · richest team wins", { x: M, y: 4.1, w: W - 2 * M, h: 0.5, fontSize: 19, color: K.dim, align: "center" });
  button(s, "▶  Start the game", LOCAL + "trade-the-crisis/index.html", { x: (W - 4.2) / 2, y: 4.9, w: 4.2 });
  text(s, "Online: " + ONLINE.replace("https://", "") + "trade-the-crisis/", { x: M, y: 5.7, w: W - 2 * M, h: 0.4, fontSize: 13, color: K.faint, align: "center" });
  s.addNotes("About 4 minutes. Four teams (by rows). For each headline ask each team BUY / SELL / HOLD and how much they bet, click it in, then REVEAL. The button opens the game from the project folder (works offline). If short on time, play rounds 1, 3 and 5.");
}

// ---------- ethics I
{
  const s = newSlide("Act III · The Crisis", { act: 2, kicker: "Ethics", title: "The crisis raises four hard ethical questions", source: "NYT, Reuters, CNBC reporting; NVIDIA releases, Nov 2026" });
  row(s, 1.95, 2.3, [
    { color: K.red, head: "1 · PRIVATE LIFE OR PUBLIC RISK?", body: "An affair is usually private. But if a CEO of a strategic company is (allegedly) close to a foreign intelligence asset, does it become a national-security issue?", headSize: 22, bodySize: 15 },
    { color: K.gold, head: "2 · POWER AT WORK", body: "Reuters also reported a relationship with an NVIDIA employee. Why do companies restrict relationships between top bosses and staff?", headSize: 22, bodySize: 15 },
    { color: K.cyan, head: "3 · WHO PICKS THE CEO?", body: "The board reversed itself “after input from senior levels of the US government.” Should governments influence private companies' leaders?", headSize: 22, bodySize: 15 },
    { color: K.green, head: "4 · SAYING ONE THING, DOING ANOTHER", body: "Nov 17: “no intention to reinstate.” Nov 23: reinstated. Investors have already filed a class-action lawsuit. What does that do to trust?", headSize: 22, bodySize: 15 },
  ], { cols: 2, gap: 0.3 });
  s.addNotes("Four questions — don't answer them for the class, ask them. 1: When does a private life become public business? 2: Workplace relationships involving the most powerful person in a company raise power-imbalance concerns, whatever the details. 3: Government influence over a private board. 4: Credibility — the board said one thing and did the opposite six days later. Reminder: the intelligence-asset claim is an allegation; an investigation is ongoing.");
}

// ---------- ethics II
{
  const s = newSlide("Act III · The Crisis", { act: 2, kicker: "Ethics · chips, China & conflicts", title: "Can one company become too important to be held accountable?", source: "US Commerce/DOJ statement Nov 17 2026; Fox/Yahoo timeline Nov 30 2026; NVIDIA release Nov 30 2026" });
  row(s, 1.95, 2.25, [
    { color: K.cyan, head: "THE H200 DEAL", body: "The US let NVIDIA sell H200 chips to China in exchange for a 25% cut. Critics ask: can national-security rules be traded for money?", headSize: 24, bodySize: 15 },
    { color: K.red, head: "MEGASPEED", body: "A company linked to the allegations. NVIDIA put it on a “no-sell” list in 2025; the US blacklisted it on Nov 23 2026.", headSize: 24, bodySize: 15 },
    { color: K.gold, head: "“NATIONAL TREASURE”", body: "President Trump called Huang “a great patriot and a national treasure”; senators from both parties criticised the reinstatement.", headSize: 24, bodySize: 15 },
  ]);
  row(s, 4.5, 1.75, [
    { color: K.green, head: "ACCOUNTABILITY CHECKS", body: "Congress hearings Dec 1–3 · NVIDIA's new export-compliance programme (Nov 30) · independent board investigation · investor lawsuit.", headSize: 22, bodySize: 15 },
  ]);
  s.addNotes("Bigger-picture ethics. When a company is this important to the economy and national security, do normal rules still apply to it and its leader? Present both sides: supporters say NVIDIA needs its founder to stay competitive with China; critics say government involvement and the H200 deal blur business and politics. Accountability is happening now: hearings this week, a compliance programme, an investigation, a lawsuit.");
}

// ---------- vote
{
  const s = newSlide("Act III · The Crisis", { act: 2, kicker: "Class vote · hands up", title: "You decide: should a government help pick a company's CEO?" });
  const w = (W - 2 * M - 0.4) / 2;
  card(s, { x: M, y: 2.1, w, h: 3.2, color: K.green, head: "A · YES", body: "NVIDIA is vital to the economy and national security. The government has a right to a say.", headSize: 54, bodySize: 20 });
  card(s, { x: M + w + 0.4, y: 2.1, w, h: 3.2, color: K.red, head: "B · NO", body: "A private company's board answers to its shareholders. Politics should stay out.", headSize: 54, bodySize: 20 });
  text(s, "Bonus: does your answer change if you like — or dislike — the government in power?", { x: M, y: 5.65, w: W - 2 * M, h: 0.5, fontSize: 19, color: K.gold, align: "center" });
  s.addNotes("Hands up for A, then B. Take one opinion from each side (≈2 min). The bonus question tests whether the principle is consistent.");
}

// ---------- congress
{
  const s = newSlide("Act III · The Crisis", { act: 2, kicker: "This week", title: "This week, Jensen Huang has to answer to Congress", source: "Motley Fool, Fox News, CNBC, Nov 29–30 2026; NVIDIA release Nov 30 2026" });
  row(s, 2.05, 2.4, [
    { color: K.red, head: "DEC 1–2", body: "Closed-door interviews with House committees — Huang first, then NVIDIA's top lawyer." },
    { color: K.red, head: "DEC 3", body: "Huang scheduled to testify publicly before the Senate Banking Committee." },
    { color: K.green, head: "SAME WEEK", body: "NVIDIA's GTC conference in Washington DC (Nov 30 – Dec 3). Huang's keynote handed to a deputy." },
  ]);
  bigText(s, [{ text: "The CEO is back — ", color: K.white }, { text: "but the questions aren't over.", color: K.red }], { y: 4.85, h: 1.0, size: 34 });
  s.addNotes("Happening right now: closed-door House interviews on Dec 1 and 2, public Senate testimony on Dec 3 — during NVIDIA's own GTC conference in Washington. Whatever the board decided, accountability continues.");
}

// ---------- real/fake answers
realFake("Act III · The Crisis", true).addNotes("Back to the warm-up: 4 real, 2 fake. The board's U-turn, the 31% jump, the simulated fly brain and the billion-a-day revenue are all real. The Taylor Swift chip and the TikTok deal are made up. The real month was stranger than fiction — and that's the bridge to Act IV: how DO decisions get made?");

// ================================================================ ACT IV
pres.addSection({ title: "Act IV · The Brain" });
divider("Act IV · The Brain", 3, "THE BRAIN", "How does anything make a decision?", K.cyan)
  .addNotes("Act IV. A board weighed signals and flipped its decision. Brains do exactly that. And brains are where NVIDIA's whole industry came from.");

// ---------- why a fly
{
  const s = newSlide("Act IV · The Brain", { act: 3, kicker: "The link", title: "A fruit fly's brain connects to NVIDIA in three ways", source: "Dorkenwald et al. & Schlegel et al., FlyWire, Nature (2024); Zheng et al., Cell (2018)" });
  image(s, photo("fly-proboscis.jpg"), { x: W - M - 4.6, y: 1.95, w: 4.6, h: 3.07 }, { alt: "Fruit fly extending its proboscis" });
  credit(s, "Photo: Sanjay Acharya · Drosophila melanogaster · CC BY-SA 4.0", { x: W - M - 4.6, y: 5.08, w: 4.7 });
  const items = [
    ["1", "AI MAPPED IT", "≈21 million microscope images of one fly brain were traced by AI, then checked by humans — the same kind of AI NVIDIA's chips run.", K.green],
    ["2", "AI COPIES BRAINS", "“Neural networks” are loosely inspired by neurons — and they are what NVIDIA GPUs compute all day.", K.gold],
    ["3", "BRAINS ARE CHEAPER", "Simulating a brain is a giant computing job. Real brains do it on a sliver of the energy.", K.cyan],
  ];
  items.forEach(([num, h, body, col], i) => {
    const y = 1.95 + i * 1.65, b = nextBeat();
    s.addText(num, T({ x: M, y, w: 0.8, h: 1.4, fontFace: BIG, fontSize: 60, color: col, valign: "top", objectName: nm("anim", b) }));
    s.addText(h, T({ x: M + 0.9, y: y + 0.05, w: 6.4, h: 0.5, fontFace: HEAD, fontSize: 22, color: col, charSpacing: 2, objectName: nm("anim", b) }));
    s.addText(body, T({ x: M + 0.9, y: y + 0.55, w: 6.4, h: 1.0, fontFace: BODY, fontSize: 17, color: K.text, valign: "top", objectName: nm("anim", b) }));
  });
  s.addNotes("Why a fly in a talk about NVIDIA? 1: Mapping the fly brain meant tracing neurons through about 21 million electron-microscope images — only possible with AI, then checked by humans. 2: AI 'neural networks' are loosely inspired by real neurons, and running them is what NVIDIA chips do. 3: Simulating brains is a massive computing job, yet real brains do it on tiny amounts of energy — a lesson the chip industry wants to learn.");
}

// ---------- zoom into the brain
{
  const s = newSlide("Act IV · The Brain", { act: 3, kicker: "The connectome", title: "Scientists mapped every one of a fruit fly's 139,255 neurons", source: "FlyWire Consortium, Nature (Oct 2024)" });
  if (!image(s, media("flyZoom"), { x: (W - 9.2) / 2, y: 1.85, w: 9.2, h: 5.18 }, { alt: "Animation: zooming from a fly into its brain and a single neuron" })) {
    image(s, media("flyBrain"), { x: (W - 9.2) / 2, y: 1.85, w: 9.2, h: 5.18 }, { alt: "Fly brain network animation" });
  }
  s.addNotes("This map is called a connectome: every neuron and every connection — 139,255 neurons and about 50 million connections, published in 2024. Then researchers turned the map into a computer model, and it predicted real fly behaviour, like sticking out its tongue — the proboscis — when it tastes sugar.");
}

// ---------- board brain
{
  const s = newSlide("Act IV · The Brain", { act: 3, kicker: "Brains & boards", title: "A brain and a board decide the same way: by weighing signals" });
  const hasBB = image(s, media("boardBrain"), { x: (W - 9.6) / 2, y: 1.8, w: 9.6, h: 5.4 }, { alt: "Animation: fly circuit and board circuit flipping their decision" });
  if (!hasBB) {
    row(s, 2.0, 3.6, [
      { color: K.gold, head: "FLY", body: "Sweet (+) vs bitter (−) → eat or reject.\nHUNGER turns down the bitter signal → a starving fly eats bitter food.", headSize: 40, bodySize: 18 },
      { color: K.red, head: "BOARD", body: "Record profits (+) vs scandal (−) → keep or remove the CEO.\nGOVERNMENT PRESSURE turned down the scandal signal → Nov 23 reversal.", headSize: 40, bodySize: 18 },
    ], { cols: 2 });
  }
  if (!hasBB) text(s, "Same inputs. One extra signal. Opposite decision.", { x: M, y: 6.4, w: W - 2 * M, h: 0.5, fontSize: 22, color: K.cyan, align: "center", bold: true });
  s.addNotes("The big idea of Act IV. A fly weighs sweet against bitter; hunger changes the weights, so a starving fly eats food it would normally reject. NVIDIA's board weighed record profits against the scandal and chose to remove the CEO; then a new signal — pressure from senior government officials — changed the weights, and the same board made the opposite choice. In the lab we'll test this on a fly.");
}

// ---------- the lab
{
  const s = newSlide("Act IV · The Brain", { act: 3, kicker: "Live experiment · ≈6 min", title: "Now you predict — and the fly brain decides" });
  const hasArt = image(s, media("flyDecides"), { x: M, y: 1.85, w: 7.3, h: 4.1 }, { alt: "Animation: fly feeding, then escaping a shadow" });
  const x = hasArt ? 8.25 : M, w = W - M - x;
  const steps = ["Read the experiment", "Class votes (hands up)", "Run the fly brain", "See the real science"];
  steps.forEach((st, i) => {
    const b = nextBeat();
    s.addText([{ text: `${i + 1}  `, options: { fontFace: BIG, fontSize: 30, color: K.cyan } }, { text: st, options: { fontFace: BODY, fontSize: 19, color: K.white } }], T({ x, y: 1.95 + i * 0.68, w, h: 0.6, valign: "middle", objectName: nm("anim", b) }));
  });
  button(s, "🧪  Open the fly-brain lab", LOCAL + "fly-brain-lab/index.html", { x, y: 4.85, w: Math.min(w, 4.4) });
  s.addNotes("Click the button (opens the lab from the project folder, no internet needed). Six experiments: taste test, poisoned dessert, starving fly, dinner vs danger, cut the Giant Fiber, free play. Experiment 3 (starving fly) is the 'board decision' in miniature — point that out.");
}

// ---------- brain vs gpu
{
  const s = newSlide("Act IV · The Brain", { act: 3, kicker: "Efficiency", title: "Your brain runs on 20 watts. One AI rack needs over 100,000.", source: "Typical estimates: human brain ≈20 W; modern AI rack >100 kW" });
  const bx = M, bw = W - 2 * M;
  let b = nextBeat();
  s.addText("🧠  YOUR BRAIN · ≈20 W", T({ x: bx, y: 2.2, w: bw, h: 0.5, fontFace: HEAD, fontSize: 24, color: K.green, objectName: nm("anim", b) }));
  s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 2.75, w: bw, h: 0.55, fill: { color: "1A1D22" }, line: { type: "none" }, objectName: nm("anim", b) });
  s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 2.75, w: 0.06, h: 0.55, fill: { color: K.green }, line: { type: "none" }, objectName: nm("wipe", b) });
  b = nextBeat();
  s.addText("🖥  ONE AI SERVER RACK · 100,000+ W", T({ x: bx, y: 3.6, w: bw, h: 0.5, fontFace: HEAD, fontSize: 24, color: K.red, objectName: nm("anim", b) }));
  s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 4.15, w: bw, h: 0.55, fill: { color: K.red }, line: { type: "none" }, objectName: nm("wipe", b) });
  bigText(s, [{ text: "≈ 5,000× ", color: K.gold }, { text: "more power — and the fly does its job on far less." }], { y: 5.1, h: 0.9, size: 32 });
  s.addNotes("100,000 divided by 20 is 5,000. Brains are astonishingly efficient. That's why AI and chip companies study biology: the next breakthrough may be doing more with less energy, not just building bigger chips.");
}

// ================================================================ WRAP-UP
pres.addSection({ title: "Wrap-up" });
{
  const s = newSlide("Wrap-up", { master: "FULL" });
  image(s, media("stockStory"), { x: 0, y: 0, w: W, h: H }, { kind: "static" });
  s.addNotes("Watch the share price story: first $5 trillion company in Oct 2025, peak around $243 in October 2026, crash when Huang resigned, the 31% spike when he returned, and about $151 today — roughly 38% below the peak, but still worth about $3.6 trillion.");
}
{
  const s = newSlide("Wrap-up", { kicker: "Takeaways", title: "Three things to remember" });
  row(s, 2.0, 3.6, [
    { color: K.green, head: "1 · THE MACHINE", body: "NVIDIA powers AI because GPUs do thousands of calculations at once — a bet Jensen Huang made 20 years early.", headSize: 30, bodySize: 19 },
    { color: K.red, head: "2 · THE PERSON", body: "Even a $4 trillion company can hinge on one leader — and on governments. Power raises ethical questions that don't go away.", headSize: 30, bodySize: 19 },
    { color: K.cyan, head: "3 · THE DECISION", body: "Brains and boardrooms decide by weighing signals. Change one signal, and the decision can flip.", headSize: 30, bodySize: 19 },
  ]);
  s.addNotes("Recap the three takeaways — one per act. Then: phones out.");
}
{
  const s = newSlide("Wrap-up", { master: "FULL" });
  bigText(s, [{ text: "PHONES ", color: K.white }, { text: "OUT", color: K.green }], { x: M, y: 0.9, w: 7.6, h: 1.6, size: 110 });
  text(s, "10 questions · 20 seconds each · faster answers score more · highest score wins", { x: M, y: 2.6, w: 7.2, h: 0.9, fontSize: 22, color: K.text });
  text(s, "Scan the code, or open:", { x: M, y: 3.75, w: 7.2, h: 0.4, fontSize: 16, color: K.dim });
  text(s, ONLINE.replace("https://", "") + "quiz/", { x: M, y: 4.15, w: 7.6, h: 0.5, fontSize: 20, color: K.green, bold: true });
  button(s, "▶  Start quiz on screen", LOCAL + "quiz/index.html?stage", { x: M, y: 5.1, w: 3.9 });
  s.__qr = true; // QR inserted below (async)
  s.addNotes("Phones out. Students scan the QR code (the site must be online: GitHub Pages). On the projector click 'Start quiz on screen' and press Space to step through. Winner shows their phone at the end.");
  quizSlide = s;
}
{
  const s = newSlide("Wrap-up", { kicker: "Sources & credits", title: "Thank you — questions?" });
  text(s,
    "NEWS & DATA — NVIDIA financial results Q3 FY2027 (Nov 17 2026) and annual results FY2023–FY2026 · NVIDIA releases: CEO transition (Nov 12 2026), reinstatement (Nov 23 2026), export-control compliance (Nov 30 2026) · CNBC live coverage (Nov 12, 17, 23 2026) · The New York Times and Reuters reporting (Nov 2026, as cited by CNBC) · Fox News/Yahoo timeline (Nov 30 2026) · Motley Fool (Nov 29–30 2026) · CoinDesk (Nov 12 2026).\n\n" +
    "SCIENCE — Dorkenwald et al. & Schlegel et al., FlyWire whole-brain connectome, Nature (2024) · Shiu et al., whole-brain fly model, Nature (2024) · Zheng et al., FAFB electron-microscopy volume, Cell (2018) · von Reyn et al., Giant Fiber escape, Nature Neuroscience (2014) · Krizhevsky, Sutskever & Hinton, AlexNet (2012) · Eon Systems fly-brain emulation (Mar 2026; reported by The Register and The Decoder).\n\n" +
    "PHOTOS — Jensen Huang: Anders Eidesvik, CC BY 4.0 · Vera Rubin: NOIRLab/NSF/AURA, CC BY 4.0 · Fruit fly: Sanjay Acharya, CC BY-SA 4.0 · GPU dies: Fritzchens Fritz, CC0 — all via Wikimedia Commons.\n\n" +
    "Allegations are reported claims, not proven facts. This is a student project, not affiliated with NVIDIA.",
    { x: M, y: 1.95, w: W - 2 * M, h: 4.9, fontSize: 13, color: K.dim });
  s.addNotes("Thank the class, take questions.");
}
var quizSlide;

// ================================================================ WRITE + POST-PROCESS
function timingXml(items) {
  // items: [{spid, kind, delay, isText}]
  let id = 3;
  const effects = items.map((it) => {
    const parId = ++id, setId = ++id, effId = ++id, moveId = ++id;
    const isWipe = it.kind === "wipe";
    const preset = isWipe ? 'presetID="22" presetClass="entr" presetSubtype="8"' : 'presetID="10" presetClass="entr" presetSubtype="0"';
    const tgt = `<p:tgtEl><p:spTgt spid="${it.spid}"/></p:tgtEl>`;
    const move = isWipe ? "" :
      `<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="${moveId}" dur="${it.dur}" fill="hold"/>${tgt}<p:attrNameLst><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="#ppt_y+0.04"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_y"/></p:val></p:tav></p:tavLst></p:anim>`;
    return `<p:par><p:cTn id="${parId}" ${preset} fill="hold"${it.isText ? ' grpId="0"' : ""} nodeType="withEffect"><p:stCondLst><p:cond delay="${it.delay}"/></p:stCondLst><p:childTnLst>` +
      `<p:set><p:cBhvr><p:cTn id="${setId}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>` +
      `<p:animEffect transition="in" filter="${isWipe ? "wipe(left)" : "fade"}"><p:cBhvr><p:cTn id="${effId}" dur="${it.dur}"/>${tgt}</p:cBhvr></p:animEffect>` + move +
      `</p:childTnLst></p:cTn></p:par>`;
  }).join("");
  const bld = items.filter((i) => i.isText).map((i) => `<p:bldP spid="${i.spid}" grpId="0" animBg="1"/>`).join("");
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>` +
    `<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>` +
    `<p:par><p:cTn id="${++id}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>` +
    effects +
    `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>` +
    `</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    `</p:childTnLst></p:cTn></p:par></p:tnLst>${bld ? `<p:bldLst>${bld}</p:bldLst>` : ""}</p:timing>`;
}

(async () => {
  // QR code for the quiz (points at the online site)
  const qr = await QRCode.toDataURL(ONLINE + "quiz/", { margin: 1, width: 600, color: { dark: "#0B0D10", light: "#FFFFFF" } });
  quizSlide.addImage({ data: qr, x: 8.55, y: 1.1, w: 4.2, h: 4.2, altText: "QR code to the quiz", objectName: "anim-9-qr" });

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);

  const zip = await JSZip.loadAsync(fs.readFileSync(OUT));
  const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  let animated = 0;
  for (const f of slides) {
    let xml = await zip.file(f).async("string");
    // transitions: dividers cut through black, others fade
    const isDivider = dividerSlides.has(+f.match(/slide(\d+)\.xml/)[1]);
    const trans = isDivider ? '<p:transition spd="slow"><p:fade thruBlk="1"/></p:transition>' : '<p:transition spd="med"><p:fade/></p:transition>';
    if (!xml.includes("<p:transition")) xml = xml.replace("</p:clrMapOvr>", "</p:clrMapOvr>" + trans);
    // entrance animations
    const items = [];
    const re = /<p:(sp|pic|graphicFrame)>[\s\S]*?<p:cNvPr id="(\d+)" name="(anim|wipe)-(\d+)-[^"]*"/g;
    let m;
    while ((m = re.exec(xml))) {
      const [, tag, spid, kind, b] = m;
      items.push({ spid, kind, beat: +b, isText: tag === "sp", dur: kind === "wipe" ? 700 : 450 });
    }
    if (items.length && !xml.includes("<p:timing")) {
      const beats = [...new Set(items.map((i) => i.beat))].sort((a, b) => a - b);
      items.forEach((i) => (i.delay = 150 + beats.indexOf(i.beat) * 260));
      xml = xml.replace(/(<\/p:transition>)/, `$1${timingXml(items)}`);
      animated++;
    }
    zip.file(f, xml);
  }
  fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log(`wrote ${OUT} · ${slides.length} slides · ${animated} animated`);
  const missing = ["journey", "boardBrain", "flyZoom", "flyDecides", "actDivider-I", "actDivider-II", "actDivider-III", "actDivider-IV"].filter((x) => !media(x));
  if (missing.length) console.log("waiting for artist media:", missing.join(", "));
})();
