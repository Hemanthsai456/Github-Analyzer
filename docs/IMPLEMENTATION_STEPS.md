# v2.0 Recruiter-Signal Index — Implementation Steps

> **Reference Plan:** [RECRUITER_SCORING_PLAN.md](RECRUITER_SCORING_PLAN.md)  
> **Research Basis:** [REFERENCES.md](REFERENCES.md)  
> **Goal:** Transition GitHub Analyzer from the v1.0 700-pt vanity `GitScore` to the v2.0 1000-pt Recruiter-Signal Index (RSI) — incrementally, keeping the app compiling and runnable after every step.

---

## Progress Overview

| Step | Scope | Key Files | Status |
|---|---|---|---|
| **Step 1** | v2.0 Types & Two-Mode GitHub Data Layer | `src/lib/types.ts`, `src/lib/github.ts`, `src/app/api/analyze/route.ts` | ✅ Completed |
| **Step 2** | Deterministic 1000-pt Scoring Engine & Confidence Gate | `src/lib/git-score.ts`, `src/lib/types.ts`, `src/app/api/analyze/route.ts` | ✅ Completed |
| **Step 3** | Bounded AI Recruiter Brief (Zero LLM Numeric Scores) | `src/lib/gemini.ts`, `src/lib/types.ts`, `OverviewTab.tsx`, `RepositoriesTab.tsx` | ✅ Completed |
| **Step 4** | Recruiter-First Dashboard UI (4 Pillars + Proof Links) | `ScoreRing.tsx`, `OverviewTab.tsx`, `RepositoriesTab.tsx`, `page.tsx`, `dashboard/page.tsx`, `layout.tsx` | ✅ Completed |
| **Step 5** | User-Token Deep Scan Controls & Privacy Notice | `src/lib/client-settings.ts`, `SettingsModal.tsx`, `Navbar.tsx`, `dashboard/page.tsx` | ✅ Completed |
| **Step 6** | Docs Sync, Typecheck, Build & End-to-End Verification | `README.md`, `docs/SCORING.md`, `docs/API.md`, `docs/ARCHITECTURE.md` | ✅ Completed |

---

## Step 1 — v2.0 Types & Two-Mode GitHub Data Layer ✅

**What is delivered:**
- [x] **New v2.0 TypeScript interfaces** in `src/lib/types.ts` (backward-compatible with existing v1.0 `GitScoreResult` and `AIAnalysis` so the current UI keeps working until Steps 2–4).
- [x] **Two-Mode Token Handling & Private-Repo Safeguards** in `src/lib/github.ts`:
  - Accepts optional `{ userToken, includePrivateAggregate }` options.
  - **Mode 1 (Public Scan):** Uses server `process.env.GITHUB_TOKEN` (if set) or unauthenticated REST; safe `revalidate: 300` caching.
  - **Mode 2 (User-Token Deep Scan):** Uses user-supplied token with `cache: "no-store"`, verifies identity via `GET /user`, and **strictly filters `repo.private === false`** whenever `tokenOwner !== targetUsername`.
  - When `tokenOwner === targetUsername` and `includePrivateAggregate` is explicitly `true`, records only aggregate private repo counts (never exposes private repo names/code).
