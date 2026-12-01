// Builds presentation/NVIDIA_Presentation.pptx   —   run from the repo root:  node presentation/build-deck.js
//
// v5 style (approved on the journey + $5 trillion prototypes):
//  * One hero per slide — a picture or animation — and one plain line of text. No cards, no highlighter.
//  * Dark slides carry the animations (they are drawn on #121212); light slides carry words.
//  * Text-heavy slides reveal one point per click, so the class reads with the speaker, not ahead of them.
//  * Four acts, each opened by an animated divider with the fly mascot.
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");
const QRCode = require("qrcode");
const { applyTheme } = require("./apply_theme.js");

const MEDIA = path.join(__dirname, "media");
const ONLINE = "https://alexanderkova033.github.io/NVidia-presentation/website/";
const LOCAL = "../website/"; // relative to the .pptx: deck buttons work offline from the repo folder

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
const facts = (s, file, alt, text) => strip(s, file, alt, text, { band: 1.3, size: 19 });
function launch(s, file, alt, text, label, url) { // screenshot of a live activity + its own caption strip + button
  const ih = H - 1.0, iw = ih * 16 / 9;
  s.addImage({ path: file, x: (W - iw) / 2, y: 0, w: iw, h: ih, altText: alt, objectName: nm("static") });
  s.addText(text, T({ x: M, y: H - 0.88, w: 8.6, h: 0.75, fontFace: F.title, fontSize: 22, color: "FFFFFF", valign: "middle", objectName: nm("static") }));
  button(s, label, url, { x: W - M - 3.2, y: H - 0.82, w: 3.2, h: 0.62, dark: true });
}
function divider(section, n, name, question, gif, color) {
  const s = slide(section, "BLEED");
  full(s, media(gif), `Act ${n} opener: a fruit fly lands`);
  s.addText(`Act ${n}`, T({ x: 0, y: 3.0, w: W, h: 0.5, fontFace: F.title, fontSize: 22, color, align: "center", objectName: nm("static") }));
  s.addText(name, T({ x: 0, y: 3.5, w: W, h: 1.0, fontFace: F.black, fontSize: 54, color: "FFFFFF", align: "center", objectName: nm("static") }));
  s.addText(question, T({ x: 0, y: 4.55, w: W, h: 0.6, fontFace: F.light, fontSize: 28, color: "B9BCC2", align: "center", objectName: nm("static") }));
  return s;
}

// ================================================================ OPENING
pres.addSection({ title: "Opening" });

// 1 · Title
{
  const s = slide("Opening", "DARK");
  if (fs.existsSync(media("titleBg.gif"))) full(s, media("titleBg.gif"), "Background animation: a fruit-fly brain pulsing, with a faint share-price line");
  else hero(s, photo("flybrain-panel.jpg"), { x: W - 5.85, y: 0, w: 5.85, h: H }, { alt: "A fruit-fly brain: thousands of neurons" });
  s.addText("Class presentation · December 2026", T({ x: M, y: 1.4, w: 6.5, h: 0.4, fontFace: F.title, fontSize: 16, color: C.yellow, objectName: nm("static") }));
  s.addText("NVIDIA, Jensen Huang and a fruit fly", T({ x: M, y: 1.9, w: 6.0, h: 2.6, fontFace: F.black, fontSize: 48, color: "FFFFFF", valign: "top", objectName: nm("static") }));
  s.addText("How the world's most valuable chip company lost its boss, got him back, and what a fly's brain has to do with it.", T({ x: M, y: 4.7, w: 6.4, h: 1.3, fontFace: F.light, fontSize: 22, color: "C9CCD1", valign: "top", objectName: nm("static") }));
  s.addText("That's a real fly brain on the right: 139,255 neurons.", T({ x: W - 5.6, y: H - 0.55, w: 5.3, h: 0.35, fontFace: F.body, fontSize: 13, color: C.lime, objectName: nm("static") }));
  s.addNotes("Hook: 'NVIDIA makes the chips almost all AI runs on. In November its CEO resigned, and 11 days later he was back. By the end you'll know why, and why that picture of a fruit-fly brain helps explain it.' (≈30 s)");
}

