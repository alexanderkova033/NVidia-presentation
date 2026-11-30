// Builds presentation/NVIDIA_Presentation.pptx   —   run from the repo root:  node presentation/build-deck.js
//
// Visual system: a blend of three styles, each with one job
//   NEWSROOM  (the story)      warm paper, photo cut to the slide edge, heavy headline with highlighter on key words
//   KEYNOTE   (big numbers)    black-and-white photo, one huge figure, one sentence
//   NOTEBOOK  (the fly/brain)  grid paper, taped-in photos, serif headings, handwritten red notes
//   STAGE     (interactive)    black slides with a lime accent for every quiz, game and vote
// Story: 1 The man & the machine → 2 The brain → 3 The crisis. The fly brain is planted on the title slide
// and explained in Part 2, so it can explain the board's decision in Part 3.
// Motion: content fades in automatically; quiz answers are revealed on click. Nothing decorative loops.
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

// ---------------------------------------------------------------- design tokens
const C = {
  paper: "EFEDE8", ink: "141414", text: "33353A", dim: "6B6E74", faint: "9A9DA3", rule: "141414",
  lime: "C6F36B", green: "3A7D0A", red: "C0392B", amber: "B8860B", blue: "1F5F8B",
  black: "121212", stageText: "E8E8E8", stageDim: "8C8C8C",
  grid: "FBFBF8", note: "C0392B",
};
const F = { head: "Franklin Gothic Heavy", label: "Franklin Gothic Medium Cond", body: "Segoe UI", serif: "Georgia", hand: "Ink Free" };
const THEME = {
  name: "Explainer", headFontFace: F.head, bodyFontFace: F.body,
  colors: { dk1: C.ink, lt1: "FFFFFF", dk2: C.black, lt2: C.paper, accent1: C.green, accent2: C.red, accent3: C.amber, accent4: C.blue, accent5: "C6F36B", accent6: C.dim, hlink: C.green, folHlink: C.blue },
};
const W = 13.333, H = 7.5, M = 0.65;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "NVIDIA & Jensen Huang";
pres.subject = "Class presentation";
pres.theme = { headFontFace: F.head, bodyFontFace: F.body };
const num = (c) => ({ x: W - M - 0.6, y: H - 0.42, w: 0.6, h: 0.28, color: c, fontSize: 10, fontFace: F.label, align: "right" });
pres.defineSlideMaster({ title: "NEWS", background: { color: C.paper }, objects: [], slideNumber: num(C.faint) });
pres.defineSlideMaster({ title: "NOTEBOOK", background: { path: media("bg-grid.png") }, objects: [], slideNumber: num(C.faint) });
pres.defineSlideMaster({ title: "STAGE", background: { color: C.black }, objects: [], slideNumber: num("555555") });
pres.defineSlideMaster({ title: "PHOTO", background: { color: "000000" }, objects: [] });

// ---------------------------------------------------------------- helpers
let beat = 0, n = 0, quizSlide = null;
const hidden = new Set();
let slideNo = 0;
const nb = () => ++beat;
const nm = (kind, b = beat) => `${kind}-${b}-${++n}`; // anim-<beat> fades in automatically · click-<k> appears on click k · static
const T = (o) => ({ isTextBox: true, margin: 0, ...o });

function slide(section, master, { label = null, labelColor = null, source = null } = {}) {
  beat = 0; slideNo++;
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  s._dark = master === "STAGE" || master === "PHOTO";
  if (label) s.addText(label.toUpperCase(), T({ x: M, y: 0.42, w: 8, h: 0.3, fontFace: F.label, fontSize: 14, color: labelColor || (s._dark ? C.lime : C.ink), charSpacing: 3, objectName: nm("static") }));
  if (source) s.addText(source, T({ x: M, y: H - 0.42, w: 10.8, h: 0.28, fontFace: F.body, fontSize: 9, color: s._dark ? C.stageDim : C.faint, objectName: nm("static") }));
  return s;
}
// headline with optional highlighter runs: [{text, hl:true}]
function headline(s, runs, { x = M, y = 0.85, w = W - 2 * M, h = 1.35, size = 36, color, kind = "static", b } = {}) {
  const ink = color || (s._dark ? "FFFFFF" : C.ink);
  const arr = (typeof runs === "string" ? [{ text: runs }] : runs).map((r) => ({ text: r.text, options: { fontFace: F.head, fontSize: size, color: r.color || ink, ...(r.hl ? { highlight: s._dark ? "3A5A12" : C.lime } : {}) } }));
  s.addText(arr, T({ x, y, w, h, valign: "top", lineSpacingMultiple: 0.92, objectName: nm(kind, b ?? beat) }));
}
function body(s, str, o) { const b = o.b ?? nb(); s.addText(str, T({ fontFace: F.body, fontSize: 16, color: s._dark ? C.stageText : C.text, valign: "top", ...o, b: undefined, kind: undefined, objectName: nm(o.kind || "anim", b) })); return b; }
// newsroom "ruled column": thick top rule, label, big figure/heading, body
function column(s, { x, y, w, h = 2.0, label, head, text, color, headSize = 26, textSize = 15, b, kind = "anim" }) {
  b = b ?? nb();
  const ink = s._dark ? "FFFFFF" : C.ink;
  s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: color || ink, width: 3 }, objectName: nm(kind, b) });
  let yy = y + 0.14;
  if (label) { s.addText(label.toUpperCase(), T({ x, y: yy, w, h: 0.28, fontFace: F.label, fontSize: 12, color: color || (s._dark ? C.stageDim : C.dim), charSpacing: 2, objectName: nm(kind, b) })); yy += 0.32; }
  if (head) { const cpl = Math.max(4, Math.floor((w * 72) / (headSize * 0.62))); const lines = Math.ceil(head.length / cpl); const hh = lines * headSize / 72 * 1.18 + 0.08; s.addText(head, T({ x, y: yy, w, h: hh, fontFace: F.head, fontSize: headSize, color: color && headSize >= 30 ? color : ink, valign: "top", objectName: nm(kind, b) })); yy += hh + 0.06; }
  if (text) s.addText(text, T({ x, y: yy, w, h: Math.max(0.3, y + h - yy), fontFace: F.body, fontSize: textSize, color: s._dark ? C.stageText : C.text, valign: "top", objectName: nm(kind, b) }));
  return b;
}
function picture(s, file, box, { kind = "anim", alt = "", b, rotate } = {}) { s.addImage({ path: file, ...box, ...(rotate ? { rotate } : {}), altText: alt, objectName: nm(kind, b ?? nb()) }); }
// notebook: photo with white border, slight tilt and two pieces of tape
function taped(s, file, { x, y, w, h, rotate = -1.5, alt = "" }) {
  const b = nb();
  s.addShape(pres.shapes.RECTANGLE, { x: x - 0.09, y: y - 0.09, w: w + 0.18, h: h + 0.18, rotate, fill: { color: "FFFFFF" }, line: { color: "E2E2DC", width: 0.5 }, shadow: { type: "outer", color: "000000", blur: 6, offset: 2, angle: 90, opacity: 0.18 }, objectName: nm("anim", b) });
  s.addImage({ path: file, x, y, w, h, rotate, altText: alt, objectName: nm("anim", b) });
  [[x - 0.25, y - 0.22, -28], [x + w - 0.55, y + h - 0.12, -24]].forEach(([tx, ty, r]) =>
    s.addShape(pres.shapes.RECTANGLE, { x: tx, y: ty, w: 0.85, h: 0.3, rotate: r, fill: { color: "F3E6A8", transparency: 30 }, line: { type: "none" }, objectName: nm("anim", b) }));
}
function note(s, str, { x, y, w = 4, h = 0.5, size = 20, color = C.note, b, kind = "anim", rotate = 0 }) {
  s.addText(str, T({ x, y, w, h, fontFace: F.hand, fontSize: size, color, valign: "top", rotate, objectName: nm(kind, b ?? nb()) }));
}
function arrow(s, x1, y1, x2, y2, { color = C.note, width = 1.75, dash = null, b, kind = "anim" } = {}) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.max(0.001, Math.abs(x2 - x1)), h: Math.max(0.001, Math.abs(y2 - y1)),
    flipH: x2 < x1, flipV: y2 < y1,
    line: { color, width, endArrowType: "triangle", ...(dash ? { dashType: dash } : {}) }, objectName: nm(kind, b ?? beat),
  });
}
function button(s, label, url, { x, y, w = 3.6, h = 0.58, b }) {
  s.addText(label.toUpperCase(), T({ x, y, w, h, fill: { color: s._dark ? C.lime : C.ink }, color: s._dark ? C.ink : "FFFFFF", fontFace: F.label, fontSize: 16, charSpacing: 2, align: "center", valign: "middle", hyperlink: { url, tooltip: url }, objectName: nm("anim", b ?? nb()) }));
}
// stage quiz options: four ruled columns; the winner turns lime on click 1
function stageOptions(s, opts, winIndex, { y = 3.6, size = 40 } = {}) {
  const gap = 0.35, w = (W - 2 * M - gap * 3) / 4;
  opts.forEach((o, i) => {
    const x = M + i * (w + gap), b = nb();
    s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: "FFFFFF", width: 3 }, objectName: nm("anim", b) });
    s.addText("ABCD"[i], T({ x, y: y + 0.15, w, h: 0.3, fontFace: F.label, fontSize: 14, color: C.stageDim, charSpacing: 3, objectName: nm("anim", b) }));
    s.addText(o, T({ x, y: y + 0.5, w, h: 1.1, fontFace: F.head, fontSize: size, color: "6E6E6E", valign: "top", objectName: nm("anim", b) }));
    if (i === winIndex) {
      s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: C.lime, width: 5 }, objectName: nm("click", 1) });
      s.addText(o, T({ x, y: y + 0.5, w, h: 1.1, fontFace: F.head, fontSize: size, color: C.lime, valign: "top", objectName: nm("click", 1) }));
    }
  });
}

