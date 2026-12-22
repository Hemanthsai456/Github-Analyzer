export interface GitHubRepo {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage?: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size: number;
  pushed_at: string;
  created_at: string;
  default_branch?: string;
  topics: string[];
  fork: boolean;
  archived: boolean;
  private?: boolean;
  license?: { spdx_id?: string | null; name?: string | null } | null;
  has_readme?: boolean;
  readme_excerpt?: string;
}

export interface ReadmeDepth {
  hasReadme: boolean;
  length: number;
  hasOverview: boolean;
  hasSetup: boolean;
  hasEnvOrConfig: boolean;
  hasUsageOrApi: boolean;
  hasDemoOrVisuals: boolean;
  scoreRatio: number; // 0..1
}

export interface FlagshipRepoInspection {
  name: string;
  full_name: string;
  html_url: string;
  homepage: string | null;
  isForkContribution: boolean;
  language: string | null;
  size: number;
  created_at: string;
  pushed_at: string;
  lifespanDays: number;
  treeInspected: boolean;
  hasTests: boolean;
  hasTestScript: boolean;
  hasCI: boolean;
  ciPassing: boolean | null;
  hasShaPinnedActions: boolean;
  hasLinterOrFormatter: boolean;
  hasSecurityOrDependabot: boolean;
  hasCodeownersOrContributing: boolean;
  hasLockfile: boolean;
  hasDocker: boolean;
  hasReleases: boolean;
  hasOsiLicense: boolean;
  architectureLayers: string[]; // e.g. ["backend", "data", "frontend", "deploy"]
  readmeDepth: ReadmeDepth;
  commitSampleSize: number;
  activeCommitDays: number;
  burst48hRatio: number; // 0..1
  authorCommitterSkewDays: number;
  aiTraces: string[]; // e.g. ["CLAUDE.md", "Co-Authored-By agent trailer"]
  liveUrlOk: boolean | null;
}

export interface ContributingFork {
  name: string;
  full_name: string;
  html_url: string;
  pushed_at: string;
  created_at: string;
  userCommitsCount: number;
}

export interface EvidenceLink {
  label: string;
  url: string;
  meta?: string;
}

export interface CollaborationSignals {
  mergedExternalPRs: number;
  codeReviewsGiven: number;
  issuesResolved: number;
  searchSucceeded: boolean;
  prLinks: EvidenceLink[];
  reviewLinks: EvidenceLink[];
  issueLinks: EvidenceLink[];
}

export interface ProfileReadmeAnalysis {
  exists: boolean;
  url: string | null;
  hasSummary: boolean;
  hasStackSection: boolean;
  hasProjectLinks: boolean;
  hasLiveOrPortfolioLink: boolean;
  badgeOnlyOrHeavy: boolean;
  actionableScore: number; // 0..1
}

export interface ContributionWindow {
  source: "graphql" | "rest-fallback";
  totalCommitContributions: number;
  totalPRContributions: number;
  totalIssueContributions: number;
  totalReviewContributions: number;
  activeWeeks12m: number;
  pinnedRepoNames: string[];
  graphQLRateRemaining?: number;
  graphQLRateCost?: number;
}

export interface AnalysisMeta {
  mode: "public-unauth" | "public-server-token" | "user-token-deep";
  tokenVerifiedOwner?: string | null;
  isSelfAnalysis: boolean;
  privateReposFilteredCount: number;
  privateAggregate?: {
    privateRepoCount: number;
    privateActiveLast90d: number;
  } | null;
  rateLimitedPartial: boolean;
}

export interface GitHubProfile {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  company: string | null;
  location: string | null;
  blog: string | null;
  twitter_username: string | null;
  email: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}

export interface GitHubData {
  profile: GitHubProfile;
  repos: GitHubRepo[];
  forkCount: number;
  contributingForks?: ContributingFork[];
  pinned: GitHubRepo[];
  languages: Record<string, number>;
  totalStars: number;
  totalForks: number;
  commitActivity: { week: string; commits: number }[];
  flagshipInspections?: FlagshipRepoInspection[];
  collaboration?: CollaborationSignals;
  profileReadme?: ProfileReadmeAnalysis;
  contributionWindow?: ContributionWindow;
  analysisMeta?: AnalysisMeta;
}

export interface CategoryScore {
  key: string;
  label: string;
  score: number;
  max: number;
  detail: string;
  signals: string[];
}

export interface GitScoreResult {
  total: number;
  max: 700;
  percent: number;
  tier: {
    title: string;
    stars: number;
    blurb: string;
    accent: string;
  };
  categories: CategoryScore[];
  computedAt: string;
}

export interface PillarScore {
  key: "craft" | "collaboration" | "depth" | "navigation_cadence";
  label: string;
  score: number;
  max: number;
  percent: number;
  question: string;
  signals: string[];
  evidenceLinks: EvidenceLink[];
}

export interface IntegrityFlag {
  severity: "info" | "warning";
  code: string;
  message: string;
}

export interface RecruiterScoreResult {
  total: number;
  max: 1000;
  percent: number;
  status: "SCORED" | "INSUFFICIENT_PUBLIC_DATA";
  confidence: "High" | "Medium" | "Low";
  evidenceProfile: {
    title: string;
    summary: string;
  };
  pillars: PillarScore[];
  integrityFlags: IntegrityFlag[];
  computedAt: string;
}

export interface AIAnalysis {
  overallScore: number;
  careerReadinessScore: number;
  codingConsistency: number;
  documentationQuality: number;
  profileCompleteness: number;
  recruiterFirstImpression: string;
  recruiterImpression: string;
  biggestCareerMistake: string;
  bestRepository: {
    name: string;
    url: string;
    reason: string;
  };
  top5Strengths: string[];
  top5Weaknesses: string[];
  missingSkills: string[];
  repoRatings: {
    name: string;
    score: number;
    note: string;
  }[];
  suggestions: string[];
  rewrittenBio: string;
  linkedinHeadline: string;
  linkedinAbout: string;
  githubReadme: string;
  projectRoadmap: {
    title: string;
    description: string;
  }[];
}

export interface FullReport {
  github: GitHubData;
  gitScore: GitScoreResult;
  ai: AIAnalysis | null;
  aiError?: string;
  analyzedAt: string;
}
