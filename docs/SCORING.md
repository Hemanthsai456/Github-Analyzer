# Scoring System (v2.0 — 1000-Point Recruiter-Signal Index)

GitHub Analyzer's deterministic scoring engine lives in `src/lib/git-score.ts` (`computeRecruiterScore`). It runs **with zero LLM dependency** and produces **4 independent Signal Pillars** (each normalized `0–100%`) summing to a **0–1000 Recruiter-Signal Index (RSI)**, paired with a **Confidence badge** (`High` / `Medium` / `Low`), **clickable verifiable proof links**, and an **`INSUFFICIENT_PUBLIC_DATA`** neutral state for sparse/private-work profiles.

See [REFERENCES.md](REFERENCES.md) for the empirical research and standards backing this design.

---

## 4 Independent Pillars (`1000 pts` total)

### 1. Engineering Craft & Hygiene — `350 pts (35%)`
Evaluated as **ratios across successfully tree-inspected flagship repositories** (so rate-limited repos do not unfairly depress scores):
- **Automated Tests (`110 pts`)**: Real test directories/files + test script in `package.json` (`1.0` both, `0.75` files only, `0.3` script only).
- **Working CI/CD Pipelines (`100 pts`)**: `.github/workflows/*.yml` presence (`70`) + passing recent default-branch runs (`30`).
- **Code Quality & Security (`70 pts`)**: Linters/formatters (`35`), Dependabot/Renovate/`SECURITY.md` (`20`), **SHA-pinned GitHub Actions** (`10`), `CODEOWNERS`/`CONTRIBUTING.md` (`5`).
- **Reproducibility & Releases (`60 pts`)**: Committed lockfiles or `Dockerfile`/`docker-compose` (`40`) + GitHub Releases/tags (`20`).
- **Licensing (`10 pts`)**: Valid OSI `LICENSE` (intentionally capped at `10 pts`).

### 2. Third-Party Validation & Collaboration — `300 pts (30%)`
Uses smooth diminishing-returns curves $\text{max} \times \frac{x}{x + k}$ (no cliff saturation):
- **Merged External PRs & Contributing Forks (`140 pts`)**: `curve(mergedExternalPRs + forkBonus, 5, 140)`, where active contributing forks are weighted dynamically by `Math.min(1, userCommitsCount / 5)` (capped at `3`).
- **Substantive Code Reviews Given (`80 pts`)**: `curve(codeReviewsGiven, 5, 80)`.
- **Issue Problem-Solving (`80 pts`)**: `curve(issuesResolved, 6, 80)`.

### 3. Flagship System Depth & Ownership — `250 pts (25%)`
- **End-to-End Multi-Layer Architecture (`90 pts`)**: Ratio across flagship repos (`backend`, `data`, `frontend`, `deploy`) + verified live homepage URL (`HTTP 200–399`).
- **Documentation Depth (`70 pts`)**: Full `README.md` depth (`Overview`, `Setup`, `Env/Config`, `Usage/API`, `Demo/Visuals`).
- **Substance-Gated Longevity (`50 pts`)**: `spanScore * activeDayFactor * commitDepthFactor * sizeFactor` so sparse commits spread over 3 months receive low credit.
- **Primary Stack Depth (`40 pts`)**: `curve(substantialRepos, 3, 40)` for non-fork repos `> 200 KB`.

### 4. Recruiter Navigation & Cadence — `100 pts (10%)`
- **Profile Navigation & Clarity (`50 pts`)**: `username/username` Profile README (decorative SVG badge walls stripped, `20`), curated pinned/flagship repos (`15`), meaningful `bio` (`5`), display `name` (`5`), portfolio URL (`5`).
- **Sustained Shipping Rhythm (`35 pts`)**: `curve(activeWeeks12m, 12, 35)` — distinct active weeks naturally neutralize sprint bursts with **no burst penalty**.
- **Community Context (`15 pts`)**: Discounted `log2` external forks reuse (`10`) + `log2` followers context (`5`). Location, company, avatar, social handle, email, and stars receive **`0 pts`**.

---

## Safeguards & Integrity Context
- **`INSUFFICIENT_PUBLIC_DATA` Gate**: Returns a neutral `N/A` card instead of a low score when public evidence is too sparse.
- **Confidence Badge (`High` / `Medium` / `Low`)**: Reflects how many flagship repos were tree-inspected and whether collaboration/GraphQL data succeeded without rate limiting.
- **Informational Context Flags (No Penalties)**: `AI_AGENT_TRACES`, `DATE_SKEW` (common with `git rebase`/`cherry-pick`), `PROFILE_README_BADGE_WALL`, and `PRIVATE_WORK_INVISIBLE`.
- **No Verdict Labels**: Avoids `"Newbie"`, `"Intern"`, `"Senior"`, or `"Staff"` labels.
