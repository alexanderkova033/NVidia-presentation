// Builds presentation/NVIDIA_Presentation.pptx   —   run from the repo root:  node presentation/build-deck.js
//
// v5 style (approved on the journey + $5 trillion prototypes):
//  * One hero per slide — a picture or animation — and one plain line of text. No cards, no highlighter.
//  * Dark slides carry the animations (they are drawn on #121212); light slides carry words.
//  * Text-heavy slides reveal one point per click, so the class reads with the speaker, not ahead of them.
//  * Four acts, each opened by an animated divider with the fly mascot.
// v6: three speakers (Part 1 Nicholas, Part 2 Aleksandr, Part 3 Edward, shared close); each slide's notes are its
//     full script, also written to speaker-scripts.md. Animation slides carry a rail of three key facts.
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");
const QRCode = require("qrcode");
const { applyTheme } = require("./apply_theme.js");

const MEDIA = path.join(__dirname, "media");
const ONLINE = "https://alexanderkova033.github.io/NVidia-presentation/website/";
// deck buttons open the live site, so any of the three speakers can present from their own laptop
const LINK = ONLINE;

function outputPath() {
  if (process.env.DECK_OUT) return process.env.DECK_OUT;
  const main = path.join(__dirname, "NVIDIA_Presentation.pptx");
  try { if (fs.existsSync(main)) fs.closeSync(fs.openSync(main, "r+")); return main; }
  catch (e) { console.log("NVIDIA_Presentation.pptx is open in PowerPoint — writing NVIDIA_Presentation_new.pptx"); return path.join(__dirname, "NVIDIA_Presentation_new.pptx"); }
}
const OUT = outputPath();
const media = (f) => path.join(MEDIA, f);
const photo = (f) => path.join(MEDIA, "photos", f);

// ---------------------------------------------------------------- tokens
const C = {
  paper: "F7F6F3", ink: "16181B", text: "3A3D42", dim: "7A7E85", rule: "D9D6D0",
  night: "121212", nightText: "E6E6E6", nightDim: "8C8C8C",
  green: "3F8F00", lime: "C6F36B", red: "D23B2E", gold: "B8860B", yellow: "F2C94C", blue: "1C6FB0", sky: "6CC6FF",
};
const F = { title: "Segoe UI Semibold", black: "Segoe UI Black", body: "Segoe UI", light: "Segoe UI Light" };
const THEME = {
  name: "NVIDIA class v5", headFontFace: F.title, bodyFontFace: F.body,
  colors: { dk1: C.ink, lt1: "FFFFFF", dk2: C.night, lt2: C.paper, accent1: C.green, accent2: C.red, accent3: C.gold, accent4: C.blue, accent5: C.lime, accent6: C.dim, hlink: C.green, folHlink: C.blue },
};
const W = 13.333, H = 7.5, M = 0.75;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "NVIDIA, Jensen Huang and a fruit fly";
pres.subject = "Class presentation";
pres.theme = { headFontFace: F.title, bodyFontFace: F.body };
const num = (c) => ({ x: W - M - 0.6, y: H - 0.42, w: 0.6, h: 0.28, color: c, fontSize: 10, fontFace: F.body, align: "right" });
pres.defineSlideMaster({ title: "LIGHT", background: { color: C.paper }, objects: [], slideNumber: num("A8A49C") });
pres.defineSlideMaster({ title: "DARK", background: { color: C.night }, objects: [], slideNumber: num("5A5A5A") });
pres.defineSlideMaster({ title: "BLEED", background: { color: C.night }, objects: [] });

// ---------------------------------------------------------------- helpers
let beat = 0, n = 0, slideNo = 0, quizSlide = null;
const hidden = new Set();
const nb = () => ++beat;
const nm = (kind, b = beat) => `${kind}-${b}-${++n}`; // anim-<b>: fades in on entry · click-<k>: appears on click k · static
const T = (o) => ({ isTextBox: true, margin: 0, ...o });

function slide(section, master, { act = null, source = null } = {}) {
  beat = 0; slideNo++;
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  s._dark = master !== "LIGHT";
  if (act) s.addText(act, T({ x: M, y: 0.45, w: 7, h: 0.35, fontFace: F.title, fontSize: 16, color: s._dark ? C.yellow : C.green, objectName: nm("static") }));
  if (source) s.addText(source, T({ x: M, y: H - 0.42, w: 10.8, h: 0.28, fontFace: F.body, fontSize: 9, color: s._dark ? C.nightDim : "9A968E", objectName: nm("static") }));
  return s;
}
const ink = (s) => (s._dark ? "FFFFFF" : C.ink);
function title(s, str, { y = 0.85, h = 1.1, size = 32, w = W - 2 * M, x = M, kind = "static" } = {}) {
  s.addText(str, T({ x, y, w, h, fontFace: F.title, fontSize: size, color: ink(s), valign: "top", objectName: nm(kind, kind === "static" ? 0 : nb()) }));
}
function line(s, str, o = {}) {
  s.addText(str, T({ x: M, w: W - 2 * M, h: 0.6, fontFace: F.body, fontSize: 24, color: s._dark ? C.nightText : C.text, valign: "top", ...o, kind: undefined, b: undefined, objectName: nm(o.kind || "anim", o.b ?? nb()) }));
}
function hero(s, file, box, { kind = "static", alt = "" } = {}) { s.addImage({ path: file, ...box, altText: alt, objectName: nm(kind, kind === "static" ? 0 : nb()) }); }
function full(s, file, alt) { hero(s, file, { x: 0, y: 0, w: W, h: H }, { alt }); }
function caption(s, str, { color, top = false, w: cw } = {}) { // one line on a dark band over a full-bleed animation
  const cy = top ? 0 : H - 0.95;
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: cy, w: W, h: 0.95, fill: { color: "000000", transparency: 35 }, line: { type: "none" }, objectName: nm("static") });
  s.addText(str, T({ x: M, y: cy + 0.1, w: cw || W - 2 * M, h: 0.75, fontFace: F.title, fontSize: 22, color: color || "FFFFFF", valign: "middle", objectName: nm("static") }));
}
function button(s, label, url, { x = M, y, w = 4.2, h = 0.62, dark } = {}) {
  const d = dark ?? s._dark;
  s.addText(label, T({ x, y, w, h, fill: { color: d ? C.lime : C.ink }, color: d ? C.ink : "FFFFFF", fontFace: F.title, fontSize: 18, align: "center", valign: "middle", hyperlink: { url, tooltip: url }, objectName: nm("anim", nb()) }));
}
// one point per click: big lead word + plain sentence, separated by thin rules
function beats(s, items, { y0 = 2.1, gap = 1.12, leadW = 2.6, leadSize = 30, textSize = 22, onClick = true } = {}) {
  items.forEach(([lead, txt, col], i) => {
    const y = y0 + i * gap, kind = onClick ? "click" : "anim", b = onClick ? i + 1 : nb();
    s.addShape(pres.shapes.LINE, { x: M, y: y - 0.12, w: W - 2 * M, h: 0, line: { color: s._dark ? "333333" : C.rule, width: 1 }, objectName: nm(kind, b) });
    s.addText(lead, T({ x: M, y, w: leadW, h: gap - 0.2, fontFace: F.black, fontSize: leadSize, color: col || ink(s), valign: "top", objectName: nm(kind, b) }));
    s.addText(txt, T({ x: M + leadW + 0.2, y: y + 0.05, w: W - 2 * M - leadW - 0.2, h: gap - 0.2, fontFace: F.body, fontSize: textSize, color: s._dark ? C.nightText : C.text, valign: "top", objectName: nm(kind, b) }));
  });
}
function strip(s, file, alt, text, { band = 1.0, size = 22 } = {}) { // animation slightly smaller + text in its own strip, so nothing covers baked-in labels
  const ih = H - band, iw = ih * 16 / 9;
  s.addImage({ path: file, x: (W - iw) / 2, y: 0, w: iw, h: ih, altText: alt, objectName: nm("static") });
  s.addText(text, T({ x: M, y: ih + 0.08, w: W - 2 * M, h: band - 0.16, fontFace: F.title, fontSize: size, color: "FFFFFF", align: "center", valign: "middle", objectName: nm("static") }));
  return { iw, ih, x0: (W - iw) / 2 };
}
// animations with their own baked-in text keep full size; the caption strip carries up to three lines
const facts = (s, file, alt, text) => strip(s, file, alt, text, { band: 1.45, size: 18 });
// animation on the left, key facts in a rail on the right (fading in one by one), a takeaway line underneath
function rail(s, file, alt, items, text, { label = "Key numbers", source, btn, reveal } = {}) {
  const iw = 8.75, ih = iw * 9 / 16, ix = 0.4, iy = 0.4, rx = ix + iw + 0.45, rw = W - rx - 0.45;
  const compact = items.length > 3, bigSize = compact ? 17 : 28, bigH = compact ? 0.34 : 0.62, smallSize = compact ? 12 : 14;
  s.addImage({ path: file, x: ix, y: iy, w: iw, h: ih, altText: alt, objectName: nm("static") });
  s.addText(label.toUpperCase(), T({ x: rx, y: iy + 0.02, w: rw, h: 0.3, fontFace: F.title, fontSize: 12, charSpacing: 2, color: C.lime, objectName: nm("static") }));
  const gap = (ih - 0.45) / items.length;
  items.forEach(([big, small, col], i) => {
    // reveal: each item waits for a click, so the class can guess first
    const y = iy + 0.45 + i * gap, b = nb(), on = () => (reveal ? nm("click", i + 1) : nm("anim", b));
    s.addShape(pres.shapes.LINE, { x: rx, y, w: rw, h: 0, line: { color: "333333", width: 1 }, objectName: on() });
    s.addText(big, T({ x: rx, y: y + (compact ? 0.08 : 0.12), w: rw, h: bigH, fontFace: F.black, fontSize: bigSize, color: col || "FFFFFF", valign: "top", fit: "shrink", objectName: on() }));
    s.addText(small, T({ x: rx, y: y + (compact ? 0.44 : 0.74), w: rw, h: gap - (compact ? 0.48 : 0.85), fontFace: F.body, fontSize: smallSize, color: C.nightText, valign: "top", objectName: on() }));
  });
  const tw = btn ? W - 2 * ix - 3.7 : W - 2 * ix;
  s.addText(text, T({ x: ix, y: iy + ih + 0.25, w: tw, h: H - iy - ih - 0.75, fontFace: F.title, fontSize: 21, color: "FFFFFF", valign: "top", objectName: nm("static") }));
  if (btn) button(s, btn[0], btn[1], { x: W - 0.4 - 3.4, y: iy + ih + 0.3, w: 3.4, h: 0.66, dark: true });
  if (source) s.addText(source, T({ x: ix, y: H - 0.4, w: W - 2 * ix, h: 0.25, fontFace: F.body, fontSize: 9, color: C.nightDim, objectName: nm("static") }));
}
function divider(section, n, name, question, gif, color, who) {
  const s = slide(section, "BLEED");
  full(s, media(gif), `Act ${n} opener: a fruit fly lands`);
  s.addText(`Act ${n}`, T({ x: 0, y: 3.0, w: W, h: 0.5, fontFace: F.title, fontSize: 22, color, align: "center", objectName: nm("static") }));
  s.addText(name, T({ x: 0, y: 3.5, w: W, h: 1.0, fontFace: F.black, fontSize: 54, color: "FFFFFF", align: "center", objectName: nm("static") }));
  s.addText(question, T({ x: 0, y: 4.55, w: W, h: 0.6, fontFace: F.light, fontSize: 28, color: "B9BCC2", align: "center", objectName: nm("static") }));
  s.addText(who, T({ x: 0, y: 5.45, w: W, h: 0.4, fontFace: F.title, fontSize: 16, charSpacing: 2, color, align: "center", objectName: nm("static") }));
  return s;
}

