# GitHub Analyzer — GitHub Profile Intelligence & Recruiter Audit

GitHub Analyzer is a Next.js 15 web application that analyzes any public GitHub profile to produce a **700-point deterministic `GitScore`**, an **AI-powered recruiter critique & brand rewrite** (via Google Gemini 2.5 Flash), a **per-repository audit**, and an **actionable project roadmap**.

---

## Features

- **1000-Point Deterministic Recruiter-Signal Index (v2.0)**: Evaluates 4 independent, evidence-linked pillars (`Engineering Craft & Hygiene`, `Third-Party Validation & Collaboration`, `Flagship System Depth & Ownership`, `Recruiter Navigation & Cadence`) with zero LLM dependency, clickable proof links, a Confidence badge, and an `INSUFFICIENT_PUBLIC_DATA` state for sparse/private-work profiles.
- **AI Recruiter Critique (`gemini-3.5-flash-lite`)**: Generates a 30-second recruiter first impression, detailed assessment, top 5 strengths/weaknesses, missing skills, and per-repo ratings.
- **Brand Rewrite Studio**: Rewrites your GitHub bio, LinkedIn headline & About section, and generates a complete GitHub profile `README.md` template.
- **Repository Audit & Roadmap**: Inspects non-fork repositories, fetches `README.md` excerpts via `raw.githubusercontent.com` (zero GitHub API rate-limit cost), and generates tailored portfolio project ideas.
- **Two-Mode GitHub Token Handling & Privacy Guards**: Mode 1 runs public scans (using optional server `GITHUB_TOKEN` or unauthenticated fallback). Mode 2 lets users supply their own GitHub PAT (`sessionStorage`, `cache: "no-store"`) for 5,000 req/hr + GraphQL Deep Scans while strictly stripping cross-user private repos.

---

## Tech Stack

- **Framework**: Next.js 15 (`App Router`, React 19, TypeScript 5.8)
- **Styling**: Tailwind CSS v4, `lucide-react`
- **AI**: Google Gemini API (`gemini-3.5-flash-lite`)
- **Data**: GitHub REST API v3 & `raw.githubusercontent.com`
- **Database/Config (optional)**: `@supabase/supabase-js`, `@supabase/ssr`

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and add your keys:

```bash
cp .env.example .env
```

- `GEMINI_API_KEY` *(required for AI insights)* — Google AI Studio / Gemini API key (`AQ...` or `AIza...`).
- `GITHUB_TOKEN` *(recommended)* — GitHub Personal Access Token (`public_repo` read-only) to increase the GitHub API rate limit from **60 req/hr** to **5,000 req/hr**.

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), enter any GitHub username or profile URL (e.g., `octocat` or `https://github.com/octocat`), and inspect the dashboard.

### 4. Build & Lint

```bash
npm run lint
npm run build
npm run start
```

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md) — App Router structure, data flow, and component breakdown.
- [Scoring System (v2.0 Recruiter-Signal Index)](docs/SCORING.md) — Exact breakdown of the 1000-point 4-pillar deterministic rubric.
- [Implementation Steps](docs/IMPLEMENTATION_STEPS.md) — Completed v2.0 implementation tracker.
- [Recruiter-POV Scoring Plan (v2.0)](docs/RECRUITER_SCORING_PLAN.md) — Draft plan for the 1000-point Recruiter-Signal Index.
- [API Reference](docs/API.md) — Request/response contracts for `/api/analyze` and `/api/ideas`.
- [Research & References](docs/REFERENCES.md) — Empirical papers, standards, and compliance sources behind the scoring design.

---

## Project Structure

```text
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/route.ts   # POST: GitHub fetch + GitScore + Gemini analysis
│   │   │   └── ideas/route.ts     # POST: AI portfolio project idea generator
│   │   ├── dashboard/page.tsx     # Main analysis dashboard
│   │   ├── layout.tsx             # Root layout & metadata
│   │   └── page.tsx               # Landing page & profile search
│   ├── components/
│   │   ├── BrandStudioTab.tsx     # Bio, LinkedIn, and profile README generator
│   │   ├── Navbar.tsx             # Top navigation & settings trigger
│   │   ├── OverviewTab.tsx        # Category breakdown & AI KPIs
│   │   ├── RepositoriesTab.tsx    # Per-repo inspection & ratings
│   │   ├── RoadmapTab.tsx         # Actionable project roadmap & idea generator
│   │   ├── ScoreRing.tsx          # 700-pt circular score visualization
│   │   └── SettingsModal.tsx      # Client-side Gemini API key settings
│   └── lib/
│       ├── gemini.ts              # Gemini 3.5 Flash Lite structured JSON prompt & client
│       ├── git-score.ts           # Deterministic 700-pt GitScore engine
│       ├── github.ts              # URL parser, GitHub API & README fetcher
│       ├── types.ts               # Shared TypeScript interfaces
│       └── utils.ts               # Styling & utility helpers
├── docs/                          # Project documentation
├── supabase/                      # Supabase config & migrations
├── .env.example                   # Environment variable template
└── .gitignore                     # Git ignore rules
```

---

## Security & Privacy Notes

- Never commit `.env` or real API keys.
- `GITHUB_TOKEN` is read only on the server (`src/lib/github.ts`) and never exposed to the client.
- If `GEMINI_API_KEY` is not set in `.env`, users can optionally enter a key in the Settings modal, which is sent only in the `POST` body to `/api/analyze` and `/api/ideas`.

---

## License

All Rights Reserved — Copyright (c) 2026 Hemanth Sai Charagundla. See [LICENSE](LICENSE) for details. No part of this repository may be copied, modified, redistributed, or used without prior written permission.
