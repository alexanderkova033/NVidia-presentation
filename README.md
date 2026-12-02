# NVIDIA & Jensen Huang — class presentation

| Folder | What it is |
|---|---|
| `presentation/` | The PowerPoint deck (`NVIDIA_Presentation.pptx`), its generator (`build-deck.js`), `speaker-scripts.md` (scripts for the three speakers, generated from the slide notes) and `media/` (animations as GIFs, CC-licensed photos) |
| `website/` | The interactive activities, opened from the deck or from phones and iPads |
| `website/fly-brain-lab/` | Fly-brain decision experiments (Part 2) |
| `website/trade-the-crisis/` | Team trading game on the real November 2026 headlines (Part 3) |
| `website/quiz/` | End-of-talk quiz for phones and iPads (`?stage` = projector mode) |
| `website/animations/` | Source of the animations (+ `export-tool/` that renders them to GIF) |
| `research/` | Fact sheet and sources |

**Rebuild the deck:** `cd presentation && npm install && node build-deck.js`

**Present:** the deck's buttons open the live site (needs internet), so any speaker can present from their own laptop. Each speaker's script is in `presentation/scripts/`.
For phones and iPads (quiz QR code) the site must be online: GitHub → Settings → Pages → Deploy from branch `main`, folder `/ (root)`.

**Test everything:** `node tests/run-all.js` (fly-brain behaviours, every web page on desktop/iPad/phone, quiz & game facts, deck build and links).
