export interface GitHubRepo {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size: number;
  pushed_at: string;
  created_at: string;
  topics: string[];
  fork: boolean;
  archived: boolean;
  has_readme?: boolean;
  readme_excerpt?: string;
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
  pinned: GitHubRepo[];
  languages: Record<string, number>;
  totalStars: number;
  totalForks: number;
  commitActivity: { week: string; commits: number }[];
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
