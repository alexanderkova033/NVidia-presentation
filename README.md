# NVIDIA & Jensen Huang — class presentation

| Folder | What it is |
|---|---|
| `presentation/` | The PowerPoint deck (`NVIDIA_Presentation.pptx`), its generator (`build-deck.js`) and `media/` (animations as GIFs, CC-licensed photos) |
| `website/` | The interactive activities, opened from the deck or from phones |
| `website/fly-brain-lab/` | Fly-brain decision experiments (Act IV) |
| `website/trade-the-crisis/` | Team trading game on the real November 2026 headlines (Act III) |
| `website/quiz/` | End-of-talk phone quiz (`?stage` = projector mode) |
| `website/animations/` | Source of the animations (+ `export-tool/` that renders them to GIF) |
| `research/` | Fact sheet and sources |

**Rebuild the deck:** `cd presentation && npm install && node build-deck.js`

**Present:** keep the repo folder together — the deck's buttons open `website/…` locally, so they work offline.
For phones (quiz QR code) the site must be online: GitHub → Settings → Pages → Deploy from branch `main`, folder `/ (root)`.
