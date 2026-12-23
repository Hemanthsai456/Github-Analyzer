import type {
  CategoryScore,
  ContributingFork,
  EvidenceLink,
  FlagshipRepoInspection,
  GitHubData,
  GitHubRepo,
  GitScoreResult,
  IntegrityFlag,
  PillarScore,
  RecruiterScoreResult,
} from "./types";

const MAX_PER_CATEGORY = 140;

// =============================================================================
// v2.0 - Deterministic 1000-Point Recruiter-Signal Index (RSI)
// =============================================================================

export function computeRecruiterScore(data: GitHubData): RecruiterScoreResult {
  const {
    profile,
    repos,
    contributingForks = [],
    flagshipInspections = [],
    collaboration,
    profileReadme,
    contributionWindow,
    analysisMeta,
    totalForks,
  } = data;

  const activeRepos = repos.filter((r) => !r.archived && !r.fork);
  const inspectedRepos = flagshipInspections.filter((r) => r.treeInspected);
  const mergedPRs = collaboration?.mergedExternalPRs ?? 0;
  const reviews = collaboration?.codeReviewsGiven ?? 0;
  const solvedIssues = collaboration?.issuesResolved ?? 0;
  const activeWeeks12m = contributionWindow?.activeWeeks12m ?? 0;
  const totalCommits12m = contributionWindow?.totalCommitContributions ?? 0;

  // Integrity checks (informational context only - no burst/date-skew penalty,
  // because MSR research shows real coding activity is naturally bursty and
  // rebase/cherry-pick workflows routinely update committer dates).
  const integrityFlags: IntegrityFlag[] = [];
  const hasSkewAnomaly = flagshipInspections.some(
    (r) => r.commitSampleSize >= 4 && r.authorCommitterSkewDays > 14,
  );

  if (hasSkewAnomaly) {
    integrityFlags.push({
      severity: "info",
      code: "DATE_SKEW",
      message:
        "Gap detected between Git author and committer dates in sampled commits (context only - common with git rebase, cherry-pick, or patch imports).",
    });
  }

  const aiTraceSet = new Set<string>();
  for (const r of flagshipInspections) {
    for (const t of r.aiTraces) aiTraceSet.add(t);
  }
  if (aiTraceSet.size > 0) {
    integrityFlags.push({
      severity: "info",
      code: "AI_AGENT_TRACES",
      message: `AI-assisted workflow signals detected (${Array.from(aiTraceSet).join(", ")}). Context only - not penalized; quality is evaluated via tests, CI, and third-party reviews.`,
    });
  }

  if (profileReadme?.badgeOnlyOrHeavy) {
    integrityFlags.push({
      severity: "info",
      code: "PROFILE_README_BADGE_WALL",
      message:
        "Profile README is heavily weighted toward decorative stat/trophy badges rather than project navigation.",
    });
  }

  if (analysisMeta?.rateLimitedPartial) {
    integrityFlags.push({
      severity: "warning",
      code: "RATE_LIMITED_PARTIAL",
      message:
        "Some repository or search inspections hit GitHub API rate limits. Add a personal GitHub token in Settings for a complete Deep Scan.",
    });
  }

  // Data Sufficiency Gate
  const isInsufficient =
    activeRepos.length < 2 &&
    contributingForks.length === 0 &&
    mergedPRs === 0 &&
    activeWeeks12m < 4 &&
    totalCommits12m < 20;

  // Confidence badge
  let confidence: RecruiterScoreResult["confidence"] = "Low";
  if (
    !analysisMeta?.rateLimitedPartial &&
    inspectedRepos.length >= 3 &&
    (contributionWindow?.source === "graphql" || collaboration?.searchSucceeded)
  ) {
    confidence = "High";
  } else if (
    !analysisMeta?.rateLimitedPartial &&
    (inspectedRepos.length >= 1 || contributingForks.length > 0)
  ) {
    confidence = "Medium";
  }

  // Compute the 4 independent pillars
  const craftPillar = computeCraftPillar(flagshipInspections);
  const collabPillar = computeCollaborationPillar(
    mergedPRs,
    reviews,
    solvedIssues,
    contributingForks,
    collaboration?.prLinks ?? [],
    collaboration?.reviewLinks ?? [],
    collaboration?.issueLinks ?? [],
  );
  const depthPillar = computeDepthPillar(flagshipInspections, activeRepos);
  const navCadencePillar = computeNavigationCadencePillar(
    profile,
    activeRepos,
    flagshipInspections,
    profileReadme,
    contributionWindow,
    totalForks,
  );

  if (collabPillar.score === 0 || isInsufficient) {
    integrityFlags.push({
      severity: "info",
      code: "PRIVATE_WORK_INVISIBLE",
      message:
        "Public GitHub only reflects public activity; private/enterprise engineering work is not visible and should never be read as weakness.",
    });
  }

  const pillars: PillarScore[] = [
    craftPillar,
    collabPillar,
    depthPillar,
    navCadencePillar,
  ];

  const total = isInsufficient
    ? 0
    : clamp(
        pillars.reduce((sum, p) => sum + p.score, 0),
        0,
        1000,
      );
  const percent = isInsufficient ? 0 : Math.round((total / 1000) * 100);
  const status: RecruiterScoreResult["status"] = isInsufficient
    ? "INSUFFICIENT_PUBLIC_DATA"
    : "SCORED";

  const evidenceProfile = buildEvidenceProfile(
    status,
    craftPillar,
    collabPillar,
    depthPillar,
    navCadencePillar,
  );

  return {
    total,
    max: 1000,
    percent,
    status,
    confidence,
    evidenceProfile,
    pillars,
    integrityFlags,
    computedAt: new Date().toISOString(),
  };
}

