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
        "Showing deterministic evidence only. Add a Gemini API key in Settings to unlock the optional AI summary.";
    } else {
      try {
        ai = await runGeminiAnalysis(github, key, recruiterScore);
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        console.error("[analyze] Gemini analysis failed:", raw);
        if (/\(503\)|\(429\)|UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(raw)) {
          aiError =
            "The AI summary service is temporarily busy. Showing full deterministic evidence instead - please try again shortly.";
        } else if (/\(401\)|\(403\)|UNAUTHENTICATED|PERMISSION_DENIED/i.test(raw)) {
          aiError =
            "The AI summary is currently unavailable due to an API configuration issue. Showing full deterministic evidence instead.";
        } else {
          aiError =
            "The AI summary could not be generated right now. Showing full deterministic evidence instead.";
        }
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
