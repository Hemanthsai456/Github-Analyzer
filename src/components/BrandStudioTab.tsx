"use client";

import { PenTool, Wrench } from "lucide-react";

export function BrandStudioTab() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-amber-500/25 bg-zinc-900/60 p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10">
        <PenTool className="h-5 w-5 text-amber-400" />
      </div>
      <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-0.5 font-mono text-[11px] font-medium text-amber-300">
        <Wrench className="h-3 w-3" />
        IN DEVELOPMENT
      </div>
      <h3 className="mt-3 text-lg font-semibold text-white">
        Brand Studio is being rebuilt
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">
        We&apos;re redesigning Brand Studio to deliver higher-quality GitHub bio
        rewrites, LinkedIn positioning, and interactive profile README templates.
        For now, we&apos;re focusing on Overview, Scoring, and Repository Analysis.
      </p>
    </div>
  );
}