function computeCraftPillar(flagships: FlagshipRepoInspection[]): PillarScore {
  const max = 350;
  const n = flagships.length;
  if (n === 0) {
    return emptyPillar(
      "craft",
      "Engineering Craft & Hygiene",
      max,
      "Does this person write maintainable, tested, production-ready code?",
      "No flagship public repositories available to inspect.",
    );
  }

  // Use only successfully tree-inspected repos for tree-dependent checks so
  // rate-limited requests do not unfairly depress a developer's ratios.
  const inspected = flagships.filter((r) => r.treeInspected);
  const tn = inspected.length;

  const testScoreSum = inspected.reduce((sum, r) => {
    if (r.hasTests && r.hasTestScript) return sum + 1;
    if (r.hasTests) return sum + 0.75;
    if (r.hasTestScript) return sum + 0.3;
    return sum;
  }, 0);
  const testsPts = tn > 0 ? Math.round((testScoreSum / tn) * 110) : 0;

  const ciCount = inspected.filter((r) => r.hasCI).length;
  const ciPassCount = flagships.filter((r) => r.ciPassing === true).length;
  const ciPts = Math.round((tn > 0 ? (ciCount / tn) * 70 : 0) + (ciPassCount / n) * 30);

  const lintCount = inspected.filter((r) => r.hasLinterOrFormatter).length;
  const secCount = inspected.filter((r) => r.hasSecurityOrDependabot).length;
  const shaPinCount = inspected.filter((r) => r.hasShaPinnedActions).length;
  const governanceCount = inspected.filter((r) => r.hasCodeownersOrContributing).length;
  const qualityPts =
    tn > 0
      ? Math.round(
          (lintCount / tn) * 35 +
            (secCount / tn) * 20 +
            (shaPinCount / tn) * 10 +
            (governanceCount / tn) * 5,
        )
      : 0;

  const reproCount = inspected.filter((r) => r.hasLockfile || r.hasDocker).length;
  const relCount = flagships.filter((r) => r.hasReleases).length;
  const reproPts = Math.round((tn > 0 ? (reproCount / tn) * 40 : 0) + (relCount / n) * 20);

  // LICENSE is intentionally capped at 10 pts total (ratio across flagships).
  const licenseCount = flagships.filter((r) => r.hasOsiLicense).length;
  const licensePts = Math.round((licenseCount / n) * 10);

  const score = clamp(testsPts + ciPts + qualityPts + reproPts + licensePts, 0, max);

  const evidenceLinks: EvidenceLink[] = flagships
    .filter((r) => r.hasTests || r.hasCI)
    .slice(0, 4)
    .map((r) => ({
      label: r.name,
      url: r.html_url,
      meta: [
        r.hasTests ? "tests" : null,
        r.ciPassing === true ? "CI passing" : r.hasCI ? "CI config" : null,
        r.hasShaPinnedActions ? "SHA-pinned" : null,
      ]
        .filter(Boolean)
        .join(" · "),
    }));

  const treeLabel = tn > 0 ? `${tn}` : "0";
  return {
    key: "craft",
    label: "Engineering Craft & Hygiene",
    score,
    max,
    percent: Math.round((score / max) * 100),
    question: "Does this person write maintainable, tested, production-ready code?",
    signals: [
      `${inspected.filter((r) => r.hasTests).length}/${treeLabel} inspected flagship repos have automated test files (${testsPts}/110 pts)`,
      `${ciCount}/${treeLabel} have CI workflows; ${ciPassCount}/${n} with passing recent runs (${ciPts}/100 pts)`,
      `${lintCount}/${treeLabel} have linter/formatter configs; ${secCount}/${treeLabel} Dependabot/SECURITY; ${shaPinCount}/${treeLabel} SHA-pinned actions (${qualityPts}/70 pts)`,
      `${reproCount}/${treeLabel} have lockfiles/Docker; ${relCount}/${n} have releases (${reproPts}/60 pts)`,
      `${licenseCount}/${n} have OSI LICENSE (${licensePts}/10 pts)`,
    ],
    evidenceLinks,
  };
}

