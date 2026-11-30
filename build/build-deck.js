// Builds NVIDIA_Presentation.pptx  —  run: node build/build-deck.js
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");
const { applyTheme } = require("./apply_theme.js");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "NVIDIA_Presentation.pptx");
const SITE_URL = "https://alexanderkova033.github.io/NVidia-presentation/site/";
const ART = path.join(ROOT, "site", "art", "export");
const art = (name) => {
  for (const ext of [".gif", ".png"]) { const p = path.join(ART, name + ext); if (fs.existsSync(p)) return p; }
  return null;
};

const THEME = {
  name: "Screaming Green",
  headFontFace: "Impact",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "07080A", lt1: "FFFFFF", dk2: "111317", lt2: "9AA0A6",
    accent1: "76FF03", accent2: "FF2D55", accent3: "FFD60A", accent4: "18E0FF", accent5: "B14CFF", accent6: "5C636B",
    hlink: "76FF03", folHlink: "18E0FF",
  },
};
const HEX = { bg: "07080A", card: "15181D", green: "76FF03", red: "FF2D55", gold: "FFD60A", cyan: "18E0FF", white: "FFFFFF", dim: "9AA0A6", black: "000000" };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "NVIDIA: The Wildest Month in Tech";
pres.subject = "Class presentation";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const W = 13.333, H = 7.5;

pres.defineSlideMaster({
  title: "DARK",
  background: { color: HEX.bg },
  objects: [],
  slideNumber: { x: 12.45, y: 7.0, w: 0.6, h: 0.3, color: "4A5058", fontSize: 11, fontFace: "Impact", align: "right" },
});
pres.defineSlideMaster({
  title: "DARK_TITLE",
  background: { color: HEX.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.95, w: W - 1.2, h: 1.1, fontFace: "Impact", fontSize: 54, color: HEX.white, align: "center", valign: "middle", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: 12.45, y: 7.0, w: 0.6, h: 0.3, color: "4A5058", fontSize: 11, fontFace: "Impact", align: "right" },
});

// ---------- helpers ----------
let objN = 0;
const id = (s) => `${s}-${++objN}`;
function tag(slide, text, { y = 0.45, color = HEX.red, ink = HEX.white, x = null, w = null } = {}) {
  const tw = w || Math.max(1.6, text.length * 0.16 + 0.5);
  slide.addText(text.toUpperCase(), {
    x: x === null ? (W - tw) / 2 : x, y, w: tw, h: 0.42, fill: { color }, color: ink, fontFace: "Impact", fontSize: 16,
    align: "center", valign: "middle", margin: 0, charSpacing: 1, isTextBox: true, objectName: id("tag"),
  });
}
function big(slide, runs, { y, h, size, x = 0.5, w = W - 1, align = "center", glow = null, color = null } = {}) {
  const arr = (Array.isArray(runs) ? runs : [{ text: runs }]).map((r) => ({
    text: r.text,
    options: { color: r.color || color || HEX.white, fontFace: "Impact", fontSize: size, ...(r.glow || glow ? { glow: { size: 14, opacity: 0.45, color: r.glow || glow } } : {}) },
  }));
  slide.addText(arr, { x, y, w, h, align, valign: "middle", margin: 0, isTextBox: true, fit: "none", objectName: id("big") });
}
function sub(slide, text, { y, h = 0.6, size = 22, color = "D6D9DD", x = 1, w = W - 2, align = "center" } = {}) {
  slide.addText(text, { x, y, w, h, fontFace: "Calibri", fontSize: size, color, align, valign: "top", margin: 0, isTextBox: true, objectName: id("sub") });
}
function card(slide, { x, y, w, h, color, head, body, headSize = 34 }) {
  slide.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: HEX.card }, line: { color, width: 2.5 }, objectName: id("card") });
  slide.addText(head, { x: x + 0.3, y: y + 0.2, w: w - 0.6, h: 0.75, fontFace: "Impact", fontSize: headSize, color, valign: "middle", margin: 0, isTextBox: true, objectName: id("cardHead") });
  slide.addText(body, { x: x + 0.3, y: y + 1.0, w: w - 0.6, h: h - 1.2, fontFace: "Calibri", fontSize: 20, color: "D6D9DD", valign: "top", margin: 0, isTextBox: true, objectName: id("cardBody") });
}
function cards3(slide, y, items, h = 2.1) {
  const gap = 0.4, w = (W - 1.2 - gap * 2) / 3;
  items.forEach((it, i) => card(slide, { x: 0.6 + i * (w + gap), y, w, h, ...it }));
}
function artImage(slide, name, box, { overlay = 0 } = {}) {
  const p = art(name);
  if (!p) return false;
  slide.addImage({ path: p, ...box, altText: `${name} animation`, objectName: id("art-" + name) });
  if (overlay) slide.addShape(pres.shapes.RECTANGLE, { ...box, fill: { color: HEX.bg, transparency: 100 - overlay }, line: { type: "none" }, objectName: id("artOverlay") });
  return true;
}
function linkButton(slide, text, url, { x, y, w, h = 0.75, color = HEX.green, ink = HEX.black } = {}) {
  slide.addText(text.toUpperCase(), {
    x, y, w, h, fill: { color }, color: ink, fontFace: "Impact", fontSize: 26, align: "center", valign: "middle", margin: 0,
    hyperlink: { url, tooltip: url }, isTextBox: true, objectName: id("button"),
  });
}
const slide = (section, master = "DARK") => pres.addSlide({ masterName: master, sectionTitle: section });


