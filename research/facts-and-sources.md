> Note: this is the original v1 outline and fact sheet. The current slide content lives in `presentation/build-deck.js`; file paths below are from v1.

# NVIDIA: The Wildest Month in Tech — class presentation (30 min)

Audience: classmates (high school / early college), many half-listening. Every slide must land its ONE point in 3 seconds: giant number or giant word, minimal text.
Date context: presenting early December 2026. Facts verified Nov 30, 2026. Use "alleged"/"reported" exactly where marked.

## Site structure (folder `site/`, plain HTML/CSS/JS, no build step, works offline by double-clicking)
- `site/index.html` — the deck (MANAGER owns). Arrow keys / click / swipe. Fullscreen. Slide counter + 30-min timer for presenter (press T). Press N for speaker notes overlay.
- `site/theme.css` — shared design tokens (MANAGER owns).
- `site/art/*.js` — signature animations (ARTIST owns): cpuGpu, stockStory, flyBrain; API `window.Art.<name>(el) -> {start, stop}`.
- `site/fly.html` — interactive fly-brain experiment (MANAGER owns). Deck slide 13 links to it.
- `site/quiz.html` — end quiz, works on phones (MANAGER owns). Final slide links to it + shows its URL.

## Design direction ("screaming")
- Dark: near-black #07080a background. Accent: electric green #76ff03 (do NOT use the NVIDIA logo or wordmark — this is a class project, not their branding). Alarm red #ff2d55 for scandal/danger. Gold #ffd60a for money.
- Type: huge condensed bold (e.g. "Anton"/"Bebas Neue" fallback to Impact, system-ui). Numbers 20–30vw tall.
- Motion: numbers count up on slide enter, glitch/shake on scandal slides, stock line that draws itself and crashes. Respect prefers-reduced-motion.
- No external network required (fonts: use local fallbacks; optional Google Fonts link is OK if it degrades gracefully).

## Timing
0–2 hook · 2–9 rise · 9–16 scandal · 16–22 fly-brain experiment · 22–26 what's next · 26–30 quiz.

## Slides (headline / support / note)
1. HOOK — "$5 TRILLION → ? → BACK" / "The world's most valuable chip company had the wildest month in tech history." / Notes: ask class "who's heard of NVIDIA?" hands up.
2. WHAT IS NVIDIA — "THEY SELL THE SHOVELS" / GPUs = the chips every AI (ChatGPT, Claude, Gemini) is trained on. Gold-rush metaphor visual: pickaxe → GPU.
3. WHY GPUs — "1 GENIUS vs 10,000 KIDS" / CPU = few smart cores; GPU = thousands of simple cores doing math at once. AI = trillions of simple multiplications. (animated dot grid)
4. THE RISE — "$5,000,000,000,000" / First company ever worth $5 trillion (Oct 29, 2025). Bigger than the GDP of every country except the US and China.
5. MONEY MACHINE — "$115.8 BILLION" in ONE quarter (Aug–Oct 2026), up 103% vs a year ago. $107.6B from data centers. Next quarter forecast: $130B.
6. THE CHIP — "VERA RUBIN" / New AI supercomputer platform (named after the astronomer who found evidence of dark matter). NVL72 = 72 GPUs in one rack, started shipping fall 2026. Successor to Blackwell.
7. THE DEALS — web of bets: $100B OpenAI plan (Sept 2025, later stalled/rethought), $5B into Intel (Sept 2025), $20B Groq deal (Dec 2025). "NVIDIA is funding its own customers" — circular-money debate.
8. CHINA TUG-OF-WAR — "CHIPS = WEAPONS" / US limits AI chip exports to China. Dec 2025 US allowed H200 sales with the government taking a cut; China pushed back on buying. NVIDIA's Q4 forecast assumes ZERO China data-center revenue.
9. TRANSITION — black screen, red text: "THEN... NOVEMBER 2026." (glitch)
10. SCANDAL TIMELINE (red) —
    - Nov 8: CEO Jensen Huang publicly apologizes for being unfaithful to his wife.
    - Reports (NYT): one relationship was allegedly with a person US officials assessed as a Chinese intelligence asset. ALLEGED — not proven.
    - Nov 12: Huang RESIGNS. CFO Colette Kress becomes interim CEO. Stock hits 52-week low.
    - Nov 17: Board says it does NOT intend to reinstate him.
    - Nov 23: Board REVERSES — Huang reinstated "after input from senior levels of the United States government." Stock surges.
    Notes: stick to facts; don't speculate about people's private lives; independent board investigation is still ongoing.
11. WHY IT MATTERS — "A COMPANY = ONE PERSON?" / Founder since 1993; when he left, ~$ hundreds of billions in value moved. Government involvement in a private company's CEO choice. Debate prompt: "Should a government help pick a CEO?" (show of hands)
12. THIS WEEK — "CONGRESS IS CALLING" / Dec 1–2: closed-door House committee interviews (Huang, then NVIDIA's general counsel). Dec 3: Huang to testify publicly before the Senate Banking Committee. Same week: NVIDIA's big GTC conference in Washington DC (Nov 30–Dec 3). Nov 30: NVIDIA announces stricter export-control compliance (tracking where its chips are deployed abroad).
13. EXPERIMENT INTRO — "LET'S BUILD A BRAIN" / Scientists mapped EVERY neuron in a fruit-fly brain: 139,255 neurons, ~50 million connections (FlyWire, Nature 2024). A computer model of that wiring predicted real fly behavior (Shiu et al., Nature 2024). March 2026: startup Eon Systems put a fly-brain model in a virtual fly body that walks, grooms and feeds (claim, not yet peer-reviewed). → LINK: open fly.html
14. (live in fly.html — ~6 min) Class predicts what the fly decides, we run it, we "cut" neurons and see behavior change.
15. BRAIN vs GPU — "20 WATTS vs 100,000+ WATTS" / Your brain runs on ~20 W (a dim light bulb). One AI server rack draws over 100 kW. A fly brain decides with 140k neurons; AI uses billions of parameters. NVIDIA's future may depend on learning from biology (efficiency).
16. WHAT'S NEXT — 3 big questions: Can AI demand keep doubling? Will China be open or closed? Will the leadership crisis end at the hearings?
17. STOCK REALITY CHECK — line draws: high ~$243 (Oct 2026) → ~$151 now (Nov 30), still one of the most valuable companies on Earth (~$3.6T).
18. QUIZ — "PHONES OUT" / big link to quiz.html + QR if possible. 10 questions.
19. THANKS / sources (small).

## Sources
- NVIDIA Q3 FY2027 results, Nov 17 2026 (investor.nvidia.com)
- NVIDIA CEO transition release, Nov 12 2026; reinstatement release Nov 23 2026
- CNBC live updates Nov 12 2026; Fox/Yahoo timeline Nov 30 2026; Motley Fool Nov 29–30 2026
- Dorkenwald et al. / Schlegel et al., FlyWire, Nature (Oct 2024); Shiu et al., Nature (2024)
- The Register / The Decoder on Eon Systems, Mar 2026