function computeCollaborationPillar(
  mergedExternalPRs: number,
  codeReviewsGiven: number,
  issuesResolved: number,
  contributingForks: ContributingFork[],
  prLinks: EvidenceLink[],
  reviewLinks: EvidenceLink[],
  issueLinks: EvidenceLink[],
): PillarScore {
  const max = 300;
  // Smooth diminishing-returns curves: max * (x / (x + k))
  // Weight contributing forks dynamically by userCommitsCount rather than flat count.
  const forkContributionWeight = contributingForks.reduce(
    (sum, f) => sum + Math.min(1, f.userCommitsCount / 5),
    0,
  );
  const effectivePRSignal = mergedExternalPRs + Math.min(3, forkContributionWeight);
  const prPts = curve(effectivePRSignal, 5, 140);
  const reviewPts = curve(codeReviewsGiven, 5, 80);
  const issuePts = curve(issuesResolved, 6, 80);

  const score = clamp(prPts + reviewPts + issuePts, 0, max);
  const forkLinks: EvidenceLink[] = contributingForks.slice(0, 3).map((f) => ({
    label: f.name,
    url: f.html_url,
    meta: `${f.userCommitsCount} commits (fork)`,
  }));
  const evidenceLinks = [
    ...prLinks.slice(0, 3),
    ...forkLinks.slice(0, 2),
    ...reviewLinks.slice(0, 2),
    ...issueLinks.slice(0, 1),
  ].slice(0, 6);

  const signals =
    score === 0
      ? [
          "No public external OSS activity detected (common for engineers working in private repos).",
        ]
      : [
          `${mergedExternalPRs} merged external PRs + ${contributingForks.length} active contributing forks (${prPts}/140 pts)`,
          `${codeReviewsGiven} code reviews given on others' PRs (${reviewPts}/80 pts)`,
          `${issuesResolved} closed/resolved issues (${issuePts}/80 pts)`,
        ];

  return {
    key: "collaboration",
    label: "Third-Party Validation & Collaboration",
    score,
    max,
    percent: Math.round((score / max) * 100),
    question: "Have other engineers reviewed and accepted their work?",
    signals,
    evidenceLinks,
  };
}