// ---------------------------------------------------------------- speakers and scripts
// The script for each slide is its speaker notes; build also writes them all to speaker-scripts.md.
// [square brackets] = stage directions. Change names here.
const NIC = "Nicholas", ALEK = "Aleksandr", ED = "Edward";
const PARTS = [];
let part = null;
function startPart(title, lead, summary) { part = { title, lead, summary, slides: [] }; PARTS.push(part); }
function say(s, who, time, label, text) {
  s.addNotes(`${who.toUpperCase()} · about ${time}\n\n${text}`);
  part.slides.push({ no: slideNo, who, time, label, text });
}

// ================================================================ PART 1 · NICHOLAS · OPENING + ACT 1
pres.addSection({ title: "Opening" });
startPart("Part 1 · The man", NIC, "Opening, quick vote, the stock story, and Act 1: who Jensen Huang is and why one person matters so much.");

// 1 · Title
{
  const s = slide("Opening", "DARK");
  if (fs.existsSync(media("titleBg.gif"))) full(s, media("titleBg.gif"), "Background animation: a fruit-fly brain pulsing, with a faint share-price line");
  else hero(s, photo("flybrain-panel.jpg"), { x: W - 5.85, y: 0, w: 5.85, h: H }, { alt: "A fruit-fly brain: thousands of neurons" });
  s.addText("Class presentation · December 2026", T({ x: M, y: 1.4, w: 6.5, h: 0.4, fontFace: F.title, fontSize: 16, color: C.yellow, objectName: nm("static") }));
  s.addText("NVIDIA, Jensen Huang and a fruit fly", T({ x: M, y: 1.9, w: 6.0, h: 2.6, fontFace: F.black, fontSize: 48, color: "FFFFFF", valign: "top", objectName: nm("static") }));
  s.addText("How the world's most valuable chip company lost its boss, got him back, and what a fly's brain has to do with it.", T({ x: M, y: 4.7, w: 6.4, h: 1.3, fontFace: F.light, fontSize: 22, color: "C9CCD1", valign: "top", objectName: nm("static") }));
  s.addText(`${NIC}  ·  ${ALEK}  ·  ${ED}`, T({ x: M, y: 6.15, w: 6.4, h: 0.4, fontFace: F.title, fontSize: 16, color: C.nightText, objectName: nm("static") }));
  s.addText("That's a real fly brain on the right: 139,255 neurons.", T({ x: W - 5.6, y: H - 0.55, w: 5.3, h: 0.35, fontFace: F.body, fontSize: 13, color: C.lime, objectName: nm("static") }));
  say(s, NIC, "30 sec", "Title",
    "Hi everyone. I'm Nicholas, and this is Aleksandr and Edward.\n\n" +
    "Quick one first: hands up if you've heard of NVIDIA. [pause] OK, most of you. NVIDIA makes the chips that almost all of AI runs on: ChatGPT, Gemini, all of it.\n\n" +
    "Last month its boss resigned. Eleven days later he was back in charge. Today we'll tell you how that happened, why it matters, and what that glowing thing on the right, a real fruit-fly brain, has to do with it.");
}

// 2 · Quick vote
const VOTE_Q = "A government should be allowed to help choose who runs a company like NVIDIA.";
{
  const s = slide("Opening", "LIGHT");
  if (fs.existsSync(media("voteBg.gif"))) full(s, media("voteBg.gif"), "Background animation: a marker drifting between a government dome and a computer chip");
  s.addText("Quick vote before we start", T({ x: M, y: 0.45, w: 7, h: 0.35, fontFace: F.title, fontSize: 16, color: C.green, objectName: nm("static") }));
  s.addText("Hands up if you agree:", T({ x: M, y: 1.05, w: 10, h: 0.6, fontFace: F.light, fontSize: 28, color: C.dim, objectName: nm("static") }));
  s.addText(VOTE_Q, T({ x: M, y: 1.7, w: 11.8, h: 1.6, fontFace: F.black, fontSize: 40, color: C.ink, valign: "top", objectName: nm("anim", nb()) }));
  line(s, "This really happened at NVIDIA last month. We'll count now, and ask the same question again at the very end.", { y: 3.4, h: 0.8, fontSize: 20 });
  say(s, NIC, "1 min", "Quick vote",
    "Before we tell you anything, we want your gut feeling. Here's the statement: [read it] \"A government should be allowed to help choose who runs a company like NVIDIA.\"\n\n" +
    "Hands up if you agree. [count roughly; Edward writes the number on the board] Thanks. And hands up if you disagree. [count]\n\n" +
    "There's no right answer. Just remember where you stood, because we'll ask you exactly the same question at the end, and we want to see if anyone changes their mind.");
}

