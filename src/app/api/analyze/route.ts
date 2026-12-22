import { NextResponse } from "next/server";
import { fetchGitHubData, GitHubApiError, parseGithubUrl } from "@/lib/github";
import { computeGitScore, computeRecruiterScore } from "@/lib/git-score";
import { runGeminiAnalysis } from "@/lib/gemini";
import type { FullReport } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      input?: string;
      apiKey?: string;
      githubToken?: string;
      includePrivateAggregate?: boolean;
    };

    const parsed = parseGithubUrl(body.input ?? "");
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const github = await fetchGitHubData(parsed.username, {
      userToken: body.githubToken,
      includePrivateAggregate: body.includePrivateAggregate === true,
    });
    const gitScore = computeGitScore(github);
    const recruiterScore = computeRecruiterScore(github);

    const key = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";
    let ai = null;
    let aiError: string | undefined;

    if (!key) {
      aiError =
        "No Gemini API key configured. Add a valid Google AI Studio / Gemini API key (AQ... or AIza...) in .env or Settings to unlock AI recruiter insights.";
    } else {
      try {
        ai = await runGeminiAnalysis(github, key, recruiterScore);
      } catch (err) {
        aiError =
          err instanceof Error ? err.message : "Failed to run Gemini AI analysis.";
      }
    }

    const report: FullReport = {
      github,
      gitScore,
      recruiterScore,
      ai,
      aiError,
      analyzedAt: new Date().toISOString(),
    };

    return NextResponse.json(report);
  } catch (err) {
    const status = err instanceof GitHubApiError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Unexpected error analyzing profile.";
    return NextResponse.json({ error: message }, { status });
  }
}
