import type {
  AnalysisMeta,
  CollaborationSignals,
  ContributingFork,
  ContributionWindow,
  EvidenceLink,
  FlagshipRepoInspection,
  GitHubData,
  GitHubProfile,
  GitHubRepo,
  ProfileReadmeAnalysis,
  ReadmeDepth,
} from "./types";

const GH_API = "https://api.github.com";
const GH_GRAPHQL = "https://api.github.com/graphql";

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface FetchGitHubOptions {
  userToken?: string;
  includePrivateAggregate?: boolean;
}

const GH_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

const RESERVED_PATHS = new Set([
  "about", "pricing", "features", "enterprise", "team", "topics", "trending",
  "collections", "events", "marketplace", "explore", "settings", "notifications",
  "new", "login", "logout", "join", "signup", "search", "issues", "pulls",
  "watching", "stars", "dashboard", "organizations", "orgs", "site", "contact",
  "security", "readme", "sponsors", "codespaces", "discussions",
]);

export type ParseResult =
  | { ok: true; username: string }
  | { ok: false; error: string };

export function parseGithubUrl(input: string): ParseResult {
  if (input == null) return { ok: false, error: "Enter a GitHub username or profile URL." };
  let s = String(input).trim().replace(/^['"<\s]+|['">\s]+$/g, "");
  if (!s) return { ok: false, error: "Enter a GitHub username or profile URL." };
  if (s.startsWith("@")) s = s.slice(1);

  let candidate = s;
  const looksLikeUrl =
    /^[a-z]+:\/\//i.test(s) || /^(www\.)?github\.com(\/|$)/i.test(s);

  if (looksLikeUrl) {
    const urlStr = /^[a-z]+:\/\//i.test(s) ? s : `https://${s}`;
    let u: URL;
    try {
      u = new URL(urlStr);
    } catch {
      return { ok: false, error: "That doesn't look like a valid URL." };
    }
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "github.com") {
      return { ok: false, error: `Only github.com URLs are supported (got "${u.hostname}").` };
    }
    const segments = u.pathname.split("/").filter(Boolean);
    if (segments.length === 0) {
      return { ok: false, error: "URL is missing a username (e.g. github.com/octocat)." };
    }
    candidate = segments[0];
  }

  candidate = candidate.split(/[/?#]/)[0];
  if (!candidate) return { ok: false, error: "Could not find a username in that input." };
  if (candidate.length > 39) return { ok: false, error: "GitHub usernames are at most 39 characters." };
  if (!GH_USERNAME_RE.test(candidate)) {
    return {
      ok: false,
      error: "Invalid username - use letters, numbers, and single hyphens.",
    };
  }
  if (RESERVED_PATHS.has(candidate.toLowerCase())) {
    return { ok: false, error: `"${candidate}" is a reserved GitHub page, not a user profile.` };
  }

  return { ok: true, username: candidate };
}

function buildFetchInit(headers: HeadersInit, useUserToken: boolean): RequestInit {
  // Never cache authenticated user-token responses on the server.
  return useUserToken
    ? { headers, cache: "no-store" }
    : { headers, next: { revalidate: 300 } };
}

async function fetchJsonSafe<T>(
  url: string,
  headers: HeadersInit,
  useUserToken: boolean,
): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  try {
    const res = await fetch(url, buildFetchInit(headers, useUserToken));
    if (!res.ok) return { ok: false, status: res.status };
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function fetchRawReadme(fullName: string): Promise<string | null> {
  for (const name of ["README.md", "readme.md", "README.MD"]) {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${fullName}/HEAD/${name}`,
        { next: { revalidate: 300 } },
      );
      if (res.ok) return await res.text();
    } catch {
      // try next filename casing
    }
  }
  return null;
}

function analyzeReadmeDepth(text: string | null): ReadmeDepth {
  if (!text || text.trim().length === 0) {
    return {
      hasReadme: false,
      length: 0,
      hasOverview: false,
      hasSetup: false,
      hasEnvOrConfig: false,
      hasUsageOrApi: false,
      hasDemoOrVisuals: false,
      scoreRatio: 0,
    };
  }

  const lower = text.toLowerCase();
  const hasOverview =
    text.trim().length >= 180 &&
    /(##?\s*(overview|about|architecture|features|what it does|introduction|design|summary))/i.test(text);
  const hasSetup =
    /(##?\s*(install|installation|setup|getting started|quick start|local development|run locally|running))/i.test(text) ||
    /(npm install|pnpm install|yarn install|pip install|uv sync|cargo build|go build|docker compose)/i.test(lower);
  const hasEnvOrConfig =
    /(\.env|environment variable|api[_\s-]?key|configuration|config\.|settings)/i.test(lower);
  const hasUsageOrApi =
    /(##?\s*(usage|api|endpoints|examples|commands|cli|reference))/i.test(text) ||
    /```[\s\S]{15,}```/.test(text);
  const hasDemoOrVisuals =
    /(!\[.*\]\(.*\)|<img\s|live demo|deployed at|demo:|https?:\/\/.*\.(vercel\.app|netlify\.app|render\.com|fly\.dev|railway\.app|github\.io))/i.test(text);

  const checks = [hasOverview, hasSetup, hasEnvOrConfig, hasUsageOrApi, hasDemoOrVisuals];
  const scoreRatio = checks.filter(Boolean).length / checks.length;

  return {
    hasReadme: true,
    length: text.length,
    hasOverview,
    hasSetup,
    hasEnvOrConfig,
    hasUsageOrApi,
    hasDemoOrVisuals,
    scoreRatio,
  };
}

function analyzeProfileReadme(username: string, text: string | null): ProfileReadmeAnalysis {
  if (!text || text.trim().length === 0) {
    return {
      exists: false,
      url: null,
      hasSummary: false,
      hasStackSection: false,
      hasProjectLinks: false,
      hasLiveOrPortfolioLink: false,
      badgeOnlyOrHeavy: false,
      actionableScore: 0,
    };
  }

  // Strip known decorative stat/trophy badge widgets before measuring substance.
  const withoutDecorativeBadges = text
    .replace(/!\[[^\]]*\]\([^)]*(github-readme-stats|streak-stats|komarev|github-profile-trophy|shields\.io|capsule-render|readme-typing-svg)[^)]*\)/gi, "")
    .replace(/<img[^>]+(github-readme-stats|streak-stats|komarev|github-profile-trophy|shields\.io|capsule-render|readme-typing-svg)[^>]*>/gi, "")
    .trim();

  const badgeMatches =
    text.match(/(github-readme-stats|streak-stats|komarev|github-profile-trophy|shields\.io|capsule-render|readme-typing-svg)/gi) ?? [];
  const badgeOnlyOrHeavy = badgeMatches.length >= 4 && withoutDecorativeBadges.length < 180;

  const hasSummary = withoutDecorativeBadges.length >= 120;
  const hasStackSection =
    /(tech stack|technologies|skills|languages|tools|frameworks|stack)/i.test(withoutDecorativeBadges);
  const projectLinks =
    withoutDecorativeBadges.match(new RegExp(`github\\.com/${username}/[A-Za-z0-9_.-]+`, "gi")) ?? [];
  const hasProjectLinks = projectLinks.length >= 2;
  const hasLiveOrPortfolioLink =
    /(portfolio|website|blog|linkedin\.com|vercel\.app|netlify\.app|github\.io|live demo)/i.test(withoutDecorativeBadges);

  const weights = [
    hasSummary ? 0.3 : 0,
    hasStackSection ? 0.2 : 0,
    hasProjectLinks ? 0.3 : 0,
    hasLiveOrPortfolioLink ? 0.2 : 0,
  ];
  const raw = weights.reduce((a, b) => a + b, 0);
  const actionableScore = badgeOnlyOrHeavy ? Math.min(raw, 0.35) : raw;

  return {
    exists: true,
    url: `https://github.com/${username}/${username}`,
    hasSummary,
    hasStackSection,
    hasProjectLinks,
    hasLiveOrPortfolioLink,
    badgeOnlyOrHeavy,
    actionableScore,
  };
}

function normalizeUrlForCompare(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return trimmed.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
  }
}

function isNonProjectRepo(
  repo: GitHubRepo,
  username: string,
  profileBlog?: string | null,
): boolean {
  const name = repo.name.toLowerCase();
  const user = username.toLowerCase();
  const desc = (repo.description ?? "").toLowerCase();

  // Profile README repo, org meta repo, or GitHub Pages site
  if (name === user || name === ".github" || name.endsWith(".github.io")) return true;

  // Obvious portfolio / personal-site / CV / linktree repo names
  if (
    /^(my[-_ ]?)?(portfolio|personal[-_ ]?(website|site|page)|resume|cv|bio|linktree|links|about[-_ ]?me|profile|test|testing|temp|tmp|demo|example|hello[-_ ]?world)([-_ ]?(website|site|v?\d+|app|web|page))?$/i.test(
      repo.name,
    )
  ) {
    return true;
  }

  // Non-project utility/meta/practice repos (dotfiles, awesome lists, DSA/notes, sandboxes)
  if (
    /(^|[-_.])(dotfiles|awesome|cheatsheet|notes|bookmarks|leetcode|hackerrank|codeforces|dsa|advent[-_]?of[-_]?code|sandbox|playground|scratch|practice|profile[-_]?readme|github[-_]?profile)([-_.]|$)/i.test(
      repo.name,
    )
  ) {
    return true;
  }

  // Non-project topics
  const topics = (repo.topics ?? []).map((t) => t.toLowerCase());
  if (
    topics.some((t) =>
      ["portfolio", "personal-website", "dotfiles", "awesome-list", "github-profile", "resume", "leetcode", "config"].includes(t),
    )
  ) {
    return true;
  }

  // Tiny or language-less repos (e.g. markdown lists, empty stubs)
  if (repo.size < 15 || !repo.language) {
    return true;
  }

  // Homepage matches profile.blog AND repo hints at being a personal site/portfolio
  const blogNorm = normalizeUrlForCompare(profileBlog);
  const homeNorm = normalizeUrlForCompare(repo.homepage);
  const personalHint =
    /\b(portfolio|personal|resume|cv|about me|homepage|linktree|website)\b/i.test(
      `${name} ${desc}`,
    );
  if (blogNorm && homeNorm && blogNorm === homeNorm && personalHint) {
    return true;
  }

  // Explicit personal portfolio / resume description
  if (
    /\b(my personal (portfolio|website|site)|developer portfolio|portfolio website|personal resume|online cv|personal linktree)\b/i.test(
      desc,
    )
  ) {
    return true;
  }

  return false;
}

function selectFlagshipRepos(
  repos: GitHubRepo[],
  username: string,
  profileBlog?: string | null,
  pinnedRepoNames: string[] = [],
): GitHubRepo[] {
  const now = Date.now();
  const pinnedSet = new Set(pinnedRepoNames.map((n) => n.toLowerCase()));
  const baseCandidates = repos.filter(
    (r) =>
      !r.archived &&
      !r.fork &&
      r.name.toLowerCase() !== username.toLowerCase() &&
      !r.name.toLowerCase().endsWith(".github.io"),
  );
  const projectCandidates = baseCandidates.filter(
    (r) => !isNonProjectRepo(r, username, profileBlog),
  );

  // Rank balances repo care ("taken care of"), recency (so strong new projects
  // are never missed), and a soft reference boost for pinned repos without
  // fixating on pins alone. Lifespan is capped low to avoid favoring old repos.
  const rank = (list: GitHubRepo[]) =>
    list
      .map((r) => {
        const lifespanDays = Math.max(
          0,
          (new Date(r.pushed_at).getTime() - new Date(r.created_at).getTime()) / 86400000,
        );
        const daysSincePush = Math.max(0, (now - new Date(r.pushed_at).getTime()) / 86400000);
        const spdx = r.license?.spdx_id ?? "";
        const hasOsiLicense = !!spdx && spdx !== "NOASSERTION" && spdx !== "NONE";
        const readmeLen = r.readme_excerpt?.trim().length ?? 0;
        const topicCount = r.topics?.length ?? 0;

        const recencyPts =
          daysSincePush <= 90 ? 12 : daysSincePush <= 180 ? 8 : daysSincePush <= 365 ? 5 : 0;
        const readmePts = r.has_readme ? (readmeLen >= 250 ? 20 : 15) : 0;
        const topicPts = topicCount >= 2 ? 8 : topicCount === 1 ? 4 : 0;
        const pinnedBoost = pinnedSet.has(r.name.toLowerCase()) ? 12 : 0;

        const substance =
          readmePts +
          (r.description && r.description.trim().length > 8 ? 10 : 0) +
          topicPts +
          (r.homepage ? 7 : 0) +
          (hasOsiLicense ? 5 : 0) +
          recencyPts +
          pinnedBoost +
          (r.language ? 5 : 0) +
          Math.min(18, Math.log10(Math.max(1, r.size)) * 7) +
          Math.min(8, lifespanDays * 0.15) +
          Math.min(8, Math.log2(r.stargazers_count + 1) * 1.5);

        return { repo: r, substance };
      })
      .sort((a, b) => b.substance - a.substance)
      .map((x) => x.repo);

  const primary = rank(projectCandidates).slice(0, 6);
  if (primary.length >= 3) return primary;

  // Backfill for sparse accounts with fewer than 3 project repos.
  const used = new Set(primary.map((r) => r.full_name));
  const fallback = rank(baseCandidates.filter((r) => !used.has(r.full_name)));
  return [...primary, ...fallback].slice(0, 6);
}

function analyzeTreePaths(paths: string[]) {
  const lower = paths.map((p) => p.toLowerCase());
  const hasTests = lower.some(
    (p) =>
      /(^|\/)(__tests__|tests?|spec|e2e)(\/|$)/.test(p) ||
      /\.(test|spec)\.(ts|tsx|js|jsx|py|rb|cs|java)$/.test(p) ||
      /_test\.(go|py|rs)$/.test(p) ||
      /(pytest\.ini|vitest\.config\.|jest\.config\.|playwright\.config\.)/.test(p),
  );

  const workflowPaths = paths.filter((p) =>
    /^\.github\/workflows\/[^/]+\.(yml|yaml)$/i.test(p),
  );
  const hasCI = workflowPaths.length > 0;

  const hasLinterOrFormatter = lower.some((p) =>
    /(eslint|prettier|biome\.json|ruff\.toml|\.flake8|\.pylintrc|golangci\.yml|clippy\.toml|\.editorconfig|tsconfig\.json|\.pre-commit-config\.yaml)/.test(p),
  );

  const hasSecurityOrDependabot = lower.some((p) =>
    /(^\.github\/dependabot\.ya?ml$|^renovate\.json|^\.github\/renovate\.json|^security\.md$|^\.github\/security\.md$)/.test(p),
  );

  const hasCodeownersOrContributing = lower.some((p) =>
    /(^codeowners$|^\.github\/codeowners$|^docs\/codeowners$|^contributing\.md$|^\.github\/contributing\.md$)/.test(p),
  );

  const hasLockfile = lower.some((p) =>
    /(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|poetry\.lock|uv\.lock|pipfile\.lock|cargo\.lock|go\.sum|gemfile\.lock|composer\.lock)$/.test(p),
  );

  const hasDocker = lower.some((p) =>
    /(^|\/)(dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/.test(p),
  );

  const aiTraces: string[] = [];
  if (lower.some((p) => p === "claude.md" || p.endsWith("/claude.md"))) aiTraces.push("CLAUDE.md");
  if (lower.some((p) => p === ".cursorrules" || p.startsWith(".cursor/"))) aiTraces.push(".cursorrules");
  if (lower.some((p) => p === ".github/copilot-instructions.md")) aiTraces.push("copilot-instructions.md");
  if (lower.some((p) => p === "agents.md" || p.endsWith("/agents.md"))) aiTraces.push("AGENTS.md");

  const architectureLayers: string[] = [];
  if (lower.some((p) => /(^|\/)(api|server|backend|controllers?|routes?|services?)(\/|$)|app\.py$|main\.py$|main\.go$|server\.(ts|js)$/.test(p))) {
    architectureLayers.push("backend");
  }
  if (lower.some((p) => /(^|\/)(prisma|drizzle|migrations?|schema|models?|sql|supabase)(\/|$)|\.sql$/.test(p))) {
    architectureLayers.push("data");
  }
  if (lower.some((p) => /(^|\/)(components?|pages?|views?|app|src\/app|frontend|client|templates)(\/|$)|\.(tsx|jsx|vue|svelte)$/.test(p))) {
    architectureLayers.push("frontend");
  }
  if (hasDocker || hasCI || lower.some((p) => /(vercel\.json|netlify\.toml|fly\.toml|render\.yaml|terraform|helm|k8s)/.test(p))) {
    architectureLayers.push("deploy");
  }

  return {
    hasTests,
    workflowPaths,
    hasCI,
    hasLinterOrFormatter,
    hasSecurityOrDependabot,
    hasCodeownersOrContributing,
    hasLockfile,
    hasDocker,
    aiTraces,
    architectureLayers,
  };
}

async function checkLiveUrl(url: string | null | undefined): Promise<boolean | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(url, { method: "HEAD", signal: controller.signal, redirect: "follow" });
    clearTimeout(timer);
    return res.status >= 200 && res.status < 400;
  } catch {
    return null;
  }
}

async function inspectFlagshipRepo(
  repo: GitHubRepo,
  username: string,
  readmeText: string | null,
  headers: HeadersInit,
  useUserToken: boolean,
  isForkContribution: boolean,
): Promise<{ inspection: FlagshipRepoInspection; rateLimited: boolean }> {
  let rateLimited = false;
  const lifespanDays = Math.max(
    0,
    Math.round((new Date(repo.pushed_at).getTime() - new Date(repo.created_at).getTime()) / 86400000),
  );
  const readmeDepth = analyzeReadmeDepth(readmeText);
  const spdx = repo.license?.spdx_id ?? "";
  const hasOsiLicense = !!spdx && spdx !== "NOASSERTION" && spdx !== "NONE";

  const [treeRes, runsRes, relRes, commitsRes, liveUrlOk] = await Promise.all([
    fetchJsonSafe<{ tree?: Array<{ path: string; type: string }> }>(
      `${GH_API}/repos/${repo.full_name}/git/trees/HEAD?recursive=1`,
      headers,
      useUserToken,
    ),
    fetchJsonSafe<{ workflow_runs?: Array<{ conclusion: string | null }> }>(
      `${GH_API}/repos/${repo.full_name}/actions/runs?per_page=5`,
      headers,
      useUserToken,
    ),
    fetchJsonSafe<Array<{ tag_name?: string }>>(
      `${GH_API}/repos/${repo.full_name}/releases?per_page=1`,
      headers,
      useUserToken,
    ),
    fetchJsonSafe<Array<{
      commit?: {
        message?: string;
        author?: { date?: string };
        committer?: { date?: string };
      };
    }>>(
      `${GH_API}/repos/${repo.full_name}/commits?author=${encodeURIComponent(username)}&per_page=30`,
      headers,
      useUserToken,
    ),
    checkLiveUrl(repo.homepage),
  ]);

  if (
    (!treeRes.ok && (treeRes.status === 403 || treeRes.status === 429)) ||
    (!runsRes.ok && (runsRes.status === 403 || runsRes.status === 429)) ||
    (!commitsRes.ok && (commitsRes.status === 403 || commitsRes.status === 429))
  ) {
    rateLimited = true;
  }

  const paths = treeRes.ok && Array.isArray(treeRes.data.tree)
    ? treeRes.data.tree.map((t) => t.path)
    : [];
  const treeSignals = analyzeTreePaths(paths);

  // Detect test script from package.json via raw (0 API cost)
  let hasTestScript = false;
  if (paths.includes("package.json")) {
    try {
      const pkgRes = await fetch(`https://raw.githubusercontent.com/${repo.full_name}/HEAD/package.json`, {
        next: { revalidate: 300 },
      });
      if (pkgRes.ok) {
        const pkg = (await pkgRes.json()) as { scripts?: Record<string, string> };
        const testCmd = pkg.scripts?.test?.trim() ?? "";
        if (testCmd && !/no test specified/i.test(testCmd)) hasTestScript = true;
      }
    } catch {
      // ignore
    }
  }

  // Detect SHA-pinned GitHub Actions (non-admin OpenSSF check) across up to 2 workflows
  let hasShaPinnedActions = false;
  if (treeSignals.workflowPaths.length > 0) {
    for (const wfPath of treeSignals.workflowPaths.slice(0, 2)) {
      try {
        const wfRes = await fetch(`https://raw.githubusercontent.com/${repo.full_name}/HEAD/${wfPath}`, {
          next: { revalidate: 300 },
        });
        if (wfRes.ok) {
          const yml = await wfRes.text();
          if (/uses:\s*[^\s]+@[0-9a-f]{40}/i.test(yml)) {
            hasShaPinnedActions = true;
            break;
          }
        }
      } catch {
        // ignore
      }
    }
  }

  const ciRuns = runsRes.ok && Array.isArray(runsRes.data.workflow_runs)
    ? runsRes.data.workflow_runs
    : [];
  const ciPassing = ciRuns.length > 0 ? ciRuns.some((r) => r.conclusion === "success") : null;
  const hasReleases = relRes.ok && Array.isArray(relRes.data) && relRes.data.length > 0;

  // Analyze commit timing & AI trailers
  const commits = commitsRes.ok && Array.isArray(commitsRes.data) ? commitsRes.data : [];
  const daySet = new Set<string>();
  let totalSkewDays = 0;
  let skewCount = 0;
  const aiTraces = [...treeSignals.aiTraces];

  for (const c of commits) {
    const aDate = c.commit?.author?.date;
    const cDate = c.commit?.committer?.date;
    if (aDate) {
      daySet.add(aDate.slice(0, 10));
    }
    if (aDate && cDate) {
      totalSkewDays += Math.abs(new Date(cDate).getTime() - new Date(aDate).getTime()) / 86400000;
      skewCount++;
    }
    const msg = c.commit?.message ?? "";
    if (/co-authored-by:.*(claude|copilot|cursor|codex|openai|anthropic|gemini)/i.test(msg)) {
      if (!aiTraces.includes("Co-Authored-By agent trailer")) {
        aiTraces.push("Co-Authored-By agent trailer");
      }
    }
  }

  return {
    rateLimited,
    inspection: {
      name: repo.name,
      full_name: repo.full_name,
      html_url: repo.html_url,
      homepage: repo.homepage ?? null,
      isForkContribution,
      language: repo.language,
      size: repo.size,
      created_at: repo.created_at,
      pushed_at: repo.pushed_at,
      lifespanDays,
      treeInspected: treeRes.ok,
      hasTests: treeSignals.hasTests,
      hasTestScript,
      hasCI: treeSignals.hasCI,
      ciPassing,
      hasShaPinnedActions,
      hasLinterOrFormatter: treeSignals.hasLinterOrFormatter,
      hasSecurityOrDependabot: treeSignals.hasSecurityOrDependabot,
      hasCodeownersOrContributing: treeSignals.hasCodeownersOrContributing,
      hasLockfile: treeSignals.hasLockfile,
      hasDocker: treeSignals.hasDocker,
      hasReleases,
      hasOsiLicense,
      architectureLayers: treeSignals.architectureLayers,
      readmeDepth,
      commitSampleSize: commits.length,
      activeCommitDays: daySet.size,
      authorCommitterSkewDays: skewCount > 0 ? Math.round((totalSkewDays / skewCount) * 10) / 10 : 0,
      aiTraces,
      liveUrlOk,
    },
  };
}

async function fetchContributingForks(
  forks: GitHubRepo[],
  username: string,
  headers: HeadersInit,
  useUserToken: boolean,
): Promise<ContributingFork[]> {
  const candidates = forks
    .filter(
      (f) =>
        !f.archived &&
        new Date(f.pushed_at).getTime() > new Date(f.created_at).getTime() + 60_000,
    )
    .sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime())
    .slice(0, 5);

  const results = await Promise.all(
    candidates.map(async (f) => {
      const res = await fetchJsonSafe<Array<{ sha?: string }>>(
        `${GH_API}/repos/${f.full_name}/commits?author=${encodeURIComponent(username)}&per_page=10`,
        headers,
        useUserToken,
      );
      if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
      return {
        name: f.name,
        full_name: f.full_name,
        html_url: f.html_url,
        pushed_at: f.pushed_at,
        created_at: f.created_at,
        userCommitsCount: res.data.length,
      } satisfies ContributingFork;
    }),
  );

  return results.filter((x): x is ContributingFork => x !== null);
}

async function fetchCollaborationSignals(
  username: string,
  headers: HeadersInit,
  useUserToken: boolean,
): Promise<{ collaboration: CollaborationSignals; rateLimited: boolean }> {
  interface SearchResult {
    total_count?: number;
    items?: Array<{ title: string; html_url: string; repository_url?: string }>;
  }

  const qPR = encodeURIComponent(`author:${username} is:pr is:merged -user:${username}`);
  const qRev = encodeURIComponent(`reviewed-by:${username} -author:${username} is:pr`);
  const qIss = encodeURIComponent(`author:${username} is:issue is:closed`);

  const [prRes, revRes, issRes] = await Promise.all([
    fetchJsonSafe<SearchResult>(`${GH_API}/search/issues?q=${qPR}&per_page=5`, headers, useUserToken),
    fetchJsonSafe<SearchResult>(`${GH_API}/search/issues?q=${qRev}&per_page=5`, headers, useUserToken),
    fetchJsonSafe<SearchResult>(`${GH_API}/search/issues?q=${qIss}&per_page=5`, headers, useUserToken),
  ]);

  const toLinks = (r: { ok: true; data: SearchResult } | { ok: false; status: number }): EvidenceLink[] => {
    if (!r.ok || !Array.isArray(r.data.items)) return [];
    return r.data.items.slice(0, 5).map((item) => ({
      label: item.title,
      url: item.html_url,
      meta: item.repository_url?.replace("https://api.github.com/repos/", ""),
    }));
  };

  const rateLimited =
    (!prRes.ok && (prRes.status === 403 || prRes.status === 429)) ||
    (!revRes.ok && (revRes.status === 403 || revRes.status === 429)) ||
    (!issRes.ok && (issRes.status === 403 || issRes.status === 429));

  return {
    rateLimited,
    collaboration: {
      mergedExternalPRs: prRes.ok ? (prRes.data.total_count ?? 0) : 0,
      codeReviewsGiven: revRes.ok ? (revRes.data.total_count ?? 0) : 0,
      issuesResolved: issRes.ok ? (issRes.data.total_count ?? 0) : 0,
      searchSucceeded: prRes.ok || revRes.ok || issRes.ok,
      prLinks: toLinks(prRes),
      reviewLinks: toLinks(revRes),
      issueLinks: toLinks(issRes),
    },
  };
}

async function fetchGraphQLWindow(
  username: string,
  headers: HeadersInit,
  useUserToken: boolean,
): Promise<ContributionWindow | null> {
  // Strictly enforce <= 365-day span for contributionsCollection and query rateLimit cost.
  const now = new Date();
  const from = new Date(now.getTime() - 364 * 86400000);

  const query = `
    query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        pinnedItems(first: 6, types: [REPOSITORY]) {
          nodes {
            ... on Repository {
              name
            }
          }
        }
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalPullRequestReviewContributions
          contributionCalendar {
            weeks {
              contributionDays {
                contributionCount
              }
            }
          }
        }
      }
      rateLimit {
        cost
        remaining
      }
    }
  `;

  try {
    const res = await fetch(GH_GRAPHQL, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        variables: { login: username, from: from.toISOString(), to: now.toISOString() },
      }),
      ...(useUserToken ? { cache: "no-store" as const } : { next: { revalidate: 300 } }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        user?: {
          pinnedItems?: { nodes?: Array<{ name?: string }> };
          contributionsCollection?: {
            totalCommitContributions?: number;
            totalPullRequestContributions?: number;
            totalIssueContributions?: number;
            totalPullRequestReviewContributions?: number;
            contributionCalendar?: {
              weeks?: Array<{ contributionDays?: Array<{ contributionCount?: number }> }>;
            };
          };
        };
        rateLimit?: { cost?: number; remaining?: number };
      };
    };

    const user = json.data?.user;
    const cc = user?.contributionsCollection;
    if (!cc) return null;

    const weeks = cc.contributionCalendar?.weeks ?? [];
    const activeWeeks12m = weeks.filter((w) =>
      (w.contributionDays ?? []).some((d) => (d.contributionCount ?? 0) > 0),
    ).length;

    const pinnedRepoNames = (user?.pinnedItems?.nodes ?? [])
      .map((n) => n.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0);

    return {
      source: "graphql",
      totalCommitContributions: cc.totalCommitContributions ?? 0,
      totalPRContributions: cc.totalPullRequestContributions ?? 0,
      totalIssueContributions: cc.totalIssueContributions ?? 0,
      totalReviewContributions: cc.totalPullRequestReviewContributions ?? 0,
      activeWeeks12m,
      pinnedRepoNames,
      graphQLRateCost: json.data?.rateLimit?.cost,
      graphQLRateRemaining: json.data?.rateLimit?.remaining,
    };
  } catch {
    return null;
  }
}

