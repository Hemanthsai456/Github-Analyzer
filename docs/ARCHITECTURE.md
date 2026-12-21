# Architecture Overview

GitHub Analyzer is built on **Next.js 15 (App Router)** with a clear separation between public GitHub data collection, deterministic scoring, and optional LLM-powered career coaching.

---

## High-Level Data Flow

```text
User Input (username / github.com URL)
        │
        ▼
  parseGithubUrl()               [src/lib/github.ts]
        │
        ▼
  POST /api/analyze              [src/app/api/analyze/route.ts]
        ├──► fetchGitHubData()   -> GitHub REST API (/users, /repos)
        │                        -> raw.githubusercontent.com (README.md)
        ├──► computeGitScore()   -> Deterministic 700-pt scoring [src/lib/git-score.ts]
        └──► runGeminiAnalysis() -> Gemini 3.5 Flash Lite JSON schema [src/lib/gemini.ts]
        │
        ▼
  FullReport JSON -> Dashboard UI [src/app/dashboard/page.tsx]
```

---

## Key Modules

### 1. Data Ingestion (`src/lib/github.ts`)
- **`parseGithubUrl(input)`**: Normalizes `@username`, plain `username`, or `https://github.com/username` URLs, validates against GitHub's username regex, and rejects reserved GitHub paths (`explore`, `settings`, `topics`, etc.).
- **`fetchGitHubData(username)`**:
  - Fetches profile metadata from `GET /users/{username}` (with `next: { revalidate: 300 }` caching).
  - Paginates `GET /users/{username}/repos?per_page=100&sort=updated` up to 5 pages (500 repos), filtering out forks while tracking `forkCount`.
  - Selects the top 12 non-fork repos by star count as `pinned`.
  - Batch-fetches `README.md` / `readme.md` directly from `raw.githubusercontent.com` in batches of 15 (consuming zero `api.github.com` rate-limit quota) and stores a 600-character excerpt.
  - Aggregates language counts, total stars, total forks, and 12-week push activity.

### 2. Deterministic Scoring (`src/lib/git-score.ts`)
- Computes 5 independent category scores (each clamped `0–140`, summing to `0–700`) and assigns a display tier. See [SCORING.md](SCORING.md) for exact formulas.

### 3. AI Analysis (`src/lib/gemini.ts`)
- Calls `gemini-3.5-flash-lite` (`generateContent`) with `responseMimeType: "application/json"` and a strict `responseSchema` matching `AIAnalysis` in `src/lib/types.ts`.
- Gracefully degrades if `GEMINI_API_KEY` is missing or fails: `/api/analyze` still returns `github` and `gitScore` with `ai: null` and a descriptive `aiError`.

### 4. Dashboard UI (`src/app/dashboard/page.tsx` & `src/components/*`)
- **`ScoreRing.tsx`**: Displays the circular 700-point `GitScore` summary and interactive category breakdown.
- **`OverviewTab.tsx`**: Renders category bars, AI KPI strip, strengths, weaknesses, and recruiter impressions.
- **`RepositoriesTab.tsx`**: Lists repositories with metadata and per-repo AI ratings.
- **`BrandStudioTab.tsx`**: Provides copyable GitHub bio, LinkedIn headline/About, and GitHub profile README markdown.
- **`RoadmapTab.tsx`**: Displays the 4-step improvement roadmap and calls `/api/ideas` to generate custom portfolio project ideas.