// 2 · Quick vote
const VOTE_Q = "A government should be allowed to help choose who runs a company like NVIDIA.";
{
  const s = slide("Opening", "LIGHT");
  if (fs.existsSync(media("voteBg.gif"))) full(s, media("voteBg.gif"), "Background animation: a marker drifting between a government dome and a computer chip");
  s.addText("Quick vote before we start", T({ x: M, y: 0.45, w: 7, h: 0.35, fontFace: F.title, fontSize: 16, color: C.green, objectName: nm("static") }));
  s.addText("Hands up if you agree:", T({ x: M, y: 1.2, w: 10, h: 0.6, fontFace: F.light, fontSize: 28, color: C.dim, objectName: nm("static") }));
  s.addText(VOTE_Q, T({ x: M, y: 1.9, w: 11.2, h: 2.6, fontFace: F.black, fontSize: 44, color: C.ink, valign: "top", objectName: nm("anim", nb()) }));
  line(s, "This really happened at NVIDIA last month. By the end you'll know how. We'll count now and ask again at the very end.", { y: 4.7, h: 1.0, fontSize: 22 });
  s.addNotes("Read the statement. Hands up if you agree; count roughly and write the number on the board. Gut feeling, no right answer. We'll repeat this exact vote at the end. (≈1 min)");
}

// 3 · Cold open
{
  const s = slide("Opening", "BLEED");
  facts(s, media("stockStory.gif"), "Animation: NVIDIA's share price rises to a record, crashes, then spikes (stylised)", "NVIDIA's share price, Oct 2025 to Nov 2026 (stylised). The first company ever worth $5 trillion, then a crash when its CEO resigned, and a 31% jump when he came back.");
  s.addNotes("Say nothing for a few seconds while the line draws. Then: 'This is NVIDIA's share price over one year. First company ever worth five trillion dollars. Then November: the CEO resigns, the stock crashes. He comes back and it jumps 31% in a day.' (≈1 min)");
}

// ================================================================ ACT 1
pres.addSection({ title: "Act 1 · The man" });
divider("Act 1 · The man", 1, "The man in the leather jacket", "Who is Jensen Huang?", "actDivider-I.gif", C.yellow).addNotes("Act 1: who he is, and why one person matters so much to a company worth trillions.");

// 5 · Journey (approved)
{
  const s = slide("Act 1 · The man", "BLEED");
  const g = facts(s, media("journey.gif"), "Animated map of Jensen Huang's route: Tainan, Kentucky, Oregon, San Jose", "Born in Taiwan in 1963, sent to a Kentucky boarding school at 9, a dishwasher at Denny's as a teen. He co-founded NVIDIA at 30 and ran it for 33 years.");
  const px = g.x0 + g.iw * 0.65;
  hero(s, photo("jensen-tall.jpg"), { x: px, y: 0, w: g.x0 + g.iw - px, h: g.ih }, { alt: "Jensen Huang, April 2026" });
  s.addText("Photo: A. Eidesvik, CC BY 4.0", T({ x: px + 0.12, y: g.ih - 0.32, w: 3.5, h: 0.25, fontFace: F.body, fontSize: 9, color: "FFFFFF", objectName: nm("static") }));
  s.addNotes("Born 1963 in Tainan, Taiwan. At about nine he was sent to the US and ended up at a strict boarding school in rural Kentucky. Washed dishes at Denny's as a teen. Engineering at Oregon State, then Stanford. In 1993, at 30, he co-founded NVIDIA, planned over meals at a Denny's in San Jose, and ran it for 33 years. (≈2 min)");
}

// 6 · The bets (click reveals)
if (fs.existsSync(media("bets.gif"))) {
  const s = slide("Act 1 · The man", "BLEED");
  facts(s, media("bets.gif"), "Animation: NVIDIA's pulse nearly flatlines in the 1990s, then grows with each bet: CUDA 2006, AlexNet 2012, ChatGPT 2022", "Why it matters: in 2006 he bet NVIDIA on GPUs that could do any maths. Sixteen years later, ChatGPT made them the most wanted chips on Earth.");
  s.addNotes("The company's pulse. In the 1990s its first chip flopped and Huang says it was '30 days from going out of business'. Then the bets: CUDA in 2006 (investors called it a waste), AlexNet in 2012 (a breakthrough AI trained on two NVIDIA gaming cards), ChatGPT in 2022. Sixteen years from the bet to the boom. He also runs NVIDIA very personally, about 60 people report to him: key-person risk. Remember it for Act 4. (≈2 min)");
} else {
  const s = slide("Act 1 · The man", "LIGHT", { act: "Act 1 · The man", source: "NVIDIA history; interviews with Jensen Huang; Krizhevsky et al. (2012)" });
  title(s, "His company nearly died. Then he bet it on GPUs, years before AI needed them.");
  beats(s, [
    ["1990s", "After its first chip flopped, NVIDIA was “30 days from going out of business”, he says.", C.red],
    ["2006", "CUDA lets GPUs do any maths, not just games. Investors called it a waste of money.", C.ink],
    ["2012", "A breakthrough AI is trained on two NVIDIA gaming cards. Modern AI starts here.", C.green],
    ["2022", "ChatGPT arrives, and almost all of the AI boom runs on NVIDIA chips.", C.green],
  ], { y0: 2.35, gap: 1.15 });
  s.addNotes("Click through the four beats. The near-bankruptcy is why he takes huge risks. CUDA in 2006 looked like a waste; AlexNet in 2012 proved it right; ChatGPT made NVIDIA the most important chip company on Earth. Also: he runs it very personally, around 60 people report straight to him. Investors call that key-person risk. Remember it for Act 4. (≈2 min)");
}