// ================================================================ OPENING
pres.addSection({ title: "Opening" });

// 1 · Title — newsroom cover
{
  const s = slide("Opening", "NEWS");
  picture(s, photo("flybrain-panel.jpg"), { x: W - 5.85, y: 0, w: 5.85, h: H }, { kind: "static", alt: "Visualisation of a fruit-fly brain's neurons" });
  s.addText("A fruit-fly brain: 139,255 neurons (visualisation)", T({ x: W - 5.6, y: H - 0.45, w: 5.3, h: 0.3, fontFace: F.label, fontSize: 12, color: C.lime, charSpacing: 1, objectName: nm("static") }));
  s.addText("CLASS PRESENTATION · DECEMBER 2026", T({ x: M, y: 0.55, w: 6.5, h: 0.3, fontFace: F.label, fontSize: 14, color: C.ink, charSpacing: 3, objectName: nm("static") }));
  s.addShape(pres.shapes.LINE, { x: M, y: 0.95, w: 6.6, h: 0, line: { color: C.ink, width: 3 }, objectName: nm("static") });
  headline(s, [{ text: "NVIDIA lost its CEO, got him back 11 days later — " }, { text: "and a fruit fly helps explain why.", hl: true }], { y: 1.35, w: 6.6, h: 3.4, size: 46 });
  body(s, "The man, the machine, the brain and the crisis behind the world's most valuable chip company.", { x: M, y: 5.0, w: 6.2, h: 0.9, fontSize: 18, kind: "static" });
  s.addText("≈ 35 minutes  ·  3 quizzes  ·  1 trading game  ·  1 live experiment  ·  1 big vote", T({ x: M, y: 6.35, w: 6.6, h: 0.35, fontFace: F.label, fontSize: 14, color: C.dim, charSpacing: 1, objectName: nm("static") }));
  s.addNotes("Welcome. One-line hook: 'NVIDIA — the company whose chips power almost all AI — lost its CEO this month, and got him back 11 days later. By the end you'll know why, and what a fruit fly has to do with it.' (≈30 s)");
}

// 2 · Quick vote (stage)
const VOTE_Q = "A government should be allowed to help choose who runs a company like NVIDIA.";
{
  const s = slide("Opening", "STAGE", { label: "Quick vote · before we start" });
  headline(s, "Hands up if you agree:", { y: 1.05, h: 0.8, size: 30, color: C.stageDim });
  headline(s, [{ text: "“" + VOTE_Q + "”" }], { y: 1.9, h: 2.6, size: 44, kind: "anim", b: nb() });
  body(s, "15 seconds. We'll count — and ask again at the end. Will anyone change their mind?", { x: M, y: 5.0, w: 9, h: 0.6, fontSize: 18, color: C.stageText });
  s.addShape(pres.shapes.LINE, { x: M, y: 6.05, w: 2.2, h: 0, line: { color: C.lime, width: 3 }, objectName: nm("anim", beat) });
  s.addText("FIRST COUNT:  ______", T({ x: M, y: 6.2, w: 5, h: 0.4, fontFace: F.label, fontSize: 18, color: C.lime, charSpacing: 2, objectName: nm("anim", beat) }));
  s.addNotes("Read the statement. Hands up if you agree — count roughly and say the number out loud (write it on the board). No right answer; gut feeling. We'll repeat this exact vote at the end. (≈1 min)");
}

// 3 · Cold open — the stock story
{
  const s = slide("Opening", "PHOTO");
  picture(s, media("stockStory.gif"), { x: 0, y: 0, w: W, h: H }, { kind: "static", alt: "Animation: NVIDIA's share price rises to a record, crashes and spikes (stylised)" });
  s.addNotes("Cold open. Say nothing for the first few seconds — let the line draw. Then: 'This is NVIDIA's share price over one year. First company ever worth five trillion dollars. Then November: the CEO resigns, the stock crashes. He comes back, it jumps 31% in a day. Today we'll find out why.' (≈1 min)");
}

// ================================================================ PART 1
pres.addSection({ title: "1 · The man & the machine" });

