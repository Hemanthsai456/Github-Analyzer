"use client";

import type { FullReport } from "@/lib/types";
import { pickBestFlagshipRepo } from "@/lib/git-score";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ExternalLink,
  ListChecks,
  Sparkles,
  XCircle,
} from "lucide-react";

interface OverviewTabProps {
  report: FullReport;
}

export function OverviewTab({ report }: OverviewTabProps) {
  const { ai, gitScore } = report;

  if (!ai) {
    const fallbackFlagship = pickBestFlagshipRepo(
      report.github.flagshipInspections ?? [],
    );
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-zinc-200">
                AI Summary Currently Unavailable
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                We couldn&apos;t generate the optional AI-modeled summary right now, so
                you&apos;re viewing the full deterministic analysis built directly from public
                GitHub evidence. All pillar scores, engineering hygiene checks, and verifiable
                proof links remain unaffected —{" "}
                <span className="font-medium text-emerald-400">
                  feel free to try again later or add your own Gemini API key in Settings.
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Deterministic Flagship Repository Fallback */}
        {fallbackFlagship && (
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <Award className="h-4 w-4" />
                Flagship Repository
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
                  Deterministic fallback
                </span>
                <a
                  href={fallbackFlagship.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-emerald-400"
                >
                  Open
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
            <h4 className="mt-2 font-mono text-base font-bold text-white">
              {fallbackFlagship.name}
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              {fallbackFlagship.reason}
            </p>
          </div>
        )}

        {/* Deterministic Signals Fallback (v2.0 Pillars when available) */}
        <div className="grid gap-4 md:grid-cols-2">
          {report.recruiterScore
            ? report.recruiterScore.pillars.map((pillar) => (
                <div
                  key={pillar.key}
                  className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-zinc-100">{pillar.label}</h4>
                    <span className="font-mono text-xs text-emerald-400">
                      {pillar.score}/{pillar.max} ({pillar.percent}%)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{pillar.question}</p>
                  <ul className="mt-3 space-y-1.5">
                    {pillar.signals.map((sig, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-zinc-300">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            : gitScore.categories.map((cat) => (
                <div
                  key={cat.key}
                  className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-zinc-100">{cat.label}</h4>
                    <span className="font-mono text-xs text-emerald-400">
                      {cat.score}/{cat.max}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{cat.detail}</p>
                  <ul className="mt-3 space-y-1.5">
                    {cat.signals.map((sig, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-zinc-300">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Deterministic Recruiter-Signal Pillar KPI Strip (no LLM-invented scores) */}
      {report.recruiterScore && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {report.recruiterScore.pillars.map((pillar) => (
            <div
              key={pillar.key}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4"
            >
              <span className="line-clamp-1 text-xs font-medium text-zinc-400">
                {pillar.label}
              </span>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-mono text-2xl font-bold text-white tabular-nums">
                  {pillar.score}
                </span>
                <span className="font-mono text-xs text-zinc-500">/{pillar.max}</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${pillar.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recruiter First Impression + Full Assessment */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Sparkles className="h-4 w-4" />
            Recruiter First Impression
          </div>
          <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
            AI-modeled summary
          </span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500">
          AI-generated from public GitHub signals only — not a human recruiter review or hiring verdict.
        </p>
        {ai.evidenceCitations?.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs text-zinc-300">
            {ai.evidenceCitations.map((cite, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono text-emerald-400">•</span>
                <span>{cite}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-lg font-medium leading-snug text-white">
          “{ai.recruiterFirstImpression}”
        </p>
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-300">
          {ai.recruiterImpression}
        </p>
      </div>

      {/* Bottleneck + Flagship Repo */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
            <AlertTriangle className="h-4 w-4" />
            #1 Career Bottleneck
          </div>
          <p className="mt-3 text-sm leading-relaxed text-zinc-200">
            {ai.biggestCareerMistake}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Award className="h-4 w-4" />
              Flagship Repository
            </div>
            {ai.bestRepository.url && (
              <a
                href={ai.bestRepository.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <h4 className="mt-3 font-mono text-base font-semibold text-white">
            {ai.bestRepository.name}
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
            {ai.bestRepository.reason}
          </p>
        </div>
      </div>

      {/* Strengths vs Weaknesses */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Top 5 Strengths
          </h4>
          <ul className="mt-4 space-y-2.5">
            {ai.top5Strengths.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <XCircle className="h-4 w-4" />
            Top 5 Gaps to Fix
          </h4>
          <ul className="mt-4 space-y-2.5">
            {ai.top5Weaknesses.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Missing Skills & Actionable Checklist */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h4 className="text-sm font-semibold text-white">Missing Signals</h4>
          <p className="mt-1 text-xs text-zinc-400">
            Skills & engineering practices recruiters look for.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {ai.missingSkills.map((skill, i) => (
              <span
                key={i}
                className="rounded-lg border border-zinc-700/80 bg-zinc-800/70 px-2.5 py-1 text-xs font-medium text-zinc-200"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 md:col-span-2">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
            <ListChecks className="h-4 w-4 text-sky-400" />
            High-Leverage Next Steps
          </h4>
          <ol className="mt-4 space-y-2.5">
            {ai.suggestions.map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-zinc-300">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-sky-300">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