// ---------- real or fake ----------
const HEADLINES = [
  { t: "Board says it will NOT bring the CEO back — then reinstates him 6 days later", real: true },
  { t: "NVIDIA to name its next AI chip after Taylor Swift", real: false },
  { t: "NVIDIA stock jumps 31% in a single day — its best day since 2003", real: true },
  { t: "Scientists run an entire fruit-fly brain inside a computer", real: true },
  { t: "NVIDIA buys TikTok to train its AI on dance videos", real: false },
  { t: "NVIDIA made more than $1 billion in revenue per day last quarter", real: true },
];
function realFakeSlide(section, reveal) {
  const s = slide(section);
  tag(s, reveal ? "Real or fake? · answers" : "Real or fake? · shout it out", { color: HEX.gold, ink: HEX.black, y: 0.35 });
  big(s, reveal ? [{ text: "4 REAL · " , color: HEX.green }, { text: "2 FAKE", color: HEX.red }] : [{ text: "REAL", color: HEX.green }, { text: " OR " }, { text: "FAKE", color: HEX.red }, { text: "?" }], { y: 0.85, h: 1.1, size: 66 });
  const cols = 3, gap = 0.35, w = (W - 1.2 - gap * (cols - 1)) / cols, h = 2.25;
  HEADLINES.forEach((hd, i) => {
    const x = 0.6 + (i % cols) * (w + gap), y = 2.2 + Math.floor(i / cols) * (h + gap);
    const col = reveal ? (hd.real ? HEX.green : HEX.red) : "3A4048";
    s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: HEX.card }, line: { color: col, width: reveal ? 4 : 2 }, objectName: id("hl") });
    s.addText(String(i + 1), { x: x + 0.25, y: y + 0.15, w: 0.6, h: 0.6, fontFace: "Impact", fontSize: 30, color: HEX.gold, margin: 0, isTextBox: true, objectName: id("hlNum") });
    s.addText(hd.t, { x: x + 0.25, y: y + 0.75, w: w - 0.5, h: h - 0.95, fontFace: "Calibri", fontSize: 20, bold: true, color: HEX.white, valign: "top", margin: 0, isTextBox: true, objectName: id("hlText") });
    if (reveal) s.addText(hd.real ? "REAL" : "FAKE", { x: x + w - 1.9, y: y + 0.12, w: 1.7, h: 0.6, fontFace: "Impact", fontSize: 28, color: hd.real ? HEX.black : HEX.white, fill: { color: hd.real ? HEX.green : HEX.red }, align: "center", valign: "middle", margin: 0, rotate: hd.real ? 0 : -6, isTextBox: true, objectName: id("stamp") });
  });
  return s;
}

// =====================================================================
pres.addSection({ title: "The Rise" });

// 1 HOOK
{
  const s = slide("The Rise");
  artImage(s, "stockStory", { x: 0, y: 0, w: W, h: H }, { overlay: 70 });
  tag(s, "Class presentation · December 2026", { y: 1.2 });
  big(s, "NVIDIA", { y: 1.75, h: 2.4, size: 170 });
  big(s, [{ text: "$5 TRILLION", color: HEX.gold, glow: HEX.gold }, { text: "  →  " }, { text: "?!", color: HEX.red, glow: HEX.red }, { text: "  →  " }, { text: "BACK", color: HEX.green, glow: HEX.green }], { y: 4.2, h: 1.2, size: 64 });
  sub(s, "The wildest month in tech history.", { y: 5.6, size: 26 });
  s.addNotes("Hands up: who has heard of NVIDIA? Keep your hand up if you know what they actually make. In the last month the world's most valuable chip company lost its CEO, got him back 11 days later, and is now in front of Congress. Today: how they got so big, what just happened, a live brain experiment, and a quiz at the end — with a winner.");
}

