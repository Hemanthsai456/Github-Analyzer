"use client";

import { useEffect, useRef, useState } from "react";
import type { GitScoreResult, RecruiterScoreResult } from "@/lib/types";
import { AlertTriangle, ExternalLink, Info, ShieldCheck, ShieldQuestion, X } from "lucide-react";

interface ScoreProps {
  gitScore: GitScoreResult;
  recruiterScore?: RecruiterScoreResult;
}

const SCORE_BANDS = [
  {
    range: "80-100%",
    pts: "800-1000",
    min: 80,
    max: 100,
    label: "Very Strong Public Evidence",
    note: "Consistent tests/CI, validated external PRs/reviews, and end-to-end depth.",
  },
  {
    range: "60-79%",
    pts: "600-799",
    min: 60,
    max: 79,
    label: "Strong Public Evidence",
    note: "Multiple pillars show clear engineering craft and sustained ownership.",
  },
  {
    range: "40-59%",
    pts: "400-599",
    min: 40,
    max: 59,
    label: "Moderate / Developing Signal",
    note: "Solid foundation; tests, passing CI, or external PRs raise signal fastest.",
  },
  {
    range: "20-39%",
    pts: "200-399",
    min: 20,
    max: 39,
    label: "Early Public Signal",
    note: "Limited observable hygiene or third-party validation visible publicly.",
  },
  {
    range: "0-19%",
    pts: "0-199",
    min: 0,
    max: 19,
    label: "Minimal Public Signal",
    note: "Sparse public repos (very common for private-company engineers).",
  },
];

