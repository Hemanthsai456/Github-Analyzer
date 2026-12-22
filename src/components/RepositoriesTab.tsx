"use client";

import { useState } from "react";
import type { FullReport } from "@/lib/types";
import { ExternalLink, FileCheck2, FileX2, GitFork, Search, Star } from "lucide-react";

interface RepositoriesTabProps {
  report: FullReport;
}

const LANG_COLORS = [
  "bg-emerald-400",
  "bg-sky-400",
  "bg-amber-400",
  "bg-violet-400",
  "bg-rose-400",
  "bg-teal-400",
];

export function RepositoriesTab({ report }: RepositoriesTabProps) {
  const { github, ai } = report;
  const [filter, setFilter] = useState("");
  const [showAll, setShowAll] = useState(true);

  const langEntries = Object.entries(github.languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const totalLangRepos = langEntries.reduce((s, [, c]) => s + c, 0) || 1;
  const maxWeekCommits = Math.max(1, ...github.commitActivity.map((w) => w.commits));

  const aiRatingsMap = new Map(
    (ai?.repoRatings ?? []).map((r) => [r.name.toLowerCase(), r]),
  );

  const baseRepos = showAll ? github.repos : github.pinned;
  const displayedRepos = baseRepos.filter((r) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      (r.description ?? "").toLowerCase().includes(q) ||
      (r.language ?? "").toLowerCase().includes(q)
    );
  });

  const readmeCount = github.repos.filter((r) => r.has_readme).length;

  return (
    <div className="space-y-6">
      {/* Language Distribution + 12-Week Push Cadence */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h3 className="text-sm font-semibold text-white">Language Footprint</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Distribution across {github.repos.length} public non-fork repositories
          </p>

          <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-zinc-800">
            {langEntries.map(([lang, count], idx) => (
              <div
                key={lang}
                className={LANG_COLORS[idx % LANG_COLORS.length]}
                style={{ width: `${(count / totalLangRepos) * 100}%` }}
                title={`${lang}: ${count} repos`}
              />
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {langEntries.map(([lang, count], idx) => (
              <div key={lang} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${LANG_COLORS[idx % LANG_COLORS.length]
                      }`}
                  />
                  <span className="text-zinc-200">{lang}</span>
                </div>
                <span className="font-mono text-zinc-400">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h3 className="text-sm font-semibold text-white">12-Week Push Cadence</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Repositories pushed per week over the last 12 weeks
          </p>
          <div className="mt-6 flex h-24 items-end gap-2">
            {github.commitActivity.map((bucket) => {
              const heightPct = Math.max(8, Math.round((bucket.commits / maxWeekCommits) * 100));
              return (
                <div
                  key={bucket.week}
                  className="flex flex-1 flex-col items-center gap-1.5"
                >
                  <div className="flex h-20 w-full items-end">
                    <div
                      className="w-full rounded-t-md bg-emerald-400/80 transition-all"
                      style={{ height: `${heightPct}%` }}
                      title={`${bucket.week}: ${bucket.commits} repo pushes`}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {bucket.week}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Repository Audit Cards */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Repositories ({displayedRepos.length} of {github.repos.length})
            </h3>
            <p className="text-xs text-zinc-400">
              {readmeCount}/{github.repos.length} original repositories have a README.md
              {github.forkCount > 0 ? ` (${github.forkCount} forked repos excluded)` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter repos..."
                className="w-44 rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
            >
              {showAll ? `Showing All (${github.repos.length})` : `Top ${github.pinned.length}`}
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {displayedRepos.map((repo) => {
            const rating = aiRatingsMap.get(repo.name.toLowerCase());
            return (
              <div
                key={repo.full_name}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 transition-colors hover:border-zinc-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-white hover:text-emerald-300"
                    >
                      {repo.name}
                      <ExternalLink className="h-3.5 w-3.5 text-zinc-500" />
                    </a>

                    {rating ? (
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          rating.assessment === "Strong"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : rating.assessment === "Solid"
                              ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                              : rating.assessment === "Needs Hygiene"
                                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                                : "border-zinc-700 bg-zinc-800 text-zinc-300"
                        }`}
                      >
                        {rating.assessment}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                    {repo.description || "No description provided."}
                  </p>

                  {rating?.note && (
                    <p className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs leading-relaxed text-zinc-300">
                      {rating.note}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-3 text-xs text-zinc-400">
                  <div className="flex items-center gap-3">
                    {repo.language && (
                      <span className="font-mono text-zinc-200">{repo.language}</span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-400" />
                      {repo.stargazers_count}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3.5 w-3.5 text-zinc-500" />
                      {repo.forks_count}
                    </span>
                  </div>

                  {repo.has_readme ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <FileCheck2 className="h-3.5 w-3.5" /> README
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-400">
                      <FileX2 className="h-3.5 w-3.5" /> No README
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