// 7 · Quiz 1 real or fake (click reveals)
const HEADLINES = [
  ["Board says it will NOT bring the CEO back, then reinstates him 6 days later", true],
  ["NVIDIA to name its next AI chip after Taylor Swift", false],
  ["NVIDIA stock jumps 31% in a single day, its best day since 2003", true],
  ["Scientists run an entire fruit-fly brain inside a computer", true],
  ["NVIDIA buys TikTok to train its AI on dance videos", false],
  ["NVIDIA took in more than $1 billion a day last quarter", true],
];
{
  const s = slide("Act 1 · The man", "LIGHT", { act: "Quiz 1 of 3" });
  title(s, "Real or fake? Hands up for real, hands down for fake.");
  HEADLINES.forEach(([t, real], i) => {
    const col = i % 2, row = Math.floor(i / 2), x = M + col * 6.05, y = 2.15 + row * 1.6, b = nb();
    s.addText(String(i + 1), T({ x, y, w: 0.6, h: 0.6, fontFace: F.black, fontSize: 30, color: C.gold, objectName: nm("anim", b) }));
    s.addText(t, T({ x: x + 0.65, y: y + 0.05, w: 4.1, h: 1.3, fontFace: F.title, fontSize: 19, color: C.ink, valign: "top", objectName: nm("anim", b) }));
    s.addText(real ? "✓ REAL" : "✗ FAKE", T({ x: x + 4.85, y: y + 0.05, w: 1.0, h: 0.42, fontFace: F.title, fontSize: 13, color: "FFFFFF", fill: { color: real ? C.green : C.red }, align: "center", valign: "middle", objectName: nm("click", i + 1) }));
  });
  s.addNotes("Read each headline, hands up or down, then click to reveal (6 clicks). All the real ones come up later in the talk. (≈2 min)");
}

// ================================================================ ACT 2
pres.addSection({ title: "Act 2 · The machine" });
divider("Act 2 · The machine", 2, "The machine", "How did NVIDIA get so big?", "actDivider-II.gif", C.lime).addNotes("Act 2: why AI runs on NVIDIA chips, and how much money that makes.");

// 9 · CPU vs GPU
{
  const s = slide("Act 2 · The machine", "BLEED");
  strip(s, media("cpuGpu.gif"), "Animation: a CPU and a GPU each work through 10,000 jobs", "AI is trillions of easy sums. A GPU does thousands at once: NVIDIA sells the shovels of the AI gold rush.");
  s.addNotes("A CPU is one genius doing tasks one by one; a GPU is 10,000 kids each doing one easy sum at the same time. Watch: same 10,000 jobs, the GPU finishes while the CPU has barely started. That's why every AI company buys NVIDIA chips. (≈1.5 min)");
}

// 10 · $5 trillion (approved)
{
  const s = slide("Act 2 · The machine", "BLEED");
  facts(s, media("trillionScale.gif"), "Animation: a stack of $100 bills worth $5 trillion rising past the space station", "On Oct 29, 2025 NVIDIA became the first company ever worth $5 trillion: more than the whole yearly economy of Germany or Japan.");
  s.addNotes("October 29, 2025: NVIDIA became the first company ever worth five trillion dollars. As a stack of $100 bills that's about 5,460 km, 13 times higher than the space station. Counting it at a dollar a second would take about 158,000 years. (≈1 min)");
}

