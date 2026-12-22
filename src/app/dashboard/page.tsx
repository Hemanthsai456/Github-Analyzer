"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import type { FullReport } from "@/lib/types";
import { loadClientSettings, SETTINGS_UPDATED_EVENT } from "@/lib/client-settings";
import { Navbar } from "@/components/Navbar";
import { ScoreBreakdownSection, ScoreSummaryCard } from "@/components/ScoreRing";
import { OverviewTab } from "@/components/OverviewTab";
import { RepositoriesTab } from "@/components/RepositoriesTab";
import { BrandStudioTab } from "@/components/BrandStudioTab";
import { RoadmapTab } from "@/components/RoadmapTab";
import {
  ArrowLeft,
  Building2,
  Compass,
  FolderGit2,
  GitFork,
  Globe,
  Loader2,
  MapPin,
  PenTool,
  Sparkles,
  Star,
  Users,
} from "lucide-react";

type TabId = "overview" | "repos" | "brand" | "roadmap";

function DashboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const userParam = searchParams.get("user")?.trim() ?? "";
  const tabParam = (searchParams.get("tab") as TabId | null) ?? "overview";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<FullReport | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>(tabParam);
  const [settingsVersion, setSettingsVersion] = useState(0);

  useEffect(() => {
    const onSettingsUpdate = () => setSettingsVersion((v) => v + 1);
    window.addEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdate);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdate);
  }, []);

  useEffect(() => {
    if (tabParam && ["overview", "repos", "brand", "roadmap"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    if (!userParam) {
      setReport(null);
      setError(null);
      return;
    }

    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const settings = loadClientSettings();
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: userParam,
            ...(settings.geminiApiKey ? { apiKey: settings.geminiApiKey } : {}),
            ...(settings.githubToken
              ? {
                  githubToken: settings.githubToken,
                  includePrivateAggregate: settings.includePrivateAggregate,
                }
              : {}),
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Failed to analyze GitHub profile.");
          setReport(null);
          return;
        }
        setReport(data as FullReport);
      } catch {
        if (!cancelled) {
          setError("Network error while analyzing profile.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [userParam, settingsVersion]);

  const switchTab = (tab: TabId) => {
    setActiveTab(tab);
    if (userParam) {
      router.replace(
        `/dashboard?user=${encodeURIComponent(userParam)}&tab=${tab}`,
        { scroll: false },
      );
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar showSearch initialQuery={userParam} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!userParam ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-8 text-center">
            <h2 className="text-lg font-semibold text-white">No GitHub user selected</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Enter a GitHub username or profile URL on the home page to generate a
              dashboard report.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            <h2 className="mt-4 text-base font-semibold text-white">
              Analyzing @{userParam}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Fetching repositories, checking READMEs, computing GitScore & AI critique...
            </p>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
            <h2 className="text-base font-semibold text-rose-200">Analysis Failed</h2>
            <p className="mt-2 text-xs text-rose-300">{error}</p>
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Try another profile
            </Link>
          </div>
        ) : report ? (
          <div className="space-y-6">
            {/* 1. Navigation Tabs at the Top */}
            <div className="flex flex-wrap items-center justify-center gap-2 border-b border-zinc-800/80 pb-4">
              {[
                { id: "overview" as const, label: "Overview & Critique", icon: Sparkles },
                { id: "repos" as const, label: "Repositories", icon: FolderGit2 },
                { id: "brand" as const, label: "Brand Studio", icon: PenTool, dev: true },
                { id: "roadmap" as const, label: "Roadmap & Ideas", icon: Compass, dev: true },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => switchTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-emerald-500 text-zinc-950"
                        : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
                    }`}
                  >
                    <tab.icon className="h-3.5 w-3.5" />
                    {tab.label}
                    {tab.dev && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          active
                            ? "bg-zinc-950/20 text-zinc-950"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        Dev
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* 2. Profile Identity Card + Total Score Beside Each Other */}
            <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 text-center lg:col-span-6">
                <div className="flex flex-col items-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={report.github.profile.avatar_url}
                    alt={report.github.profile.login}
                    className="h-20 w-20 rounded-2xl border border-zinc-700 object-cover"
                  />
                  <h2 className="mt-3 text-xl font-bold text-white">
                    {report.github.profile.name || report.github.profile.login}
                  </h2>
                  <a
                    href={report.github.profile.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-emerald-400 hover:underline"
                  >
                    @{report.github.profile.login}
                  </a>

                  {report.github.profile.bio && (
                    <p className="mt-3 max-w-lg text-xs leading-relaxed text-zinc-300">
                      {report.github.profile.bio}
                    </p>
                  )}

                  {report.github.analysisMeta && (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[10px]">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-medium ${
                          report.github.analysisMeta.mode === "user-token-deep"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : "border-zinc-700 bg-zinc-800/70 text-zinc-300"
                        }`}
                      >
                        {report.github.analysisMeta.mode === "user-token-deep"
                          ? "Mode 2: User-Token Deep Scan"
                          : report.github.analysisMeta.mode === "public-server-token"
                            ? "Mode 1: Public Scan (Server Token)"
                            : "Mode 1: Public Scan (Unauthenticated)"}
                      </span>
                      {report.github.analysisMeta.privateReposFilteredCount > 0 && (
                        <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-sky-300">
                          {report.github.analysisMeta.privateReposFilteredCount} cross-user private repos excluded
                        </span>
                      )}
                      {report.github.analysisMeta.privateAggregate && (
                        <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-indigo-300">
                          Self private: {report.github.analysisMeta.privateAggregate.privateRepoCount} repos (
                          {report.github.analysisMeta.privateAggregate.privateActiveLast90d} active 90d)
                        </span>
                      )}
                      {typeof report.github.contributionWindow?.graphQLRateRemaining === "number" && (
                        <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 font-mono text-zinc-400">
                          API quota: {report.github.contributionWindow.graphQLRateRemaining.toLocaleString()} left
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-400">
                    {report.github.profile.company && (
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-zinc-500" />
                        {report.github.profile.company}
                      </span>
                    )}
                    {report.github.profile.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                        {report.github.profile.location}
                      </span>
                    )}
                    {report.github.profile.blog && (
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-zinc-500" />
                        {report.github.profile.blog}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-4 gap-2 border-t border-zinc-800/80 pt-4 text-center">
                  <div>
                    <div className="font-mono text-sm font-bold text-white tabular-nums">
                      {report.github.repos.length}
                      {report.github.forkCount > 0 && (
                        <span className="ml-1 text-[10px] font-normal text-zinc-500">
                          +{report.github.forkCount}f
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-500">Original Repos</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-white tabular-nums">
                      <Star className="h-3 w-3 text-amber-400" />
                      {report.github.totalStars}
                    </div>
                    <div className="text-[10px] text-zinc-500">Stars</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-white tabular-nums">
                      <GitFork className="h-3 w-3 text-zinc-400" />
                      {report.github.totalForks}
                    </div>
                    <div className="text-[10px] text-zinc-500">Forks</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-white tabular-nums">
                      <Users className="h-3 w-3 text-sky-400" />
                      {report.github.profile.followers}
                    </div>
                    <div className="text-[10px] text-zinc-500">Followers</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <ScoreSummaryCard
                  gitScore={report.gitScore}
                  recruiterScore={report.recruiterScore}
                />
              </div>
            </div>

            {/* 3. Active Tab Content */}
            {activeTab === "overview" && (
              <>
                <ScoreBreakdownSection
                  gitScore={report.gitScore}
                  recruiterScore={report.recruiterScore}
                />
                <OverviewTab report={report} />
              </>
            )}
            {activeTab === "repos" && <RepositoriesTab report={report} />}
            {activeTab === "brand" && <BrandStudioTab />}
            {activeTab === "roadmap" && <RoadmapTab />}
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