// 3 · Cold open
{
  const s = slide("Opening", "BLEED");
  rail(s, media("stockStory.gif"), "Animation: NVIDIA's share price rises to a record, crashes, then spikes (stylised)", [
    ["$5 trillion", "Oct 29, 2025: the first company in history worth that much.", C.lime],
    ["−14%", "Nov 12, 2026: the CEO resigns. The stock falls 14% during the day.", "FF6B5E"],
    ["+31%", "Nov 23, 2026: he's back. Its best day since 2003.", C.yellow],
  ], "NVIDIA's share price, Oct 2025 to Nov 2026 (stylised). Today it is around $151, about 38% below its peak.", { label: "One year, three numbers" });
  say(s, NIC, "1 min", "The stock story",
    "[Say nothing for a few seconds while the line draws.]\n\n" +
    "This is NVIDIA's share price over the last year. In October 2025 it became the first company in history worth five trillion dollars.\n\n" +
    "[point at the crash] Then, on November 12th, its CEO, Jensen Huang, resigned, and the stock dropped 14% in a day. [point at the spike] Eleven days later he was back, and it jumped 31%. Today it's around $151, still well below its peak.\n\n" +
    "So who is this man, and how can one person move a company worth trillions? That's Act 1.");
}

// ================================================================ ACT 1
pres.addSection({ title: "Act 1 · The man" });
say(divider("Act 1 · The man", 1, "The man in the leather jacket", "Who is Jensen Huang?", "actDivider-I.gif", C.yellow, `PART 1 OF 3 · ${NIC.toUpperCase()}`),
  NIC, "15 sec", "Act 1 opener",
  "Act one: the man in the leather jacket. If you've ever seen him on stage, he's wearing the same black leather jacket. Every time.");

// 5 · Journey
{
  const s = slide("Act 1 · The man", "BLEED");
  const g = facts(s, media("journey.gif"), "Animated map of Jensen Huang's route: Tainan, Kentucky, Oregon, San Jose",
    "Born in Taiwan in 1963, sent to a Kentucky boarding school at 9, a dishwasher at Denny's as a teen. He studied engineering at Oregon State and Stanford, co-founded NVIDIA in 1993 with Chris Malachowsky and Curtis Priem, and ran it for 33 years.");
  const px = g.x0 + g.iw * 0.65;
  hero(s, photo("jensen-tall.jpg"), { x: px, y: 0, w: g.x0 + g.iw - px, h: g.ih }, { alt: "Jensen Huang, April 2026" });
  s.addText("Photo: A. Eidesvik, CC BY 4.0", T({ x: px + 0.12, y: g.ih - 0.32, w: 3.5, h: 0.25, fontFace: F.body, fontSize: 9, color: "FFFFFF", objectName: nm("static") }));
  say(s, NIC, "2 min", "Jensen Huang's journey",
    "Jensen Huang was born in 1963 in Tainan, in Taiwan. When he was about nine, his family sent him to America, and he ended up at a strict boarding school in rural Kentucky.\n\n" +
    "As a teenager he worked at Denny's, the diner chain, washing dishes and waiting tables. He studied electrical engineering at Oregon State, then did a master's at Stanford.\n\n" +
    "In 1993, when he was 30, he and two friends, Chris Malachowsky and Curtis Priem, planned a new chip company over meals at a Denny's in San Jose. That company was NVIDIA, and he ran it for the next 33 years.\n\n" +
    "Most founders are long gone after 33 years. He never left. Until last month.");
}

// 6 · The bets
{
  const s = slide("Act 1 · The man", "BLEED");
  facts(s, media("bets.gif"), "Animation: NVIDIA's pulse nearly flatlines in the 1990s, then grows with each bet: CUDA 2006, AlexNet 2012, ChatGPT 2022",
    "In 2006 he bet NVIDIA on GPUs that can do any maths. Sixteen years later, ChatGPT made them the most wanted chips on Earth. He still runs it very personally: about 60 people report straight to him.");
  say(s, NIC, "2 min", "The bets",
    "This is the company's heartbeat. [point at the 1990s] NVIDIA's first chip flopped, and Huang says they were \"30 days from going out of business\". They survived by making graphics cards for video games.\n\n" +
    "Then came the big bets. In 2006 he launched CUDA, which let his graphics chips do any kind of maths, not just games. Investors thought it was a waste of money.\n\n" +
    "In 2012, researchers trained a breakthrough AI, called AlexNet, on two NVIDIA gaming cards. A lot of people call that the start of modern AI. And in 2022 ChatGPT arrived, and suddenly everyone needed NVIDIA chips. Sixteen years from the bet to the boom.\n\n" +
    "One more thing: he runs NVIDIA very personally. About 60 people report straight to him. Investors call that \"key-person risk\": if he goes, what happens? Keep that in mind. Edward comes back to it.");
}

// 7 · Quiz 1 real or fake (click reveals)
const HEADLINES = [
  ["Board says it will NOT bring the CEO back, then reinstates him 6 days later", true, "Nov 17 → Nov 23, 2026. Act 4."],
  ["NVIDIA to name its next AI chip after Taylor Swift", false, "Made up. The next chip is named after astronomer Vera Rubin."],
  ["NVIDIA stock jumps 31% in a single day, its best day since 2003", true, "Nov 23, 2026, the day he came back."],
  ["Scientists run an entire fruit-fly brain inside a computer", true, "Mapped in 2024. Act 3."],
  ["NVIDIA buys TikTok to train its AI on dance videos", false, "Made up."],
  ["NVIDIA took in more than $1 billion a day last quarter", true, "$115.8 billion in three months."],
];
{
  const s = slide("Act 1 · The man", "LIGHT", { act: "Quiz 1 of 3" });
  title(s, "Real or fake? Hands up for real, hands down for fake.");
  HEADLINES.forEach(([t, real, why], i) => {
    const col = i % 2, row = Math.floor(i / 2), x = M + col * 6.05, y = 2.0 + row * 1.65, b = nb();
    s.addText(String(i + 1), T({ x, y, w: 0.6, h: 0.6, fontFace: F.black, fontSize: 30, color: C.gold, objectName: nm("anim", b) }));
    s.addText(t, T({ x: x + 0.65, y: y + 0.05, w: 4.1, h: 0.95, fontFace: F.title, fontSize: 18, color: C.ink, valign: "top", objectName: nm("anim", b) }));
    s.addText(real ? "✓ REAL" : "✗ FAKE", T({ x: x + 4.85, y: y + 0.05, w: 1.0, h: 0.42, fontFace: F.title, fontSize: 13, color: "FFFFFF", fill: { color: real ? C.green : C.red }, align: "center", valign: "middle", objectName: nm("click", i + 1) }));
    s.addText(why, T({ x: x + 0.65, y: y + 1.02, w: 5.2, h: 0.4, fontFace: F.body, fontSize: 14, color: real ? C.green : C.red, valign: "top", objectName: nm("click", i + 1) }));
  });
  say(s, NIC, "2 min", "Quiz 1: real or fake",
    "Quick quiz. Six headlines: some real, some fake. Hands up for real, hands down for fake.\n\n" +
    "Number one: [read it]. Real or fake? [hands] [click] Real, and you'll see how in Act 4.\n" +
    "Number two: [read] [hands] [click] Fake, sadly.\n" +
    "Number three: [read] [hands] [click] Real.\n" +
    "Number four: [read] [hands] [click] Real. Aleksandr is going to show you that brain.\n" +
    "Number five: [read] [hands] [click] Fake.\n" +
    "Number six: [read] [hands] [click] Real. More than a billion dollars a day.\n\n" +
    "Which raises the obvious question: how does a chip company make that much money? Aleksandr.");
}