// 11 · The money (chart hero)
if (fs.existsSync(media("money.gif"))) {
  const s = slide("Act 2 · The machine", "BLEED");
  facts(s, media("money.gif"), "Animation: a counter of more than $1 billion a day beside yearly revenue stacks growing from $27B to $215.9B", "More than $1 billion every day of the quarter, and yearly sales up 8 times in three years. Almost all of it comes from data centres: warehouses full of AI computers.");
  s.addNotes("Last quarter: $115.8 billion, up 103%, more than a billion dollars every day. Yearly revenue grew from $27 billion in fiscal 2023 to almost $216 billion in fiscal 2026, eight times in three years. (≈1 min)");
} else {
  const s = slide("Act 2 · The machine", "LIGHT", { act: "Act 2 · The machine", source: "NVIDIA annual results FY2023–FY2026; Q3 FY2027 results (Nov 17 2026)" });
  title(s, "Last quarter NVIDIA took in $115.8 billion. That's more than a billion dollars a day.");
  s.addChart(pres.charts.BAR, [{ name: "Revenue", labels: ["2023", "2024", "2025", "2026"], values: [27.0, 60.9, 130.5, 215.9] }], {
    x: M - 0.1, y: 2.05, w: 8.2, h: 4.7, barDir: "col", barGapWidthPct: 45,
    chartColors: ["C9C5BD", "C9C5BD", "8CC152", C.green], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '"$"0"B"',
    dataLabelColor: C.ink, dataLabelFontSize: 18, dataLabelFontFace: "+mn-lt", dataLabelFontBold: true,
    catAxisLabelColor: C.dim, catAxisLabelFontSize: 16, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, catAxisLineShow: false, showLegend: false,
    objectName: nm("anim", nb()),
  });
  s.addText([{ text: "8×\n", options: { fontFace: F.black, fontSize: 72, color: C.green } }, { text: "yearly revenue in three years", options: { fontFace: F.body, fontSize: 22, color: C.text } }], T({ x: 9.2, y: 2.5, w: 3.4, h: 2.2, valign: "top", objectName: nm("anim", nb()) }));
  s.addText("Yearly revenue in $ billions, by fiscal year (ends in January).", T({ x: 9.2, y: 5.2, w: 3.4, h: 1.0, fontFace: F.body, fontSize: 14, color: C.dim, valign: "top", objectName: nm("anim", beat) }));
  s.addNotes("Fiscal 2023: 27 billion. Fiscal 2026: almost 216 billion, eight times more in three years. Last quarter alone: 115.8 billion, up 103%. (≈1 min)");
}

// 12 · Risks (click reveals)
if (fs.existsSync(media("risks.gif"))) {
  const s = slide("Act 2 · The machine", "BLEED");
  facts(s, media("risks.gif"), "Animation: two risks, money going in a loop between NVIDIA and its customers, and China behind a 25% toll gate", "Why is that risky? If NVIDIA hands you money to buy NVIDIA chips, are those sales real? And China, the second-biggest economy, is now almost closed to its best chips.");
  s.addNotes("Risk 1, circular money: NVIDIA invests in its own customers ($100B plan with OpenAI, later reported stalled; $5B in Intel; $20B Groq deal), and they buy NVIDIA chips. Critics ask how real the demand is. Risk 2, China: the US treats top AI chips like weapons; H200 sales were allowed in Dec 2025 with a 25% cut for the US government, China pushed back, and NVIDIA now expects $0 from Chinese data centres. Keep China in mind for Act 4. (≈1.5 min)");
} else {
  const s = slide("Act 2 · The machine", "LIGHT", { act: "Act 2 · The machine", source: "Company announcements Sept–Dec 2025; US export rules; NVIDIA outlook Nov 2026" });
  title(s, "Two things could knock it over: money that goes in circles, and China.");
  beats(s, [
    ["Circles", "NVIDIA invests in its own customers ($100B plan with OpenAI, $5B in Intel, $20B for Groq), and they buy NVIDIA chips.", C.gold],
    ["China", "Washington treats top AI chips like weapons. Sales to China were allowed in Dec 2025 with a 25% cut for the US government. NVIDIA now expects $0 from Chinese data centres.", C.red],
    ["New chip", "Vera Rubin: 72 GPUs in one rack working as one giant chip, named after the astronomer who found evidence of dark matter.", C.green],
  ], { y0: 2.4, gap: 1.45, textSize: 21 });
  s.addNotes("Click through. Circular money: critics ask how real the demand is if NVIDIA funds its own buyers. China: the US limits chip sales; China pushes back. Keep China in mind, it returns in Act 4. And the new chip, Vera Rubin, is shipping. (≈1.5 min)");
}

// ================================================================ ACT 3
pres.addSection({ title: "Act 3 · The brain" });
divider("Act 3 · The brain", 3, "The brain", "How does anything make a decision?", "actDivider-IV.gif", C.sky).addNotes("Act 3: AI chips imitate brains. So let's look at a real one.");