export async function fetchGitHubData(
  username: string,
  options: FetchGitHubOptions = {},
): Promise<GitHubData> {
  const userToken = options.userToken?.trim() || "";
  const serverToken = process.env.GITHUB_TOKEN?.trim() || "";
  const useUserToken = userToken.length > 0;
  const token = useUserToken ? userToken : serverToken;

  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "User-Agent": "GitHub-Analyzer",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // Mode 2 safeguard: verify identity of user-supplied token before fetching repos.
  let tokenVerifiedOwner: string | null = null;
  let isSelfAnalysis = false;
  if (useUserToken) {
    const meRes = await fetchJsonSafe<{ login?: string }>(`${GH_API}/user`, headers, true);
    if (!meRes.ok || !meRes.data.login) {
      throw new GitHubApiError("Provided GitHub token is invalid or expired.", 401);
    }
    tokenVerifiedOwner = meRes.data.login;
    isSelfAnalysis = tokenVerifiedOwner.toLowerCase() === username.toLowerCase();
  }

  const profileRes = await fetch(
    `${GH_API}/users/${encodeURIComponent(username)}`,
    buildFetchInit(headers, useUserToken),
  );
  if (profileRes.status === 404) {
    throw new GitHubApiError(`User "${username}" not found on GitHub.`, 404);
  }
  if (profileRes.status === 403 || profileRes.status === 429) {
    throw new GitHubApiError(
      "GitHub API rate limit reached (60 req/hr unauthenticated). Add GITHUB_TOKEN in .env or Settings for 5,000 req/hr.",
      429,
    );
  }
  if (!profileRes.ok) {
    throw new GitHubApiError("Could not fetch GitHub profile.", profileRes.status);
  }
  const profile = (await profileRes.json()) as GitHubProfile;

  // Fetch repositories (public-only unless verified self-analysis with explicit opt-in).
  const rawRepos: GitHubRepo[] = [];
  for (let page = 1; page <= 5; page++) {
    const repoUrl =
      isSelfAnalysis && options.includePrivateAggregate
        ? `${GH_API}/user/repos?per_page=100&sort=updated&affiliation=owner&page=${page}`
        : `${GH_API}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated&page=${page}`;
    const reposRes = await fetch(repoUrl, buildFetchInit(headers, useUserToken));
    if (reposRes.status === 403 || reposRes.status === 429) {
      throw new GitHubApiError(
        "GitHub API rate limit reached while fetching repositories. Add GITHUB_TOKEN in .env or Settings.",
        429,
      );
    }
    if (!reposRes.ok) {
      throw new GitHubApiError("Could not fetch repositories.", reposRes.status);
    }
    const batch = (await reposRes.json()) as GitHubRepo[];
    rawRepos.push(...batch);
    if (batch.length < 100) break;
  }

  // Strict privacy guard: never expose private repos on cross-user analysis.
  const privateRepos = rawRepos.filter((r) => r.private === true);
  const privateReposFilteredCount = !isSelfAnalysis ? privateRepos.length : 0;
  const privateAggregate =
    isSelfAnalysis && options.includePrivateAggregate
      ? {
        privateRepoCount: privateRepos.length,
        privateActiveLast90d: privateRepos.filter(
          (r) => Date.now() - new Date(r.pushed_at).getTime() < 90 * 86400000,
        ).length,
      }
      : null;

  const publicRepos = rawRepos.filter((r) => r.private !== true);
  const repos = publicRepos.filter((r) => !r.fork);
  const forks = publicRepos.filter((r) => r.fork);
  const forkCount = forks.length;

  const pinned = [...repos]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 12);

  // Fetch READMEs for all non-fork public repos via raw.githubusercontent.com (0 API quota cost).
  const fullReadmeMap = new Map<string, string>();
  const BATCH_SIZE = 15;
  for (let i = 0; i < repos.length; i += BATCH_SIZE) {
    const batch = repos.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (r) => {
        const text = await fetchRawReadme(r.full_name);
        if (text) {
          r.has_readme = true;
          r.readme_excerpt = text.slice(0, 600);
          fullReadmeMap.set(r.full_name, text);
        } else {
          r.has_readme = false;
        }
      }),
    );
  }

  // Account / Profile README (username/username)
  const profileReadmeText =
    fullReadmeMap.get(`${username}/${username}`) ??
    (await fetchRawReadme(`${username}/${username}`));
  const profileReadme = analyzeProfileReadme(username, profileReadmeText);

  // Fetch forks, collaboration, and GraphQL window first so pinnedRepoNames
  // can inform flagship selection as a soft reference boost.
  const [contributingForks, collabResult, graphqlWindow] = await Promise.all([
    fetchContributingForks(forks, username, headers, useUserToken),
    fetchCollaborationSignals(username, headers, useUserToken),
    token ? fetchGraphQLWindow(username, headers, useUserToken) : Promise.resolve(null),
  ]);

  const flagshipCandidates = selectFlagshipRepos(
    repos,
    username,
    profile.blog,
    graphqlWindow?.pinnedRepoNames ?? [],
  );
  let rateLimitedPartial = false;

  const flagshipResults = await Promise.all(
    flagshipCandidates.map((r) =>
      inspectFlagshipRepo(
        r,
        username,
        fullReadmeMap.get(r.full_name) ?? null,
        headers,
        useUserToken,
        false,
      ),
    ),
  );

  if (collabResult.rateLimited || flagshipResults.some((x) => x.rateLimited)) {
    rateLimitedPartial = true;
  }

  const languages: Record<string, number> = {};
  for (const r of repos) {
    if (r.language) languages[r.language] = (languages[r.language] ?? 0) + 1;
  }

  const totalStars = repos.reduce((s, r) => s + r.stargazers_count, 0);
  const totalForks = repos.reduce((s, r) => s + r.forks_count, 0);

  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const commitActivity: { week: string; commits: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const start = now - (i + 1) * weekMs;
    const label = new Date(start).toISOString().slice(5, 10);
    const count = repos.filter((r) => {
      const t = new Date(r.pushed_at).getTime();
      return t >= start && t < start + weekMs;
    }).length;
    commitActivity.push({ week: label, commits: count });
  }

  const contributionWindow: ContributionWindow = graphqlWindow ?? {
    source: "rest-fallback",
    totalCommitContributions: 0,
    totalPRContributions: collabResult.collaboration.mergedExternalPRs,
    totalIssueContributions: collabResult.collaboration.issuesResolved,
    totalReviewContributions: collabResult.collaboration.codeReviewsGiven,
    activeWeeks12m: commitActivity.filter((w) => w.commits > 0).length,
    pinnedRepoNames: [],
  };

  const analysisMeta: AnalysisMeta = {
    mode: useUserToken
      ? "user-token-deep"
      : serverToken
        ? "public-server-token"
        : "public-unauth",
    tokenVerifiedOwner,
    isSelfAnalysis,
    privateReposFilteredCount,
    privateAggregate,
    rateLimitedPartial,
  };

  return {
    profile,
    repos,
    forkCount,
    contributingForks,
    pinned,
    languages,
    totalStars,
    totalForks,
    commitActivity,
    flagshipInspections: flagshipResults.map((x) => x.inspection),
    collaboration: collabResult.collaboration,
    profileReadme,
    contributionWindow,
    analysisMeta,
  };
}
