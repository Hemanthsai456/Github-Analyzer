"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseGithubUrl } from "@/lib/github";
import { Navbar } from "@/components/Navbar";
import {
  ArrowRight,
  FolderGit2,
  Layers,
  PenTool,
  Search,
  Sparkles,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const goToDashboard = (inputOverride?: string) => {
    const parsed = parseGithubUrl(inputOverride ?? query);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    router.push(`/dashboard?user=${encodeURIComponent(parsed.username)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    goToDashboard();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl py-10 sm:py-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            GitHub Profile Intelligence & Recruiter Audit
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Turn your GitHub into an{" "}
            <span className="text-emerald-400">undeniable signal</span>.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-400">
            Paste any GitHub username or profile URL to compute a 1000-point
            deterministic Recruiter-Signal Index, inspect tests &amp; CI hygiene,
            and review verifiable collaboration proof.
          </p>

          <form onSubmit={handleSubmit} className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="github.com/username or @username"
                  className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
              >
                Analyze Profile
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="mt-3 text-xs font-medium text-rose-400">{error}</p>
            )}
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>Try:</span>
            {["shadcn", "leerob", "torvalds"].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => goToDashboard(sample)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              >
                @{sample}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
            Want deeper scans or extra privacy? Add your own{" "}
            <span className="font-medium text-emerald-400">GitHub token</span> or{" "}
            <span className="font-medium text-emerald-400">Gemini API key</span> in{" "}
            <span className="font-medium text-zinc-300">Settings</span> - stored only in your browser, never on our server.
          </p>

          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "1000-Pt Signal Index",
                desc: "4 independent pillars grounded in tests, CI/CD, merged PRs, and flagship system depth.",
              },
              {
                icon: FolderGit2,
                title: "Repository Audit",
                desc: "Per-repo ratings, README checks, language footprint, and 12-week push cadence.",
              },
              {
                icon: PenTool,
                title: "Brand Studio",
                desc: "Upcoming workspace for rewritten GitHub bio, LinkedIn copy, and README templates.",
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5"
              >
                <card.icon className="h-5 w-5 text-emerald-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