// ================================================================ PART 2 · ALEKSANDR · ACT 2 + ACT 3
pres.addSection({ title: "Act 2 · The machine" });
startPart("Part 2 · The machine and the brain", ALEK, "Act 2: why AI runs on NVIDIA chips and how much money that makes. Act 3: the fruit-fly brain and the fly lab.");
say(divider("Act 2 · The machine", 2, "The machine", "How did NVIDIA get so big?", "actDivider-II.gif", C.lime, `PART 2 OF 3 · ${ALEK.toUpperCase()}`),
  ALEK, "15 sec", "Act 2 opener",
  "Thanks, Nicholas. Act two: the machine. How did a company that made graphics cards for video games end up worth more than most countries' economies?");

// 9 · CPU vs GPU
{
  const s = slide("Act 2 · The machine", "BLEED");
  rail(s, media("cpuGpu.gif"), "Animation: a CPU and a GPU each work through 10,000 jobs", [
    ["CPU", "A few very smart cores. Jobs one after another, like one genius.", "9AA0A6"],
    ["GPU", "Thousands of simple cores. Easy sums all at once, like 10,000 kids.", C.lime],
    ["AI = sums", "ChatGPT, Claude and Gemini were all trained by doing trillions of easy multiplications.", C.yellow],
  ], "AI is trillions of easy sums, and a GPU does thousands at once. That's why NVIDIA sells the shovels of the AI gold rush.", { label: "One genius vs 10,000 kids" });
  say(s, ALEK, "2 min", "CPU vs GPU",
    "Let's start with a race. [one volunteer at the board gets a card with 10 easy sums; 10 people in the front row get one sum each] You on your own, you ten together. Ready, go! [the row wins easily]\n\n" +
    "That was a CPU against a GPU. Every computer has a CPU, the main processor. It's our volunteer: smart, but it does jobs one after another.\n\n" +
    "A GPU, the kind of chip NVIDIA makes, is the front row times a thousand: thousands of simple workers doing easy sums all at the same time. [point] Same race on screen, 10,000 jobs each. The GPU is finished while the CPU has barely started.\n\n" +
    "Why does that matter? Because AI, ChatGPT, Gemini, all of them, is basically trillions of easy multiplications. Exactly what GPUs are good at.\n\n" +
    "So in the AI gold rush, NVIDIA isn't digging for gold. It sells the shovels. And everyone needs shovels.");
}

// 10 · $5 trillion
{
  const s = slide("Act 2 · The machine", "BLEED");
  rail(s, media("trillionScale.gif"), "Animation: a stack of $100 bills worth $5 trillion rising past the space station", [
    ["5,460 km", "$5 trillion in $100 bills: a stack 13 times higher than the space station.", C.lime],
    ["158,000 years", "To count it at $1 a second, without ever sleeping.", C.yellow],
    ["> Germany", "More than Germany's or Japan's whole yearly economy. Even after the crash: about $3.6T.", "FF6B5E"],
  ], "Guess first: stack $5 trillion in $100 bills. How high does it go? A house? Everest? Space?", { label: "How big is $5 trillion?", reveal: true });
  say(s, ALEK, "1.5 min", "$5 trillion",
    "Nicholas told you NVIDIA was the first company ever worth five trillion dollars. But what does five trillion actually look like?\n\n" +
    "Guess with me. If you stacked it up in $100 bills, how high would it go? Taller than this building? Mount Everest? Space? [take three or four guesses]\n\n" +
    "[click] About 5,460 kilometres. That's 13 times higher than the space station, which flies at around 400.\n\n" +
    "[click] If you counted it at a dollar a second, without ever sleeping, it would take you about 158,000 years.\n\n" +
    "[click] That's more than the whole yearly economy of Germany, or Japan. And even after November's crash, it's still worth around 3.6 trillion.");
}

// 11 · The money
{
  const s = slide("Act 2 · The machine", "BLEED");
  facts(s, media("money.gif"), "Animation: a counter of more than $1 billion a day beside yearly revenue stacks growing from $27B to $215.9B",
    "More than $1 billion every day of the quarter, and yearly sales up 8 times in three years. $107.6B of last quarter's $115.8B came from data centres: warehouses full of AI computers. Next quarter's forecast: about $130B.");
  say(s, ALEK, "1 min", "The money",
    "Where does the money come from? Last quarter NVIDIA took in $115.8 billion. That's up 103% on a year earlier, and more than a billion dollars every single day.\n\n" +
    "[point at the stacks] Its yearly sales went from 27 billion to almost 216 billion in three years. Eight times bigger.\n\n" +
    "And almost all of it, $107.6 billion last quarter, came from data centres: huge warehouses full of AI computers. For next quarter they expect about $130 billion.");
}

// 12 · Risks
{
  const s = slide("Act 2 · The machine", "BLEED");
  facts(s, media("risks.gif"), "Animation: two risks, money going in a loop between NVIDIA and its customers, and China behind a 25% toll gate",
    "If NVIDIA hands you money to buy NVIDIA chips, are those sales real? And China, the second-biggest economy, is now almost closed to its best chips. Meanwhile the next chip, Vera Rubin (72 GPUs in one rack working as one), is shipping.");
  say(s, ALEK, "1.5 min", "Two risks",
    "So is it unstoppable? Not quite. Two big risks.\n\n" +
    "First, money that goes in circles. NVIDIA has been investing in its own customers: a planned $100 billion with OpenAI, which has since stalled, $5 billion in Intel, and a $20 billion deal with the chip start-up Groq. Those companies then buy NVIDIA chips. Critics ask: if NVIDIA hands you the money to buy its chips, how real is that demand?\n\n" +
    "Second, China. The US treats top AI chips almost like weapons. In December 2025 it let NVIDIA sell one chip, the H200, to China, with a 25% cut for the US government. China pushed back, and NVIDIA now expects zero dollars from Chinese data centres. Keep China in mind: it comes back in Edward's part.\n\n" +
    "Meanwhile the next chip, Vera Rubin, is already shipping. It's named after the astronomer who found evidence of dark matter.");
}

// ================================================================ ACT 3
pres.addSection({ title: "Act 3 · The brain" });
say(divider("Act 3 · The brain", 3, "The brain", "How does anything make a decision?", "actDivider-IV.gif", C.sky, `PART 2 OF 3 · ${ALEK.toUpperCase()}`),
  ALEK, "20 sec", "Act 3 opener",
  "Act three: the brain. And yes, we're about to talk about a fly. Bear with me: it's not a detour.");

// 14 · Why a fly? Comes first, so the class knows why they're looking at a fly (act label and source are baked into the animation)
{
  const s = slide("Act 3 · The brain", "BLEED");
  full(s, media("whyfly.gif"), "Why a fly: AI copies brains and runs on NVIDIA GPUs; brains are maths; cutting one key wire leaves a slower backup, like NVIDIA after Huang left");
  say(s, ALEK, "1.5 min", "Why a fly?",
    "Why a fly, in a talk about NVIDIA? Three reasons.\n\n" +
    "One: the AI that runs on NVIDIA chips is built from \"neural networks\", loosely copied from real brain cells. That's the bet Huang made back in 2006.\n\n" +
    "Two: scientists have just mapped a whole fly brain, and they needed AI, running on GPUs, to do it.\n\n" +
    "Three, and this is the one to remember: the fly has one express wire for escaping danger. Cut it, and a slower backup takes over. The fly still escapes, just slower. On November 12th NVIDIA lost its express wire, Huang, and ran on a backup.\n\n" +
    "So a fly's brain is NVIDIA's story in miniature. Let's look at one.");
}

// 15 · Fly zoom
{
  const s = slide("Act 3 · The brain", "BLEED");
  rail(s, media("flyZoom.gif"), "Animation: zooming from a fruit fly into its brain and one firing neuron", [
    ["139,255", "neurons in one fruit-fly brain. Every one has been mapped.", C.lime],
    ["50 million", "connections between them, traced from 21 million microscope images.", C.sky],
    ["20 watts", "That's all your brain needs, like a dim bulb. One AI server rack needs over 100,000.", C.yellow],
  ], "Smaller than a poppy seed, yet it finds food, dodges your hand and flies. Now we can see every wire inside.", { label: "The whole map", source: "FlyWire Consortium, Nature (Oct 2024)" });
  say(s, ALEK, "1.5 min", "The fly brain",
    "This is a fruit fly. Its brain is smaller than a poppy seed, and yet it finds food, dodges your hand and flies. In 2024 scientists finished mapping every single neuron in it: 139,255 neurons, and about 50 million connections, traced from 21 million microscope images.\n\n" +
    "[point at the neuron] Each neuron works like a tiny wire. When it fires, that's a spike, it passes a signal on to the next ones.\n\n" +
    "And look at the energy. Your brain runs on about 20 watts, like a dim light bulb. One AI server rack needs over 100,000. Nature is still far better at this than NVIDIA.");
}