- [x] **Contributing Fork Detection:** Separates untouched forks from active/contributing forks (user authored commits on the fork), never inheriting upstream star counts.
- [x] **Flagship Repo Selection & Static Inspection (top 3–6 repos by substance):**
  - Git Trees API (`/git/trees/HEAD?recursive=1`) detects: automated tests, CI workflows (`.github/workflows/*.yml`), linters/formatters, Dependabot/Renovate, `SECURITY.md`, `CODEOWNERS`, `CONTRIBUTING.md`, OSI `LICENSE`, lockfiles, `Dockerfile`/`docker-compose`, multi-layer architecture signals (API/backend, data/schema/migrations, frontend/UI, deployment), and AI-agent config traces (`CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `AGENTS.md`).
  - Actions Runs API (`/actions/runs?per_page=5`) checks whether recent default-branch CI runs pass.
  - Raw workflow YAML check detects **SHA-pinned GitHub Actions** (`uses: ...@<40-char-sha>`).
  - Commit sampling (`/commits?per_page=30`) computes active commit days, author-vs-committer date skew, 48h burst concentration, and AI `Co-Authored-By` trailers.
- [x] **Full `README.md` Depth Parsing** for flagship repos (Overview/Architecture, Setup/Run, Env/Config, Usage/API, Demo/Screenshots) instead of a 600-char slice.
- [x] **Account / Profile README (`username/username`) Analysis** filtering out decorative SVG badge walls (`streak-stats`, `github-readme-stats`, trophy widgets) and checking for actionable recruiter navigation.
- [x] **Third-Party Collaboration Signals (REST Search API):** Merged external PRs, code reviews given, and closed issues — with clickable evidence URLs.
- [x] **Optional GraphQL `contributionsCollection` (365-day window):** Runs only with a token, queries `rateLimit { cost remaining resetAt }`, fetches `pinnedItems(first: 6)` and active weekly contribution counts without heavy nested `repositoriesContributedTo`.
- [x] **API Wiring** in `src/app/api/analyze/route.ts`: Accepts optional `githubToken` and `includePrivateAggregate` without logging or returning tokens.

**Review checkpoint:** Verify `npx tsc --noEmit` passes and existing `/api/analyze` continues returning valid responses.

---

## Step 2 — Deterministic 1000-pt Scoring Engine & Confidence Gate ⏳

- Implement `computeRecruiterScore(data: GitHubData): RecruiterScoreResult` in `src/lib/git-score.ts`:
  - **Pillar 1 — Engineering Craft & Production Hygiene (`350 pts`):** Flagship repo ratios for tests (`110`), CI/CD + passing runs (`100`), code quality/security + SHA-pinned actions/CODEOWNERS (`70`), reproducibility/releases (`60`), OSI license (`10`).
  - **Pillar 2 — Third-Party Validation & Collaboration (`300 pts`):** Diminishing-returns curves (`max * x / (x + k)`) for merged external PRs (`140`), substantive code reviews (`80`), and solved issues (`80`).
  - **Pillar 3 — Flagship System Depth & Ownership (`250 pts`):** Multi-layer end-to-end architecture (`90`), full README depth (`70`), substance-gated longevity (`50`), primary stack depth (`40`).
  - **Pillar 4 — Sustained Cadence & Recruiter Navigation (`100 pts`):** `username/username` README & navigation (`45`), burst-filtered active weeks (`40`), discounted fork/reuse context (`15`).
- Implement `INSUFFICIENT_PUBLIC_DATA` gate, `High` / `Medium` / `Low` confidence badge, `0.75x` burst/timestamp discount, AI-agent context flags, and neutral descriptive evidence profiles (no `"Newbie"` / `"Elite"` labels).

---

## Step 3 — Bounded AI Recruiter Brief (Zero LLM Numeric Scores) ⏳

- Remove all LLM-invented numeric score fields (`overallScore`, `careerReadinessScore`, `codingConsistency`, `documentationQuality`, `profileCompleteness`, `repoRatings.score`) from `src/lib/gemini.ts` and `AIAnalysis`.
- Ground `gemini-3.5-flash-lite` prompts strictly in deterministic pillar metrics, flagship evidence, and cited URLs (evidence-before-summary order, anti-verbosity guardrail).
- Ensure full dashboard works cleanly when `GEMINI_API_KEY` is absent.

---

## Step 4 — Recruiter-First Dashboard UI ⏳

- Update `ScoreRing.tsx` to display the `1000`-pt Recruiter-Signal Index (or neutral `INSUFFICIENT_PUBLIC_DATA` card), Confidence badge, and 4 independent pillar progress bars.
- Update `OverviewTab.tsx` with the **30-Second Recruiter Brief**, Integrity & AI-context notice, clickable proof links per pillar, and zero LLM numeric KPIs.
- Update `RepositoriesTab.tsx` to show flagship badges, contributing forks, test/CI/license pills, and qualitative AI notes (instead of `score/100`).
- Update `src/app/page.tsx` and `src/app/layout.tsx` copy from `700-pt GitScore` to `1000-pt Recruiter-Signal Index`.

---

## Step 5 — User-Token Deep Scan Controls & Privacy Notice ⏳

- Update `SettingsModal.tsx` with an optional **GitHub Personal Access Token** input (stored only in browser session/state or memory, never persisted on server), clear public-only scope guidance, and an opt-in *"Include my private repo aggregate stats"* toggle (applies only when `tokenOwner === targetUsername`).
- Pass optional `githubToken` and `includePrivateAggregate` from `dashboard/page.tsx` to `POST /api/analyze`.

---

## Step 6 — Docs Sync & Final Verification ⏳

- Update `README.md`, `docs/SCORING.md`, `docs/API.md`, and `docs/ARCHITECTURE.md` to document v2.0 accurately.
- Run `npx tsc --noEmit` and `npm run build` to confirm zero errors.
