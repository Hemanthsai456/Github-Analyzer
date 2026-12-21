# Plan: Recruiter-POV Scoring System (v2.0 — Recruiter-Signal Index)

> **Status:** Updated Plan for Review (No source code modified yet)  
> **Project:** GitHub Analyzer  
> **Research Basis:** See [Research & References](REFERENCES.md) for full citations (Marlow et al., Saha et al., StarScout, Robbes et al., Montandon et al., Trockman et al., OpenSSF, GitHub API Changelogs, and AI-hiring regulations).

---

## 1. Core Architectural Principles

1. **Zero Hard Dependency on Gemini API:**
   - **100% of data retrieval, repo inspection, and scoring math is deterministic** (GitHub REST/GraphQL + static file/tree heuristics). The analyzer works fully even with **no `GEMINI_API_KEY`**.
   - Gemini (`gemini-3.5-flash-lite`) is **strictly optional** for natural-language synthesis (30-second recruiter summary, Bio/LinkedIn rewrite, custom project ideas) and **never invents numeric scores**.
2. **Active Forks Counted on Real Contribution:**
   - **Untouched forks** (`pushed_at <= created_at` or 0 user commits/PRs) are **ignored (0 pts)** so empty forks never inflate repo counts.
   - **Contributing forks** (where the user authored commits or opened PRs back to `parent`) **are evaluated**, scored strictly on the **user's own commits and PRs**—never inheriting the upstream repository's stars or size.
3. **Proportional, Ratio & Smooth-Curve Scoring (No Naive Cliffs):**
   - **No cliff saturation** (e.g., `2 PRs != 140 pts`). Count-based signals use smooth diminishing-returns curves:
     $$\text{score}(x) = \text{max} \times \frac{x}{x + k}$$
     *(For example, with $k = 5$: 2 PRs = 29%, 5 PRs = 50%, 10 PRs = 67%, 20 PRs = 80%.)*
   - **Percentage/ratio across flagship repos** for engineering hygiene (`% with tests`, `% with passing CI`, `% with lockfiles`).
   - **Substance-gated longevity**: Time span ($\ge 30\text{–}90$ days) is multiplied by a substance factor (active coding days, commit/PR depth) so 10 tiny commits over 3 months cannot earn full longevity credit.
   - **No inflated boilerplate weights**: `LICENSE` presence is capped at **10 pts** (not 50 pts), and raw commit count (`100 commits = 100 pts`) is never scored linearly.
4. **Two-Mode Retrieval & Strict Private-Repo Protection:**
   - **Server `.env` `GITHUB_TOKEN` is optional** (if removed in production, unauthenticated REST still supports lightweight public scans up to 60 req/hr; if kept in `.env`, use a **public-only read-only** token).
   - **User-Token Deep Analysis** lets a user supply their own `GITHUB_TOKEN` + username to unlock 5,000 req/hr + GraphQL using **their** quota, with strict privacy isolation (see Section 4).

---

## 2. The 4-Pillar Scoring Model (`0–1000` Recruiter-Signal Index)

Every profile is evaluated across **4 independent pillars** (each also reported `0–100%` so vanity/navigation can never hide missing craft or collaboration):

### Pillar 1: Engineering Craft & Production Hygiene — `350 pts (35%)`
*Recruiter question: "Does this person write maintainable, tested, production-ready code?"*  
Measured as **ratios across the top 3–6 flagship repos** (non-fork substantial repos + active contributing forks):

| Sub-Signal | Max Pts | Proportional / Ratio Formula |
|---|---:|---|
| **Automated Tests** | **110** | `(% of flagship repos with real test files/dirs + test script in manifest) * 110` |
| **Working CI/CD Pipelines** | **100** | `(% with .github/workflows/*.yml build/test/lint jobs * 70) + (% with passing recent default-branch runs * 30)` |
| **Code Quality & Security** | **70** | `(% with linter/formatter configs * 35) + (% with Dependabot/Renovate or SECURITY.md & clean .gitignore * 35)` |
| **Reproducibility** | **60** | `(% with committed lockfiles or Dockerfile/docker-compose * 40) + (% with semantic tags/GitHub Releases * 20)` |
| **Licensing** | **10** | `(% of flagship repos with valid OSI LICENSE * 10)` |

---