// 4 · Jensen Huang — newsroom profile
{
  const s = slide("1 · The man & the machine", "NEWS", { label: "Part 1 · The man", source: "NVIDIA; interviews with Jensen Huang (2024–2025)" });
  picture(s, photo("jensen-panel.jpg"), { x: W - 4.6, y: 0, w: 4.6, h: H }, { kind: "static", alt: "Jensen Huang" });
  s.addText("Photo: Anders Eidesvik · CC BY 4.0", T({ x: W - 4.45, y: H - 0.35, w: 4.3, h: 0.25, fontFace: F.body, fontSize: 8, color: "FFFFFF", objectName: nm("static") }));
  headline(s, [{ text: "Sent to a Kentucky boarding school at 9. " }, { text: "Built a $5 trillion company.", hl: true }], { y: 0.85, w: 7.6, h: 1.7, size: 36 });
  const facts = [
    ["1963", "Born in Tainan, Taiwan."],
    ["1970s", "Sent to the US with his brother; ends up at a strict boarding school in rural Kentucky. Later washes dishes at Denny's."],
    ["1984–92", "Electrical engineering at Oregon State and Stanford; designs chips at AMD and LSI Logic."],
    ["1993", "Co-founds NVIDIA at 30. Runs it for 33 years — always in a black leather jacket."],
  ];
  facts.forEach(([k, v], i) => {
    const y = 2.75 + i * 0.82, b = nb();
    s.addText(k, T({ x: M, y, w: 1.45, h: 0.7, fontFace: F.head, fontSize: 22, color: C.green, valign: "top", objectName: nm("anim", b) }));
    s.addText(v, T({ x: M + 1.55, y: y + 0.03, w: 6.0, h: 0.75, fontFace: F.body, fontSize: 15, color: C.text, valign: "top", objectName: nm("anim", b) }));
  });
  const b = nb();
  s.addShape(pres.shapes.LINE, { x: M, y: 6.15, w: 7.6, h: 0, line: { color: C.red, width: 3 }, objectName: nm("anim", b) });
  s.addText([{ text: "KEY-PERSON RISK  ", options: { fontFace: F.label, fontSize: 14, color: C.red, charSpacing: 2 } }, { text: "~60 people report straight to him. Great while it works — dangerous if something happens to him.", options: { fontFace: F.body, fontSize: 14, color: C.ink } }], T({ x: M, y: 6.25, w: 7.6, h: 0.6, valign: "top", objectName: nm("anim", b) }));
  s.addNotes("Born 1963 in Taiwan. Around age nine his parents sent him to the US; by mistake he ended up at a strict boarding school in rural Kentucky. As a teen he worked at Denny's. Engineering at Oregon State and Stanford, chip designer at AMD and LSI Logic, then co-founded NVIDIA at 30. He runs it very personally — around 60 direct reports. Investors call that key-person risk. Remember it for Part 3. (≈2 min)");
}

// 5 · The bets — newsroom ruled timeline
{
  const s = slide("1 · The man & the machine", "NEWS", { label: "Part 1 · The bets", source: "NVIDIA corporate history; Krizhevsky, Sutskever & Hinton, AlexNet (2012)" });
  headline(s, [{ text: "NVIDIA nearly died. Then it bet everything on GPUs — " }, { text: "years before AI needed them.", hl: true }], { y: 0.85, h: 1.5, size: 34 });
  const steps = [
    ["1993", "Founded", "Planned over meals at a Denny's in San Jose.", C.ink],
    ["1990s", "“30 days”", "After its first chip flops, NVIDIA is “30 days from going out of business”.", C.red],
    ["1999", "The GPU", "GeForce 256 — sold as the world's first graphics processing unit.", C.ink],
    ["2006", "CUDA", "GPUs can now do any maths, not just games. Investors call it a waste.", C.green],
    ["2012", "AlexNet", "A breakthrough AI trained on two NVIDIA gaming GPUs. Deep learning takes off.", C.green],
    ["2022", "ChatGPT", "The AI boom starts — and almost all of it runs on NVIDIA chips.", C.green],
  ];
  const gap = 0.28, w = (W - 2 * M - gap * 5) / 6;
  steps.forEach(([yr, name, txt, col], i) => column(s, { x: M + i * (w + gap), y: 2.75, w, h: 3.4, label: name, head: yr, text: txt, color: col, headSize: 32, textSize: 14 }));
  note(s, "← 20 years before ChatGPT", { x: M + 3 * (w + gap), y: 6.2, w: 4, size: 20, color: C.green });
  s.addNotes("NVIDIA almost died in the 1990s — Huang still says they were '30 days from going out of business'. In 1999 they launched what they called the first GPU. In 2006 came CUDA: GPUs could now be used for any maths — investors thought it was wasted money. In 2012 a breakthrough AI called AlexNet was trained on two NVIDIA gaming cards. When ChatGPT arrived in 2022, NVIDIA was the only company ready. (≈2 min)");
}

// 6 · Quiz 1 — real or fake (stage, click reveals)
const HEADLINES = [
  ["Board says it will NOT bring the CEO back — then reinstates him 6 days later", true],
  ["NVIDIA to name its next AI chip after Taylor Swift", false],
  ["NVIDIA stock jumps 31% in a single day — its best day since 2003", true],
  ["Scientists run an entire fruit-fly brain inside a computer", true],
  ["NVIDIA buys TikTok to train its AI on dance videos", false],
  ["NVIDIA earned more than $1 billion a day last quarter", true],
];
{
  const s = slide("1 · The man & the machine", "STAGE", { label: "Quiz 1 of 3 · real or fake?" });
  headline(s, [{ text: "Hands up = REAL.  Hands down = FAKE." }], { y: 0.9, h: 0.8, size: 32 });
  const gap = 0.35, w = (W - 2 * M - gap * 2) / 3, h = 2.2;
  HEADLINES.forEach(([t, real], i) => {
    const x = M + (i % 3) * (w + gap), y = 2.05 + Math.floor(i / 3) * (h + 0.3), b = nb();
    s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: "FFFFFF", width: 3 }, objectName: nm("anim", b) });
    s.addText(String(i + 1).padStart(2, "0"), T({ x, y: y + 0.15, w: 1, h: 0.35, fontFace: F.label, fontSize: 16, color: C.stageDim, charSpacing: 2, objectName: nm("anim", b) }));
    s.addText(t, T({ x, y: y + 0.55, w, h: 1.4, fontFace: F.body, fontSize: 17, bold: true, color: "FFFFFF", valign: "top", objectName: nm("anim", b) }));
    s.addText(real ? "REAL" : "FAKE", T({ x: x + w - 1.15, y: y + 0.1, w: 1.15, h: 0.4, fill: { color: real ? C.lime : "E74C3C" }, color: real ? C.ink : "FFFFFF", fontFace: F.label, fontSize: 15, charSpacing: 3, align: "center", valign: "middle", objectName: nm("click", i + 1) }));
  });
  s.addNotes("Read each headline; class votes with hands. Click once per headline to reveal REAL or FAKE (6 clicks). Fun fact: the true ones are all from this talk — you'll see each of them later. (≈2 min)");
}