// 1b REAL OR FAKE (opener)
{
  const s = realFakeSlide("The Rise", false);
  s.addNotes("Warm-up, 1 minute. Read each headline; class shouts REAL or FAKE (or hands up for real). Don't reveal yet: 'Keep your guesses — by the end of this talk you'll know which ones are real.' The answers come after the crisis section.");
}

// 2 SHOVELS
{
  const s = slide("The Rise");
  tag(s, "What is NVIDIA?", { color: HEX.green, ink: HEX.black });
  big(s, "⛏", { x: 2.2, y: 1.3, w: 2.8, h: 2.8, size: 150 });
  big(s, "➜", { x: 5.2, y: 1.6, w: 2.0, h: 2.2, size: 110, glow: null, });
  // chip graphic
  const cx = 8.1, cy = 1.35, cs = 2.7;
  for (let i = 0; i < 6; i++) {
    const o = 0.3 + i * 0.42;
    s.addShape(pres.shapes.RECTANGLE, { x: cx - 0.3, y: cy + o, w: cs + 0.6, h: 0.1, fill: { color: "9AA0A6" }, line: { type: "none" }, objectName: id("pin") });
    s.addShape(pres.shapes.RECTANGLE, { x: cx + o, y: cy - 0.3, w: 0.1, h: cs + 0.6, fill: { color: "9AA0A6" }, line: { type: "none" }, objectName: id("pin") });
  }
  s.addShape(pres.shapes.RECTANGLE, { x: cx, y: cy, w: cs, h: cs, fill: { color: "15191E" }, line: { color: HEX.green, width: 4 }, shadow: { type: "outer", color: HEX.green, blur: 30, offset: 0, angle: 0, opacity: 0.6 }, objectName: id("chip") });
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
    s.addShape(pres.shapes.RECTANGLE, { x: cx + 0.22 + c * 0.39, y: cy + 0.22 + r * 0.39, w: 0.3, h: 0.3, fill: { color: HEX.green, transparency: (r * 6 + c) % 3 === 0 ? 0 : 65 }, line: { type: "none" }, objectName: id("core") });
  }
  big(s, [{ text: "THEY SELL THE " }, { text: "SHOVELS", color: HEX.green, glow: HEX.green }], { y: 4.45, h: 1.3, size: 80 });
  sub(s, "AI is a gold rush. NVIDIA makes the GPUs — the chips almost everyone is digging with.", { y: 5.9, size: 26 });
  s.addNotes("Gold-rush metaphor: in the 1849 gold rush the people who got reliably rich sold shovels and jeans. In the AI gold rush, companies like OpenAI, Meta, Microsoft and Anthropic race to build AI — and most of that race runs on NVIDIA chips called GPUs.");
}

// 3 CPU vs GPU
{
  const s = slide("The Rise");
  big(s, [{ text: "1 GENIUS " }, { text: "VS ", color: HEX.dim }, { text: "10,000 KIDS", color: HEX.green, glow: HEX.green }], { y: 0.3, h: 1.0, size: 60 });
  if (!artImage(s, "cpuGpu", { x: (W - 10.67) / 2, y: 1.4, w: 10.67, h: 6.0 })) {
    cards3(s, 2.4, [
      { color: HEX.cyan, head: "CPU", body: "A few super-smart cores. One task after another." },
      { color: HEX.green, head: "GPU", body: "Thousands of simple cores doing math at the same time." },
      { color: HEX.gold, head: "AI", body: "Trillions of simple multiplications. GPUs win." },
    ]);
  }
  s.addNotes("A CPU is like one genius solving problems one by one. A GPU is like 10,000 kids each doing one easy multiplication at the same time. AI is basically trillions of easy multiplications — so the 10,000 kids win by a mile. GPUs were invented for video games (every pixel at once) — that's why a gaming company ended up powering AI.");
}

// 4 FIVE TRILLION
{
  const s = slide("The Rise");
  tag(s, "October 29, 2025", { color: HEX.green, ink: HEX.black, y: 0.9 });
  big(s, "$5,000,000,000,000", { y: 1.6, h: 2.2, size: 92, glow: HEX.gold, x: 0.3, w: W - 0.6, color: HEX.gold });
  big(s, [{ text: "FIRST COMPANY " }, { text: "EVER", color: HEX.green }], { y: 3.95, h: 1.1, size: 64 });
  sub(s, "Worth more than the entire yearly economy of Germany, Japan or India.", { y: 5.35, size: 26 });
  s.addNotes("October 29, 2025: NVIDIA became the first company in history worth five trillion dollars. That's more than the whole yearly economy of Germany, Japan or India. Three years earlier it was worth about 300 billion.");
}

