import { NextResponse } from "next/server";

export interface ProjectIdea {
  title: string;
  tagline: string;
  difficulty: "Intermediate" | "Advanced";
  stack: string[];
  whyItHelps: string;
  deliverables: string[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      languages?: string[];
      missingSkills?: string[];
      apiKey?: string;
    };

    const languages = body.languages?.length ? body.languages : ["TypeScript", "React", "Node.js"];
    const missingSkills = body.missingSkills?.length
      ? body.missingSkills
      : ["Automated Testing", "CI/CD", "Docker"];

    const key = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";

    if (key) {
      try {
        const prompt = `Generate 4 high-impact portfolio project ideas for developer @${body.username || "developer"}.
Current languages: ${languages.join(", ")}.
Skills to showcase/fill gaps: ${missingSkills.join(", ")}.
Return strict JSON array of 4 objects with: title, tagline, difficulty ("Intermediate" or "Advanced"), stack (array of 3-5 strings), whyItHelps (1 sentence), deliverables (array of 3 crisp milestones).`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": key,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      title: { type: "STRING" },
                      tagline: { type: "STRING" },
                      difficulty: { type: "STRING" },
                      stack: { type: "ARRAY", items: { type: "STRING" } },
                      whyItHelps: { type: "STRING" },
                      deliverables: { type: "ARRAY", items: { type: "STRING" } },
                    },
                    required: ["title", "tagline", "difficulty", "stack", "whyItHelps", "deliverables"],
                  },
                },
              },
            }),
          },
        );

        if (res.ok) {
          const json = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return NextResponse.json({ ideas: JSON.parse(text) as ProjectIdea[], source: "ai" });
          }
        }
      } catch {
        // Fall through to deterministic tailored ideas
      }
    }

    const fallback: ProjectIdea[] = [
      {
        title: "Telemetry & Rate-Limit Edge Gateway",
        tagline: "Production API proxy with sliding-window rate limits, structured logs, and OpenTelemetry.",
        difficulty: "Advanced",
        stack: [languages[0] ?? "TypeScript", "Redis", "Docker", "GitHub Actions"],
        whyItHelps: `Directly addresses ${missingSkills[0] ?? "testing & CI/CD"} while showing systems thinking.`,
        deliverables: [
          "Sliding-window rate limiter with integration tests",
          "Docker Compose setup + GitHub Actions CI pipeline",
          "Live benchmark & architecture diagram in README",
        ],
      },
      {
        title: "Schema-Driven CLI & SDK Generator",
        tagline: "Zero-config developer tool that generates typed clients from OpenAPI specs.",
        difficulty: "Intermediate",
        stack: [languages[0] ?? "TypeScript", "AST", "Vitest", "npm"],
        whyItHelps: "Demonstrates tooling craft, documentation quality, and package publishing.",
        deliverables: [
          "CLI with snapshot & unit test suite (>85% coverage)",
          "Published package with semantic versioning",
          "Interactive docs & quickstart examples",
        ],
      },
      {
        title: "Real-Time Collaborative Workspace",
        tagline: "Conflict-free multi-user editor with presence, optimistic updates, and offline sync.",
        difficulty: "Advanced",
        stack: ["Next.js", "WebSockets", "Postgres", "Playwright"],
        whyItHelps: "Signals full-stack product engineering and end-to-end testing discipline.",
        deliverables: [
          "CRDT or operational sync engine with reconnect handling",
          "E2E Playwright test suite running in CI",
          "Deployed live demo linked in GitHub repo header",
        ],
      },
    ];

    return NextResponse.json({ ideas: fallback, source: "curated" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate project ideas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