// 7 · Why GPUs — stage with the CPU vs GPU animation
{
  const s = slide("1 · The man & the machine", "STAGE", { label: "Part 1 · The machine" });
  headline(s, [{ text: "1 genius vs 10,000 kids: " }, { text: "why AI runs on GPUs", hl: true }], { y: 0.85, h: 0.8, size: 32 });
  picture(s, media("cpuGpu.gif"), { x: M, y: 1.85, w: 8.0, h: 4.5 }, { alt: "Animation: a CPU and a GPU each work through 10,000 jobs" });
  const x = M + 8.35, w = W - M - x;
  column(s, { x, y: 1.95, w, h: 1.4, label: "CPU", text: "A few very smart cores. One task after another.", color: "FFFFFF", textSize: 15 });
  column(s, { x, y: 3.45, w, h: 1.4, label: "GPU", text: "Thousands of simple cores, all working at the same time.", color: C.lime, textSize: 15 });
  column(s, { x, y: 4.95, w, h: 1.45, label: "AI", text: "Trillions of easy sums. GPUs win — so NVIDIA sells the shovels of the AI gold rush.", color: "FFFFFF", textSize: 15 });
  s.addNotes("Watch the animation: the same 10,000 jobs. The GPU finishes while the CPU has barely started. AI is trillions of simple multiplications — exactly what GPUs do. That's why every AI company buys NVIDIA chips: in the AI gold rush, NVIDIA sells the shovels. (≈1.5 min)");
}

// 8 · The money — keynote big number
{
  const s = slide("1 · The man & the machine", "PHOTO");
  picture(s, photo("gpu-bw.jpg"), { x: 0, y: 0, w: W, h: H }, { kind: "static", alt: "NVIDIA GPU chips (black and white)" });
  s.addText("PART 1 · THE MONEY  ·  AUG – OCT 2026", T({ x: M, y: 0.6, w: 8, h: 0.3, fontFace: F.label, fontSize: 14, color: C.lime, charSpacing: 3, objectName: nm("static") }));
  s.addText("$115.8B", T({ x: M - 0.05, y: 1.3, w: 9.5, h: 2.4, fontFace: F.head, fontSize: 150, color: "FFFFFF", valign: "middle", objectName: nm("anim", nb()) }));
  body(s, "NVIDIA's revenue in just three months — over a billion dollars a day, and double the year before.", { x: M, y: 3.8, w: 7.4, h: 0.9, fontSize: 22, color: "E6E6E6" });
  const facts = [["$5 TRILLION", "first company ever to be worth it (Oct 2025)"], ["8×", "yearly revenue growth, fiscal 2023 → 2026"], ["$130B", "forecast for next quarter"]];
  facts.forEach(([k, v], i) => column(s, { x: M + i * 3.95, y: 5.3, w: 3.65, h: 1.3, head: k, text: v, color: i === 0 ? C.lime : "FFFFFF", headSize: 26, textSize: 14 }));
  s.addText("Photo: Fritzchens Fritz · CC0  ·  Source: NVIDIA results (Nov 17 2026)", T({ x: M, y: H - 0.38, w: 9, h: 0.25, fontFace: F.body, fontSize: 9, color: "9A9A9A", objectName: nm("static") }));
  s.addNotes("August to October 2026: 115.8 billion dollars in three months — more than a billion a day, up 103%. In October 2025 NVIDIA became the first company ever worth five trillion dollars, more than the yearly economy of Germany or Japan. Revenue grew eight times in three years. (≈1.5 min)");
}

// 9 · Strengths & risks — newsroom
{
  const s = slide("1 · The man & the machine", "NEWS", { label: "Part 1 · Strengths & risks", source: "Company announcements Sept–Dec 2025; US export rules; press reports" });
  headline(s, [{ text: "The empire keeps growing — but " }, { text: "two risks", hl: true }, { text: " hang over it." }], { y: 0.85, h: 1.0, size: 36 });
  const gap = 0.45, w = (W - 2 * M - gap * 2) / 3;
  column(s, { x: M, y: 2.3, w, h: 4.2, label: "Strength · the new chip", head: "Vera Rubin", color: C.green, headSize: 30, text: "NVIDIA's newest AI supercomputer: 72 GPUs in one rack that work like one giant chip. Shipping since fall 2026.\n\nNamed after astronomer Vera Rubin, whose galaxy measurements gave key evidence for dark matter." });
  column(s, { x: M + w + gap, y: 2.3, w, h: 4.2, label: "Risk 1 · circular money", head: "Funding its own buyers", color: C.amber, headSize: 30, text: "A $100B plan with OpenAI (later reported stalled), $5B into Intel, a $20B deal with Groq.\n\nCritics ask: if NVIDIA funds companies that then buy NVIDIA chips, how real is the demand?" });
  column(s, { x: M + 2 * (w + gap), y: 2.3, w, h: 4.2, label: "Risk 2 · China", head: "Chips = weapons", color: C.red, headSize: 30, text: "Washington limits top AI-chip sales to China. Dec 2025: H200 sales allowed — with the US government taking a 25% cut.\n\nNVIDIA now expects $0 from China data centres. China comes back in Part 3." });
  s.addNotes("Before the crisis: one strength, two risks. Strength: the new Vera Rubin platform. Risk one, 'circular money': NVIDIA invests in customers who then buy its chips. Risk two, China: the US treats AI chips almost like weapons; the H200 deal let the government take a 25% cut. Keep China in mind. (≈1.5 min)");
}

// ================================================================ PART 2 — notebook
pres.addSection({ title: "2 · The brain" });

// 10 · Specimen
{
  const s = slide("2 · The brain", "NOTEBOOK", { label: "Part 2 · The brain", labelColor: C.blue, source: "FlyWire Consortium, Nature (Oct 2024); Zheng et al., Cell (2018)" });
  s.addText("Specimen: Drosophila melanogaster", T({ x: M, y: 0.8, w: 8, h: 0.6, fontFace: F.serif, fontSize: 30, bold: true, italic: true, color: C.ink, objectName: nm("static") }));
  headline(s, [{ text: "AI chips imitate brains. So scientists used AI to map " }, { text: "a real one.", hl: true }], { y: 1.45, w: 7.8, h: 1.0, size: 24, kind: "static" });
  taped(s, photo("fly-taped.jpg"), { x: M + 0.25, y: 2.75, w: 5.1, h: 3.4, alt: "Fruit fly extending its proboscis" });
  s.addText("Photo: Sanjay Acharya · CC BY-SA 4.0", T({ x: M + 0.25, y: 6.3, w: 4, h: 0.25, fontFace: F.body, fontSize: 8, color: C.faint, objectName: nm("static") }));
  let b = nb();
  note(s, "its brain is smaller\nthan a poppy seed", { x: 6.25, y: 2.65, w: 3, h: 0.9, size: 20, b });
  arrow(s, 6.2, 3.05, 5.05, 3.45, { b });
  const x = 9.0, w = W - M - x;
  const facts = [["139,255", "neurons — every one mapped (2024)"], ["~50 million", "connections between them"], ["21 million", "microscope images, traced by AI, checked by people"], ["20 W vs 100,000 W", "a brain vs one AI server rack"]];
  facts.forEach(([k, v], i) => {
    const y = 2.6 + i * 1.0, bb = nb();
    s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: C.ink, width: 1.5 }, objectName: nm("anim", bb) });
    s.addText(k, T({ x, y: y + 0.08, w, h: 0.45, fontFace: F.serif, fontSize: 24, bold: true, color: i === 3 ? C.amber : C.ink, objectName: nm("anim", bb) }));
    s.addText(v, T({ x, y: y + 0.52, w, h: 0.4, fontFace: F.body, fontSize: 13, color: C.text, objectName: nm("anim", bb) }));
  });
  note(s, "brains are thousands of times\nmore energy-efficient!", { x: 9.0, y: 6.55, w: 4, h: 0.8, size: 16, color: C.amber });
  s.addNotes("Why a fly in a talk about NVIDIA? AI 'neural networks' are loosely inspired by brains, and running them is NVIDIA's whole business. In 2024 scientists published a map of every neuron in a fruit-fly brain: 139,255 neurons, about 50 million connections. They needed AI to trace them through 21 million microscope images. And the efficiency gap: your brain runs on about 20 watts; one AI rack needs over 100,000. (≈1.5 min)");
}