export function ScoreSummaryCard({ gitScore, recruiterScore }: ScoreProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!guideOpen) return;

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setGuideOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGuideOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [guideOpen]);

  if (recruiterScore) {
    const isInsufficient = recruiterScore.status === "INSUFFICIENT_PUBLIC_DATA";
    const circumference = 2 * Math.PI * 52;
    const offset = isInsufficient
      ? circumference
      : circumference - (recruiterScore.percent / 100) * circumference;

    const confidenceStyle =
      recruiterScore.confidence === "High"
        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
        : recruiterScore.confidence === "Medium"
          ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
          : "border-zinc-700 bg-zinc-800/70 text-zinc-300";

    return (
      <div className="relative flex h-full flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 sm:flex-row sm:gap-8">
        {/* Info (i) icon button in top-right corner */}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          title="Score band guide"
          aria-label="Toggle score band guide"
          aria-expanded={guideOpen}
          className={`absolute right-4 top-4 rounded-full p-1 transition-colors ${
            guideOpen
              ? "bg-emerald-500/15 text-emerald-400"
              : "text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400"
          }`}
        >
          <Info className="h-4 w-4" />
        </button>

        <div className="relative h-36 w-36 shrink-0">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-zinc-800"
            />
            {!isInsufficient && (
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="text-emerald-500 transition-all duration-700"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            {isInsufficient ? (
              <>
                <ShieldQuestion className="h-7 w-7 text-zinc-400" />
                <span className="mt-1 font-mono text-[10px] text-zinc-500">N/A</span>
              </>
            ) : (
              <>
                <span className="font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
                  {recruiterScore.total}
                </span>
                <span className="font-mono text-xs text-zinc-500">/1000</span>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 text-center sm:mt-0 sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Recruiter-Signal Index{!isInsufficient ? ` · ${recruiterScore.percent}%` : ""}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${confidenceStyle}`}
            >
              <ShieldCheck className="h-3 w-3" />
              {recruiterScore.confidence} Confidence
            </span>
          </div>
          <h3 className="mt-2 text-lg font-bold leading-snug text-white">
            {recruiterScore.evidenceProfile.title}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
            {recruiterScore.evidenceProfile.summary}
          </p>
        </div>

        {/* Click-triggered research-based score guide (right side on wide screens, below on smaller) */}
        {guideOpen && (
          <div
            ref={popoverRef}
            className="absolute left-1/2 top-full z-50 mt-2 w-[min(92vw,360px)] -translate-x-1/2 rounded-2xl border border-zinc-700 bg-zinc-950 p-4 text-left shadow-2xl shadow-black/40 xl:fixed xl:left-auto xl:right-5 xl:top-24 xl:mt-0 xl:w-[320px] xl:translate-x-0"
            role="dialog"
            aria-label="Score Band Guide"
          >
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-2">
              <span className="text-xs font-semibold text-white">
                Score Band Guide (Percent &amp; Points)
              </span>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close score band guide"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {!isInsufficient && (
              <div className="mt-2">
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Current: {recruiterScore.total}/1000 ({recruiterScore.percent}%)
                </span>
              </div>
            )}

            <ul className="mt-2.5 space-y-1.5">
              {SCORE_BANDS.map((band) => {
                const isCurrent =
                  !isInsufficient &&
                  recruiterScore.percent >= band.min &&
                  recruiterScore.percent <= band.max;
                return (
                  <li
                    key={band.range}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                      isCurrent
                        ? "border-emerald-500/50 bg-emerald-500/10"
                        : "border-zinc-800/80 bg-zinc-900/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-100">{band.label}</span>
                      <span className="shrink-0 font-mono text-[10px] text-emerald-400">
                        {band.range} ({band.pts})
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">
                      {band.note}
                    </p>
                  </li>
                );
              })}
            </ul>

            <p className="mt-2.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-mono text-[10px] text-zinc-400">
              Weights: Craft 350 · Collab 300 · Depth 250 · Nav/Cadence 100
            </p>

            <p className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
              <span className="font-semibold">Disclaimer:</span> This indication is based on
              published research and working hypotheses (Marlow et al., Saha et al., OpenSSF,
              StarScout). It does not guarantee real recruitment outcomes or hiring signals -
              private work and interview performance are not visible here.
            </p>
          </div>
        )}
      </div>
    );
  }

  // Fallback for legacy v1.0 payloads
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (gitScore.percent / 100) * circumference;

  return (
    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 sm:flex-row sm:gap-8">
      <div className="relative h-36 w-36 shrink-0">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            className="text-zinc-800"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="text-emerald-500 transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
            {gitScore.total}
          </span>
          <span className="font-mono text-xs text-zinc-500">/700</span>
        </div>
      </div>

      <div className="mt-4 text-center sm:mt-0 sm:text-left">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          GITSCORE • {gitScore.percent}%
        </span>
        <h3 className={`mt-1 text-2xl font-bold ${gitScore.tier.accent}`}>
          {gitScore.tier.title}
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
          {gitScore.tier.blurb}
        </p>
      </div>
    </div>
  );
}

export function ScoreBreakdownSection({ gitScore, recruiterScore }: ScoreProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(
    recruiterScore?.pillars[0]?.key ?? gitScore.categories[0]?.key ?? null,
  );

  if (recruiterScore) {
    const selectedPillar =
      recruiterScore.pillars.find((p) => p.key === selectedKey) ??
      recruiterScore.pillars[0] ??
      null;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            4 Independent Signal Pillars - click any pillar for proof links
          </h3>
          <span className="font-mono text-[11px] text-zinc-500">
            Deterministic · Evidence-linked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {recruiterScore.pillars.map((pillar) => {
            const isSelected = selectedPillar?.key === pillar.key;
            return (
              <button
                key={pillar.key}
                type="button"
                onClick={() => setSelectedKey(pillar.key)}
                className={`rounded-2xl border p-4 text-left transition-all ${
                  isSelected
                    ? "border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/20"
                    : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="line-clamp-1 text-xs font-semibold text-zinc-200">
                    {pillar.label}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                    {pillar.percent}%
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold text-white tabular-nums">
                    {pillar.score}
                  </span>
                  <span className="font-mono text-xs text-zinc-500">/{pillar.max}</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isSelected ? "bg-emerald-400" : "bg-emerald-500/70"
                    }`}
                    style={{ width: `${pillar.percent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {selectedPillar && (
          <div className="rounded-2xl border border-emerald-500/25 bg-zinc-900/80 p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-white">{selectedPillar.label}</h4>
                <p className="mt-0.5 text-xs text-zinc-400">{selectedPillar.question}</p>
              </div>
              <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                {selectedPillar.score}/{selectedPillar.max} pts ({selectedPillar.percent}%)
              </span>
            </div>

            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {selectedPillar.signals.map((sig, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-300"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{sig}</span>
                </li>
              ))}
            </ul>

            {selectedPillar.evidenceLinks.length > 0 && (
              <div className="mt-4 border-t border-zinc-800/80 pt-3">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  Verifiable Proof Links
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedPillar.evidenceLinks.map((link, idx) => (
                    <a
                      key={idx}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      <span className="max-w-[200px] truncate">{link.label}</span>
                      {link.meta && (
                        <span className="font-mono text-[10px] text-zinc-500">{link.meta}</span>
                      )}
                      <ExternalLink className="h-3 w-3 shrink-0 text-zinc-500" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {recruiterScore.integrityFlags.length > 0 && (
          <div className="space-y-2">
            {recruiterScore.integrityFlags.map((flag, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                  flag.severity === "warning"
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-200/90"
                    : "border-zinc-800 bg-zinc-900/50 text-zinc-300"
                }`}
              >
                {flag.severity === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                ) : (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                )}
                <span>{flag.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Fallback for legacy v1.0 payloads
  const selectedCategory =
    gitScore.categories.find((c) => c.key === selectedKey) ?? gitScore.categories[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {gitScore.categories.map((cat) => {
          const pct = Math.round((cat.score / cat.max) * 100);
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedKey(cat.key)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                selectedCategory?.key === cat.key
                  ? "border-emerald-500/60 bg-emerald-500/10"
                  : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700"
              }`}
            >
              <span className="line-clamp-1 text-xs font-medium text-zinc-300">
                {cat.label}
              </span>
              <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                {cat.score}
                <span className="ml-1 text-xs font-normal text-zinc-500">/{cat.max}</span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