// 16 · Fly decides
{
  const s = slide("Act 3 · The brain", "BLEED");
  rail(s, media("flyDecides.gif"), "Animation: a fly feeding on sugar escapes when a shadow looms", [
    ["Push or brake", "Every signal pushes towards an action or brakes it. The strongest wins.", C.lime],
    ["Giant Fiber", "The fly's express wire for escape: from shadow to take-off in milliseconds.", "FF6B5E"],
    ["Hunger", "Body state changes the weights: a starving fly eats bitter food it would normally refuse.", C.yellow],
  ], "Sugar says eat. A shadow says run. Running wins, in milliseconds.", { label: "How a brain decides", source: "von Reyn et al., Nature Neuroscience (2014)" });
  say(s, ALEK, "1 min", "How a fly decides",
    "So how does a brain actually decide? By weighing signals. Some push towards an action, some put the brakes on, and the strongest one wins.\n\n" +
    "Here the sugar says \"eat\". Then a shadow appears, maybe a bird, and that says \"run\". Danger beats dinner, through the Giant Fiber, in milliseconds.\n\n" +
    "But the weights can change. A fly that's starving will eat bitter food it would normally refuse: hunger turns the \"yuck\" signal down.\n\n" +
    "Remember that starving fly. It's going to explain a board of directors.");
}

// 17 · The lab
{
  const s = slide("Act 3 · The brain", "BLEED");
  rail(s, media("lab-screenshot.png"), "The fly-brain lab: the class votes, runs the fly, and sees inside its brain", [
    ["1 · Taste test", "A hungry fly finds sugar.", C.lime],
    ["2 · Bitter sugar", "A full fly, sugar with something bitter in it.", C.nightText],
    ["3 · Starving fly", "Same bitter sugar, but now it's starving.", C.yellow],
    ["4 · Shadow attack", "A bird's shadow swoops in while it eats.", C.sky],
    ["5 · Cut the express wire", "Same shadow, Giant Fiber cut. NVIDIA's crisis in miniature.", "FF6B5E"],
  ], "Your turn: predict what the fly does, then look inside its brain.", { label: "5 experiments", btn: ["Open the fly lab", LINK + "fly-brain-lab/index.html"] });
  say(s, ALEK, "5 min", "The fly lab",
    "Now it's your turn. [click \"Open the fly lab\"; it opens the live site, so you need internet]\n\n" +
    "This is a simplified model of real fly circuits. In each experiment you predict what the fly will do, then we run it and look inside its brain.\n\n" +
    "Experiment 1, taste test: a hungry fly finds sugar. What does it do? [take predictions, run] Easy: it eats.\n\n" +
    "Experiment 2: this fly has just eaten, and the sugar has something bitter in it. [predict, run] It walks away.\n\n" +
    "Experiment 3, and this is the important one: same bitter sugar, but now the fly is starving. Who thinks it eats? Who thinks it walks away? [run] It eats. Hunger turned the bitter signal down. Same food, different decision.\n\n" +
    "Experiment 4: the fly is eating and a bird's shadow swoops in. [predict, run] Escape, instantly. Danger beats dinner.\n\n" +
    "Experiment 5: we cut the express wire, the Giant Fiber. Same meal, same shadow. Will it still escape? [predict, run] Yes, but slower. The backup route took over.\n\n" +
    "Hold on to that, because it's exactly what happened to NVIDIA in November. Edward.\n\n" +
    "[Short on time: experiments 1, 3 and 5 only.]");
}

// ================================================================ PART 3 · EDWARD · ACT 4
pres.addSection({ title: "Act 4 · The crisis" });
startPart("Part 3 · The crisis", ED, "Act 4: the trading game, the 15 days, how the board flipped, the open questions, and quiz 2.");
say(divider("Act 4 · The crisis", 4, "Then, November 2026", "What happened, and was it right?", "actDivider-III.gif", "FF6B5E", `PART 3 OF 3 · ${ED.toUpperCase()}`),
  ED, "20 sec", "Act 4 opener",
  "Thanks, Aleksandr. Act four. Everything you've heard so far, the man, the money, the brain, collides in November 2026.\n\n" +
  "Fair warning: some of this is about allegations. We'll be careful to say what's proven and what isn't.");

// 19 · Trade the crisis
{
  const s = slide("Act 4 · The crisis", "BLEED");
  rail(s, media("trade-screenshot.png"), "Trade the crisis: four teams bet on how the stock reacted to real headlines", [
    ["$1,000 cash", "Plus 5 shares at about $174 each. Every team starts the same.", C.yellow],
    ["Buy, sell or hold", "1 to 3 shares per headline, at today's price. Then the news moves it.", C.lime],
    ["6 real headlines", "Nov 12 to Nov 27, 2026. Most money after round 6 wins.", "FF6B5E"],
  ], "Game: 4 teams, 6 real headlines. It's November 11th. What would you do?", { label: "How to play", btn: ["Start the game", LINK + "trade-the-crisis/index.html"] });
  say(s, ED, "4 min", "Trade the crisis",
    "Before I tell you what happened, you're going to live through it, as investors.\n\n" +
    "[split the class into four teams by rows] You're team A, you're B, C, and D. It's November 11th, 2026. Every team starts with $1,000 in cash and 5 NVIDIA shares, at about $174 each.\n\n" +
    "I'll show you a real headline from the next two weeks. For each one, decide as a team: buy, sell or hold, and how many shares, one to three. Then we'll see what the stock really did. Most money at the end wins.\n\n" +
    "[click \"Start the game\"; about 30 seconds per round]\n\n" +
    "[after round 6] And the winner is… [read the scores] Remember the stock line Nicholas showed at the very start? That was the answer key all along.\n\n" +
    "[Short on time: rounds 1, 3 and 5 only.]");
}

// 20 · 15 days
{
  const s = slide("Act 4 · The crisis", "BLEED");
  facts(s, media("crisis15.gif"), "Animation: a calendar of Nov 8–23 2026 with NVIDIA's share price, newswire headlines and an empty chair for the 11 days without a CEO",
    "Fly lesson 1, the person: like the fly with its express wire cut, NVIDIA kept going on a backup, just slower. In 8 days the stock fell from about $174 to $125.53: down 28%, over a trillion dollars. The allegations are unproven, and an investigation is still going on.");
  say(s, ED, "2 min", "15 days",
    "So here's what actually happened. [point as the calendar ticks]\n\n" +
    "November 8th: Huang publicly apologises for being unfaithful to his wife. Then reports say one of the people involved may be linked to Chinese intelligence. That is an allegation. It hasn't been proven, and an investigation is still going on.\n\n" +
    "November 12th: he resigns. The finance chief, Colette Kress, becomes interim CEO, and the stock falls 14% during the day.\n\n" +
    "November 17th: the board, the group that hires and fires a CEO, says it does not intend to bring him back. November 20th: the stock hits its low, $125.53.\n\n" +
    "And November 23rd: the board reverses and reinstates him, after what it called \"input from senior levels of the United States government\".\n\n" +
    "Remember Aleksandr's fly, with its express wire cut? It still escaped, just slower. NVIDIA was the same. Kress kept the company running, and the chips kept shipping. But the day before he resigned, a share cost about $174. Eight days later it was $125.53: down 28%, more than a trillion dollars gone. That's what \"slower\" looked like.\n\n" +
    "And to be clear: we're not going to speculate about anyone's private life. We're only looking at what was reported, and what it did to the company.");
}