// 11 · How a fly decides — notebook sketch
{
  const s = slide("2 · The brain", "NOTEBOOK", { label: "Part 2 · How a brain decides", labelColor: C.blue });
  headline(s, [{ text: "A fly decides by weighing " }, { text: "pushes against brakes", hl: true }, { text: ". The strongest action wins." }], { y: 0.85, w: W - 2 * M, h: 1.0, size: 30, kind: "static" });
  const bw = 2.45, bh = 0.72, cx = [M, M + 3.3, M + 6.6];
  const box = (x, y, label, sub, color, b) => {
    s.addShape(pres.shapes.RECTANGLE, { x, y, w: bw, h: bh, fill: { color: "FFFFFF" }, line: { color, width: 2 }, objectName: nm("anim", b) });
    s.addText([{ text: label + "\n", options: { fontFace: F.label, fontSize: 17, color, charSpacing: 1 } }, { text: sub, options: { fontFace: F.body, fontSize: 11, color: C.dim } }], T({ x: x + 0.12, y, w: bw - 0.2, h: bh, valign: "middle", objectName: nm("anim", b) }));
  };
  ["SENSES", "HUBS", "ACTIONS"].forEach((t, i) => s.addText(t, T({ x: cx[i], y: 2.0, w: bw, h: 0.3, fontFace: F.serif, fontSize: 14, italic: true, bold: true, color: C.dim, objectName: nm("static") })));
  const Y = { sweet: 2.4, bitter: 3.4, hunger: 4.4, shadow: 5.65 };
  let b = nb();
  box(cx[0], Y.sweet, "SWEET TASTE", "sugar neurons", C.amber, b);
  box(cx[0], Y.bitter, "BITTER TASTE", "bitter neurons", "7B3FA0", b);
  box(cx[0], Y.hunger, "HUNGER", "body state", C.blue, b);
  box(cx[0], Y.shadow, "LOOMING SHADOW", "eyes", C.ink, b);
  b = nb();
  box(cx[1], Y.sweet, "FEEDING HUB", "taste interneurons", C.green, b);
  box(cx[1], Y.bitter, "“YUCK” HUB", "bitter interneurons", C.red, b);
  box(cx[1], Y.shadow, "GIANT FIBER", "express escape", C.red, b);
  b = nb();
  box(cx[2], Y.sweet, "FEED", "extend proboscis", C.green, b);
  box(cx[2], Y.bitter + 0.45, "WALK AWAY", "reject the food", C.dim, b);
  box(cx[2], Y.shadow, "ESCAPE", "jump & fly", C.red, b);
  b = nb();
  const R = (i) => cx[i] + bw, mid = (y) => y + bh / 2;
  arrow(s, R(0), mid(Y.sweet), cx[1], mid(Y.sweet), { color: C.green, width: 2.25, b });
  arrow(s, R(0), mid(Y.bitter), cx[1], mid(Y.bitter), { color: C.green, width: 2.25, b });
  arrow(s, R(0), mid(Y.shadow), cx[1], mid(Y.shadow), { color: C.green, width: 2.25, b });
  arrow(s, R(1), mid(Y.sweet), cx[2], mid(Y.sweet), { color: C.green, width: 2.25, b });
  arrow(s, R(1), mid(Y.shadow), cx[2], mid(Y.shadow), { color: C.green, width: 3.5, b });
  arrow(s, R(1), mid(Y.bitter), cx[2], mid(Y.bitter + 0.45), { color: C.green, width: 2.25, b });
  b = nb();
  arrow(s, cx[1] + bw / 2, Y.bitter, cx[1] + bw / 2, Y.sweet + bh, { color: C.red, width: 2.25, dash: "dash", b });
  note(s, "brake!", { x: cx[1] + bw / 2 + 0.1, y: Y.sweet + bh + 0.02, w: 1, h: 0.35, size: 15, b });
  b = nb();
  arrow(s, R(0), mid(Y.hunger), cx[1] + 0.5, Y.bitter + bh, { color: C.blue, width: 2.25, dash: "sysDot", b });
  note(s, "hunger turns the “yuck” DOWN →\na starving fly eats bitter food", { x: cx[1] - 0.2, y: Y.hunger + 0.15, w: 3.6, h: 0.8, size: 15, color: C.blue, b });
  note(s, "fastest wire in the fly:\nescape beats everything", { x: cx[1] + 0.2, y: Y.shadow + bh + 0.02, w: 4.6, h: 0.45, size: 15, b: nb() });
  const lx = 10.1, lw = W - M - lx;
  b = nb();
  s.addShape(pres.shapes.LINE, { x: lx, y: 2.05, w: lw, h: 0, line: { color: C.ink, width: 1.5 }, objectName: nm("anim", b) });
  s.addText([
    { text: "The rules\n", options: { fontFace: F.serif, fontSize: 18, bold: true, italic: true, color: C.ink, paraSpaceAfter: 6 } },
    { text: "1. Each neuron adds up its pushes and brakes.\n2. Enough push → it fires.\n3. The strongest action wins and silences the rest.\n4. Body state changes the weights.\n\n", options: { fontFace: F.body, fontSize: 13, color: C.text, paraSpaceAfter: 4 } },
    { text: "→ push   ", options: { fontFace: F.body, fontSize: 13, bold: true, color: C.green } }, { text: "⇢ brake   ", options: { fontFace: F.body, fontSize: 13, bold: true, color: C.red } }, { text: "⋯ re-weight", options: { fontFace: F.body, fontSize: 13, bold: true, color: C.blue } },
  ], T({ x: lx, y: 2.15, w: lw, h: 3.4, valign: "top", objectName: nm("anim", b) }));
  s.addNotes("Simplified from the real fly wiring. Senses left, hubs middle, actions right. Sugar pushes the feeding hub → the fly extends its proboscis, its tongue. Bitter activates a 'yuck' hub that brakes feeding. A looming shadow fires the Giant Fiber — the fastest wire in the fly — and escape beats everything. Hunger is special: it doesn't cause an action, it re-weights — a starving fly eats bitter food. Remember rule 4. (≈1.5 min)");
}

