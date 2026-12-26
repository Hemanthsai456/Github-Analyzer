"use client";

import { useMemo, useState } from "react";
import type { FlagshipRepoInspection, FullReport } from "@/lib/types";
import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileX2,
  FlaskConical,
  GitFork,
  Globe,
  Layers,
  Search,
  ShieldCheck,
  Star,
  Workflow,
} from "lucide-react";

interface RepositoriesTabProps {
  report: FullReport;
}

type RepoFilterMode = "all" | "flagship" | "hygiene" | "no-readme";
type RepoSortMode = "flagship" | "updated" | "stars" | "size";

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
  const [mode, setMode] = useState<RepoFilterMode>("all");
  const [sortBy, setSortBy] = useState<RepoSortMode>("flagship");

  const flagships = useMemo(
    () => github.flagshipInspections ?? [],
    [github.flagshipInspections],
  );
  const contributingForks = useMemo(
    () => github.contributingForks ?? [],
    [github.contributingForks],
  );

  const inspectionMap = useMemo(
    () => new Map<string, FlagshipRepoInspection>(flagships.map((f) => [f.full_name, f])),
    [flagships],
  );
  const flagshipRankMap = useMemo(
    () => new Map<string, number>(flagships.map((f, idx) => [f.full_name, idx])),
    [flagships],
  );

  const aiRatingsMap = useMemo(
    () => new Map((ai?.repoRatings ?? []).map((r) => [r.name.toLowerCase(), r])),
    [ai],
  );

  const langEntries = Object.entries(github.languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const totalLangRepos = langEntries.reduce((s, [, c]) => s + c, 0) || 1;
  const maxWeekCommits = Math.max(1, ...github.commitActivity.map((w) => w.commits));

  const readmeCount = github.repos.filter((r) => r.has_readme).length;
  const inspectedTrees = flagships.filter((f) => f.treeInspected);
  const withTestsCount = inspectedTrees.filter((f) => f.hasTests).length;
  const withCICount = inspectedTrees.filter((f) => f.hasCI).length;
  const ciPassingCount = flagships.filter((f) => f.ciPassing === true).length;
  const untouchedForksCount = Math.max(0, github.forkCount - contributingForks.length);

  const displayedRepos = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const filtered = github.repos.filter((r) => {
      const insp = inspectionMap.get(r.full_name);
      if (mode === "flagship" && !insp) return false;
      if (mode === "hygiene" && !(insp && (insp.hasTests || insp.hasCI))) return false;
      if (mode === "no-readme" && r.has_readme) return false;

      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        (r.language ?? "").toLowerCase().includes(q) ||
        (r.topics ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "flagship") {
        const ar = flagshipRankMap.get(a.full_name) ?? Number.MAX_SAFE_INTEGER;
        const br = flagshipRankMap.get(b.full_name) ?? Number.MAX_SAFE_INTEGER;
        if (ar !== br) return ar - br;
        return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
      }
      if (sortBy === "stars") return b.stargazers_count - a.stargazers_count;
      if (sortBy === "size") return b.size - a.size;
      return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
    });
  }, [github.repos, inspectionMap, flagshipRankMap, filter, mode, sortBy]);

  return (
    <div className="space-y-6">
      {/* Quick Hygiene Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Flagship Inspected",
            value: `${flagships.length}`,
            sub: `of ${github.repos.length} original repos`,
            icon: Layers,
          },
          {
            label: "Automated Tests",
            value: inspectedTrees.length > 0 ? `${withTestsCount}/${inspectedTrees.length}` : "N/A",
            sub: "in inspected flagships",
            icon: FlaskConical,
          },
          {
            label: "CI Workflows",
            value: inspectedTrees.length > 0 ? `${withCICount}/${inspectedTrees.length}` : "N/A",
            sub: ciPassingCount > 0 ? `${ciPassingCount} passing recently` : "GitHub Actions",
            icon: Workflow,
          },
          {
            label: "Contributing Forks",
            value: `${contributingForks.length}`,
            sub: `${untouchedForksCount} untouched excluded`,
            icon: GitFork,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-400">{stat.label}</span>
              <stat.icon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
              {stat.value}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500">{stat.sub}</div>
          </div>
        ))}
      </div>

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
                    className={`h-2.5 w-2.5 rounded-full ${LANG_COLORS[idx % LANG_COLORS.length]}`}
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
              const heightPct =
                bucket.commits > 0
                  ? Math.max(12, Math.round((bucket.commits / maxWeekCommits) * 100))
                  : 4;
              return (
                <div
                  key={bucket.week}
                  className="flex flex-1 flex-col items-center gap-1.5"
                >
                  <div className="flex h-20 w-full items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        bucket.commits > 0 ? "bg-emerald-400/80" : "bg-zinc-800"
                      }`}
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

      {/* Active Contributing Forks */}
      {contributingForks.length > 0 && (
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <GitFork className="h-4 w-4 text-emerald-400" />
                Active Contributing Forks ({contributingForks.length})
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Forks with commits authored by @{github.profile.login} (upstream stars are not counted)
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {contributingForks.map((fork) => (
              <a
                key={fork.full_name}
                href={fork.html_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
              >
                <span className="font-mono font-medium">{fork.name}</span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  {fork.userCommitsCount} commit{fork.userCommitsCount === 1 ? "" : "s"}
                </span>
                <ExternalLink className="h-3 w-3 text-zinc-500" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Repository Audit Cards */}
      <div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Repositories ({displayedRepos.length} of {github.repos.length})
            </h3>
            <p className="text-xs text-zinc-400">
              {readmeCount}/{github.repos.length} original repositories have a README.md
              {untouchedForksCount > 0 ? ` (${untouchedForksCount} untouched forks excluded)` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter repos, tech..."
                className="w-44 rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as RepoSortMode)}
              aria-label="Sort repositories"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 focus:border-emerald-500 focus:outline-none"
            >
              <option value="flagship">Sort: Flagship first</option>
              <option value="updated">Sort: Recently updated</option>
              <option value="stars">Sort: Stars</option>
              <option value="size">Sort: Size</option>
            </select>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `All (${github.repos.length})` },
              { id: "flagship", label: `Flagship (${flagships.length})` },
              { id: "hygiene", label: "Has Tests / CI" },
              { id: "no-readme", label: `No README (${github.repos.length - readmeCount})` },
            ] as const
          ).map((pill) => {
            const active = mode === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setMode(pill.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {displayedRepos.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-8 text-center">
            <p className="text-sm font-medium text-zinc-200">No repositories match this filter.</p>
            <button
              type="button"
              onClick={() => {
                setFilter("");
                setMode("all");
              }}
              className="mt-3 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {displayedRepos.map((repo) => {
              const rating = aiRatingsMap.get(repo.name.toLowerCase());
              const insp = inspectionMap.get(repo.full_name);
              const updatedLabel = new Date(repo.pushed_at).toLocaleDateString(undefined, {
                month: "short",
                year: "numeric",
              });

              return (
                <div
                  key={repo.full_name}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors hover:border-zinc-700 ${
                    insp
                      ? "border-emerald-500/25 bg-zinc-900/60"
                      : "border-zinc-800/80 bg-zinc-900/50"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1.5 font-mono text-sm font-semibold text-white hover:text-emerald-300"
                        >
                          <span className="truncate">{repo.name}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        </a>
                        {insp && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                            <ShieldCheck className="h-3 w-3" />
                            Flagship
                          </span>
                        )}
                      </div>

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

                    {/* Engineering Hygiene Pills for Inspected Flagship Repos */}
                    {insp && (
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-medium">
                        {insp.hasTests && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                            <FlaskConical className="h-3 w-3" /> Tests
                          </span>
                        )}
                        {insp.ciPassing === true ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> CI Passing
                          </span>
                        ) : insp.hasCI ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                            <Workflow className="h-3 w-3" /> CI
                          </span>
                        ) : null}
                        {insp.hasDocker && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                            Docker
                          </span>
                        )}
                        {insp.hasLockfile && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                            Lockfile
                          </span>
                        )}
                        {insp.hasOsiLicense && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-800/70 px-2 py-0.5 text-zinc-300">
                            License
                          </span>
                        )}
                        {insp.liveUrlOk === true && insp.homepage && (
                          <a
                            href={insp.homepage}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300 hover:underline"
                          >
                            <Globe className="h-3 w-3" /> Live
                          </a>
                        )}
                      </div>
                    )}

                    {rating?.note && (
                      <p className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs leading-relaxed text-zinc-300">
                        {rating.note}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-3 text-xs text-zinc-400">
                    <div className="flex flex-wrap items-center gap-3">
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
                      <span className="font-mono text-[10px] text-zinc-500">
                        {updatedLabel}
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
        )}
      </div>
    </div>
  );
}
