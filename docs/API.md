# API Reference

GitHub Analyzer exposes two Next.js App Router API endpoints under `src/app/api/`.

---

## `POST /api/analyze`

Fetches a user's public GitHub profile, contributing forks, flagship repo inspections, collaboration signals, and profile README; computes the deterministic **1000-point Recruiter-Signal Index** (`recruiterScore`) plus legacy `gitScore`; and optionally runs a bounded Gemini 3.5 Flash Lite recruiter brief.

### Request Body (`application/json`)

```json
{
  "input": "octocat",
  "apiKey": "optional-gemini-api-key",
  "githubToken": "optional-user-github-pat",
  "includePrivateAggregate": false
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `input` | `string` | Yes | GitHub username, `@username`, or `https://github.com/username` URL. |
| `apiKey` | `string` | No | Optional Gemini API key overriding `process.env.GEMINI_API_KEY`. |
| `githubToken` | `string` | No | Optional user-supplied GitHub PAT enabling **Mode 2 Deep Scan** (`cache: "no-store"`, identity-verified via `GET /user`, private repos strictly stripped on cross-user analysis). |
| `includePrivateAggregate` | `boolean` | No | Only applies when `githubToken` belongs to the analyzed username; computes aggregate private counts (`privateRepoCount`, `privateActiveLast90d`) without exposing repo names or code. |

### Responses

- **`200 OK`**: Returns a `FullReport` object (`github`, `gitScore`, `recruiterScore`, `ai`, `aiError?`, `analyzedAt`).
  - If `GEMINI_API_KEY` is missing or Gemini fails, `200 OK` is still returned with `ai: null` and a descriptive `aiError`.
- **`400 Bad Request`**: Invalid or reserved GitHub username/URL.
- **`401 Unauthorized`**: Supplied `githubToken` is invalid or expired.
- **`404 Not Found`**: GitHub user does not exist.
- **`429 Too Many Requests`**: GitHub API rate limit reached (configure `GITHUB_TOKEN` in `.env` or Settings to raise the limit from 60 to 5,000 req/hr).

---

## `POST /api/ideas`

Generates 4 tailored portfolio project ideas based on a developer's languages and missing engineering skills.

### Request Body (`application/json`)

```json
{
  "username": "octocat",
  "languages": ["TypeScript", "Python"],
  "missingSkills": ["Automated Testing", "CI/CD", "Docker"],
  "apiKey": "optional-gemini-api-key"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `username` | `string` | No | GitHub username for personalization (defaults to `"developer"`). |
| `languages` | `string[]` | No | Primary languages (defaults to `["TypeScript", "React", "Node.js"]`). |
| `missingSkills` | `string[]` | No | Target gaps to address (defaults to `["Automated Testing", "CI/CD", "Docker"]`). |
| `apiKey` | `string` | No | Optional Gemini API key overriding `process.env.GEMINI_API_KEY`. |

### Responses

- **`200 OK`**: Returns `{ "ideas": ProjectIdea[], "source": "gemini" | "fallback" }`.
  - Each `ProjectIdea` contains `title`, `tagline`, `difficulty`, `stack`, `whyItHelps`, and `deliverables`.