// 12 · The lab — notebook + stage button
{
  const s = slide("2 · The brain", "NOTEBOOK", { label: "Part 2 · Live experiment · ≈5 min", labelColor: C.blue });
  s.addText("Lab protocol", T({ x: M, y: 0.8, w: 8, h: 0.6, fontFace: F.serif, fontSize: 30, bold: true, italic: true, color: C.ink, objectName: nm("static") }));
  headline(s, [{ text: "You predict. " }, { text: "The simulated fly brain decides.", hl: true }], { y: 1.45, h: 0.8, size: 26, kind: "static" });
  const exps = [["1", "Taste test", "sugar → ?"], ["2", "Poisoned dessert", "sugar + bitter → ?"], ["3", "Starving + poisoned", "does hunger flip it?"], ["4", "Dinner vs danger", "food + shadow → ?"], ["5", "Cut the Giant Fiber", "can it still escape?"]];
  exps.forEach(([k, name, q], i) => {
    const y = 2.55 + i * 0.72, b = nb();
    s.addText(k, T({ x: M, y, w: 0.6, h: 0.6, fontFace: F.serif, fontSize: 30, bold: true, color: C.blue, valign: "middle", objectName: nm("anim", b) }));
    s.addText([{ text: name + "   ", options: { fontFace: F.label, fontSize: 20, color: C.ink, charSpacing: 1 } }, { text: q, options: { fontFace: F.hand, fontSize: 18, color: C.note } }], T({ x: M + 0.65, y, w: 6.6, h: 0.6, valign: "middle", objectName: nm("anim", b) }));
  });
  note(s, "★ watch no. 3 closely — it explains Part 3", { x: M + 0.6, y: 6.25, w: 6, h: 0.5, size: 18, color: C.green });
  const x = 7.55, w = W - M - x, ih = w * 9 / 16;
  taped(s, media("lab-screenshot.png"), { x, y: 2.6, w, h: ih, rotate: 1, alt: "Screenshot of the fly-brain lab: the fly feeding while its brain's feeding pathway fires" });
  note(s, "left: the fly · right: its brain firing live", { x, y: 2.65 + ih + 0.15, w, h: 0.45, size: 16, color: C.dim });
  s.addText("OPEN THE FLY-BRAIN LAB", T({ x, y: 2.65 + ih + 0.7, w: 3.8, h: 0.58, fill: { color: C.ink }, color: "FFFFFF", fontFace: F.label, fontSize: 16, charSpacing: 2, align: "center", valign: "middle", hyperlink: { url: LOCAL + "fly-brain-lab/index.html", tooltip: "Opens the lab from the project folder" }, objectName: nm("anim", nb()) }));
  note(s, "for each: read it → hands up → run it → real science", { x: M + 0.6, y: 6.7, w: 6.5, h: 0.4, size: 15, color: C.dim });
  s.addNotes("Click the button: the lab opens from the project folder, no internet needed. Run experiments 1–5. Spend extra time on number 3, the starving fly: same food, different body state, opposite decision. That's the key to Part 3. (≈5 min)");
}

// ================================================================ PART 3
pres.addSection({ title: "3 · The crisis" });

// 13 · 15 days — newsroom timeline
{
  const s = slide("3 · The crisis", "NEWS", { label: "Part 3 · The crisis", labelColor: C.red, source: "NVIDIA releases Nov 12 & 23 2026; New York Times, CNBC, Reuters reporting" });
  headline(s, [{ text: "In 15 days, NVIDIA lost its CEO — " }, { text: "and took him back.", hl: true }], { y: 0.85, h: 1.0, size: 36 });
  const evs = [
    ["NOV 8", C.ink, "Huang publicly apologises for being unfaithful to his wife."],
    ["REPORTS", C.ink, "The New York Times: US officials believe a person involved is a Chinese intelligence asset. Alleged — not proven."],
    ["NOV 12", C.red, "Huang resigns as CEO. CFO Colette Kress takes over for now."],
    ["NOV 17", C.red, "The board says it does NOT intend to bring him back."],
    ["NOV 23", C.green, "The board reverses and reinstates him “after input from senior levels of the United States government.”"],
  ];
  const gap = 0.28, w = (W - 2 * M - gap * 4) / 5;
  evs.forEach(([d, col, t], i) => column(s, { x: M + i * (w + gap), y: 2.3, w, h: 3.9, head: d, text: t, color: col, headSize: 30, textSize: 15 }));
  note(s, "6 days from “never” to “welcome back”", { x: M + 3 * (w + gap), y: 6.25, w: 5, h: 0.5, size: 18, color: C.red });
  s.addNotes("Stick to the facts. Nov 8: Huang apologised publicly for being unfaithful. The New York Times reported US officials believe one person involved is a Chinese intelligence asset — an allegation, not proven. Nov 12: he resigned; CFO Colette Kress took over. Nov 17: the board said it would not bring him back. Nov 23: it reversed, citing input from senior US government officials. An independent investigation is ongoing. We don't speculate about anyone's private life. (≈2 min)");
}

// 14 · Trade the crisis — stage
{
  const s = slide("3 · The crisis", "STAGE", { label: "Game · 4 teams · ≈4 min" });
  headline(s, [{ text: "Trade the crisis: " }, { text: "how did investors react?", hl: true }], { y: 0.85, h: 0.9, size: 34 });
  const gap = 0.4, w = (7.6 - gap * 2) / 3;
  [["BUY", "stock goes up", C.lime], ["SELL", "stock goes down", "E74C3C"], ["HOLD", "no win, no loss", "FFFFFF"]].forEach(([k, v, col], i) => column(s, { x: M + i * (w + gap), y: 2.1, w, h: 1.4, head: k, text: v, color: col, headSize: 36, textSize: 15 }));
  body(s, "Six real headlines from November. Each team bets 100–300 on each one. Big moves pay double. The richest team wins.", { x: M, y: 3.85, w: 7.6, h: 0.9, fontSize: 17 });
  button(s, "Start the game", LOCAL + "trade-the-crisis/index.html", { x: M, y: 5.0, w: 3.4 });
  picture(s, media("stockStory.png"), { x: 8.75, y: 2.1, w: 3.95, h: 2.22 }, { alt: "NVIDIA share price story (stylised)" });
  column(s, { x: 8.75, y: 4.55, w: 3.95, h: 2.1, label: "After the game: the real answer", text: "−14% during the day he resigned · a low of $125.53 on Nov 20 · +31% the day he returned (best since 2003) · ≈ $151 today.", color: C.lime, textSize: 13 });
  s.addNotes("Four teams by rows. For each headline: BUY / SELL / HOLD and a bet. Click it in, then REVEAL. Afterwards point at the chart: it's the same line from the start of the talk. (≈4 min)");
}