// 21 · Flip the decision
{
  const s = slide("Act 4 · The crisis", "BLEED");
  rail(s, media("boardBrain.gif"), "Animation: the board's decision flips when one extra signal is added, like the starving fly", [
    ["Record profits", "Pushes to keep the CEO, like sugar pushes the fly to eat.", C.yellow],
    ["Scandal", "Brakes hard. Nov 12: he resigns. Nov 17: the board says no return.", "FF6B5E"],
    ["US pressure", "The new signal, from the government. Nov 23: same board, opposite decision.", C.sky],
  ], "Fly lesson 2, the decision: one new signal changed the board's choice, as hunger changes the fly's.", { label: "One extra signal", btn: ["Flip it yourself", LINK + "board-brain/nov12.html"] });
  say(s, ED, "2 min", "Flip the decision",
    "Here's the strange part. The same board made two opposite decisions in six days. How?\n\n" +
    "Think back to the starving fly. Bitter food? No thanks. Add hunger, and the same fly eats it.\n\n" +
    "[point at the board side] It's the same with the board. Record profits pushed to keep him. The scandal pushed him out, and on November 17th, that won. Then a new signal arrived: pressure from the US government. Same inputs, one extra signal, opposite decision.\n\n" +
    "[click \"Flip it yourself\"] Let's try it. Government pressure off… [click] and on. [let the class call out what happens]");
}

// 22 · Ethics
{
  const s = slide("Act 4 · The crisis", "BLEED");
  facts(s, media("questions.gif"), "Animation: four open questions appear one by one, with a keyhole, stacked boxes, a bending ruler and broken chain links",
    "Vote with your fingers: 1, 2, 3 or 4. We argue the winner: left half of the room says yes, right half says no. Remember: the allegations are reported claims, not proven facts.");
  say(s, ED, "3 min", "Four open questions",
    "So, was it right? Here are four questions nobody has answered yet. You pick which one we argue.\n\n" +
    "One: is a CEO's private life everyone's business? An affair is private. But what if the boss of a strategic company is allegedly close to a foreign intelligence asset?\n\n" +
    "Two: power at work. Reuters reported that one relationship was with an NVIDIA employee. Why do companies have rules about bosses and staff?\n\n" +
    "Three: do the rules bend for giants? The US was going to take a 25% cut of chip sales to China, and a company linked to NVIDIA's chips, Megaspeed, was blacklisted.\n\n" +
    "Four: can the board be trusted? November 17th: \"no intention\" of bringing him back. November 23rd: he's back. Investors are now suing.\n\n" +
    "Vote with your fingers: one, two, three or four. [count; the most fingers wins]\n\n" +
    "Question [number] it is. Left half of the room, you argue yes. Right half, you argue no. Thirty seconds to agree your best point with your neighbours. [wait]\n\n" +
    "Left half, your best point? [one answer] Right half? [one answer] Anyone want to answer back? [one or two more, then move on]");
}

// 23 · Quiz 2 (click reveal)
{
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "Quiz 2 of 3 · shout it out" });
  // asks something heard only once (slide 20); the +31% jump was already on slides 3, 7 and in the game
  title(s, "Who ran NVIDIA during the 11 days without Huang?", { size: 38, h: 1.5 });
  [["Chris Malachowsky", "a co-founder"], ["Colette Kress", "the finance chief"], ["A US official", "sent by the government"], ["Nobody", "the board voted on everything"]].forEach(([o, sub], i) => {
    const x = M + i * 3.0, b = nb();
    s.addText("ABCD"[i], T({ x, y: 2.5, w: 2.6, h: 0.5, fontFace: F.title, fontSize: 20, color: C.dim, objectName: nm("anim", b) }));
    s.addText(o, T({ x, y: 2.95, w: 2.8, h: 1.0, fontFace: F.black, fontSize: 28, color: "C9C5BD", valign: "top", objectName: nm("anim", b) }));
    if (i === 1) s.addText(o, T({ x, y: 2.95, w: 2.8, h: 1.0, fontFace: F.black, fontSize: 28, color: C.green, valign: "top", objectName: nm("click", 1) }));
    s.addText(sub, T({ x, y: 3.95, w: 2.8, h: 0.5, fontFace: F.body, fontSize: 16, color: C.dim, valign: "top", objectName: nm("anim", b) }));
  });
  s.addText("B. Colette Kress, the finance chief, was interim CEO from Nov 12 to Nov 23: the 'backup route' that kept NVIDIA running.", T({ x: M, y: 4.75, w: W - 2 * M, h: 1.0, fontFace: F.body, fontSize: 21, color: C.text, valign: "top", objectName: nm("click", 1) }));
  s.addText("Trap: Chris Malachowsky co-founded NVIDIA with Huang in 1993 (Act 1), but he wasn't the one chosen.", T({ x: M, y: 5.85, w: W - 2 * M, h: 0.5, fontFace: F.body, fontSize: 18, color: C.dim, valign: "top", objectName: nm("click", 1) }));
  say(s, ED, "1 min", "Quiz 2",
    "Quick one. Shout it out. Who ran NVIDIA during the eleven days without Huang? A: Chris Malachowsky, a co-founder. B: Colette Kress, the finance chief. C: an official sent by the US government. D: nobody, the board voted on everything. [let them shout] [click]\n\n" +
    "It's B, Colette Kress. She was the backup route that kept NVIDIA running. And if you said A, good memory: Malachowsky co-founded NVIDIA with Huang back in 1993, but he wasn't the one chosen.\n\n" +
    "Nicholas started us off with a question. Time to ask it again.");
}

// ================================================================ CLOSING · ALL THREE (NICHOLAS LEADS)
startPart("Closing · all three", NIC, "The big vote again, one takeaway each, and the phone quiz.");

// 24 · Big vote
{
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "The big vote · same question as the start" });
  s.addText(VOTE_Q, T({ x: M, y: 1.0, w: 11.6, h: 1.6, fontFace: F.black, fontSize: 36, color: C.ink, valign: "top", objectName: nm("static") }));
  // the strongest case for each side, so the vote is informed, not a gut feeling
  [
    ["✓ Agree", "window side of the room", C.green, ["NVIDIA's chips are treated like weapons: who runs it is national security.", "The alleged China link was a security question, not just gossip."]],
    ["✗ Disagree", "door side of the room", C.red, ["It's a private company: its board and shareholders should decide.", "If governments can pick bosses, they can pressure any company."]],
  ].forEach(([lead, where, col, pts], i) => {
    const x = M + i * 6.0, w = 5.65, b = nb();
    s.addShape(pres.shapes.LINE, { x, y: 3.0, w: 0, h: 2.75, line: { color: col, width: 3 }, objectName: nm("anim", b) });
    s.addText([{ text: lead + "  ", options: { fontFace: F.black, fontSize: 30, color: col } }, { text: where, options: { fontFace: F.body, fontSize: 18, color: C.dim } }], T({ x: x + 0.3, y: 2.95, w: w - 0.3, h: 0.6, objectName: nm("anim", b) }));
    s.addText(pts.map((p) => ({ text: p, options: { bullet: { indent: 18 }, paraSpaceAfter: 8 } })), T({ x: x + 0.3, y: 3.7, w: w - 0.3, h: 2.0, fontFace: F.body, fontSize: 18, color: C.text, valign: "top", objectName: nm("anim", b) }));
  });
  line(s, "Did anyone change their mind since the start? Why?", { y: 6.15, fontSize: 22, color: C.dim });
  say(s, NIC, "2 min", "The big vote",
    "Same statement as the start: [read it] \"A government should be allowed to help choose who runs a company like NVIDIA.\"\n\n" +
    "This time, you move. Agree: window side of the room. Disagree: door side. Before you go, here's the best case for each side.\n\n" +
    "[point left] Agree: NVIDIA's chips are treated like weapons, so who runs it is national security. And the alleged China link was a security question, not just gossip.\n\n" +
    "[point right] Disagree: it's a private company, so its board and shareholders should decide. And if governments can pick bosses, they can pressure any company.\n\n" +
    "OK, go. [wait] At the start, about [first count] of you agreed. Now it's [count]. Did anyone change their mind? Why? [one opinion from each side]");
}