// 14 · Fly zoom
{
  const s = slide("Act 3 · The brain", "BLEED", { source: "FlyWire Consortium, Nature (Oct 2024)" });
  facts(s, media("flyZoom.gif"), "Animation: zooming from a fruit fly into its brain and one firing neuron", "In 2024 scientists mapped all 139,255 neurons of a fruit fly and their ~50 million connections. AI traced them through 21 million microscope images.");
  s.addNotes("In 2024 scientists finished a map of every neuron in a fruit-fly brain: 139,255 neurons and about 50 million connections. They needed AI to trace them through 21 million microscope images, the same kind of AI NVIDIA's chips run. And the brain does all this on almost no energy: yours runs on about 20 watts, one AI server rack needs over 100,000. (≈1.5 min)");
}

// 14b · Why a fly? (bridge between the fly and NVIDIA)
{
  const s = slide("Act 3 · The brain", "BLEED"); // act label and source are baked into the animation
  const g = media("whyfly.gif");
  full(s, g, "Why a fly: AI copies brains and runs on NVIDIA GPUs; brains are maths; cutting one key wire leaves a slower backup, like NVIDIA after Huang left");
  s.addNotes("Why a fly in a talk about NVIDIA? Three links. One: AI 'neural networks' are loosely modelled on neurons like these, and they run on NVIDIA GPUs, the bet Huang made in 2006. Two: turning 21 million microscope images into a map of 139,255 neurons took AI, the kind of maths GPUs do. Three: the fly has one express wire for escape, the Giant Fiber; cut it and a slower backup takes over. NVIDIA lost its express wire on Nov 12 when Huang left, and the interim CEO kept it running as the backup. And a brain does all this on 20 watts; one AI rack needs over 100,000. (≈1.5 min)");
}

// 15 · Fly decides
{
  const s = slide("Act 3 · The brain", "BLEED");
  strip(s, media("flyDecides.gif"), "Animation: a fly feeding on sugar escapes when a shadow looms", "Sugar says eat. A shadow says run. Running wins, in milliseconds.");
  s.addNotes("A brain decides by weighing signals: some push, some brake, and the strongest action wins. Danger beats dinner, through the fastest wire in the fly, the Giant Fiber. And body state changes the weights: a starving fly will eat bitter food it would normally refuse. Remember that one. (≈1 min)");
}

// 16 · The lab
{
  // launch slide: the real activity full-screen, one line, one button (same pattern as slides 19 and 20)
  const s = slide("Act 3 · The brain", "BLEED");
  launch(s, media("lab-screenshot.png"), "The fly-brain lab: the class votes, runs the fly, and sees inside its brain", "Your turn: 5 experiments. Watch number 5: cutting the fly's express wire is NVIDIA's crisis in miniature.", "Open the fly lab", LOCAL + "fly-brain-lab/index.html");
  s.addNotes("Click the button: the lab opens from the project folder, no internet needed. Experiments 1–5; spend extra time on 3, the starving fly. It explains Act 4. (≈5 min)");
}

// ================================================================ ACT 4
pres.addSection({ title: "Act 4 · The crisis" });
divider("Act 4 · The crisis", 4, "Then, November 2026", "What happened, and was it right?", "actDivider-III.gif", "FF6B5E").addNotes("Pause. 'And then came November.'");

// 19 · Trade the crisis
{
  const s = slide("Act 4 · The crisis", "BLEED");
  launch(s, media("trade-screenshot.png"), "Trade the crisis: four teams bet on how the stock reacted to real headlines", "Game: 4 teams, 6 real headlines. Buy, sell or hold?", "Start the game", LOCAL + "trade-the-crisis/index.html");
  s.addNotes("Four teams by rows. It's Nov 11 and a share costs about $174. For each headline: buy, sell or hold, and how many shares (1 to 3). After the game, remind them of the stock line from the start of the talk: it's the answer key. (≈4 min)");
}