// 15 · Board = starving fly — notebook
{
  const s = slide("3 · The crisis", "NOTEBOOK", { label: "Part 3 · Brains & boards", labelColor: C.blue });
  headline(s, [{ text: "The board decided like the starving fly: " }, { text: "one new signal flipped the choice.", hl: true }], { y: 0.85, h: 1.0, size: 30, kind: "static" });
  taped(s, media("boardBrain.gif"), { x: M + 0.2, y: 2.25, w: 7.2, h: 4.05, rotate: -1, alt: "Animation: a fly circuit and a board circuit flipping their decisions" });
  const x = 8.65, w = W - M - x;
  column(s, { x, y: 2.25, w, h: 1.25, label: "Nov 12", text: "Scandal (brake) beats record profits (push) → remove the CEO.", color: C.red, textSize: 14 });
  column(s, { x, y: 3.65, w, h: 1.25, label: "New signal", text: "Pressure from senior US government officials turns the brake down.", color: C.blue, textSize: 14 });
  column(s, { x, y: 5.05, w, h: 1.25, label: "Nov 23", text: "Same scandal, same profits → reinstate the CEO.", color: C.green, textSize: 14 });
  note(s, "= experiment 3: hunger turned the “yuck” down", { x: M + 0.2, y: 6.5, w: 7, h: 0.5, size: 18, color: C.blue });
  s.addNotes("Back to rule 4 and experiment 3. The starving fly ate bitter food because hunger turned down the 'yuck' brake. NVIDIA's board first let the scandal win. Then a new signal arrived — pressure from senior government officials — and the same board, with the same facts, made the opposite decision. Whether that was right is the next question. (≈1.5 min)");
}

// 16 · Ethics — newsroom
{
  const s = slide("3 · The crisis", "NEWS", { label: "Part 3 · Was it right?", labelColor: C.red, source: "NYT, Reuters, CNBC reporting; US Commerce/DOJ statement (Nov 17 2026); NVIDIA releases" });
  headline(s, [{ text: "Four questions the crisis " }, { text: "leaves open", hl: true }], { y: 0.85, h: 1.0, size: 36 });
  const qs = [
    ["Private life or public risk?", "An affair is usually private. But if the boss of a strategic company is (allegedly) close to a foreign intelligence asset, is it national security?", C.red],
    ["Power at work", "Reuters also reported a relationship with an NVIDIA employee. Why do companies restrict relationships between bosses and staff?", C.amber],
    ["Too important to punish?", "The US took a 25% cut of H200 sales to China; a linked company, Megaspeed, was blacklisted. Do rules bend for giants?", C.blue],
    ["Words vs actions", "Nov 17: “no intention to reinstate.” Nov 23: reinstated. Investors have sued. What does that do to trust?", C.green],
  ];
  const gap = 0.35, w = (W - 2 * M - gap * 3) / 4;
  qs.forEach(([h, t, col], i) => column(s, { x: M + i * (w + gap), y: 2.3, w, h: 3.9, label: "Question " + (i + 1), head: h, text: t, color: col, headSize: 22, textSize: 14 }));
  s.addNotes("Ask, don't answer. 1: When does a private life become public business? 2: Relationships involving the most powerful person in a company raise power-imbalance concerns, whatever the details. 3: The H200 deal and the Megaspeed blacklisting: do rules bend for very important companies? 4: Credibility — the board said one thing and did the opposite six days later. Present both sides fairly; the intelligence claim is an allegation. (≈2 min)");
}

// 17 · Quiz 2 — stage, A–D
{
  const s = slide("3 · The crisis", "STAGE", { label: "Quiz 2 of 3 · shout it out" });
  headline(s, "How much did NVIDIA's stock jump the day Huang came back?", { y: 0.95, h: 2.0, size: 44, w: 10.5 });
  stageOptions(s, ["+3%", "+13%", "+31%", "+103%"], 2, { y: 3.55, size: 48 });
  s.addText("Best day since 2003 — about $950 billion of value added in one day. Then it gave most of it back within two days.", T({ x: M, y: 5.6, w: 11, h: 0.8, fontFace: F.body, fontSize: 18, color: C.lime, objectName: nm("click", 1) }));
  s.addNotes("Class shouts A, B, C or D. Click once to reveal: C, +31% — the best day since 2003 (CNBC, Motley Fool). It then gave back most of the gain within two trading days. (≈1 min)");
}

// 18 · Big vote — stage
{
  const s = slide("3 · The crisis", "STAGE", { label: "The big vote · compare with the start" });
  headline(s, [{ text: "“" + VOTE_Q + "”" }], { y: 1.0, h: 2.3, size: 40 });
  column(s, { x: M, y: 3.7, w: 5.6, h: 1.4, head: "AGREE", text: "Move to the WINDOW side of the room.", color: C.lime, headSize: 40, textSize: 17 });
  column(s, { x: M + 6.05, y: 3.7, w: 5.6, h: 1.4, head: "DISAGREE", text: "Move to the DOOR side of the room.", color: "E74C3C", headSize: 40, textSize: 17 });
  body(s, "Did anyone change their mind since the start? Why? Would your answer change if you liked — or disliked — the government in power?", { x: M, y: 5.55, w: 11.5, h: 0.9, fontSize: 18, color: C.stageText });
  s.addNotes("Same statement as the start. Students physically move. Compare with the first count. Take one opinion from each side (≈2 min). Present both sides fairly.");
}

// 19 · Where it stands + takeaways — newsroom
{
  const s = slide("3 · The crisis", "NEWS", { label: "Wrap-up", source: "Motley Fool, Fox News, CNBC (Nov 29–30 2026); NVIDIA release (Nov 30 2026)" });
  headline(s, [{ text: "The CEO is back. " }, { text: "The questions aren't over.", hl: true }], { y: 0.85, h: 1.0, size: 36 });
  const b = nb();
  s.addShape(pres.shapes.RECTANGLE, { x: M, y: 2.25, w: 4.4, h: 4.45, fill: { color: C.black }, line: { type: "none" }, objectName: nm("anim", b) });
  s.addText([
    { text: "THIS WEEK\n", options: { fontFace: F.label, fontSize: 14, color: C.lime, charSpacing: 2, paraSpaceAfter: 10 } },
    { text: "Dec 1–2  ", options: { fontFace: F.head, fontSize: 15, color: "FFFFFF" } }, { text: "closed-door House committee interviews\n", options: { fontFace: F.body, fontSize: 13, color: "D0D0D0", paraSpaceAfter: 8 } },
    { text: "Dec 3  ", options: { fontFace: F.head, fontSize: 15, color: "FFFFFF" } }, { text: "Huang testifies publicly to the Senate Banking Committee\n", options: { fontFace: F.body, fontSize: 13, color: "D0D0D0", paraSpaceAfter: 8 } },
    { text: "Ongoing  ", options: { fontFace: F.head, fontSize: 15, color: "FFFFFF" } }, { text: "independent board investigation; new export-compliance programme\n", options: { fontFace: F.body, fontSize: 13, color: "D0D0D0", paraSpaceAfter: 8 } },
    { text: "Stock  ", options: { fontFace: F.head, fontSize: 15, color: "FFFFFF" } }, { text: "≈ $151, about 38% below its peak — still worth ≈ $3.6 trillion", options: { fontFace: F.body, fontSize: 13, color: "D0D0D0" } },
  ], T({ x: M + 0.3, y: 2.45, w: 3.8, h: 4.1, valign: "top", objectName: nm("anim", b) }));
  const x = M + 4.85, w = W - M - x;
  column(s, { x, y: 2.25, w, h: 1.4, label: "Remember 1 · the machine", text: "NVIDIA powers AI because GPUs do thousands of sums at once — a bet Huang made 20 years early.", color: C.green, textSize: 16 });
  column(s, { x, y: 3.78, w, h: 1.4, label: "Remember 2 · the brain", text: "Brains — and boards — decide by weighing pushes against brakes. Change one signal and the decision can flip.", color: C.blue, textSize: 16 });
  column(s, { x, y: 5.31, w, h: 1.4, label: "Remember 3 · the crisis", text: "A $4 trillion company can hinge on one person — and on governments. Power raises questions that don't go away.", color: C.red, textSize: 16 });
  s.addNotes("Where it stands: hearings this week, investigation ongoing, stock down about 38% from its peak but still one of the most valuable companies on Earth. Then the three takeaways, one per part. Check the news the day before presenting and update this slide if the hearings changed anything. (≈1.5 min)");
}

