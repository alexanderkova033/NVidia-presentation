// Prototype of the v5 direction (5 sample slides) — node presentation/prototype.js
// One light system · one hero per slide · plain wording · 24pt body floor · animations back
const path = require("path");
const pptxgen = require("pptxgenjs");
const MEDIA = path.join(__dirname, "media");
const m = (f) => path.join(MEDIA, f), ph = (f) => path.join(MEDIA, "photos", f);

const C = { bg: "F7F6F3", card: "FFFFFF", ink: "16181B", text: "3A3D42", dim: "7A7E85", line: "E3E1DC", green: "3F8F00", red: "D23B2E", blue: "1C6FB0", dark: "101214" };
const F = { title: "Segoe UI Semibold", bold: "Segoe UI Black", body: "Segoe UI", light: "Segoe UI Light" };
const W = 13.333, H = 7.5, M = 0.7;
const pres = new pptxgen(); pres.layout = "LAYOUT_WIDE";
pres.defineSlideMaster({ title: "LIGHT", background: { color: C.bg }, objects: [] });
pres.defineSlideMaster({ title: "DARK", background: { color: C.dark }, objects: [] });
const T = (o) => ({ isTextBox: true, margin: 0, ...o });
const card = (s, x, y, w, h) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: C.card }, line: { color: C.line, width: 0.75 }, shadow: { type: "outer", color: "000000", blur: 10, offset: 2, angle: 90, opacity: 0.08 } });
const section = (s, t, col) => s.addText(t, T({ x: M, y: 0.45, w: 6, h: 0.35, fontFace: F.title, fontSize: 16, color: col }));
const title = (s, t, o = {}) => s.addText(t, T({ x: M, y: 0.85, w: W - 2 * M, h: 1.0, fontFace: F.title, fontSize: 30, color: C.ink, valign: "top", ...o }));

// P1 · Act divider with mascot (dark media moment)
{
  const s = pres.addSlide({ masterName: "DARK" });
  s.addImage({ path: m("actDivider-I.gif"), x: 0, y: 0, w: W, h: H });
  s.addText("Act 1", T({ x: 0, y: 3.05, w: W, h: 0.5, fontFace: F.title, fontSize: 22, color: "F2C94C", align: "center" }));
  s.addText("The man in the leather jacket", T({ x: 0, y: 3.55, w: W, h: 1.0, fontFace: F.bold, fontSize: 54, color: "FFFFFF", align: "center" }));
  s.addText("Who is Jensen Huang?", T({ x: 0, y: 4.6, w: W, h: 0.6, fontFace: F.light, fontSize: 28, color: "B9BCC2", align: "center" }));
}
// P2 · Jensen: accurate journey map full-bleed + portrait over the right 35% (correct aspect)
{
  const s = pres.addSlide({ masterName: "DARK" });
  s.addImage({ path: m("journey.gif"), x: 0, y: 0, w: W, h: H });
  const px = W * 0.65, pw = W - px;
  s.addImage({ path: ph("jensen-tall.jpg"), x: px, y: 0, w: pw, h: H });
  s.addText("Photo: A. Eidesvik, CC BY 4.0", T({ x: px + 0.15, y: H - 0.35, w: 3.5, h: 0.25, fontFace: F.body, fontSize: 9, color: "FFFFFF" }));
}
// P3 · $5 trillion: the animation is the slide
{
  const s = pres.addSlide({ masterName: "DARK" });
  s.addImage({ path: m("trillionScale.gif"), x: 0, y: 0, w: W, h: H });
}
// P4 · Part opener: fly zoom, full-bleed
{
  const s = pres.addSlide({ masterName: "DARK" });
  s.addImage({ path: m("flyZoom.gif"), x: 0, y: 0, w: W, h: H });
}
// P5 · Fly decides (clip is the hero) + one plain sentence
{
  const s = pres.addSlide({ masterName: "LIGHT" });
  section(s, "Act 3 · The brain", C.blue);
  title(s, "A shadow beats dinner: the escape wire is the fastest in the fly");
  s.addImage({ path: m("flyDecides.gif"), x: M, y: 2.15, w: 8.0, h: 4.5 });
  card(s, 9.05, 2.15, W - M - 9.05, 4.5);
  s.addText([{ text: "Sugar says\n", options: { fontFace: F.body, fontSize: 20, color: C.dim } }, { text: "EAT\n\n", options: { fontFace: F.bold, fontSize: 34, color: C.green } }, { text: "A looming shadow says\n", options: { fontFace: F.body, fontSize: 20, color: C.dim } }, { text: "RUN", options: { fontFace: F.bold, fontSize: 34, color: C.red } }], T({ x: 9.4, y: 2.25, w: W - M - 9.75, h: 2.9, valign: "top" }));
  s.addText("Running wins, in milliseconds.", T({ x: 9.4, y: 5.35, w: W - M - 9.75, h: 0.9, fontFace: F.title, fontSize: 22, color: C.ink, valign: "top" }));
}
pres.writeFile({ fileName: path.join(__dirname, "_prototype.pptx") }).then((f) => console.log("wrote", f));