// 18 · 15 days (click reveals)
if (fs.existsSync(media("crisis15.gif"))) {
  const s = slide("Act 4 · The crisis", "BLEED");
  facts(s, media("crisis15.gif"), "Animation: a calendar of Nov 8–23 2026 with NVIDIA's share price, newswire headlines and an empty chair for the 11 days without a CEO", "The board (the group that hires and fires a CEO) let him go, then brought him back. Fly lesson 1, the person: NVIDIA lost its 'express wire' and ran on a backup. The allegations are unproven.");
  s.addNotes("Callback to lab experiment 5: NVIDIA lost its express wire (Huang) and kept running on a slower backup (interim CEO Colette Kress), just like the fly. The calendar ticks from Nov 8 to Nov 23. Nov 8: Huang apologises publicly; reports allege a link to a Chinese intelligence asset, not proven. Nov 12: he resigns, the stock falls 14% during the day. Nov 17: the board says no return. Nov 20: the low, $125.53. Nov 23: reinstated after 'input from senior levels of the US government', +31% in one day. The line between the labelled points is illustrative. No speculation about anyone's private life. (≈2 min)");
} else {
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "Act 4 · The crisis", source: "NVIDIA releases Nov 12 & 23 2026; New York Times, CNBC, Reuters reporting" });
  title(s, "In 15 days NVIDIA lost its CEO and took him back.");
  // calendar strip: Nov 8 → Nov 23, key days light up one click at a time
  const days = 16, gap = 0.06, tw = (W - 2 * M - gap * (days - 1)) / days, ty = 2.25, th = 0.95;
  const key = {
    8: [1, C.ink, "Nov 8", "Huang apologises publicly for being unfaithful. Reports say a person involved may be a Chinese intelligence asset. Alleged, not proven."],
    12: [2, C.red, "Nov 12", "Huang resigns. The finance chief, Colette Kress, takes over."],
    17: [3, C.red, "Nov 17", "The board: we do not intend to bring him back."],
    23: [4, C.green, "Nov 23", "The board reverses, after “input from senior levels of the United States government.”"],
  };
  for (let i = 0; i < days; i++) {
    const d = 8 + i, x = M + i * (tw + gap);
    s.addShape(pres.shapes.RECTANGLE, { x, y: ty, w: tw, h: th, fill: { color: "ECEAE5" }, line: { type: "none" }, objectName: nm("static") });
    s.addText(String(d), T({ x, y: ty + 0.1, w: tw, h: 0.4, fontFace: F.title, fontSize: 16, color: "A8A49C", align: "center", objectName: nm("static") }));
    s.addText(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][(d - 8) % 7] /* Nov 8 2026 was a Sunday */, T({ x, y: ty + 0.55, w: tw, h: 0.3, fontFace: F.body, fontSize: 10, color: "B8B4AC", align: "center", objectName: nm("static") }));
    if (key[d]) {
      const [k, col] = key[d];
      s.addShape(pres.shapes.RECTANGLE, { x, y: ty, w: tw, h: th, fill: { color: col }, line: { type: "none" }, objectName: nm("click", k) });
      s.addText(String(d), T({ x, y: ty + 0.1, w: tw, h: 0.45, fontFace: F.black, fontSize: 20, color: "FFFFFF", align: "center", objectName: nm("click", k) }));
    }
  }
  // the 11 days without a CEO (Nov 12 → Nov 23)
  const x12 = M + 4 * (tw + gap), x23 = M + 15 * (tw + gap);
  s.addShape(pres.shapes.RECTANGLE, { x: x12, y: ty + th + 0.12, w: x23 - x12, h: 0.1, fill: { color: C.red }, line: { type: "none" }, objectName: nm("click", 2) });
  s.addText("11 days without Huang as CEO", T({ x: x12, y: ty + th + 0.27, w: 4.5, h: 0.35, fontFace: F.title, fontSize: 15, color: C.red, objectName: nm("click", 2) }));
  // event text under the strip, in four columns
  [8, 12, 17, 23].forEach((d, i) => {
    const [k, col, lead, txt] = key[d], x = M + i * 2.98;
    s.addText(lead, T({ x, y: 4.1, w: 2.8, h: 0.5, fontFace: F.black, fontSize: 24, color: col, objectName: nm("click", k) }));
    s.addText(txt, T({ x, y: 4.65, w: 2.8, h: 2.0, fontFace: F.body, fontSize: 17, color: C.text, valign: "top", objectName: nm("click", k) }));
  });
  s.addNotes("Click through. Stick to the facts: the intelligence claim is an allegation and an investigation is ongoing. No speculation about anyone's private life. (≈2 min)");
}

// 20 · Flip the decision (circuit version, approved)
{
  const s = slide("Act 4 · The crisis", "BLEED");
  launch(s, media("boardBrain.gif"), "Animation: the board's decision flips when one extra signal is added, like the starving fly", "Fly lesson 2, the decision: one new signal changed the board's choice, as hunger changes the fly's. You try.", "Flip it yourself", LOCAL + "board-brain/nov12.html");
  s.addNotes("Experiment 3 again. The starving fly ate bitter food because hunger turned the 'yuck' down. At first the scandal won: he resigned, and on Nov 17 the board said he would not return. Then a new signal arrived, pressure from senior government officials, and the same board made the opposite decision. Click 'Flip it yourself' and let the class switch government pressure on and off. (≈2 min)");
}