// 5 MONEY MACHINE
{
  const s = slide("The Rise");
  tag(s, "Revenue in ONE quarter · Aug–Oct 2026", { color: HEX.green, ink: HEX.black, y: 0.5 });
  big(s, "$115.8B", { y: 1.0, h: 2.6, size: 170, glow: HEX.gold, color: HEX.gold });
  cards3(s, 4.15, [
    { color: HEX.green, head: "+103%", body: "vs. one year ago" },
    { color: HEX.gold, head: "$1B+ / DAY", body: "money coming in, every single day" },
    { color: HEX.cyan, head: "$130B", body: "forecast for next quarter" },
  ], 2.0);
  s.addNotes("Their latest quarter — three months, August to October 2026 — brought in 115.8 billion dollars. That's more than double a year earlier. About 93% of it comes from data centers: the giant AI computer warehouses. And they forecast 130 billion for the next quarter.");
}

// 6 VERA RUBIN
{
  const s = slide("The Rise");
  tag(s, "The new chip", { color: HEX.green, ink: HEX.black, y: 0.6 });
  big(s, "VERA RUBIN", { y: 1.2, h: 2.4, size: 150, glow: HEX.green, color: HEX.green });
  cards3(s, 4.1, [
    { color: HEX.green, head: "72 GPUs", body: "in one rack, acting like one giant brain" },
    { color: HEX.gold, head: "NAMED AFTER", body: "the astronomer who found evidence of dark matter" },
    { color: HEX.red, head: "SHIPPING NOW", body: "successor to “Blackwell”, started shipping fall 2026" },
  ], 2.1);
  s.addNotes("Vera Rubin is NVIDIA's newest AI supercomputer platform, the successor to Blackwell. It's named after the astronomer Vera Rubin, whose measurements gave key evidence for dark matter. The NVL72 version puts 72 GPUs in one rack that works like one giant chip. It started shipping this fall; Microsoft and Google are reported to be running it already.");
}

// 7 DEALS
{
  const s = slide("The Rise");
  tag(s, "Follow the money", { color: HEX.green, ink: HEX.black, y: 0.4 });
  big(s, [{ text: "NVIDIA IS FUNDING ITS " }, { text: "OWN CUSTOMERS", color: HEX.gold }], { y: 0.95, h: 1.0, size: 54 });
  const hub = { x: W / 2, y: 4.2 };
  const nodes = [
    { name: "OPENAI", amt: "$100B plan", x: 2.6, y: 3.35 },
    { name: "INTEL", amt: "$5B", x: W - 2.6, y: 3.35 },
    { name: "GROQ", amt: "$20B deal", x: W / 2, y: 6.35 },
  ];
  nodes.forEach((n) => {
    s.addShape(pres.shapes.LINE, { x: Math.min(hub.x, n.x), y: Math.min(hub.y, n.y), w: Math.abs(n.x - hub.x) || 0.001, h: Math.abs(n.y - hub.y), line: { color: HEX.gold, width: 5, endArrowType: n.x === hub.x || n.x > hub.x ? "triangle" : undefined, beginArrowType: n.x < hub.x ? "triangle" : undefined }, flipV: n.y < hub.y && n.x > hub.x ? true : n.y < hub.y && n.x < hub.x ? false : false, flipH: false, objectName: id("arrow") });
    s.addText([{ text: n.amt + "\n", options: { color: HEX.gold, fontSize: 24 } }, { text: n.name, options: { color: HEX.white, fontSize: 36 } }], { x: n.y < hub.y ? n.x - 1.6 : n.x + 0.25, y: n.y < hub.y ? n.y - 1.25 : n.y - 1.05, w: 3.2, h: 1.2, align: n.y < hub.y ? "center" : "left", fontFace: "Impact", valign: "middle", margin: 0, isTextBox: true, objectName: id("deal") });
  });
  s.addShape(pres.shapes.OVAL, { x: hub.x - 1.1, y: hub.y - 1.1, w: 2.2, h: 2.2, fill: { color: "0F1A05" }, line: { color: HEX.green, width: 5 }, shadow: { type: "outer", color: HEX.green, blur: 25, offset: 0, angle: 0, opacity: 0.55 }, objectName: id("hub") });
  s.addText("NVIDIA", { x: hub.x - 1.1, y: hub.y - 1.1, w: 2.2, h: 2.2, fontFace: "Impact", fontSize: 32, color: HEX.green, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: id("hubText") });
  s.addText("…which buy NVIDIA chips?", { x: 0.8, y: 4.75, w: 4.0, h: 0.5, fontFace: "Impact", fontSize: 24, color: HEX.green, align: "left", margin: 0, isTextBox: true, objectName: id("circular") });
  s.addText("OpenAI plan announced Sept 2025 (later reported stalled) · Intel Sept 2025 · Groq Dec 2025", { x: 0.6, y: 7.0, w: 11.5, h: 0.35, fontFace: "Calibri", fontSize: 12, color: HEX.dim, margin: 0, isTextBox: true, objectName: id("caption") });
  s.addNotes("NVIDIA has been investing its giant profits into other companies — including its own customers. A 100 billion dollar plan with OpenAI (announced Sept 2025, later reported stalled and being rethought), 5 billion into rival Intel, and a 20 billion dollar deal for the AI-chip startup Groq. Critics call this 'circular money': NVIDIA gives customers money, customers use it to buy NVIDIA chips. Ask: is that smart or risky?");
}