// 25 · Takeaways
{
  const s = slide("Act 4 · The crisis", "BLEED");
  facts(s, media("takeaways.gif"), "Animation: the fly lands on three pictures: the GPU race, the fly brain versus the board, and the stock crash",
    "The story isn't over. This week Huang answers Congress's questions about the alleged China links and the board's U-turn: closed-door House interviews on Dec 1–2, a public Senate hearing on Dec 3. The board's own investigation is still running.");
  say(s, "All three", "1.5 min", "Three things to take home",
    "NICHOLAS: Three things to take home, one from each of us. One, the bet. AI runs on NVIDIA because GPUs do thousands of sums at once, and one man bet the company on that sixteen years before ChatGPT.\n\n" +
    "ALEKSANDR: Two, the brain. Brains and boards both decide by weighing signals. Add one signal, like hunger or a phone call from the government, and the decision can flip.\n\n" +
    "EDWARD: Three, the power. A company worth trillions can hinge on one person, and on governments. And the story isn't over: this week Huang is answering questions from Congress, closed-door on December 1st and 2nd, and in a public Senate hearing on December 3rd.\n\n" +
    "[Check the news the day before and update if anything changed.]");
}

// 26 · Quiz 3 — phones & iPads
{
  const s = slide("Act 4 · The crisis", "DARK", { act: "Quiz 3 of 3" });
  s.addText("Phones and iPads out", T({ x: M, y: 1.1, w: 7.6, h: 1.8, fontFace: F.black, fontSize: 56, color: "FFFFFF", valign: "top", objectName: nm("static") }));
  line(s, "10 questions, 20 seconds each. Faster answers score more. Everything in it came up today.", { y: 3.05, w: 7.4, h: 0.9, fontSize: 22 });
  s.addText(ONLINE.replace("https://", "") + "quiz/", T({ x: M, y: 4.2, w: 7.6, h: 0.5, fontFace: F.title, fontSize: 18, color: C.lime, objectName: nm("static") }));
  button(s, "Start the quiz on screen", LINK + "quiz/stage.html", { y: 5.0, w: 4.4 });
  s.addText(`Thank you! Questions?   ${NIC} · ${ALEK} · ${ED}`, T({ x: M, y: 6.3, w: 11, h: 0.4, fontFace: F.title, fontSize: 16, color: C.nightDim, objectName: nm("static") }));
  quizSlide = s;
  say(s, NIC, "4 min", "Quiz 3 and thanks",
    "Last thing: phones and iPads out. Scan the QR code, or type the address underneath. Ten questions, twenty seconds each, and faster answers score more. Everything in it came up today.\n\n" +
    "[click \"Start the quiz on screen\"; press Space to step through the questions]\n\n" +
    "[after the final scores] Well done to [winner]. That's it from us. Thank you! Any questions? [all three answer]");
}

// 27–28 · Hidden presenter slides
pres.addSection({ title: "Presenter only" });
{
  const s = slide("Presenter only", "LIGHT", { act: "For the presenter (hidden) · sources and credits" });
  hidden.add(slideNo);
  s.addText(
    "News & data: NVIDIA results Q3 FY2027 (Nov 17 2026) and FY2023–FY2026; NVIDIA releases on the CEO transition (Nov 12 2026), reinstatement (Nov 23 2026) and export-control compliance (Nov 30 2026); CNBC (Nov 12, 17, 23 2026); New York Times and Reuters as reported by CNBC; Fox News/Yahoo timeline (Nov 30 2026); Motley Fool (Nov 29–30 2026); CoinDesk (Nov 12 2026).\n\n" +
    "Science: FlyWire connectome, Nature (2024); Shiu et al., Nature (2024); Zheng et al., Cell (2018); von Reyn et al., Nature Neuroscience (2014); Krizhevsky, Sutskever & Hinton (2012).\n\n" +
    "Photos and data: Jensen Huang by Anders Eidesvik, CC BY 4.0; maps from Natural Earth (public domain).\n\n" +
    "$5 trillion as $100 bills: 50 billion bills × 0.109 mm ≈ 5,460 km; at $1 per second ≈ 158,000 years.\n\n" +
    "The lab is a simplified model inspired by real fly circuits, not the full connectome. Allegations are reported claims, not proven facts. A student project, not affiliated with NVIDIA.",
    T({ x: M, y: 1.1, w: W - 2 * M, h: 5.8, fontFace: F.body, fontSize: 14, color: C.text, valign: "top", objectName: nm("static") }));
}
{
  const s = slide("Presenter only", "LIGHT", { act: "For the presenter (hidden) · who says what, about 45 minutes" });
  hidden.add(slideNo);
  const rows = [
    ["1–7", NIC, "Title, quick vote, stock story, Act 1: journey, the bets, quiz 1", "9"],
    ["8–12", ALEK, "Act 2: CPU vs GPU race, guess the $5 trillion stack, the money, two risks", "6.5"],
    ["13–17", ALEK, "Act 3: why a fly, the fly brain, how a fly decides, the fly lab", "9.5"],
    ["18–23", ED, "Act 4: trading game, 15 days, flip the decision, four questions, quiz 2", "12.5"],
    ["24–26", "All three", "Big vote and phone quiz (Nicholas), one takeaway each", "7.5"],
  ];
  rows.forEach(([a, who, b2, c], i) => {
    const y = 1.2 + i * 0.85;
    s.addText(a, T({ x: M, y, w: 1.3, h: 0.7, fontFace: F.black, fontSize: 20, color: C.green, valign: "top", objectName: nm("static") }));
    s.addText(who, T({ x: M + 1.4, y, w: 1.9, h: 0.7, fontFace: F.title, fontSize: 20, color: C.ink, valign: "top", objectName: nm("static") }));
    s.addText(b2, T({ x: M + 3.4, y, w: 6.9, h: 0.7, fontFace: F.body, fontSize: 18, color: C.text, valign: "top", objectName: nm("static") }));
    s.addText(c + " min", T({ x: W - M - 1.6, y, w: 1.6, h: 0.6, fontFace: F.body, fontSize: 18, color: C.dim, align: "right", valign: "top", objectName: nm("static") }));
  });
  s.addText("Handovers: Nicholas → Aleksandr after quiz 1 · Aleksandr → Edward after the fly lab · Edward → Nicholas after quiz 2. Full scripts are in the speaker notes and in speaker-scripts.md.\nShort on time: lab experiments 1, 3 and 5 only; trading game rounds 1, 3 and 5 only (saves about 5 minutes). Open the lab, game, board page and quiz in browser tabs before starting.", T({ x: M, y: 5.6, w: W - 2 * M, h: 1.3, fontFace: F.body, fontSize: 15, color: C.red, valign: "top", objectName: nm("static") }));
}

// ================================================================ WRITE + POST-PROCESS
function effect(spid, delay, nodeType, ids, isText) {
  const [par, set, eff] = [ids(), ids(), ids()];
  const tgt = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
  return `<p:par><p:cTn id="${par}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold"${isText ? ' grpId="0"' : ""} nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>` +
    `<p:set><p:cBhvr><p:cTn id="${set}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>` +
    `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${eff}" dur="350"/>${tgt}</p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>`;
}
function timingXml(auto, clicks) {
  let id = 2; const ids = () => ++id;
  const groups = [];
  if (auto.length) {
    const outer = ids(), inner = ids();
    groups.push(`<p:par><p:cTn id="${outer}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst><p:par><p:cTn id="${inner}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>` +
      auto.map((a) => effect(a.spid, a.delay, "withEffect", ids, a.isText)).join("") + `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`);
  }
  for (const k of [...new Set(clicks.map((c) => c.beat))].sort((a, b) => a - b)) {
    const items = clicks.filter((c) => c.beat === k), outer = ids(), inner = ids();
    groups.push(`<p:par><p:cTn id="${outer}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${inner}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>` +
      items.map((c, i) => effect(c.spid, 0, i === 0 ? "clickEffect" : "withEffect", ids, c.isText)).join("") + `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`);
  }
  const bld = [...auto, ...clicks].filter((i) => i.isText).map((i) => `<p:bldP spid="${i.spid}" grpId="0" animBg="1"/>`).join("");
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${groups.join("")}</p:childTnLst></p:cTn>` +
    `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    `</p:childTnLst></p:cTn></p:par></p:tnLst>${bld ? `<p:bldLst>${bld}</p:bldLst>` : ""}</p:timing>`;
}