function computeDepthPillar(
  flagships: FlagshipRepoInspection[],
  activeRepos: GitHubRepo[],
): PillarScore {
  const max = 250;
  const n = flagships.length;
  if (n === 0) {
    return emptyPillar(
      "depth",
      "Flagship System Depth & Ownership",
      max,
      "Can they architect, document, and sustain a complete system?",
      "No flagship repositories available to evaluate depth.",
    );
  }

  // End-to-end multi-layer architecture (90 pts)
  const archRatioSum = flagships.reduce((sum, r) => {
    const layerScore = Math.min(1, r.architectureLayers.length / 3) * 0.85;
    const liveBonus = r.liveUrlOk === true ? 0.15 : 0;
    return sum + Math.min(1, layerScore + liveBonus);
  }, 0);
  const archPts = Math.round((archRatioSum / n) * 90);

  // Full README depth (70 pts)
  const docsRatioSum = flagships.reduce((sum, r) => sum + r.readmeDepth.scoreRatio, 0);
  const docsPts = Math.round((docsRatioSum / n) * 70);

  // Substance-gated longevity (50 pts): span * activeDays * commitDepth * repoSizeFactor
  // Ensures ~10 tiny commits spread over 3 months earns low longevity credit.
  const longevitySum = flagships.reduce((sum, r) => {
    const spanScore = Math.min(1, r.lifespanDays / 90);
    const activeDayFactor = Math.min(1, r.activeCommitDays / 12);
    const commitDepthFactor = Math.min(1, r.commitSampleSize / 15);
    const sizeFactor = r.size >= 100 ? 1 : 0.4;
    const substanceFactor =
      r.commitSampleSize > 0 ? activeDayFactor * commitDepthFactor * sizeFactor : 0.15;
    return sum + spanScore * substanceFactor;
  }, 0);
  const longevityPts = Math.round((longevitySum / n) * 50);

  // Primary stack depth (40 pts): substantial repos only (size > 200KB), smooth curve
  const substantialRepos = activeRepos.filter((r) => r.size > 200).length;
  const stackPts = curve(substantialRepos, 3, 40);

  const score = clamp(archPts + docsPts + longevityPts + stackPts, 0, max);

  const multiLayerCount = flagships.filter((r) => r.architectureLayers.length >= 2).length;
  const liveCount = flagships.filter((r) => r.liveUrlOk === true).length;
  const deepDocCount = flagships.filter((r) => r.readmeDepth.scoreRatio >= 0.6).length;

  const evidenceLinks: EvidenceLink[] = flagships
    .slice(0, 4)
    .map((r) => ({
      label: r.name,
      url: r.liveUrlOk && r.homepage ? r.homepage : r.html_url,
      meta: `${r.architectureLayers.length} layers · ${r.activeCommitDays} active days · ${r.lifespanDays}d span`,
    }));

  return {
    key: "depth",
    label: "Flagship System Depth & Ownership",
    score,
    max,
    percent: Math.round((score / max) * 100),
    question: "Can they architect, document, and sustain a complete system?",
    signals: [
      `${multiLayerCount}/${n} flagship repos span multiple stack layers; ${liveCount} live URLs verified (${archPts}/90 pts)`,
      `${deepDocCount}/${n} flagship repos have structured README depth (${docsPts}/70 pts)`,
      `Substance-gated longevity across ${n} flagship repos (${longevityPts}/50 pts)`,
      `${substantialRepos} substantial (>200 KB) non-fork repos (${stackPts}/40 pts)`,
    ],
    evidenceLinks,
  };
}

