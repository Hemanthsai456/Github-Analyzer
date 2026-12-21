import type { GitHubData, GitHubProfile, GitHubRepo } from "./types";

const GH_API = "https://api.github.com";

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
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
      error: "Invalid username — use letters, numbers, and single hyphens.",
    };
  }
  if (RESERVED_PATHS.has(candidate.toLowerCase())) {
    return { ok: false, error: `"${candidate}" is a reserved GitHub page, not a user profile.` };
  }

  return { ok: true, username: candidate };
}

export async function fetchGitHubData(username: string): Promise<GitHubData> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "User-Agent": "GitHub-Analyzer",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const profileRes = await fetch(`${GH_API}/users/${encodeURIComponent(username)}`, {
    headers,
    next: { revalidate: 300 },
  });
  if (profileRes.status === 404) {
    throw new GitHubApiError(`User "${username}" not found on GitHub.`, 404);
  }
  if (profileRes.status === 403 || profileRes.status === 429) {
    throw new GitHubApiError(
      "GitHub API rate limit reached (60 req/hr unauthenticated). Add GITHUB_TOKEN in .env for 5,000 req/hr, or wait a few minutes.",
      429,
    );
  }
  if (!profileRes.ok) {
    throw new GitHubApiError("Could not fetch GitHub profile.", profileRes.status);
  }
  const profile = (await profileRes.json()) as GitHubProfile;

  // Fetch all public repositories (paginated, up to 500)
  const allRepos: GitHubRepo[] = [];
  for (let page = 1; page <= 5; page++) {
    const reposRes = await fetch(
      `${GH_API}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated&page=${page}`,
      { headers, next: { revalidate: 300 } },
    );
    if (reposRes.status === 403 || reposRes.status === 429) {
      throw new GitHubApiError(
        "GitHub API rate limit reached while fetching repositories. Add GITHUB_TOKEN in .env or try again shortly.",
        429,
      );
    }
    if (!reposRes.ok) {
      throw new GitHubApiError("Could not fetch repositories.", reposRes.status);
    }
    const batch = (await reposRes.json()) as GitHubRepo[];
    allRepos.push(...batch);
    if (batch.length < 100) break;
  }

  const repos = allRepos.filter((r) => !r.fork);
  const forkCount = allRepos.length - repos.length;

  const pinned = [...repos]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 12);

  // Fetch READMEs for ALL non-fork repos via raw.githubusercontent.com (no api.github.com rate limit cost)
  const BATCH_SIZE = 15;
  for (let i = 0; i < repos.length; i += BATCH_SIZE) {
    const batch = repos.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (r) => {
        try {
          let res = await fetch(
            `https://raw.githubusercontent.com/${r.full_name}/HEAD/README.md`,
            { next: { revalidate: 300 } },
          );
          if (!res.ok) {
            res = await fetch(
              `https://raw.githubusercontent.com/${r.full_name}/HEAD/readme.md`,
              { next: { revalidate: 300 } },
            );
          }
          if (res.ok) {
            const text = await res.text();
            r.has_readme = true;
            r.readme_excerpt = text.slice(0, 600);
          } else {
            r.has_readme = false;
          }
        } catch {
          r.has_readme = false;
        }
      }),
    );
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

  return { profile, repos, forkCount, pinned, languages, totalStars, totalForks, commitActivity };
}