(async () => {
  const qr = await QRCode.toDataURL(ONLINE + "quiz/", { margin: 1, width: 600, color: { dark: "#121212", light: "#FFFFFF" } });
  quizSlide.addImage({ data: qr, x: 8.7, y: 1.2, w: 4.0, h: 4.0, altText: "QR code to the quiz", objectName: "static-qr" });

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);

  const zip = await JSZip.loadAsync(fs.readFileSync(OUT));
  const files = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  let animated = 0, clicky = 0;
  for (const f of files) {
    const no = +f.match(/slide(\d+)\.xml/)[1];
    let xml = await zip.file(f).async("string");
    if (hidden.has(no)) xml = xml.replace("<p:sld ", '<p:sld show="0" ');
    if (!xml.includes("<p:transition")) xml = xml.replace("</p:clrMapOvr>", '</p:clrMapOvr><p:transition spd="med"><p:fade/></p:transition>');
    const auto = [], clicks = [];
    const re = /<p:(sp|pic|graphicFrame|cxnSp)>[\s\S]*?<p:cNvPr id="(\d+)" name="(anim|click)-(\d+)-[^"]*"/g;
    let m;
    while ((m = re.exec(xml))) (m[3] === "anim" ? auto : clicks).push({ spid: m[2], beat: +m[4], isText: m[1] === "sp" });
    if ((auto.length || clicks.length) && !xml.includes("<p:timing")) {
      const beatsSeen = [...new Set(auto.map((i) => i.beat))].sort((a, b) => a - b);
      auto.forEach((i) => (i.delay = 80 + beatsSeen.indexOf(i.beat) * 160));
      xml = xml.replace("</p:transition>", "</p:transition>" + timingXml(auto, clicks));
      animated++; if (clicks.length) clicky++;
    }
    zip.file(f, xml);
  }
  fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log(`wrote ${OUT} · ${files.length} slides (${hidden.size} hidden) · ${animated} animated · ${clicky} with click reveals`);
  writeScripts();
})();

// the same scripts as the speaker notes, as one document the three speakers can print or rehearse from
function writeScripts() {
  const mins = (t) => parseFloat(t) / (/sec/.test(t) ? 60 : 1);
  const md = ["# Speaker scripts: NVIDIA, Jensen Huang and a fruit fly", "",
    "_Generated by `build-deck.js` from the slide notes. To change a script, edit it there and rebuild. [Square brackets] are stage directions._", "",
    "| Part | Speaker | Slides | Time |", "|---|---|---|---|",
    ...PARTS.map((p) => `| ${p.title} | ${p.lead}${p.slides.some((x) => x.who !== p.lead) ? " + all" : ""} | ${p.slides[0].no}–${p.slides[p.slides.length - 1].no} | ≈${Math.round(p.slides.reduce((a, x) => a + mins(x.time), 0))} min |`), ""];
  for (const p of PARTS) {
    md.push("---", "", `## ${p.title} · ${p.lead}`, "", p.summary, "");
    for (const x of p.slides) {
      md.push(`### Slide ${x.no} · ${x.label}`, "", `**${x.who}** · about ${x.time}`, "");
      md.push(x.text.replace(/\[([^\]]+)\]/g, "_[$1]_").replace(/^(NICHOLAS|ALEKSANDR|EDWARD):/gm, "**$1:**"), "");
    }
  }
  fs.writeFileSync(path.join(__dirname, "speaker-scripts.md"), md.join("\n"));
  writeSpeakerFiles(mins);
}

// one PDF per speaker to send to each of them, printed by Chrome/Edge from a temporary HTML page
function writeSpeakerFiles(mins) {
  const all = PARTS.flatMap((p) => p.slides);
  const dir = path.join(__dirname, "scripts");
  fs.mkdirSync(dir, { recursive: true });
  const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const fmt = (t) => esc(t).replace(/"([^"]+)"/g, "“$1”").replace(/\[([^\]]+)\]/g, '<span class="cue">[$1]</span>');
  const mine = (x, who) => x.who === who || x.who === "All three";
  const ownerOf = (x) => (x.who === "All three" ? null : x.who);
  for (const who of [NIC, ALEK, ED]) {
    const slides = all.filter((x) => mine(x, who));
    const total = Math.round(slides.reduce((a, x) => a + (x.who === who ? mins(x.time) : mins(x.time) / 3), 0));
    // handovers: where your run of slides starts and ends
    const cues = [];
    slides.forEach((x) => {
      const i = all.indexOf(x), prev = all[i - 1], next = all[i + 1];
      if (x.who !== who) return;
      if (prev && !mine(prev, who)) cues.push(`You take over at slide ${x.no} (${x.label}) after ${ownerOf(prev) || "everyone"} finishes slide ${prev.no} (${prev.label}).`);
      if (!prev) cues.push(`You open the talk at slide 1.`);
      if (next && !mine(next, who)) cues.push(`After slide ${x.no} (${x.label}) you hand over to ${ownerOf(next)}.`);
    });
    const shared = slides.filter((x) => x.who === "All three");
    if (shared.length) cues.push(`Slide ${shared.map((x) => x.no).join(", ")} (${shared.map((x) => x.label).join(", ")}) is shared: your lines are highlighted.`);
    const body = slides.map((x) => {
      let text;
      if (x.who === "All three") {
        text = x.text.split("\n\n").map((para) => {
          const m = para.match(/^(NICHOLAS|ALEKSANDR|EDWARD): ([\s\S]*)$/);
          if (!m) return `<p class="other">${fmt(para)}</p>`;
          const yours = m[1] === who.toUpperCase();
          return `<p class="${yours ? "yours" : "other"}"><b>${m[1][0] + m[1].slice(1).toLowerCase()}:</b> ${fmt(m[2])}</p>`;
        }).join("");
      } else text = x.text.split("\n\n").map((para) => `<p>${fmt(para).replace(/\n/g, "<br>")}</p>`).join("");
      return `<section><h2><span class="no">Slide ${x.no}</span> ${esc(x.label)} <span class="time">about ${x.time}</span></h2>${text}</section>`;
    }).join("");
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Script: ${who}</title><style>
@page{size:A4;margin:16mm 18mm}body{font:12pt/1.55 "Segoe UI",system-ui,sans-serif;color:#1d1f22;max-width:44em;margin:2em auto;padding:0 1em}
h1{font-size:22pt;margin:0}.sub{color:#5f6368;margin:.2em 0 1.2em}ul.cues{background:#f1f5ea;border-left:4px solid #3F8F00;padding:.7em 1em .7em 2em;margin:0 0 1.5em}
section{break-inside:avoid-page;border-top:1px solid #ddd;padding-top:.6em;margin-top:1.1em}h2{font-size:13pt;margin:0 0 .4em}.no{color:#3F8F00}.time{font-weight:400;color:#888;font-size:10pt;margin-left:.4em}
p{margin:.45em 0}.cue{color:#8a6d00;font-style:italic;font-size:10.5pt}.other{color:#888}.yours{background:#fff6cc;padding:.2em .4em}
</style></head><body><h1>Your script: ${who}</h1><p class="sub">NVIDIA, Jensen Huang and a fruit fly · slides ${slides.map((x) => x.no).join(", ")} · about ${total} minutes of the talk. Text in <span class="cue">[brackets]</span> is what to do, not what to say.</p>
<ul class="cues">${cues.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>${body}</body></html>`;
    const base = path.join(dir, `Script - ${who}`);
    const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));
    if (!chrome) { fs.writeFileSync(base + ".html", html); continue; } // no browser to print with: keep the page instead
    if (process.env.DECK_OUT) continue; // test builds don't touch the PDFs
    const tmp = path.join(require("os").tmpdir(), `nvidia-script-${who}.html`);
    fs.writeFileSync(tmp, html);
    require("child_process").spawnSync(chrome, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${base}.pdf`, "file:///" + tmp.replace(/\\/g, "/")], { timeout: 60000 });
    fs.unlinkSync(tmp);
  }
}