// 8 CHINA
{
  const s = slide("The Rise");
  tag(s, "Tug of war", { y: 0.6 });
  big(s, [{ text: "CHIPS " }, { text: "=", color: HEX.red, glow: HEX.red }, { text: " WEAPONS" }], { y: 1.2, h: 2.3, size: 110 });
  cards3(s, 4.0, [
    { color: HEX.cyan, head: "USA", body: "Limits AI-chip exports to China. Dec 2025: allows H200 sales — with the government taking a cut." },
    { color: HEX.red, head: "CHINA", body: "Pushes its companies away from NVIDIA chips." },
    { color: HEX.gold, head: "$0", body: "China data-center sales NVIDIA expects next quarter." },
  ], 2.4);
  s.addNotes("The US treats top AI chips almost like weapons technology, so it limits what NVIDIA can sell to China. In December 2025 the US allowed sales of the H200 chip to China with the government taking a cut — but China pushed back on buying them. Result: NVIDIA's forecast for next quarter assumes ZERO data-center revenue from China. Keep this in mind — China comes back in the scandal.");
}

// =====================================================================
pres.addSection({ title: "The Crisis" });

// 9 TRANSITION
{
  const s = slide("The Crisis");
  s.background = { color: "000000" };
  s.addText("THEN…", { x: 0.56, y: 1.44, w: W - 1, h: 2.4, fontFace: "Impact", fontSize: 170, color: HEX.cyan, transparency: 40, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: id("glitch") });
  s.addText("THEN…", { x: 0.5, y: 1.4, w: W - 1, h: 2.4, fontFace: "Impact", fontSize: 170, color: HEX.red, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: id("glitch") });
  big(s, "NOVEMBER 2026", { y: 4.0, h: 1.9, size: 120, glow: HEX.red, color: HEX.red });
  s.addNotes("Pause here. Let it go quiet for two seconds. Then: 'And then came November.'");
}

// 10 TIMELINE
{
  const s = slide("The Crisis");
  tag(s, "The crisis · 15 days", { y: 0.35 });
  const evs = [
    ["NOV 8", HEX.red, [{ text: "CEO Jensen Huang publicly apologizes for being unfaithful to his wife." }]],
    ["REPORTS", HEX.red, [{ text: "NYT: US officials believe one person involved is a " }, { text: "Chinese intelligence asset", b: true, color: HEX.red }, { text: "   ALLEGED — NOT PROVEN", b: true, color: HEX.gold, size: 16 }]],
    ["NOV 12", HEX.red, [{ text: "HUANG RESIGNS. ", b: true, color: HEX.red, size: 26 }, { text: "CFO Colette Kress becomes interim CEO. Stock hits a 52-week low." }]],
    ["NOV 17", HEX.red, [{ text: "Board: we do " }, { text: "NOT", b: true }, { text: " intend to bring him back." }]],
    ["NOV 23", HEX.green, [{ text: "REINSTATED. ", b: true, color: HEX.green, size: 26 }, { text: "Board reverses “after input from senior levels of the United States government.”" }]],
  ];
  const top = 1.05, rowH = 1.18;
  evs.forEach(([d, col, runs], i) => {
    const y = top + i * rowH;
    s.addText(d, { x: 0.7, y, w: 2.6, h: rowH - 0.1, fontFace: "Impact", fontSize: 40, color: col, valign: "middle", margin: 0, isTextBox: true, objectName: id("date") });
    s.addText(runs.map((r) => ({ text: r.text, options: { color: r.color || HEX.white, bold: !!r.b, fontSize: r.size || 22, fontFace: r.b ? "Impact" : "Calibri" } })), { x: 3.4, y, w: 9.3, h: rowH - 0.1, valign: "middle", margin: 0, isTextBox: true, objectName: id("event") });
    if (i < evs.length - 1) s.addShape(pres.shapes.LINE, { x: 0.7, y: y + rowH - 0.03, w: 12.0, h: 0, line: { color: "22262C", width: 1 }, objectName: id("rule") });
  });
  s.addNotes("Stick to the facts. Jensen Huang co-founded NVIDIA in 1993 and ran it for 33 years. On Nov 8 he publicly apologized for being unfaithful to his wife. The New York Times reported US officials believe one of the people involved is a Chinese intelligence asset — that is an ALLEGATION, not proven. On Nov 12 he resigned and CFO Colette Kress became interim CEO. On Nov 17 the board said it did not intend to bring him back. Six days later it reversed, saying it acted after input from senior levels of the US government. An independent board investigation is still ongoing. We don't speculate about anyone's private life.");
}

