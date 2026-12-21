import type { AIAnalysis, GitHubData } from "./types";

export async function runGeminiAnalysis(
  data: GitHubData,
  apiKey: string,
): Promise<AIAnalysis> {
  const { profile, pinned, languages } = data;

  const prompt = `You are an expert senior technical recruiter and developer career coach.
Analyze the following developer's public GitHub profile and repositories to provide a comprehensive, highly customized career assessment and developer brand rewrite.

User Profile:
- Username: @${profile.login}
- Name: ${profile.name ?? "Not provided"}
- Bio: ${profile.bio ?? "Not provided"}
- Followers: ${profile.followers} | Following: ${profile.following}
- Public Repos: ${profile.public_repos}
- Company: ${profile.company ?? "Not provided"}
- Location: ${profile.location ?? "Not provided"}
- Blog/Website: ${profile.blog ?? "Not provided"}

Top Repositories Checked:
${pinned
  .map(
    (r) =>
      `- ${r.name} (${r.html_url}): ${r.description || "No description"}. Language: ${r.language || "Unknown"}. Stars: ${r.stargazers_count}. Forks: ${r.forks_count}. Has README: ${r.has_readme}. Size: ${r.size}KB. Pushed: ${r.pushed_at}.`,
  )
  .join("\n")}

Languages used overall:
${Object.entries(languages)
  .map(([name, count]) => `${name}: ${count} repos`)
  .join(", ")}

Instructions:
1. "overallScore", "careerReadinessScore", "codingConsistency", "documentationQuality", "profileCompleteness" must be integers 0-100.
2. "recruiterFirstImpression": crisp 1-2 sentence raw recruiter impression.
3. "recruiterImpression": 2-3 paragraph professional recruiter assessment.
4. "top5Strengths" and "top5Weaknesses": exactly 5 concise bullet points each.
5. "bestRepository": pick the strongest repo with its exact name, url, and reason.
6. "biggestCareerMistake": the #1 issue holding their GitHub back.
7. "missingSkills": 3-5 technical skills/practices missing (e.g. CI/CD, tests, Docker).
8. "repoRatings": assessments for up to 6 top repos with score (0-100) and a crisp note.
9. "suggestions": 5 actionable tasks to improve their profile.
10. "rewrittenBio": 1-line GitHub bio.
11. "linkedinHeadline": 1-line LinkedIn headline.
12. "linkedinAbout": 2-paragraph LinkedIn About section.
13. "githubReadme": complete markdown template for their GitHub profile README.
14. "projectRoadmap": 4 structured milestones to level up their profile.

Return strictly valid JSON matching the schema.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            overallScore: { type: "INTEGER" },
            careerReadinessScore: { type: "INTEGER" },
            codingConsistency: { type: "INTEGER" },
            documentationQuality: { type: "INTEGER" },
            profileCompleteness: { type: "INTEGER" },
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
                  score: { type: "INTEGER" },
                  note: { type: "STRING" },
                },
                required: ["name", "score", "note"],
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
            "overallScore",
            "careerReadinessScore",
            "codingConsistency",
            "documentationQuality",
            "profileCompleteness",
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
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return JSON.parse(text) as AIAnalysis;
}