// 20 · Quiz 3 — phones out
{
  const s = slide("3 · The crisis", "STAGE", { label: "Quiz 3 of 3 · on your phone or iPad" });
  s.addText([{ text: "PHONES & iPADS " }, { text: "OUT", options: { color: C.lime } }], T({ x: M, y: 0.95, w: 7.9, h: 1.7, fontFace: F.head, fontSize: 54, color: "FFFFFF", objectName: nm("anim", nb()) }));
  body(s, "10 questions · 20 seconds each · faster answers score more · highest score wins.", { x: M, y: 2.75, w: 7.2, h: 0.9, fontSize: 20 });
  body(s, "Scan the code, or open:", { x: M, y: 3.85, w: 7.2, h: 0.4, fontSize: 14, color: C.stageDim });
  body(s, ONLINE.replace("https://", "") + "quiz/", { x: M, y: 4.2, w: 7.6, h: 0.5, fontSize: 17, color: C.lime, bold: true });
  button(s, "Start quiz on screen", LOCAL + "quiz/index.html?stage", { x: M, y: 5.15, w: 3.6 });
  quizSlide = s;
  s.addNotes("Students scan the QR code (the site must be online on GitHub Pages). On the projector click 'Start quiz on screen' and press Space to step through. Works on phones and iPads. Winner shows their screen. Then: 'Thank you — questions?' (≈4 min)");
}

// 21 · Sources (hidden)
pres.addSection({ title: "Presenter only" });
{
  const s = slide("Presenter only", "NEWS", { label: "For the presenter (hidden) · sources & credits" });
  hidden.add(slideNo);
  body(s,
    "NEWS & DATA — NVIDIA results: Q3 FY2027 (Nov 17 2026) and FY2023–FY2026 · NVIDIA releases: CEO transition (Nov 12 2026), reinstatement (Nov 23 2026), export-control compliance (Nov 30 2026) · CNBC (Nov 12, 17, 23 2026) · The New York Times and Reuters (as reported by CNBC) · Fox News/Yahoo timeline (Nov 30 2026) · Motley Fool (Nov 29–30 2026) · CoinDesk (Nov 12 2026).\n\n" +
    "SCIENCE — Dorkenwald et al. & Schlegel et al., FlyWire connectome, Nature (2024) · Shiu et al., whole-brain fly model, Nature (2024) · Zheng et al., Cell (2018) · von Reyn et al., Nature Neuroscience (2014) · Krizhevsky, Sutskever & Hinton, AlexNet (2012).\n\n" +
    "PHOTOS (Wikimedia Commons) — Jensen Huang: Anders Eidesvik, CC BY 4.0 · Fruit fly: Sanjay Acharya, CC BY-SA 4.0 · GPU dies: Fritzchens Fritz, CC0.\n\n" +
    "The lab is a simplified 15-group model inspired by real fly circuits, not the full connectome. Allegations are reported claims, not proven facts. Student project, not affiliated with NVIDIA.",
    { x: M, y: 1.0, w: W - 2 * M, h: 5.8, fontSize: 14, kind: "static" });
}

// 22 · Running order (hidden)
{
  const s = slide("Presenter only", "NEWS", { label: "For the presenter (hidden) · running order ≈ 35 min" });
  hidden.add(slideNo);
  const rows = [
    ["1–3", "Title · quick vote · stock cold open", "2.5 min"], ["4–5", "Jensen Huang · the bets", "4 min"], ["6", "Quiz 1 · real or fake", "2 min"],
    ["7–9", "GPUs · the money · strengths & risks", "4.5 min"], ["10–11", "The fly · how a brain decides", "3 min"], ["12", "Fly-brain lab (experiments 1–5)", "5 min"],
    ["13", "15 days", "2 min"], ["14", "Trade the crisis game", "4 min"], ["15–16", "Board = starving fly · four questions", "3.5 min"],
    ["17–18", "Quiz 2 · big vote", "3 min"], ["19–20", "Wrap-up · phone/iPad quiz · questions", "5 min"],
  ];
  rows.forEach(([a, b2, c], i) => {
    const y = 1.0 + i * 0.5;
    s.addText(a, T({ x: M, y, w: 1.2, h: 0.45, fontFace: F.head, fontSize: 16, color: C.green, objectName: nm("static") }));
    s.addText(b2, T({ x: M + 1.3, y, w: 8, h: 0.45, fontFace: F.body, fontSize: 15, color: C.ink, objectName: nm("static") }));
    s.addText(c, T({ x: W - M - 1.6, y, w: 1.6, h: 0.45, fontFace: F.label, fontSize: 15, color: C.dim, align: "right", objectName: nm("static") }));
  });
  body(s, "Short on time: skip lab experiment 5 and play trade-game rounds 1, 3 and 5 only (saves ≈4 min). Before presenting: check the news (hearings Dec 1–3) and update slide 19.", { x: M, y: 6.6, w: W - 2 * M, h: 0.6, fontSize: 13, color: C.red, kind: "static" });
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
      const beats = [...new Set(auto.map((i) => i.beat))].sort((a, b) => a - b);
      auto.forEach((i) => (i.delay = 80 + beats.indexOf(i.beat) * 160));
      xml = xml.replace("</p:transition>", "</p:transition>" + timingXml(auto, clicks));
      animated++; if (clicks.length) clicky++;
    }
    zip.file(f, xml);
  }
  fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log(`wrote ${OUT} · ${files.length} slides (${hidden.size} hidden) · ${animated} animated · ${clicky} with click reveals`);
})();
