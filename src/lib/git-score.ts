import type { CategoryScore, GitHubData, GitHubRepo, GitScoreResult } from "./types";

const MAX_PER_CATEGORY = 140;

export function computeGitScore(data: GitHubData): GitScoreResult {
  const { profile, repos, pinned, languages, totalStars, totalForks } = data;
  const activeRepos = repos.filter((r) => !r.archived && !r.fork);

  const categories: CategoryScore[] = [
    repositoryQuality(activeRepos, pinned),
    activityConsistency(activeRepos),
    communityImpact(profile, activeRepos, totalStars, totalForks),
    technicalBreadth(activeRepos, languages),
    profileCompleteness(profile),
  ];

  const total = clamp(categories.reduce((s, c) => s + c.score, 0), 0, 700);
  const percent = Math.round((total / 700) * 100);
  const tier = tierFor(total);

  return { total, max: 700, percent, tier, categories, computedAt: new Date().toISOString() };
}

function repositoryQuality(repos: GitHubRepo[], pinned: GitHubRepo[]): CategoryScore {
  const total = repos.length;
  if (total === 0) {
    return zero("quality", "Repository Quality", "No public non-fork repositories to evaluate.");
  }
  const withDesc = repos.filter((r) => r.description && r.description.trim().length > 8).length;
  const checkedRepos = repos.filter((r) => r.has_readme !== undefined);
  const withReadme = repos.filter((r) => r.has_readme === true).length;
  const readmeRatio = checkedRepos.length > 0 ? withReadme / checkedRepos.length : 0;
  const withTopics = repos.filter((r) => (r.topics?.length ?? 0) >= 2).length;
  const substantial = repos.filter((r) => r.size > 100).length;
  const pinnedQuality = pinned
    .slice(0, 6)
    .filter((r) => r.has_readme && !!r.description && (r.topics?.length ?? 0) >= 1).length;

  const score = Math.round(
    (withDesc / total) * 30 +
      readmeRatio * 45 +
      (withTopics / total) * 25 +
      (substantial / total) * 20 +
      Math.min(20, pinnedQuality * 4),
  );

  return {
    key: "quality",
    label: "Repository Quality",
    score: clamp(score, 0, MAX_PER_CATEGORY),
    max: MAX_PER_CATEGORY,
    detail: "READMEs, descriptions, topics, and depth across your repositories.",
    signals: [
      `${withReadme}/${checkedRepos.length} repos have a README`,
      `${withDesc}/${total} repos have a clear description`,
      `${withTopics}/${total} repos tagged with 2+ topics`,
      `${pinnedQuality}/${Math.min(6, pinned.length)} top repos fully packaged`,
    ],
  };
}

