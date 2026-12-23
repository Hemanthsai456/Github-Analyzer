import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeRecruiterScore, pickBestFlagshipRepo } from "../src/lib/git-score.ts";
import type { FlagshipRepoInspection, GitHubData, GitHubRepo } from "../src/lib/types.ts";

function makeRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    name: "sample-app",
    full_name: "alice/sample-app",
    description: "Full-stack TypeScript web application with tests",
    html_url: "https://github.com/alice/sample-app",
    homepage: "https://sample-app.example.com",
    language: "TypeScript",
    stargazers_count: 2,
    forks_count: 1,
    open_issues_count: 0,
    size: 500,
    pushed_at: "2026-12-01T00:00:00Z",
    created_at: "2026-06-01T00:00:00Z",
    topics: ["typescript", "nextjs"],
    fork: false,
    archived: false,
    has_readme: true,
    ...overrides,
  };
}

function makeInspection(overrides: Partial<FlagshipRepoInspection> = {}): FlagshipRepoInspection {
  return {
    name: "sample-app",
    full_name: "alice/sample-app",
    html_url: "https://github.com/alice/sample-app",
    homepage: "https://sample-app.example.com",
    isForkContribution: false,
    language: "TypeScript",
    size: 500,
    created_at: "2026-06-01T00:00:00Z",
    pushed_at: "2026-12-01T00:00:00Z",
    lifespanDays: 180,
    treeInspected: true,
    hasTests: true,
    hasTestScript: true,
    hasCI: true,
    ciPassing: true,
    hasShaPinnedActions: true,
    hasLinterOrFormatter: true,
    hasSecurityOrDependabot: true,
    hasCodeownersOrContributing: true,
    hasLockfile: true,
    hasDocker: true,
    hasReleases: true,
    hasOsiLicense: true,
    architectureLayers: ["backend", "data", "frontend", "deploy"],
    readmeDepth: {
      hasReadme: true,
      length: 2500,
      hasOverview: true,
      hasSetup: true,
      hasEnvOrConfig: true,
      hasUsageOrApi: true,
      hasDemoOrVisuals: true,
      scoreRatio: 1,
    },
    commitSampleSize: 25,
    activeCommitDays: 16,
    authorCommitterSkewDays: 0,
    aiTraces: [],
    liveUrlOk: true,
    ...overrides,
  };
}

function makeBaseData(overrides: Partial<GitHubData> = {}): GitHubData {
  const repos = [
    makeRepo({ name: "app-one", full_name: "alice/app-one" }),
    makeRepo({ name: "app-two", full_name: "alice/app-two" }),
    makeRepo({ name: "app-three", full_name: "alice/app-three" }),
  ];
  return {
    profile: {
      login: "alice",
      name: "Alice Dev",
      bio: "Software Engineer",
      avatar_url: "https://avatars.githubusercontent.com/u/1",
      html_url: "https://github.com/alice",
      company: null,
      location: null,
      blog: "https://alice.dev",
      twitter_username: null,
      email: null,
      public_repos: 3,
      followers: 0,
      following: 0,
      created_at: "2022-01-01T00:00:00Z",
    },
    repos,
    forkCount: 0,
    contributingForks: [],
    pinned: repos,
    languages: { TypeScript: 3 },
    totalStars: 6,
    totalForks: 3,
    commitActivity: [],
    flagshipInspections: [
      makeInspection({ name: "app-one", full_name: "alice/app-one" }),
      makeInspection({ name: "app-two", full_name: "alice/app-two" }),
      makeInspection({ name: "app-three", full_name: "alice/app-three" }),
    ],
    collaboration: {
      mergedExternalPRs: 0,
      codeReviewsGiven: 0,
      issuesResolved: 0,
      searchSucceeded: true,
      prLinks: [],
      reviewLinks: [],
      issueLinks: [],
    },
    profileReadme: {
      exists: true,
      url: "https://github.com/alice/alice",
      hasSummary: true,
      hasStackSection: true,
      hasProjectLinks: true,
      hasLiveOrPortfolioLink: true,
      badgeOnlyOrHeavy: false,
      actionableScore: 1,
    },
    contributionWindow: {
      source: "graphql",
      totalCommitContributions: 120,
      totalPRContributions: 12,
      totalIssueContributions: 6,
      totalReviewContributions: 8,
      activeWeeks12m: 28,
      pinnedRepoNames: ["app-one", "app-two", "app-three"],
    },
    analysisMeta: {
      mode: "public-server-token",
      tokenVerifiedOwner: null,
      isSelfAnalysis: false,
      privateReposFilteredCount: 0,
      privateAggregate: null,
      rateLimitedPartial: false,
    },
    ...overrides,
  };
}