// 11 DEBATE
{
  const s = slide("The Crisis");
  tag(s, "Vote · hands up", { color: HEX.gold, ink: HEX.black, y: 0.6 });
  big(s, [{ text: "SHOULD A " }, { text: "GOVERNMENT", color: HEX.red }, { text: " HELP PICK A COMPANY'S " }, { text: "CEO", color: HEX.green }, { text: "?" }], { y: 1.2, h: 2.2, size: 60, x: 0.8, w: W - 1.6 });
  const w = 5.4, gap = 0.6, x0 = (W - (w * 2 + gap)) / 2;
  card(s, { x: x0, y: 3.9, w, h: 2.6, color: HEX.green, head: "A · YES", body: "NVIDIA is too important to national security to leave alone.", headSize: 48 });
  card(s, { x: x0 + w + gap, y: 3.9, w, h: 2.6, color: HEX.red, head: "B · NO", body: "A private company's board should decide on its own.", headSize: 48 });
  s.addNotes("Quick vote, hands up. A: Yes — NVIDIA is so important to national security that the government should have a say. B: No — a private company's board should decide alone. Take 1-2 opinions from each side (about 2 minutes). Point: when one company is this important, business and politics mix.");
}

// 12 CONGRESS
{
  const s = slide("The Crisis");
  tag(s, "This week", { y: 0.6 });
  big(s, [{ text: "CONGRESS " }, { text: "IS CALLING", color: HEX.red, glow: HEX.red }], { y: 1.2, h: 2.2, size: 100 });
  cards3(s, 3.95, [
    { color: HEX.red, head: "DEC 1–2", body: "Closed-door House committee interviews: Huang, then NVIDIA's top lawyer." },
    { color: HEX.red, head: "DEC 3", body: "Huang scheduled to testify publicly to the Senate Banking Committee." },
    { color: HEX.green, head: "NOV 30", body: "NVIDIA tightens export checks: tracking where its chips end up abroad." },
  ], 2.7);
  s.addNotes("This is happening right now. Dec 1 and 2: closed-door interviews with House committees — Huang first, then NVIDIA's top lawyer. Dec 3: Huang is scheduled to testify publicly before the Senate Banking Committee. Same week, NVIDIA is holding its big GTC conference in Washington DC. And on Nov 30 NVIDIA announced stricter export-control checks, including tracking where its chips are deployed abroad.");
}

// 12b TRADE THE CRISIS
{
  const s = slide("The Crisis");
  tag(s, "Game · 4 teams", { color: HEX.gold, ink: HEX.black, y: 0.6 });
  big(s, [{ text: "TRADE THE " }, { text: "CRISIS", color: HEX.red, glow: HEX.red }], { y: 1.2, h: 1.9, size: 110 });
  sub(s, "Real November headlines. Your team bets: UP or DOWN?", { y: 3.2, size: 26 });
  const items = [["BUY", HEX.green, "stock goes up"], ["SELL", HEX.red, "stock goes down"], ["HOLD", HEX.dim, "play it safe"]];
  const w = 3.2, gap = 0.5, x0 = (W - (w * 3 + gap * 2)) / 2;
  items.forEach(([t, c, d], i) => {
    s.addText([{ text: t + "\n", options: { fontFace: "Impact", fontSize: 44, color: c } }, { text: d, options: { fontFace: "Calibri", fontSize: 18, color: "D6D9DD" } }], { x: x0 + i * (w + gap), y: 4.0, w, h: 1.4, fill: { color: HEX.card }, line: { color: c, width: 2.5 }, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: id("trade") });
  });
  linkButton(s, "▶ Start the game", SITE_URL + "trade.html", { x: (W - 4.4) / 2, y: 5.85, w: 4.4 });
  s.addNotes("About 4 minutes. Split the class into 4 teams (by rows). For each headline, ask each team: BUY, SELL or HOLD, and how much they bet (100-300). Click their choices, then REVEAL. This replays the crisis timeline you just saw — now with real stock reactions. If short on time, play only rounds 1, 3 and 5.");
}

// 12c REAL OR FAKE (answers)
{
  const s = realFakeSlide("The Crisis", true);
  s.addNotes("Back to the opener. 4 real, 2 fake. The board really did say it would not reinstate him and then did 6 days later; the stock really jumped 31% in one day; the fly brain really was simulated; and NVIDIA really made over a billion dollars a day. The Taylor Swift chip and the TikTok purchase are made up. Point: this month was so wild that the truth sounds fake.");
}

