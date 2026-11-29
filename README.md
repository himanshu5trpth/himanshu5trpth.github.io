<img src="public/icon-192.png" alt="Himanshu Tripathi HT Crest" width="76" height="76" align="right" />

# HIMANSHU TRIPATHI Academic Website

[![Visit Live Website](https://img.shields.io/badge/Live%20Website-himanshu5trpth.github.io-0B4EA2?style=flat)](https://himanshu5trpth.github.io/)
[![Deploy to GitHub Pages](https://github.com/himanshu5trpth/himanshu5trpth.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/himanshu5trpth/himanshu5trpth.github.io/actions/workflows/deploy.yml)
[![Apache-2.0 Code License](https://img.shields.io/badge/Code%20License-Apache--2.0-1B6B38?style=flat)](LICENSE)
[![All Rights Reserved Assets](https://img.shields.io/badge/Icons%20and%20Media-All%20Rights%20Reserved-B65437?style=flat)](LICENSE-ASSETS.md)

The live website is published at [himanshu5trpth.github.io](https://himanshu5trpth.github.io/). This repository maintains the static academic homepage of Himanshu Tripathi, Ph.D. Student in Computer Science in the PATENT Lab and BRAINS Lab at The University of Alabama. The overview below introduces [system architecture](#architecture-overview), [interactive knowledge exploration](#interactive-research-tools), [spreadsheet content updates](#workbook-schema), [build execution](#build-and-deployment), and [licensing terms](#licensing-terms).

---

## Architecture Overview

This section summarizes the static site stack, navigation layout, and privacy checks. We examine [the rendering pipeline](#static-rendering-and-navigation), [publication metadata](#publications-teaching-and-updates), and [build safety gates](#build-safety-gates) so contributors can trace how source files turn into HTML pages.

### Static Rendering and Navigation

The site utilizes Astro for static generation, React for interactive panels, Tailwind CSS for layout rules, and Three.js for WebGL graphics. Visual tokens adapt between light editorial paper and warm charcoal dark surfaces from the active browser theme preference, paired with one top-right switch for manual override. On screens wider than 767 pixels, navigation collapses into a vertical icon rail on the left edge, and on narrower screens it shifts to a rounded bottom bar across Home, Research, Publications, Teaching, and Updates. Scrolling past a boundary waits 320 milliseconds to filter arrival inertia and advances after one or two deliberate extra scrolls. Having examined navigation flow, we next inspect how scholarly records and teaching pages are rendered.

### Publications, Teaching, and Updates

Every visible publication entry generates a card on the publications directory along with an individual route containing Highwire citation tags, Schema.org ScholarlyArticle JSON-LD, and downloadable BibTeX records. A top toggle separates publications from patent records while displaying citation and h-index counts only on the publications view. Teaching entries render from a dedicated spreadsheet tab that tracks course assistantships, hands-on workshops, recorded walkthroughs, and future teaching assessments, linking educational-AI papers alongside classroom formats. Next we examine the automated checks that protect private files before publication.

### Build Safety Gates

Two Node scripts guard every build against malformed input and accidental file exposure. First, the workbook validator rejects spreadsheet formulas, invalid dates, unrecognized URL schemes, hidden sheets, and broken parent references. Second, the post-build verifier rejects any build output directory containing Excel workbooks, PDFs, Python scripts, or curriculum vitae routes, keeping raw contact details confined to mailto links. These architecture constraints support the interactive graph components presented in the following section.

---

## Interactive Research Tools

This section explains how publications form a three-dimensional graph and why hybrid symbolic inference outperforms hosted models on static pages. We examine [graph construction](#directed-heterogeneous-knowledge-graph), [relevance scoring](#client-side-idea-relevance-scoring), and [why rule-based PageRank and fuzzy logic maximize efficiency](#why-rule-based-pagerank-and-fuzzy-logic-maximize-efficiency).

### Directed Heterogeneous Knowledge Graph

During validation, the build script converts every visible publication row into connected nodes representing papers, research areas, authors, venues, years, concepts, methods, datasets, metrics, findings, contributions, and limitations. For example, a paper evaluated on MIMIC-IV emits dataset, metric, and finding nodes bridged to curated ontology nodes across five research worlds. A Three.js renderer maps these entities onto concentric spherical shells with viewport auto-fit sizing, smooth zoom controls including an inside-sphere view, staggered edge pulses, and click-to-trace shortest path search. This structured graph supplies the network topology evaluated by the client-side scoring module.

### Client-Side Idea Relevance Scoring

When a visitor enters a topic string in the Idea Matcher, the browser computes entity and publication alignment locally without contacting external servers. The scoring engine combines domain concept axes, IDF-weighted character subword n-grams, and stemmed term frequencies with exact keyword matching, then diffuses initial weights through Personalized PageRank at damping factor 0.85 across forward and reverse graph edges. Evidence combination via certainty-factor propagation inspired by Stanford MYCIN feeds a nine-rule Mamdani fuzzy inference engine that defuzzifies alignment through center-of-gravity integration and exports live JSON rules. We next examine why this combination achieves maximum efficiency under static hosting constraints.

### Why Rule-Based PageRank and Fuzzy Logic Maximize Efficiency

Static GitHub Pages hosting provides zero server runtime and zero GPU memory, making hosted dense vector databases and remote LLM rerankers impractical in latency, cost, and availability. First, hybrid lexical vectors paired with sparse Personalized PageRank execute in linear graph edge time and finish in milliseconds inside browser JavaScript because the full corpus contains hundreds of entities rather than millions of web documents. For instance, a short query on clinical guideline auditing traverses shared MIMIC-IV and method nodes through multi-hop random walks to retrieve relevant sepsis findings even when surface phrasing differs.

Second, rule-based Certainty-Factor Propagation replaces opaque linear weight sums with bounded associative evidence reinforcement inspired by Stanford MYCIN. Additive scoring lets noisy single-signal overlaps mask weak coverage, whereas certainty-factor rules require corroboration across lexical similarity, keyword hits, and Personalized PageRank diffusion while keeping posterior entity probabilities strictly between zero and one. Every matched publication lists the exact rules that fired, giving readers direct provenance instead of an unexplainable embedding cosine value.

Third, Mamdani Fuzzy Inference prevents sharp cutoff artifacts near fixed numerical thresholds. When a submitted idea bridges software engineering and clinical safety, linguistic sets (`Distinct`, `Tangential`, `Adjacent`, `Strong`, and `Direct`) evaluated across nine deterministic IF-THEN rules preserve smooth sensitivity and compute a repeatable center-of-gravity percentage on 0 to 100. Storing rules as inspectable objects rather than trained neural weights keeps bundle size minimal and traces every computed score back to [the workbook schema](#workbook-schema) below.

---

## Workbook Schema

This section specifies how spreadsheet edits update the website without source code changes. We document the [repository layout](#repository-layout) and [the six-sheet configuration](#six-sheet-configuration) so recurring monthly maintenance stays predictable across every publication and teaching update.

### Repository Layout

All static content inputs, build scripts, and interface modules reside inside focused directories under the root folder.

```text
.
├── .github/workflows/deploy.yml   # GitHub Actions validate, test, build, and Pages deploy
├── colab/build_and_preview.ipynb  # Optional Colab build and preview notebook
├── content/
│   └── profile.xlsx               # Single-source workbook across six sheets
├── public/                        # HT icon pack, web manifest, and public figures
├── scripts/
│   ├── seed-workbook.mjs          # Workbook generator from canonical records
│   ├── validate-workbook.mjs      # Schema validator and Knowledge Graph extractor
│   ├── test-validator.mjs         # Automated workbook rejection tests
│   └── verify-dist.mjs            # Post-build artifact and privacy check
├── src/
│   ├── components/                # Navigation, Knowledge Graph, fuzzy chart, and cards
│   ├── data/site.ts               # Core profile identity, education, and talk metadata
│   ├── layouts/BaseLayout.astro   # Base document layout, ambient canvas, and SEO tags
│   ├── lib/                       # Data loader, BibTeX formatting, and relevance engine
│   ├── pages/                     # Home, Research, Publications, Teaching, Updates, and 404
│   └── styles/global.css          # Editorial typography and floating-card rules
├── astro.config.mjs
├── LICENSE
├── LICENSE-ASSETS.md
├── package.json
└── tsconfig.json
```

Each change inside the workbook directory propagates through the pipeline scripts listed above. We now detail each sheet inside `content/profile.xlsx`.

### Six-Sheet Configuration

Six sheets store all academic records, metrics, curated ontology bridges, patents, news updates, and teaching entries.

| Sheet | Purpose | Updated Site Surfaces |
| :--- | :--- | :--- |
| `Scholar` | Publications, preprints, abstracts, contributions, and limitations | Publications list, individual paper routes, BibTeX, and 3D Knowledge Graph |
| `News & Events` | Talks, conference sessions, acceptances, and social posts | Homepage Updates block and `/news/` archive |
| `Ontology KG` | Curated world types, concepts, methods, evidence gates, and open problems | 3D Research Knowledge Graph and JSON rule inspector |
| `Profile Metrics` | Citations, h-index, footer update month, sample queries, and quick entity terms | Citation boxes, footer date, query chips, and entity jump terms |
| `Patents` | Granted patents and published applications | Homepage patent list and `/publications/` Patents view |
| `Teaching` | Recorded walkthrough videos, TA courses, workshops, and teaching assessments | `/teaching/` course, workshop, video, and assessment cards |

For instance, adding one row with entry type `video` or `assessment` in the `Teaching` sheet renders a new card on `/teaching/` on the next build. Having defined the workbook structure, we next outline deployment and local verification steps.

---

## Build and Deployment

This section covers automatic publishing to [himanshu5trpth.github.io](https://himanshu5trpth.github.io/) along with local and cloud verification workflows. Pushing commits to `main` triggers `.github/workflows/deploy.yml`, which installs packages, validates `content/profile.xlsx`, runs validator regression tests, builds all static pages, verifies privacy constraints on `dist/`, and deploys to GitHub Pages. Contributors testing edits before pushing can run `colab/build_and_preview.ipynb` in Google Colab or run the local Node commands below, leading directly to the repository license boundaries in the final section.

```bash
npm ci
npm run validate
npm run test:workbook
npm run build
npm run preview
```

---

## Licensing Terms

This closing section defines the split license separating reusable software from personal visual marks and biographical data. Source code, styles, build scripts, and GitHub workflow configuration under `src/`, `scripts/`, `.github/`, and `colab/` follow [the Apache License 2.0](LICENSE), which explicitly excludes trade names, trademarks, and logos under Section 6. The personal `HT` crest icon pack (`public/favicon.svg`, `public/favicon.ico`, `public/apple-touch-icon.png`, `public/icon-192.png`, `public/icon-512.png`, `public/site.webmanifest`), photographs under `public/assets/`, and personal academic records in `content/profile.xlsx` and `src/data/site.ts` remain Copyright 2026 Himanshu Tripathi with All Rights Reserved under [the asset rights notice](LICENSE-ASSETS.md). Anyone adapting this codebase must replace the icon pack, photographs, and personal data before publishing on [himanshu5trpth.github.io](https://himanshu5trpth.github.io/) or another domain.