describe("computeRecruiterScore (deterministic, zero-LLM)", () => {
  it("scores a strong public engineering profile with High confidence", () => {
    const res = computeRecruiterScore(
      makeBaseData({
        collaboration: {
          mergedExternalPRs: 12,
          codeReviewsGiven: 10,
          issuesResolved: 10,
          searchSucceeded: true,
          prLinks: [{ label: "Fix bug", url: "https://github.com/org/repo/pull/1" }],
          reviewLinks: [],
          issueLinks: [],
        },
      }),
    );

    assert.equal(res.status, "SCORED");
    assert.equal(res.confidence, "High");
    assert.ok(res.total > 750 && res.total <= 1000, `Expected high score, got ${res.total}`);
    const craft = res.pillars.find((p) => p.key === "craft")!;
    assert.equal(craft.score, 350);
  });

  it("returns INSUFFICIENT_PUBLIC_DATA for sparse/private-work profiles", () => {
    const res = computeRecruiterScore(
      makeBaseData({
        repos: [makeRepo({ name: "hello", full_name: "alice/hello", size: 10 })],
        flagshipInspections: [],
        contributingForks: [],
        contributionWindow: {
          source: "rest-fallback",
          totalCommitContributions: 3,
          totalPRContributions: 0,
          totalIssueContributions: 0,
          totalReviewContributions: 0,
          activeWeeks12m: 1,
          pinnedRepoNames: [],
        },
      }),
    );

    assert.equal(res.status, "INSUFFICIENT_PUBLIC_DATA");
    assert.equal(res.total, 0);
    assert.ok(res.integrityFlags.some((f) => f.code === "PRIVATE_WORK_INVISIBLE"));
  });

  it("uses diminishing returns so 2 PRs does NOT saturate collaboration (140 pts)", () => {
    const res = computeRecruiterScore(
      makeBaseData({
        collaboration: {
          mergedExternalPRs: 2,
          codeReviewsGiven: 0,
          issuesResolved: 0,
          searchSucceeded: true,
          prLinks: [],
          reviewLinks: [],
          issueLinks: [],
        },
      }),
    );
    const collab = res.pillars.find((p) => p.key === "collaboration")!;
    assert.equal(collab.score, 40, `Expected 140*(2/7)=40 pts, got ${collab.score}`);
  });

  it("caps followers context at 5 pts and gives 0 pts for location/company/social/email/stars", () => {
    const base = computeRecruiterScore(makeBaseData());
    const withLocationAndStars = computeRecruiterScore(
      makeBaseData({
        profile: {
          ...makeBaseData().profile,
          location: "San Francisco",
          company: "BigCo",
          twitter_username: "alice",
          email: "alice@example.com",
        },
        totalStars: 99999,
      }),
    );
    assert.equal(base.total, withLocationAndStars.total);

    const withHugeFollowers = computeRecruiterScore(
      makeBaseData({
        profile: { ...makeBaseData().profile, followers: 50000 },
      }),
    );
    assert.ok(
      withHugeFollowers.total - base.total === 5,
      `Expected capped +5 follower bonus, got +${withHugeFollowers.total - base.total}`,
    );
  });

  it("caps LICENSE contribution at 10 pts total", () => {
    const baseCraft = {
      hasTests: false,
      hasTestScript: false,
      hasCI: false,
      ciPassing: null,
      hasShaPinnedActions: false,
      hasLinterOrFormatter: false,
      hasSecurityOrDependabot: false,
      hasCodeownersOrContributing: false,
      hasLockfile: false,
      hasDocker: false,
      hasReleases: false,
    };
    const res = computeRecruiterScore(
      makeBaseData({
        flagshipInspections: [
          makeInspection({ ...baseCraft, hasOsiLicense: true }),
          makeInspection({ ...baseCraft, hasOsiLicense: true }),
        ],
      }),
    );
    const craft = res.pillars.find((p) => p.key === "craft")!;
    assert.equal(craft.score, 10);
  });

  it("penalizes sparse fake longevity (1 commit/2 weeks over 3 months)", () => {
    const sparse = computeRecruiterScore(
      makeBaseData({
        flagshipInspections: [
          makeInspection({
            lifespanDays: 90,
            activeCommitDays: 6,
            commitSampleSize: 10,
            size: 50,
            architectureLayers: [],
            liveUrlOk: null,
            readmeDepth: {
              hasReadme: false,
              length: 0,
              hasOverview: false,
              hasSetup: false,
              hasEnvOrConfig: false,
              hasUsageOrApi: false,
              hasDemoOrVisuals: false,
              scoreRatio: 0,
            },
          }),
        ],
      }),
    );
    const depth = sparse.pillars.find((p) => p.key === "depth")!;
    // 50 * 1.0 * (6/12) * (10/15) * 0.4 = ~7 pts longevity + stack depth
    assert.ok(depth.score < 35, `Expected low longevity depth score, got ${depth.score}`);
  });

  it("weights contributing forks dynamically by userCommitsCount", () => {
    const oneCommitFork = computeRecruiterScore(
      makeBaseData({
        contributingForks: [
          {
            name: "oss-lib",
            full_name: "alice/oss-lib",
            html_url: "https://github.com/alice/oss-lib",
            pushed_at: "2026-12-01T00:00:00Z",
            created_at: "2026-11-01T00:00:00Z",
            userCommitsCount: 1,
          },
        ],
      }),
    );
    const tenCommitFork = computeRecruiterScore(
      makeBaseData({
        contributingForks: [
          {
            name: "oss-lib",
            full_name: "alice/oss-lib",
            html_url: "https://github.com/alice/oss-lib",
            pushed_at: "2026-12-01T00:00:00Z",
            created_at: "2026-11-01T00:00:00Z",
            userCommitsCount: 10,
          },
        ],
      }),
    );
    const c1 = oneCommitFork.pillars.find((p) => p.key === "collaboration")!.score;
    const c10 = tenCommitFork.pillars.find((p) => p.key === "collaboration")!.score;
    assert.ok(c10 > c1, `Expected 10-commit fork (${c10}) > 1-commit fork (${c1})`);
  });

  it("treats DATE_SKEW as info-only with no cadence penalty", () => {
    const normal = computeRecruiterScore(makeBaseData());
    const skewed = computeRecruiterScore(
      makeBaseData({
        flagshipInspections: [
          makeInspection({ name: "app-one", full_name: "alice/app-one", authorCommitterSkewDays: 30 }),
          makeInspection({ name: "app-two", full_name: "alice/app-two" }),
          makeInspection({ name: "app-three", full_name: "alice/app-three" }),
        ],
      }),
    );
    const flag = skewed.integrityFlags.find((f) => f.code === "DATE_SKEW");
    assert.ok(flag && flag.severity === "info");
    assert.equal(skewed.total, normal.total);
  });

  it("excludes rate-limited uninspected trees from Pillar 1 denominator", () => {
    const res = computeRecruiterScore(
      makeBaseData({
        flagshipInspections: [
          makeInspection({ name: "good", treeInspected: true }),
          makeInspection({
            name: "rate-limited",
            treeInspected: false,
            hasTests: false,
            hasTestScript: false,
            hasCI: false,
            ciPassing: null,
            hasShaPinnedActions: false,
            hasLinterOrFormatter: false,
            hasSecurityOrDependabot: false,
            hasCodeownersOrContributing: false,
            hasLockfile: false,
            hasDocker: false,
            hasReleases: true,
            hasOsiLicense: true,
          }),
        ],
      }),
    );
    const craft = res.pillars.find((p) => p.key === "craft")!;
    // Tests (110), CI config (70), Quality (70), Lockfile/Docker (40), Releases (20), License (10)
    // Only ciPassing (30) uses total n=2 -> 15 instead of 30 => 335/350
    assert.equal(craft.score, 335, `Expected fair denominator score 335, got ${craft.score}`);
  });

  it("picks the strongest flagship repo deterministically when LLM is unavailable", () => {
    const pick = pickBestFlagshipRepo([
      makeInspection({
        name: "starter",
        hasTests: false,
        hasTestScript: false,
        hasCI: false,
        ciPassing: null,
        architectureLayers: ["frontend"],
        liveUrlOk: null,
      }),
      makeInspection({
        name: "production-app",
        html_url: "https://github.com/alice/production-app",
      }),
    ]);
    assert.ok(pick);
    assert.equal(pick.name, "production-app");
    assert.match(pick.reason, /automated tests/i);
    assert.equal(pickBestFlagshipRepo([]), null);
  });
});