### Pillar 2: Third-Party Validation & Collaboration — `300 pts (30%)`
*Recruiter question: "Have other engineers reviewed and accepted their work?" (Hardest for AI/bots to fake)*  
Uses smooth diminishing-returns curves $\text{max} \times \frac{x}{x + k}$:

| Sub-Signal | Max Pts | Smooth-Curve Formula |
|---|---:|---|
| **Merged External PRs** | **140** | `140 * (wPRs / (wPRs + 5))` where `wPRs` weights each merged PR in a non-self repo (including via forks) by target repo legitimacy ($\ge 2$ contributors, $>30$ days old). |
| **Substantive Code Reviews Given** | **80** | `80 * (reviews / (reviews + 5))` for `APPROVED` / `CHANGES_REQUESTED` / inline-comment reviews on others' PRs. |
| **Issue Problem-Solving** | **80** | `80 * (solvedIssues / (solvedIssues + 6))` for closed issues linked to PRs or maintainer interaction (aligned with Saha et al.'s 6–10 solved issues). |

> *Fairness rule:* If `Pillar 2 = 0`, display: *"No public external OSS activity detected (common for engineers working in private repos)."*

---

### Pillar 3: Flagship System Depth & Ownership — `250 pts (25%)`
*Recruiter question: "Can they architect, document, and sustain a real system?"*

| Sub-Signal | Max Pts | Proportional & Substance-Gated Formula |
|---|---:|---|
| **End-to-End Multi-Layer Architecture** | **90** | Average layer-coherence score across flagship repos (API/backend + data/migrations/schema + frontend/CLI + deployment/live URL `HTTP 200`), penalizing unedited starter templates. |
| **Documentation Depth** | **70** | Average full-`README.md` depth across flagship repos (Architecture/Overview, Setup/Run steps, Env/Config, Usage/API examples). |
| **Substance-Gated Longevity** | **50** | `spanScore * substanceFactor` — requires **both** active lifespan ($\ge 30\text{–}90$ days) **and** active coding days / commit breadth, so 10 tiny commits over 3 months earns minimal points. |
| **Primary Stack Depth** | **40** | `40 * (substantialRepos / (substantialRepos + 3))` for non-trivial repos ($>200\text{ KB}$, $\ge 5$ active days) rather than raw language/repo counts. |

---

### Pillar 4: Sustained Cadence & Recruiter Navigation — `100 pts (10%)`
*Recruiter question: "Do they ship steadily, and is their profile easy to navigate in 30 seconds?"*

| Sub-Signal | Max Pts | Formula |
|---|---:|---|
| **Account README & Navigation** | **45** | `username/username` Profile README present & structured (summary, tech stack, featured project links — not just badge walls) (`25 pts`) + curated pinned/flagship repos with descriptions/live links (`15 pts`) + portfolio/website URL (`5 pts`). |
| **Burst-Filtered Shipping Rhythm** | **40** | `40 * (activeWeeks12m / (activeWeeks12m + 12))` — distinct active weeks over 12 months, unaffected by 100-commit weekend bursts. |
| **Discounted Fork / Reuse Context** | **15** | `15 * (log2(qualifiedExternalForks + 1) / 5)` clamped to `15` (**0 pts** for followers, location, avatar, or social handles). |

---

## 3. Confidence, Sufficiency & Integrity Layer

1. **Data Sufficiency Gate (`INSUFFICIENT_PUBLIC_DATA`)**:
   - Triggered if `activeRepos < 2` AND `contributingForks === 0` AND `mergedExternalPRs === 0` AND `contributionsLastYear < 20`.
   - Outputs a neutral card instead of a low score so private-company engineers are never penalized.
2. **Confidence Badge (`High` / `Medium` / `Low`)**:
   - `High`: Full Git Trees + CI + PR/Review search completed on $\ge 3$ substantial repos (or User-Token Deep Scan).
   - `Medium`: $1$–$2$ substantial repos or partial REST-only scan.
   - `Low`: Unauthenticated rate-limited scan, mostly template repos, or single-burst history.
3. **Burst & Timestamp Anomaly Discount**:
   - If $>70\%$ of a flagship repo's commits fall in a single 48h window or author/committer dates show systematic skew, apply a `0.75x` multiplier to Pillar 4 cadence and surface a transparent note.
4. **AI-Agent Trace Context (Informational)**:
   - Detects `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `AGENTS.md`, and `Co-Authored-By` trailers as neutral context.

---

## 4. Two-Mode Retrieval & Private-Repo Leak Prevention

| Mode | Token Source | Rate Limit & APIs | Security & Caching Rules |
|---|---|---|---|
| **Mode 1: Public Scan** | Optional server `.env` `GITHUB_TOKEN` (public-only) **or** unauthenticated | `60 req/hr` unauth (REST only) or `5,000 req/hr` (REST + GraphQL) | Public endpoints only; safe to cache (`revalidate: 300`). |
| **Mode 2: User-Token Deep Scan** | User enters their own `GITHUB_TOKEN` + target username | `5,000 req/hr` + GraphQL using **the user's** quota | **`cache: "no-store"`** (never cached on server, never logged/persisted). |

### Mandatory Private-Repo Safeguards (Mode 2)
1. **Verify Token Identity (`GET /user`)**: Resolve `tokenOwner` from the supplied `GITHUB_TOKEN`.
2. **Cross-User Analysis (`tokenOwner !== targetUsername`)**:
   - **Strictly filter `repo.private === false`** on all repository, tree, commit, and search results so shared/collaborator private repos can **never** be exposed when analyzing another person.
3. **Self-Analysis (`tokenOwner === targetUsername`)**:
   - Public-only by default.
   - Optional *"Include my private repo depth metrics"* toggle computes **aggregate counts only** (private commit cadence, test/CI presence) in memory—never caching, logging, or displaying private repo code/secrets.

---

## 5. Research-Driven Refinements (Verified Constraints & Guardrails)

1. **GitHub GraphQL `contributionsCollection` Constraints:**
   - Strictly enforce the **365-day maximum `from`/`to` span** (chunk if multi-year is ever needed) and always include `rateLimit { cost remaining resetAt }` in the query.
   - Avoid combining `contributionsCollection` with heavy nested `repositoriesContributedTo` connections in a single GraphQL call (prevents `RESOURCE_LIMITS_EXCEEDED` and secondary 2,000 pts/min rate-limit spikes); fetch external PRs/reviews via lightweight REST Search instead.
2. **Non-Admin OpenSSF Scorecard Signals (Publicly Observable):**
   - Do **not** check classic branch-protection settings (they require admin tokens).
   - **Do** detect `SHA-pinned GitHub Actions` (`uses: ...@<40-char-sha>`), `CODEOWNERS`, `CONTRIBUTING.md`, and Dependabot/Renovate via the public Git Tree in Pillar 1.
3. **LLM-as-Judge Bias Guardrails (`src/lib/gemini.ts`):**
   - Mitigate **verbosity bias**, **position bias**, and **score variance** by removing all LLM-generated numeric scores (including `repoRatings.score`—use deterministic pillar scores + qualitative labels instead), capping/normalizing inputs, and instructing Gemini to cite exact repo/PR evidence before writing the 30-second recruiter summary.
4. **Profile README Signal vs. Noise Filtering (`username/username`):**
   - Award the `25 pts` in Pillar 4 only for **actionable recruiter navigation** (project links, stack summary, live demos), ignoring decorative third-party SVG badge walls (`streak-stats`, `github-readme-stats`, trophy widgets).

---

## 6. Planned Codebase Changes (After Your Sign-Off)

1. **`src/lib/types.ts` & `src/lib/github.ts`**: Add contributing-fork detection, `username/username` profile README fetch, Git Trees + Actions inspection, PR/review/issue search, optional GraphQL `contributionsCollection`, and Mode 2 token-identity + `repo.private === false` guards.
2. **`src/lib/git-score.ts`**: Replace 700-pt v1.0 with the 1000-pt 4-Pillar smooth-curve engine, `INSUFFICIENT_PUBLIC_DATA` gate, Confidence badge, and integrity flags.
3. **`src/lib/gemini.ts` & `src/app/api/analyze/route.ts`**: Make Gemini strictly optional for narrative/coaching; remove LLM-invented numeric scores.
4. **UI (`ScoreRing.tsx`, `OverviewTab.tsx`, `RepositoriesTab.tsx`, `SettingsModal.tsx`, `page.tsx`)**: Add optional `GITHUB_TOKEN` input with security notice, 4-Pillar evidence cards with clickable proof links, Confidence/Integrity banner, and remove `"Newbie"` / `"Elite"` labels.
5. **Docs (`docs/SCORING.md`, `docs/API.md`, `docs/ARCHITECTURE.md`, `README.md`)**: Sync documentation with v2.0.