function computeNavigationCadencePillar(
  profile: GitHubData["profile"],
  activeRepos: GitHubRepo[],
  flagships: FlagshipRepoInspection[],
  profileReadme: GitHubData["profileReadme"],
  contributionWindow: GitHubData["contributionWindow"],
  totalForks: number,
): PillarScore {
  const max = 100;

  // Profile Navigation & Clarity (50 pts)
  const profileReadmePts = Math.round((profileReadme?.actionableScore ?? 0) * 20);

  // Prefer actual GraphQL pinned repos, falling back to flagship repos then activeRepos.
  const pinnedNames = contributionWindow?.pinnedRepoNames ?? [];
  const pinnedRepos =
    pinnedNames.length > 0
      ? activeRepos.filter((r) => pinnedNames.includes(r.name))
      : [];
  const curatedPool =
    pinnedRepos.length > 0
      ? pinnedRepos
      : flagships.length > 0
        ? activeRepos.filter((r) => flagships.some((f) => f.full_name === r.full_name))
        : activeRepos.slice(0, 6);

  const curatedCount = curatedPool.filter(
    (r) => (r.description && r.description.trim().length > 8) || !!r.homepage,
  ).length;
  const curatedPts =
    curatedPool.length > 0 ? Math.round((curatedCount / curatedPool.length) * 15) : 0;
  const bioPts = profile.bio && profile.bio.trim().length > 10 ? 5 : 0;
  const namePts = profile.name && profile.name.trim().length > 0 ? 5 : 0;
  const portfolioPts = profile.blog && profile.blog.trim().length > 0 ? 5 : 0;
  const navPts = clamp(profileReadmePts + curatedPts + bioPts + namePts + portfolioPts, 0, 50);

  // Burst-neutral shipping rhythm (35 pts): distinct active weeks naturally
  // cap sprint bursts to 1 week without penalizing real engineering sprints.
  const activeWeeks12m = contributionWindow?.activeWeeks12m ?? 0;
  const cadencePts = Math.round(curve(activeWeeks12m, 12, 35));

  // Small capped community context (15 pts): forks reuse (10) + followers (5).
  // Location, company, avatar, social handle, and email remain 0 pts.
  const forkReusePts = clamp(
    Math.round(10 * (Math.log2(Math.max(0, totalForks) + 1) / 5)),
    0,
    10,
  );
  const followerContextPts = clamp(
    Math.round(5 * (Math.log2(Math.max(0, profile.followers) + 1) / 10)),
    0,
    5,
  );
  const contextPts = clamp(forkReusePts + followerContextPts, 0, 15);

  const score = clamp(navPts + cadencePts + contextPts, 0, max);

  const evidenceLinks: EvidenceLink[] = [];
  if (profileReadme?.exists && profileReadme.url) {
    evidenceLinks.push({
      label: `${profile.login}/${profile.login} Profile README`,
      url: profileReadme.url,
      meta: profileReadme.badgeOnlyOrHeavy ? "badge-heavy" : "navigation",
    });
  }
  if (profile.blog && /^https?:\/\//i.test(profile.blog)) {
    evidenceLinks.push({
      label: "Portfolio / Website",
      url: profile.blog,
    });
  }

  return {
    key: "navigation_cadence",
    label: "Recruiter Navigation & Cadence",
    score,
    max,
    percent: Math.round((score / max) * 100),
    question: "Do they ship steadily, and is the profile easy to navigate in 30 seconds?",
    signals: [
      `Profile README (${profileReadme?.exists ? (profileReadme.badgeOnlyOrHeavy ? "badge-heavy" : "present") : "missing"}) + curated repos + bio/name/portfolio (${navPts}/50 pts)`,
      `${activeWeeks12m} active weeks in last 12 months (${cadencePts}/35 pts)`,
      `Community context: ${totalForks} external forks (${forkReusePts}/10) + ${profile.followers} followers (${followerContextPts}/5)`,
    ],
    evidenceLinks,
  };
}

function buildEvidenceProfile(
  status: RecruiterScoreResult["status"],
  craft: PillarScore,
  collab: PillarScore,
  depth: PillarScore,
  nav: PillarScore,
): RecruiterScoreResult["evidenceProfile"] {
  if (status === "INSUFFICIENT_PUBLIC_DATA") {
    return {
      title: "Insufficient Public Evidence",
      summary:
        "Too little public GitHub activity to evaluate reliably. Most professional engineers keep work in private repositories-absence of public signal is not weakness.",
    };
  }

  const traits: string[] = [];
  if (craft.percent >= 60) traits.push("Strong Production Hygiene");
  else if (craft.percent >= 35) traits.push("Developing Craft Hygiene");

  if (collab.percent >= 50) traits.push("Verified OSS Collaborator");
  else if (collab.score > 0) traits.push("Some Public Collaboration");
  else traits.push("Limited Public OSS Activity");

  if (depth.percent >= 60) traits.push("End-to-End System Builder");
  else if (depth.percent >= 35) traits.push("Growing Project Depth");

  if (traits.length === 0) {
    traits.push("Emerging Public Evidence");
  }

  const summaryParts: string[] = [];
  if (craft.percent >= 60) summaryParts.push("consistent tests/CI signals");
  if (collab.percent >= 50) summaryParts.push("third-party validated PRs/reviews");
  if (depth.percent >= 60) summaryParts.push("sustained multi-layer projects");
  if (nav.percent >= 65) summaryParts.push("clear recruiter navigation");

  const summary =
    summaryParts.length > 0
      ? `Observable strengths include ${summaryParts.join(", ")}. Review linked proof artifacts directly before making hiring decisions.`
      : "Some public repositories are visible, with opportunities to add automated tests, CI workflows, structured READMEs, or third-party collaboration.";

  return {
    title: traits.join(" · "),
    summary,
  };
}

function curve(x: number, k: number, max: number): number {
  const safe = Math.max(0, x);
  if (safe === 0) return 0;
  return Math.round(max * (safe / (safe + k)));
}

