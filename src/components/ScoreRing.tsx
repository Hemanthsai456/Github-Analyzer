"use client";

import { useState } from "react";
import type { GitScoreResult } from "@/lib/types";
import { CheckCircle2, ChevronDown, ChevronUp, Star } from "lucide-react";

interface ScoreProps {
  gitScore: GitScoreResult;
}

export function ScoreSummaryCard({ gitScore }: ScoreProps) {
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (gitScore.percent / 100) * circumference;

  return (
    <div className="flex h-full flex-col justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6">
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        {/* Radial Gauge */}
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg className="h-40 w-40 -rotate-90" viewBox="0 0 136 136">
            <circle
              cx="68"
              cy="68"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-zinc-800"
            />
            <circle
              cx="68"
              cy="68"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="text-emerald-400 transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
              {gitScore.total}
            </span>
            <span className="font-mono text-xs text-zinc-400">/ {gitScore.max}</span>
          </div>
        </div>

        {/* Tier & Summary */}
        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-300">
              GITSCORE • {gitScore.percent}%
            </span>
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star
                  key={idx}
                  className={`h-3.5 w-3.5 ${
                    idx < gitScore.tier.stars
                      ? "fill-amber-400 text-amber-400"
                      : "text-zinc-700"
                  }`}
                />
              ))}
            </div>
          </div>
          <h3 className={`text-2xl font-semibold ${gitScore.tier.accent}`}>
            {gitScore.tier.title}
          </h3>
          <p className="text-sm leading-relaxed text-zinc-400">
            {gitScore.tier.blurb}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ScoreBreakdownSection({ gitScore }: ScoreProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(
    gitScore.categories[0]?.key ?? null,
  );

  const selectedCategory =
    gitScore.categories.find((c) => c.key === selectedKey) ?? null;

  return (
    <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-400">
          Score Breakdown — click any category to inspect full signals
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {gitScore.categories.map((cat) => {
          const pct = Math.round((cat.score / cat.max) * 100);
          const isSelected = selectedKey === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedKey(isSelected ? null : cat.key)}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                isSelected
                  ? "border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/30"
                  : "border-zinc-800/80 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900/80"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold leading-snug text-zinc-200">
                    {cat.label}
                  </span>
                  {isSelected ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  )}
                </div>
                <div className="mt-2 font-mono text-sm font-bold text-white tabular-nums">
                  {cat.score}
                  <span className="text-xs font-normal text-zinc-500">/{cat.max}</span>
                </div>
              </div>

              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] leading-snug text-zinc-400">
                  {cat.signals[0]}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Expanded Category Detail Drawer */}
      {selectedCategory && (
        <div className="mt-4 rounded-xl border border-emerald-500/25 bg-zinc-950/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-white">
                {selectedCategory.label}
              </h4>
              <p className="mt-0.5 text-xs text-zinc-400">
                {selectedCategory.detail}
              </p>
            </div>
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
              {selectedCategory.score} / {selectedCategory.max} pts (
              {Math.round((selectedCategory.score / selectedCategory.max) * 100)}%)
            </span>
          </div>

          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {selectedCategory.signals.map((sig, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-200"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{sig}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