// =====================================================================
pres.addSection({ title: "The Experiment" });

// 13 FLY BRAIN
{
  const s = slide("The Experiment");
  const hasFly = artImage(s, "flyBrain", { x: 0, y: 0, w: W, h: H }, { overlay: 35 });
  tag(s, "Live experiment", { color: HEX.green, ink: HEX.black, y: 0.6 });
  big(s, [{ text: "LET'S BUILD A " }, { text: "BRAIN", color: HEX.green, glow: HEX.green }], { y: 1.15, h: 1.8, size: 100 });
  const w = 5.2, gap = 0.6, x0 = (W - (w * 2 + gap)) / 2;
  if (!hasFly) card(s, { x: x0, y: 3.2, w, h: 2.0, color: HEX.green, head: "139,255", body: "neurons in a fruit-fly brain — every one mapped (FlyWire, 2024)", headSize: 44 });
  if (!hasFly) card(s, { x: x0 + w + gap, y: 3.2, w, h: 2.0, color: HEX.gold, head: "~50 MILLION", body: "connections between them", headSize: 44 });
  linkButton(s, "🧪 Enter the lab ▶", SITE_URL + "fly.html", { x: (W - 4.4) / 2, y: hasFly ? 3.4 : 5.7, w: 4.4 });
  if (hasFly) sub(s, "Every neuron of a real fruit-fly brain, mapped (FlyWire, 2024)", { y: 2.75, size: 24 });
  s.addNotes("Change of pace. NVIDIA's whole business is building artificial 'brains'. So let's look at a real one. In 2024 scientists finished mapping every single neuron in a fruit-fly brain, and a computer model of that wiring predicted real fly behavior. In March 2026 a startup even put a fly-brain model inside a virtual fly body. Now WE run experiments: you predict, we test. Click ENTER THE LAB (opens the website, ~6 minutes, 6 experiments). Each experiment: read the question, class votes with hands, click Run it, reveal.");
}

// 14 BRAIN vs GPU
{
  const s = slide("The Experiment");
  tag(s, "Brain vs. machine", { color: HEX.green, ink: HEX.black, y: 0.6 });
  big(s, [{ text: "20 W", color: HEX.green }, { text: "  VS  " }, { text: "100,000+ W", color: HEX.red }], { y: 1.2, h: 1.6, size: 96 });
  const bx = 0.9, bw = W - 1.8;
  s.addText("🧠  YOUR BRAIN · ~20 WATTS", { x: bx, y: 3.05, w: bw, h: 0.55, fontFace: "Impact", fontSize: 28, color: HEX.green, margin: 0, isTextBox: true, objectName: id("lbl") });
  s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 3.65, w: bw, h: 0.6, fill: { color: "1A1D22" }, line: { type: "none" }, objectName: id("track") });
  s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 3.65, w: 0.08, h: 0.6, fill: { color: HEX.green }, line: { type: "none" }, objectName: id("barBrain") });
  s.addText("🖥  ONE AI SERVER RACK · 100,000+ WATTS", { x: bx, y: 4.5, w: bw, h: 0.55, fontFace: "Impact", fontSize: 28, color: HEX.red, margin: 0, isTextBox: true, objectName: id("lbl") });
  s.addShape(pres.shapes.RECTANGLE, { x: bx, y: 5.1, w: bw, h: 0.6, fill: { color: HEX.red }, line: { type: "none" }, objectName: id("barRack") });
  sub(s, "Biology is still thousands of times more energy-efficient.", { y: 6.1, size: 26 });
  s.addNotes("Your brain runs on about 20 watts — a dim light bulb. One rack of AI servers draws over 100,000 watts. The bar for the brain is so small you can barely see it. A fly makes life-or-death decisions with 140,000 neurons and almost no energy. That's why AI companies — NVIDIA included — study biology: the next big win in AI might be efficiency, not size.");
}

// =====================================================================
pres.addSection({ title: "Wrap-up" });

// 15 WHAT'S NEXT
{
  const s = slide("Wrap-up");
  tag(s, "What's next?", { color: HEX.green, ink: HEX.black, y: 0.6 });
  big(s, "3 QUESTIONS NOBODY CAN ANSWER YET", { y: 1.2, h: 1.4, size: 52 });
  cards3(s, 3.0, [
    { color: HEX.gold, head: "1 · BUBBLE?", body: "Can AI spending keep doubling every year?", headSize: 40 },
    { color: HEX.cyan, head: "2 · CHINA?", body: "Will the biggest chip market open up or close for good?", headSize: 40 },
    { color: HEX.red, head: "3 · TRUST?", body: "Will this week's hearings end the crisis — or make it bigger?", headSize: 40 },
  ], 3.0);
  s.addNotes("Three open questions to leave you with. One: can AI demand keep doubling, or is it a bubble? Two: will China open up or close off for good? Three: will the hearings this week end the crisis or make it bigger? Nobody knows yet — you'll see the answers in the news over the next months.");
}