function emptyPillar(
  key: PillarScore["key"],
  label: string,
  max: number,
  question: string,
  detail: string,
): PillarScore {
  return {
    key,
    label,
    score: 0,
    max,
    percent: 0,
    question,
    signals: [detail],
    evidenceLinks: [],
  };
}

// =============================================================================
// v2.0 - Deterministic Flagship Repository Fallback Pick (when LLM fails/absent)
// =============================================================================

export interface DeterministicFlagshipPick {
  name: string;
  url: string;
  reason: string;
}

export function pickBestFlagshipRepo(
  flagships: FlagshipRepoInspection[],
): DeterministicFlagshipPick | null {
  if (flagships.length === 0) return null;

  let best = flagships[0];
  let bestScore = -1;

  for (const r of flagships) {
    const score =
      (r.hasTests ? 25 : 0) +
      (r.hasTestScript ? 10 : 0) +
      (r.hasCI ? 15 : 0) +
      (r.ciPassing === true ? 10 : 0) +
      (r.hasLinterOrFormatter ? 8 : 0) +
      (r.hasSecurityOrDependabot ? 6 : 0) +
      (r.hasShaPinnedActions ? 4 : 0) +
      (r.hasOsiLicense ? 2 : 0) +
      (r.hasLockfile || r.hasDocker ? 8 : 0) +
      (r.hasReleases ? 4 : 0) +
      Math.min(15, r.architectureLayers.length * 5) +
      (r.liveUrlOk === true ? 8 : 0) +
      Math.round(r.readmeDepth.scoreRatio * 12) +
      Math.round(
        Math.min(1, r.lifespanDays / 90) *
          Math.min(1, r.activeCommitDays / 12) *
          10,
      );

    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }

  const highlights: string[] = [];
  if (best.hasTests) highlights.push("automated tests");
  if (best.ciPassing === true) highlights.push("passing CI");
  else if (best.hasCI) highlights.push("CI workflow");
  if (best.architectureLayers.length >= 2) {
    highlights.push(`${best.architectureLayers.length} architecture layers`);
  }
  if (best.readmeDepth.scoreRatio >= 0.6) highlights.push("structured README");
  if (best.liveUrlOk === true) highlights.push("live deployment");
  if (best.hasLockfile || best.hasDocker) highlights.push("reproducible build setup");
  if (best.hasShaPinnedActions) highlights.push("SHA-pinned Actions");

  const reason =
    highlights.length > 0
      ? `Selected deterministically from inspected engineering signals: ${highlights.join(", ")} (${best.activeCommitDays} active commit days over ${best.lifespanDays} days).`
      : `Selected deterministically as the highest-substance repository inspected (${best.size} KB, ${best.lifespanDays}-day span).`;

  return {
    name: best.name,
    url: best.html_url,
    reason,
  };
}

// =============================================================================
// Legacy v1.0 - 700-Point GitScore (kept for backward compatibility until Step 4)
// =============================================================================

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
    detail: "Stars, forks, and followers - external signal from other developers.",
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
  if (total >= 640) return { title: "Elite Open-Source Star", stars: 5, blurb: "Top-tier developer profile - reads like a public technical leader.", accent: "text-amber-400" };
  if (total >= 540) return { title: "Expert Developer", stars: 5, blurb: "Highly polished profile with real community traction.", accent: "text-emerald-400" };
  if (total >= 430) return { title: "Advanced Developer", stars: 4, blurb: "Strong body of work - recruiters will happily reach out.", accent: "text-sky-400" };
  if (total >= 320) return { title: "Skilled Developer", stars: 4, blurb: "Solid range and momentum - a few polish items away from great.", accent: "text-indigo-400" };
  if (total >= 220) return { title: "Rising Developer", stars: 3, blurb: "Real progress showing - keep shipping and packaging your work.", accent: "text-teal-400" };
  if (total >= 130) return { title: "Beginner Developer", stars: 2, blurb: "Foundations are in place - invest in READMEs and consistency.", accent: "text-zinc-300" };
  return { title: "Newbie Coder", stars: 1, blurb: "Early profile - focus on shipping and documenting one flagship project.", accent: "text-zinc-400" };
}

function zero(key: string, label: string, detail: string): CategoryScore {
  return { key, label, score: 0, max: MAX_PER_CATEGORY, detail, signals: [detail] };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
