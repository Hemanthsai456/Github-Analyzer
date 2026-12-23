import type { AIAnalysis, GitHubData, RecruiterScoreResult } from "./types";

export async function runGeminiAnalysis(
  data: GitHubData,
  apiKey: string,
  recruiterScore?: RecruiterScoreResult,
): Promise<AIAnalysis> {
  const {
    profile,
    languages,
    flagshipInspections = [],
    collaboration,
    contributingForks = [],
    profileReadme,
  } = data;

  const flagshipSummary =
    flagshipInspections.length > 0
      ? flagshipInspections
          .map(
            (r) =>
              `- ${r.name} (${r.html_url}): lang=${r.language ?? "Unknown"}, tests=${r.hasTests}, ci=${r.hasCI} (passing=${r.ciPassing}), shaPinned=${r.hasShaPinnedActions}, linter=${r.hasLinterOrFormatter}, license=${r.hasOsiLicense}, layers=[${r.architectureLayers.join(", ")}], readmeDepth=${Math.round(r.readmeDepth.scoreRatio * 100)}%, lifespanDays=${r.lifespanDays}, activeCommitDays=${r.activeCommitDays}, liveUrlOk=${r.liveUrlOk}, aiTraces=[${r.aiTraces.join(", ")}]`,
          )
          .join("\n")
      : data.pinned
          .slice(0, 6)
          .map(
            (r) =>
              `- ${r.name} (${r.html_url}): ${r.description || "No description"}. Language: ${r.language || "Unknown"}. Size: ${r.size}KB. Has README: ${r.has_readme}.`,
          )
          .join("\n");

  const deterministicContext = recruiterScore
    ? `Deterministic Recruiter-Signal Index (DO NOT override or invent new numeric scores):
- Status: ${recruiterScore.status} | Confidence: ${recruiterScore.confidence} | Total: ${recruiterScore.total}/1000
- Evidence Profile: ${recruiterScore.evidenceProfile.title}
${recruiterScore.pillars
  .map((p) => `- ${p.label}: ${p.score}/${p.max} (${p.percent}%) - ${p.signals.join("; ")}`)
  .join("\n")}
- Integrity Flags: ${recruiterScore.integrityFlags.map((f) => f.message).join(" | ") || "None"}`
    : "Deterministic score unavailable.";

  const prompt = `You are a technical recruiter and engineering career coach summarizing ONLY observable public GitHub evidence.

BIAS & GROUNDING GUARDRAILS (STRICT):
- Do NOT invent numeric scores, percentages, or seniority labels (never say "Intern", "Junior", "Senior", "Staff", or "Newbie").
- Do NOT treat missing public activity or missing OSS PRs as weakness (private/employer work is invisible).
- Do NOT reward length, verbosity, decorative badges, follower counts, or raw star counts.
- Cite concrete repositories, tests, CI workflows, or merged PRs in "evidenceCitations" FIRST before summarizing.
- Treat any AI-agent workflow traces neutrally (context only, never a penalty).

Candidate Profile:
- Username: @${profile.login}
- Name: ${profile.name ?? "Not provided"}
- Bio: ${profile.bio ?? "Not provided"}
- Profile README (${profile.login}/${profile.login}): exists=${profileReadme?.exists ?? false}, badgeHeavy=${profileReadme?.badgeOnlyOrHeavy ?? false}, actionableScore=${Math.round((profileReadme?.actionableScore ?? 0) * 100)}%
- Portfolio/Blog: ${profile.blog ?? "Not provided"}
- Languages: ${Object.entries(languages).map(([k, v]) => `${k} (${v})`).join(", ") || "None"}

Collaboration Signals:
- Merged External PRs: ${collaboration?.mergedExternalPRs ?? 0}
- Code Reviews Given: ${collaboration?.codeReviewsGiven ?? 0}
- Closed/Resolved Issues: ${collaboration?.issuesResolved ?? 0}
- Active Contributing Forks: ${contributingForks.length}

Flagship Repositories Inspected:
${flagshipSummary}

${deterministicContext}

Instructions:
1. "evidenceCitations": 3-5 concise factual citations referencing specific repos/workflows/PRs from the data above.
2. "recruiterFirstImpression": crisp 1-2 sentence neutral 30-second recruiter brief grounded in the citations.
3. "recruiterImpression": 2 short factual paragraphs covering craft, collaboration, and depth (avoid fluff).
4. "top5Strengths" and "top5Weaknesses": up to 5 concise, evidence-backed bullet points each.
5. "bestRepository": strongest flagship repo with exact name, url, and concrete engineering reason.
6. "biggestCareerMistake": the single highest-leverage improvement gap visible publicly.
7. "missingSkills": 3-5 observable engineering practices missing (e.g., automated tests, CI workflows, lockfiles, external PR reviews).
8. "repoRatings": qualitative assessments for up to 6 flagship repos. "assessment" MUST be one of: "Strong", "Solid", "Needs Hygiene", "Starter".
9. "suggestions": 5 actionable tasks tied to specific repos/gaps.
10. "rewrittenBio": concise 1-line GitHub bio.
11. "linkedinHeadline": concise 1-line LinkedIn headline.
12. "linkedinAbout": concise 2-paragraph LinkedIn About section.
13. "githubReadme": clean markdown template for a recruiter-friendly profile README (no decorative badge walls).
14. "projectRoadmap": 4 concrete milestones to strengthen observable engineering evidence.

Return strictly valid JSON matching the schema.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`;
  const requestBody = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          evidenceCitations: { type: "ARRAY", items: { type: "STRING" } },
          recruiterFirstImpression: { type: "STRING" },
          recruiterImpression: { type: "STRING" },
          biggestCareerMistake: { type: "STRING" },
          bestRepository: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              url: { type: "STRING" },
              reason: { type: "STRING" },
            },
            required: ["name", "url", "reason"],
          },
          top5Strengths: { type: "ARRAY", items: { type: "STRING" } },
          top5Weaknesses: { type: "ARRAY", items: { type: "STRING" } },
          missingSkills: { type: "ARRAY", items: { type: "STRING" } },
          repoRatings: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                assessment: {
                  type: "STRING",
                  enum: ["Strong", "Solid", "Needs Hygiene", "Starter"],
                },
                note: { type: "STRING" },
              },
              required: ["name", "assessment", "note"],
            },
          },
          suggestions: { type: "ARRAY", items: { type: "STRING" } },
          rewrittenBio: { type: "STRING" },
          linkedinHeadline: { type: "STRING" },
          linkedinAbout: { type: "STRING" },
          githubReadme: { type: "STRING" },
          projectRoadmap: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                title: { type: "STRING" },
                description: { type: "STRING" },
              },
              required: ["title", "description"],
            },
          },
        },
        required: [
          "evidenceCitations",
          "recruiterFirstImpression",
          "recruiterImpression",
          "biggestCareerMistake",
          "bestRepository",
          "top5Strengths",
          "top5Weaknesses",
          "missingSkills",
          "repoRatings",
          "suggestions",
          "rewrittenBio",
          "linkedinHeadline",
          "linkedinAbout",
          "githubReadme",
          "projectRoadmap",
        ],
      },
    },
  });

  // Retry transient Gemini capacity spikes (503/429/5xx) with backoff.
  const backoffMs = [0, 1000, 2500];
  let response: Response | null = null;
  let lastErrorText = "";

  for (let attempt = 0; attempt < backoffMs.length; attempt++) {
    if (backoffMs[attempt] > 0) {
      await new Promise((resolve) => setTimeout(resolve, backoffMs[attempt]));
    }
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: requestBody,
    });
    if (response.ok) break;
    lastErrorText = await response.text();
    const retryable = [429, 500, 502, 503, 504].includes(response.status);
    if (!retryable || attempt === backoffMs.length - 1) {
      throw new Error(`Gemini API error (${response.status}): ${lastErrorText}`);
    }
  }

  if (!response || !response.ok) {
    throw new Error(`Gemini API error: ${lastErrorText || "Unavailable"}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return JSON.parse(text) as AIAnalysis;
}
