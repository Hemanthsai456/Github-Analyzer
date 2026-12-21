# Scoring System (`GitScore` — 700-Point Rubric)

GitHub Analyzer's current deterministic scorer lives in `src/lib/git-score.ts` (`computeGitScore`). It evaluates **active repositories** (non-fork, non-archived) across **5 categories**, each capped at **140 points** for a maximum total of **700 points**.

---

## Category Breakdown

### 1. Repository Quality (`0–140`)
Evaluates packaging and documentation across active repositories:
- **Descriptions** (`0–30`): `(repos with description > 8 chars / total) * 30`
- **README presence** (`0–45`): `(repos with README.md / checked repos) * 45`
- **Topics** (`0–25`): `(repos with >= 2 topics / total) * 25`
- **Substantial size** (`0–20`): `(repos with size > 100 KB / total) * 20`
- **Top repo packaging** (`0–20`): `min(20, count * 4)` for top 6 repos that have a README, description, and at least 1 topic

### 2. Activity & Consistency (`0–140`)
Measures recent repository push spread (`pushed_at`):
- **Active months in past year** (`0–60`): `min(60, distinctMonths * 5)`
- **Updated in last 30 days** (`0–40`): `min(40, pushedLast30 * 8)`
- **Updated in last 90 days** (`0–25`): `min(25, pushedLast90 * 3)`
- **Updated in last 365 days** (`0–15`): `min(15, pushedLastYear * 1.5)`

### 3. Community Impact (`0–140`)
Logarithmic scaling of external engagement:
- **Total stars** (`0–60`): `min(60, log2(totalStars + 1) * 12)`
- **Total forks** (`0–25`): `min(25, log2(totalForks + 1) * 8)`
- **Followers** (`0–30`): `min(30, log2(followers + 1) * 7)`
- **Top repository stars** (`0–15`): `min(15, topStars)`
- **Starred repositories** (`0–10`): `min(10, repos with > 0 stars)`

### 4. Technical Breadth (`0–140`)
Measures language and topic diversity:
- **Unique languages** (`0–50`): `min(50, languages.length * 8)`
- **Public non-fork repos** (`0–45`): `min(45, activeRepos.length * 2)`
- **Unique topics** (`0–25`): `min(25, uniqueTopics * 2)`
- **Modern stack signals** (`0–20`): `min(20, matches * 5)` for `typescript`, `rust`, `go`, `docker`, `kubernetes`, `graphql`, `react`, `next`

### 5. Profile Completeness (`0–140`)
Checks profile header fields:
- Display name (`20`), bio > 10 chars (`30`), custom avatar (`10`), location (`10`), blog/website (`25`), company (`10`), Twitter/X handle (`10`), public email (`10`) — clamped to `140`.

---

## Score Tiers

| Score Range | Tier Title | Stars |
|---|---|---:|
| `640–700` | Elite Open-Source Star | 5 |
| `540–639` | Expert Developer | 5 |
| `430–539` | Advanced Developer | 4 |
| `320–429` | Skilled Developer | 4 |
| `220–319` | Rising Developer | 3 |
| `130–219` | Beginner Developer | 2 |
| `0–129` | Newbie Coder | 1 |