// 16 STOCK REALITY
{
  const s = slide("Wrap-up");
  if (!artImage(s, "stockStory", { x: 0, y: 0, w: W, h: H })) {
    tag(s, "Stock reality check", { y: 0.6 });
    cards3(s, 2.5, [
      { color: HEX.green, head: "~$243", body: "peak share price, Oct 2026" },
      { color: HEX.red, head: "~$151", body: "Nov 30, 2026 · about −38%" },
      { color: HEX.gold, head: "~$3.6T", body: "still one of the most valuable companies on Earth" },
    ]);
  }
  s.addNotes("Reality check on the stock: peak around 243 dollars in October 2026, about 151 dollars on Nov 30 — down roughly 38% from the top. Even after the fall, NVIDIA is still worth around 3.6 trillion dollars, one of the most valuable companies on Earth. (The chart is stylised — the November part is zoomed in.)");
}

// 17 QUIZ
{
  const s = slide("Wrap-up");
  big(s, "PHONES OUT", { y: 0.7, h: 2.3, size: 150, glow: HEX.green, color: HEX.green });
  big(s, "10 QUESTIONS · SPEED = POINTS · 🏆 FOR THE WINNER", { y: 3.0, h: 0.8, size: 36 });
  sub(s, "Open on your phone:", { y: 4.0, size: 20, color: HEX.dim });
  s.addText(SITE_URL.replace("https://", "") + "quiz.html", { x: 0.5, y: 4.4, w: W - 1, h: 0.9, fontFace: "Impact", fontSize: 34, color: HEX.green, align: "center", valign: "middle", margin: 0, hyperlink: { url: SITE_URL + "quiz.html" }, isTextBox: true, objectName: id("url") });
  linkButton(s, "▶ Start quiz on screen", SITE_URL + "quiz.html?stage", { x: W / 2 - 4.6, y: 5.75, w: 4.4 });
  linkButton(s, "Play solo", SITE_URL + "quiz.html", { x: W / 2 + 0.2, y: 5.75, w: 4.4, color: "2A2F36", ink: HEX.white });
  s.addNotes("Phones out! Open the link. Optional nickname. 10 questions, 20 seconds each, faster answers get more points. Show me your screen at the end — highest score wins. (Presenter: click 'Start quiz on screen' and press Space to step through questions and reveal answers.)");
}

// 18 THANKS
{
  const s = slide("Wrap-up");
  big(s, [{ text: "THANK " }, { text: "YOU", color: HEX.green, glow: HEX.green }], { y: 1.0, h: 2.4, size: 150 });
  big(s, "QUESTIONS?", { y: 3.4, h: 1.0, size: 48 });
  s.addText(
    "Sources: NVIDIA Q3 FY2027 results (Nov 17, 2026) · NVIDIA CEO transition (Nov 12, 2026) and reinstatement (Nov 23, 2026) announcements · CNBC live coverage (Nov 12, 2026) · Fox News/Yahoo timeline (Nov 30, 2026) · Motley Fool (Nov 29–30, 2026) · Dorkenwald et al. & Schlegel et al., FlyWire, Nature (2024) · Shiu et al., Nature (2024) · von Reyn et al., Nature Neuroscience (2014) · The Register & The Decoder on Eon Systems (Mar 2026). Allegations are reported claims, not proven facts. Not affiliated with NVIDIA.",
    { x: 1.2, y: 4.9, w: W - 2.4, h: 1.6, fontFace: "Calibri", fontSize: 13, color: HEX.dim, align: "center", valign: "top", margin: 0, isTextBox: true, objectName: id("sources") }
  );
  s.addNotes("Thank you! Questions?");
}

// ---------- write, theme, transitions ----------
(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  // add a fade transition to every slide (pptxgenjs can't write transitions)
  const zip = await JSZip.loadAsync(fs.readFileSync(OUT));
  const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  for (const f of slides) {
    let xml = await zip.file(f).async("string");
    if (!xml.includes("<p:transition")) {
      const n = +f.match(/slide(\d+)\.xml/)[1];
      const t = n === 9 || n === 10 ? '<p:transition spd="fast"><p:cut thruBlk="1"/></p:transition>' : '<p:transition spd="med"><p:fade/></p:transition>';
      xml = xml.replace("</p:clrMapOvr>", "</p:clrMapOvr>" + t);
      zip.file(f, xml);
    }
  }
  fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("wrote", OUT, "slides:", slides.length);
})();