// 21 · Ethics (click reveals)
if (fs.existsSync(media("questions.gif"))) {
  const s = slide("Act 4 · The crisis", "BLEED");
  facts(s, media("questions.gif"), "Animation: four open questions appear one by one, with a keyhole, stacked boxes, a bending ruler and broken chain links", "Each question has a strong case on both sides. Pick one and argue it with your neighbour for 30 seconds.");
  s.addNotes("Ask, don't answer; let each card sit while you talk. Private or everyone's business: an affair is private, but the boss of a strategic company allegedly close to a foreign intelligence asset? Power at work: Reuters reported a relationship with an employee; why do companies restrict boss–staff relationships? Do rules bend for giants: the US took a 25% cut of chip sales to China and a linked company, Megaspeed, was blacklisted. Can the board be trusted: Nov 17 'no intention to reinstate', Nov 23 reinstated; investors have sued. Present both sides; allegations are not proven. (≈3 min)");
} else {
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "Was it right?", source: "NYT, Reuters, CNBC reporting; US Commerce/DOJ statement (Nov 17 2026)" });
  title(s, "Four questions nobody has answered yet.");
  beats(s, [
    ["Private?", "An affair is private. But if the boss of a strategic company is allegedly close to a foreign spy, is it national security?", C.red],
    ["Power", "Reuters reported a relationship with an NVIDIA employee. Why do companies restrict boss–staff relationships?", C.gold],
    ["Rules", "The US took a 25% cut of chip sales to China, and a linked company was blacklisted. Do rules bend for giants?", C.blue],
    ["Trust", "Nov 17: “no intention to reinstate.” Nov 23: reinstated. Investors have sued.", C.green],
  ], { y0: 2.15, gap: 1.18, leadW: 2.0, leadSize: 26, textSize: 21 });
  s.addNotes("Ask, don't answer. One click per question; take a reaction or two. Present both sides; the spy claim is an allegation. (≈3 min)");
}

// 22 · Quiz 2 (click reveal)
{
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "Quiz 2 of 3 · shout it out" });
  title(s, "How much did NVIDIA's stock jump the day Huang came back?", { size: 38, h: 1.5 });
  ["+3%", "+13%", "+31%", "+103%"].forEach((o, i) => {
    const x = M + i * 3.0, b = nb();
    s.addText("ABCD"[i], T({ x, y: 3.0, w: 2.6, h: 0.5, fontFace: F.title, fontSize: 20, color: C.dim, objectName: nm("anim", b) }));
    s.addText(o, T({ x, y: 3.45, w: 2.8, h: 1.2, fontFace: F.black, fontSize: 52, color: "C9C5BD", objectName: nm("anim", b) }));
    if (i === 2) s.addText(o, T({ x, y: 3.45, w: 2.8, h: 1.2, fontFace: F.black, fontSize: 52, color: C.green, objectName: nm("click", 1) }));
  });
  s.addText("C. Its best day since 2003: about $950 billion of value added in one day. It gave most of it back within two days.", T({ x: M, y: 5.2, w: W - 2 * M, h: 1.0, fontFace: F.body, fontSize: 22, color: C.text, valign: "top", objectName: nm("click", 1) }));
  s.addNotes("Class shouts A–D, then click once to reveal C, +31%. (≈1 min)");
}

// 23 · Big vote
{
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "The big vote · same question as the start" });
  s.addText(VOTE_Q, T({ x: M, y: 1.2, w: 11.4, h: 2.4, fontFace: F.black, fontSize: 40, color: C.ink, valign: "top", objectName: nm("static") }));
  s.addText([{ text: "✓ Agree  ", options: { fontFace: F.black, fontSize: 34, color: C.green } }, { text: "window side of the room", options: { fontFace: F.body, fontSize: 24, color: C.text } }], T({ x: M, y: 4.0, w: 11, h: 0.7, objectName: nm("anim", nb()) }));
  s.addText([{ text: "✗ Disagree  ", options: { fontFace: F.black, fontSize: 34, color: C.red } }, { text: "door side of the room", options: { fontFace: F.body, fontSize: 24, color: C.text } }], T({ x: M, y: 4.8, w: 11, h: 0.7, objectName: nm("anim", beat) }));
  line(s, "Did anyone change their mind since the start? Why?", { y: 5.9, fontSize: 24, color: C.dim });
  s.addNotes("Students move to a side. Compare with the first count. One opinion from each side. Present both sides fairly. (≈2 min)");
}

