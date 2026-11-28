<img src="public/icon-192.png" alt="Himanshu Tripathi HT Crest" width="76" height="76" align="right" />

# Himanshu Tripathi — Academic Homepage (`himanshu5trpth.github.io`)

[![Deploy to GitHub Pages](https://github.com/himanshu5trpth/himanshu5trpth.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/himanshu5trpth/himanshu5trpth.github.io/actions/workflows/deploy.yml)
[![Live Site](https://img.shields.io/badge/Live-himanshu5trpth.github.io-0B4EA2?style=flat)](https://himanshu5trpth.github.io/)
[![License: Apache-2.0](https://img.shields.io/badge/Code%20License-Apache--2.0-1B6B38?style=flat)](LICENSE)
[![Assets: All Rights Reserved](https://img.shields.io/badge/Icons%20%26%20Media-All%20Rights%20Reserved-B65437?style=flat)](LICENSE-ASSETS.md)

Static academic portfolio for **Himanshu Tripathi**, Ph.D. Student in Computer Science in the **PATENT Lab**, Department of Computer Science, The University of Alabama. Built with Astro, React, Tailwind CSS, and Three.js, driven from a single Excel workbook (`content/profile.xlsx`) and deployed automatically to GitHub Pages.

---

## Core Features

- **Editorial Typography & Floating-Card Layout:** Self-hosted `Source Serif 4` display headings, `Newsreader` justified body prose, `STIX Two Text` scientific subheadings, `Source Sans 3` interface controls, and `JetBrains Mono` for BibTeX and tabular metrics. Content sections sit inside separated floating cards over a subtle per-tab scroll-reactive HTML5 `<canvas>` domain background.
- **Responsive Adaptive Navigation & Bi-Directional Page Flow:**
  - Desktop and tablet (`>= 768px`): Left-edge collapsible vertical icon rail that expands on hover (`Home`, `Research`, `Publications`, `Teaching`, `Updates`).
  - Mobile (`< 768px`): Floating rounded bottom tab bar using the same five icons and active highlight style.
  - Sticky shrinking name headband paired with rest-gated bi-directional overscroll transitions (`Home <-> Research <-> Publications <-> Teaching <-> Updates`). Scrolling upward into a previous tab lands at the bottom of that tab for continuous flow; normal scrolling to the bottom of a page never triggers accidental switches.
- **Directed Heterogeneous 3D Research Knowledge Graph (`ResearchOntologySphere.tsx`):**
  - GPU-accelerated Three.js renderer (`THREE.Points` + shared `THREE.LineSegments`) automatically generated at build time from `content/profile.xlsx` (extracting Papers, Research Areas, Authors, Venues, Timelines, Concepts, Methods, Datasets/Standards, Artifacts, Metrics/Evidence, Technical Terms, Findings, Contributions, Limitations, and curated Ontology KG nodes).
  - Geometric auto-fit framing (`ResizeObserver`) for mobile, tablet, laptop, and wide desktop screens, smooth camera zoom including flying inside the multi-shell sphere (`+`, `−`, `Inside`, `Fit`, wheel/pinch zoom), and viewport-entry rotation.
  - Staggered tapered light-beam pulses streaming along directed edges in idle state (zero circular pulse dots).
  - Unobstructed 3D viewport: entity inspector docks cleanly below the canvas in inline mode and in the right-hand column in expanded full-screen mode.
  - **Click-to-Trace Shortest Path Search (BFS):** Pick any two entities directly on the 3D sphere (or via search boxes) to highlight and stream pulses along the shortest hop-by-hop walk between them.
- **Client-Side Neuro-Symbolic Idea Relevance Explorer (`kgRelevanceEngine.ts` + `FuzzyCentroidChart.tsx`):**
  - Runs 100% client-side in the browser with zero backend servers.
  - **Hybrid Lexical–Semantic Vectorization & Keyword Selection:** Combines normalized domain concept axes, IDF-weighted character 3/4-gram subword vectors, and stemmed TF-IDF vectors with explicit keyword/phrase scoring.
  - **Personalized PageRank (PPR, damping $d = 0.85$):** Diffuses query teleportation weights across directed and reverse graph edges to surface structurally central multi-hop neighbors.
  - **Certainty-Factor Evidence Propagation:** Combines lexical–semantic, keyword, and PPR evidence rules via certainty-factor algebra inspired by [Stanford's MYCIN experiments](https://www.shortliffe.net/Buchanan-Shortliffe-1984/MYCIN%20Book.htm) (Shortliffe & Buchanan, 1975/1984) to compute entity posterior relevance probabilities and call supporting publications.
  - **Mamdani Fuzzy Inference & Interactive Centroid Chart:** Evaluates a 9-rule IF–THEN rule base with centroid (Center of Gravity) defuzzification, rendered with a soft pastel gradient bar, interactive scrubbable SVG membership chart, hoverable rule-trapezoid highlighting, and a live **Rules & Ontology JSON** viewer with copy/download actions.
- **Publications, Patents, Teaching, Talk & Updates:**
  - Centered `Publications | Patents` horizontal tab switcher above the centered paper citations box (`Citations`, `h-index`, `Papers`) on `/publications/`.
  - Dedicated `/publications/<slug>/` page for every paper with Highwire Press `citation_*` metadata, Schema.org `ScholarlyArticle` JSON-LD, BibTeX copy/download, and optional figures.
  - Dedicated `/teaching/` page driven 100% by the `Teaching` Excel sheet (`video`, `course`, `workshop`, `assessment` rows) alongside linked educational-AI publications (`ACE-TA`, `Virtual Teaching Assistants in Petroleum Engineering`, `BarkPlug 2.0`, `From Questions to Insightful Answers`).
  - Lightweight click-to-play YouTube facade for recorded seminar talks and teaching demonstrations, search-result-style LinkedIn/photo preview cards on `/news/`, and a custom symmetrical Neuro-Symbolic `HT` crest favicon suite (`public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`).
- **Privacy & Integrity Gates:**
  - `scripts/validate-workbook.mjs` blocks spreadsheet formulas, invalid dates/enums, hidden rows/sheets, unsafe URLs, and path traversal.
  - `scripts/verify-dist.mjs` fails the build if any `.pdf`, `.xlsx`, `/cv/` route, or raw source script leaks into `dist/`.
  - Contact email is exposed only as a `Send Email` (`mailto:`) link rather than printed raw text; CV is available upon request only.

---

## Repository Structure

```text
.
├── .github/workflows/deploy.yml   # Automated validate -> test -> build -> GitHub Pages deploy
├── colab/build_and_preview.ipynb  # Optional Google Colab cloud build & preview notebook
├── content/
│   └── profile.xlsx               # Single-source-of-truth 6-sheet workbook
├── public/                        # Static icons, manifest, and public images (assets/public/)
├── scripts/
│   ├── seed-workbook.mjs          # Generates or resets content/profile.xlsx from canonical records
│   ├── validate-workbook.mjs      # Validates workbook & extracts .generated/profile-data.json + KG
│   ├── test-validator.mjs         # Automated regression tests for workbook validation rules
│   └── verify-dist.mjs            # Post-build integrity & privacy verification on dist/
├── src/
│   ├── components/                # Header, Footer, PaperCard, PublicationExplorer, KG Sphere, FuzzyChart, Flow
│   ├── data/site.ts               # Core identity, research threads, education, talk metadata
│   ├── layouts/BaseLayout.astro   # Base document layout, ambient canvas, rail, and SEO/Highwire tags
│   ├── lib/                       # content.ts (typed loader + BibTeX/JSON-LD) & kgRelevanceEngine.ts
│   ├── pages/                     # Home, Research, Publications, Paper Details, Teaching, Updates, 404, robots.txt
│   └── styles/global.css          # Editorial typography, floating cards, rail, and transition choreography
├── astro.config.mjs
├── LICENSE                        # Apache-2.0 for source code (includes Section 6 Trademark clause)
├── LICENSE-ASSETS.md              # All Rights Reserved for HT icon pack, photos & personal content
├── package.json
└── tsconfig.json
```

---

## Single-Excel Update Workflow (`content/profile.xlsx`)

All recurring content updates happen inside **`content/profile.xlsx`** (6 sheets) without modifying source code:

| Sheet | Purpose | Auto-Updated Site Surfaces |
| :--- | :--- | :--- |
| **`Scholar`** | Publications, preprints, thesis, abstracts, contributions, limitations | `/publications/`, individual `/publications/<slug>/` pages, BibTeX, paper counts, and the entire 3D Knowledge Graph |
| **`News & Events`** | Talks, conference presentations, paper announcements, LinkedIn posts | Homepage Updates card and `/news/` chronological log |
| **`Ontology KG`** | Curated world types, concepts, methods, evidence gates, limitations, open problems | Merged directly into the 3D Research Knowledge Graph and `Rules & JSON` viewer |
| **`Profile Metrics`** | Key-value metrics (`citations`, `h_index`, `last_updated`, `sample_queries`) | Citations & h-index boxes, footer date, and clickable Idea Matcher sample queries |
| **`Patents`** | Granted patents and published applications | Homepage Patents list and `/publications/` Patents tab |
| **`Teaching`** | Recorded teaching videos, TA courses, hands-on workshops, and teaching assessments (`entry_type`: `video`, `course`, `workshop`, `assessment`) | `/teaching/` page (auto-renders new videos, courses, workshops, and assessment cards) |

---

## Build, Validate & Deploy

### GitHub Pages (Automatic)
1. Push repository contents to the `main` branch of `himanshu5trpth/himanshu5trpth.github.io`.
2. Under **Settings -> Pages -> Build and deployment**, set **Source** to **GitHub Actions**.
3. Every push runs `.github/workflows/deploy.yml` (`npm ci` -> `npm run validate` -> `npm run test:workbook` -> `npm run build` -> upload & deploy `dist/`).

### Local or Google Colab Cloud Preview
- **Google Colab:** Open [`colab/build_and_preview.ipynb`](colab/build_and_preview.ipynb) and run Cells 1–4 to install Node 22 in Colab, validate, test, build, and preview live without installing dependencies locally.
- **Local CLI:**
  ```bash
  npm ci
  npm run validate
  npm run test:workbook
  npm run build
  npm run preview
  ```

---

## License

- **Code & Build Pipeline (`src/`, `scripts/`, `.github/`, `colab/`, config files):** Licensed under the [Apache License 2.0](LICENSE) (which explicitly excludes trademark/logo rights under Section 6).
- **Personal Icon Pack (`HT` Crest), Photographs & Biographical/Academic Content (`public/favicon*`, `public/icon*`, `public/apple-touch-icon.png`, `public/assets/`, `content/profile.xlsx`, `src/data/site.ts`):** Copyright © 2026 Himanshu Tripathi — **All Rights Reserved**. See [LICENSE-ASSETS.md](LICENSE-ASSETS.md). Anyone adapting this template must replace the icon pack, photos, and personal content with their own.