function activityConsistency(repos: GitHubRepo[]): CategoryScore {
  if (repos.length === 0) {
    return zero("activity", "Activity & Consistency", "No recent activity to measure.");
  }
  const now = Date.now();
  const YEAR = 365 * 24 * 60 * 60 * 1000;
  const months = new Set<string>();
  let pushedLast30 = 0;
  let pushedLast90 = 0;
  let pushedLastYear = 0;

  for (const r of repos) {
    const t = new Date(r.pushed_at).getTime();
    const diff = now - t;
    if (diff < YEAR) {
      const d = new Date(r.pushed_at);
      months.add(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
      pushedLastYear++;
    }
    if (diff < 90 * 86400000) pushedLast90++;
    if (diff < 30 * 86400000) pushedLast30++;
  }

  const score = Math.round(
    Math.min(60, months.size * 5) +
      Math.min(40, pushedLast30 * 8) +
      Math.min(25, pushedLast90 * 3) +
      Math.min(15, pushedLastYear * 1.5),
  );

  return {
    key: "activity",
    label: "Activity & Consistency",
    score: clamp(score, 0, MAX_PER_CATEGORY),
    max: MAX_PER_CATEGORY,
    detail: "Shipping cadence and spread of activity across the past 12 months.",
    signals: [
      `Active in ${months.size}/12 recent months`,
      `${pushedLast30} repos updated in last 30 days`,
      `${pushedLast90} repos updated in last 90 days`,
      `${pushedLastYear} repos updated in last year`,
    ],
  };
}

function communityImpact(
  profile: GitHubData["profile"],
  repos: GitHubRepo[],
  totalStars: number,
  totalForks: number,
): CategoryScore {
  const followers = profile.followers;
  const topStars = repos.reduce((m, r) => Math.max(m, r.stargazers_count), 0);
  const starredRepos = repos.filter((r) => r.stargazers_count > 0).length;

  const score = Math.round(
    Math.min(60, Math.log2(totalStars + 1) * 12) +
      Math.min(25, Math.log2(totalForks + 1) * 8) +
      Math.min(30, Math.log2(followers + 1) * 7) +
      Math.min(15, topStars) +
      Math.min(10, starredRepos),
  );

  return {
    key: "impact",
    label: "Community Impact",
    score: clamp(score, 0, MAX_PER_CATEGORY),
    max: MAX_PER_CATEGORY,
    detail: "Stars, forks, and followers — external signal from other developers.",
    signals: [
      `${totalStars} total stars`,
      `${totalForks} total forks`,
      `${followers} followers`,
      `Top repo: ${topStars} stars`,
    ],
  };
}

function technicalBreadth(repos: GitHubRepo[], languages: Record<string, number>): CategoryScore {
  const langs = Object.keys(languages);
  const topicSet = new Set<string>();
  for (const r of repos) for (const t of r.topics ?? []) topicSet.add(t.toLowerCase());

  const modernBonus = ["typescript", "rust", "go", "docker", "kubernetes", "graphql", "react", "next"]
    .filter((k) => langs.map((l) => l.toLowerCase()).includes(k) || topicSet.has(k)).length;

  const score = Math.round(
    Math.min(50, langs.length * 8) +
      Math.min(45, repos.length * 2) +
      Math.min(25, topicSet.size * 2) +
      Math.min(20, modernBonus * 5),
  );

  return {
    key: "breadth",
    label: "Technical Breadth",
    score: clamp(score, 0, MAX_PER_CATEGORY),
    max: MAX_PER_CATEGORY,
    detail: "Range across languages, frameworks, and topic diversity.",
    signals: [
      `${langs.length} languages across public work`,
      `${repos.length} public non-fork repos`,
      `${topicSet.size} unique repository topics`,
      `${modernBonus} modern-stack signals`,
    ],
  };
}

function profileCompleteness(profile: GitHubData["profile"]): CategoryScore {
  const parts: Array<[boolean, number, string]> = [
    [!!profile.name, 20, "display name"],
    [!!profile.bio && profile.bio.trim().length > 10, 30, "meaningful bio"],
    [!!profile.avatar_url && !profile.avatar_url.includes("identicons"), 10, "custom avatar"],
    [!!profile.location, 10, "location"],
    [!!profile.blog, 25, "website / portfolio"],
    [!!profile.company, 10, "company / affiliation"],
    [!!profile.twitter_username, 10, "social handle"],
    [!!profile.email, 10, "public email"],
  ];
  const score = parts.filter(([ok]) => ok).reduce((s, [, w]) => s + w, 0);
  const filled = parts.filter(([ok]) => ok).map(([, , label]) => label);
  const missing = parts.filter(([ok]) => !ok).map(([, , label]) => label);

  return {
    key: "profile",
    label: "Profile Completeness",
    score: clamp(score, 0, MAX_PER_CATEGORY),
    max: MAX_PER_CATEGORY,
    detail: "First-impression completeness on your GitHub profile header.",
    signals: [
      filled.length ? `Present: ${filled.join(", ")}` : "No profile fields filled yet.",
      missing.length ? `Missing: ${missing.join(", ")}` : "All profile fields complete.",
    ],
  };
}

function tierFor(total: number) {
  if (total >= 640) return { title: "Elite Open-Source Star", stars: 5, blurb: "Top-tier developer profile — reads like a public technical leader.", accent: "text-amber-400" };
  if (total >= 540) return { title: "Expert Developer", stars: 5, blurb: "Highly polished profile with real community traction.", accent: "text-emerald-400" };
  if (total >= 430) return { title: "Advanced Developer", stars: 4, blurb: "Strong body of work — recruiters will happily reach out.", accent: "text-sky-400" };
  if (total >= 320) return { title: "Skilled Developer", stars: 4, blurb: "Solid range and momentum — a few polish items away from great.", accent: "text-indigo-400" };
  if (total >= 220) return { title: "Rising Developer", stars: 3, blurb: "Real progress showing — keep shipping and packaging your work.", accent: "text-teal-400" };
  if (total >= 130) return { title: "Beginner Developer", stars: 2, blurb: "Foundations are in place — invest in READMEs and consistency.", accent: "text-zinc-300" };
  return { title: "Newbie Coder", stars: 1, blurb: "Early profile — focus on shipping and documenting one flagship project.", accent: "text-zinc-400" };
}

function zero(key: string, label: string, detail: string): CategoryScore {
  return { key, label, score: 0, max: MAX_PER_CATEGORY, detail, signals: [detail] };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