// 24 · Takeaways (click reveals)
if (fs.existsSync(media("takeaways.gif"))) {
  const s = slide("Act 4 · The crisis", "BLEED");
  facts(s, media("takeaways.gif"), "Animation: the fly lands on three pictures: the GPU race, the fly brain versus the board, and the stock crash", "The story isn't over: Huang is due to answer Congress's questions this week about the alleged China links and the board's U-turn.");
  s.addNotes("Three things to take home: the machine (GPUs do thousands of sums at once), the brain (add one signal and a decision can flip), the power (one company can hinge on one person, and on governments). Hearings are Dec 1–3 2026; update if the news changed. (≈1.5 min)");
} else {
  const s = slide("Act 4 · The crisis", "LIGHT", { act: "To remember", source: "Hearings: Dec 1–3 2026. Stock ≈ $151 (Nov 30), about 38% below its peak." });
  title(s, "Three things to take home.");
  // each takeaway calls back a picture the class has already seen
  [
    ["cpuGpu.png", "The machine", "AI runs on NVIDIA because GPUs do thousands of sums at once. Huang bet on that 20 years early.", C.green],
    ["boardBrain.png", "The brain", "Brains and boards decide by weighing signals. Add one signal and the decision can flip.", C.blue],
    ["stockStory.png", "The power", "One company can hinge on one person, and on governments. Congress questions him this week.", C.red],
  ].forEach(([pic, lead, txt, col], i) => {
    const x = M + i * 4.0, w = 3.75, k = i + 1;
    s.addImage({ path: media(pic), x, y: 2.0, w, h: w * 9 / 16, altText: lead, objectName: nm("click", k) });
    s.addText(lead, T({ x, y: 2.15 + w * 9 / 16, w, h: 0.55, fontFace: F.black, fontSize: 26, color: col, objectName: nm("click", k) }));
    s.addText(txt, T({ x, y: 2.75 + w * 9 / 16, w, h: 1.9, fontFace: F.body, fontSize: 19, color: C.text, valign: "top", objectName: nm("click", k) }));
  });
  s.addNotes("One click per takeaway. Check the news the day before: the hearings are Dec 1–3, update if needed. (≈1.5 min)");
}

// 25 · Quiz 3 — phones & iPads
{
  const s = slide("Act 4 · The crisis", "DARK", { act: "Quiz 3 of 3" });
  s.addText("Phones and iPads out", T({ x: M, y: 1.1, w: 7.6, h: 1.8, fontFace: F.black, fontSize: 56, color: "FFFFFF", valign: "top", objectName: nm("static") }));
  line(s, "10 questions, 20 seconds each. Faster answers score more.", { y: 3.05, w: 7.4, h: 0.9, fontSize: 24 });
  s.addText(ONLINE.replace("https://", "") + "quiz/", T({ x: M, y: 4.2, w: 7.6, h: 0.5, fontFace: F.title, fontSize: 18, color: C.lime, objectName: nm("static") }));
  button(s, "Start the quiz on screen", LOCAL + "quiz/stage.html", { y: 5.0, w: 4.4 });
  quizSlide = s;
  s.addNotes("Students scan the QR code (the site must be online). On the projector, click 'Start the quiz on screen' and press Space to step through. Then: 'Thank you, questions?' (≈4 min)");
}

// 26–27 · Hidden presenter slides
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
  const s = slide("Presenter only", "LIGHT", { act: "For the presenter (hidden) · running order, about 40 minutes" });
  hidden.add(slideNo);
  const rows = [["1–3", "Title, quick vote, stock cold open", "2.5"], ["4–7", "Act 1: journey, the bets, quiz 1", "6"], ["8–12", "Act 2: GPUs, $5 trillion, money, risks", "5.5"], ["13–17", "Act 3: fly zoom, why a fly, fly decides, the lab", "9.5"], ["18–21", "Act 4: 15 days, trading game, flip the decision", "9"], ["22–26", "Ethics, quiz 2, big vote, takeaways, phone quiz", "8"]];
  rows.forEach(([a, b2, c], i) => {
    const y = 1.2 + i * 0.75;
    s.addText(a, T({ x: M, y, w: 1.4, h: 0.6, fontFace: F.black, fontSize: 20, color: C.green, objectName: nm("static") }));
    s.addText(b2, T({ x: M + 1.5, y, w: 8.5, h: 0.6, fontFace: F.body, fontSize: 20, color: C.ink, objectName: nm("static") }));
    s.addText(c + " min", T({ x: W - M - 1.6, y, w: 1.6, h: 0.6, fontFace: F.body, fontSize: 18, color: C.dim, align: "right", objectName: nm("static") }));
  });
  s.addText("Short on time: lab experiments 1, 3 and 4 only; trading game rounds 1, 3 and 5 only (saves about 5 minutes). Open the lab, game, board page and quiz in browser tabs before starting.", T({ x: M, y: 6.0, w: W - 2 * M, h: 0.9, fontFace: F.body, fontSize: 15, color: C.red, valign: "top", objectName: nm("static") }));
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
})();
