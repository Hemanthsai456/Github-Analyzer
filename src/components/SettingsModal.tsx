"use client";

import { KeyRound, ShieldCheck, Trash2, X } from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  githubToken: string;
  onSaveGithubToken: (token: string) => void;
  includePrivateAggregate: boolean;
  onToggleIncludePrivate: (enabled: boolean) => void;
  onClearAll: () => void;
}

export function SettingsModal({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  githubToken,
  onSaveGithubToken,
  includePrivateAggregate,
  onToggleIncludePrivate,
  onClearAll,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Analysis Mode &amp; Settings</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Mode 2: User-Token Deep Scan */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              GitHub Personal Access Token (Optional — Deep Scan Mode)
            </label>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Mode 1 uses the server&apos;s public scan by default. Adding your own read-only token
              enables <span className="text-zinc-200">Mode 2 Deep Scan</span> (5,000 req/hr + GraphQL
              contributions) using your own quota.
            </p>
            <input
              type="password"
              value={githubToken}
              onChange={(e) => onSaveGithubToken(e.target.value)}
              placeholder="github_pat_... or ghp_..."
              className="mt-3 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />

            <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={includePrivateAggregate}
                onChange={(e) => onToggleIncludePrivate(e.target.checked)}
                disabled={!githubToken.trim()}
                className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500 disabled:opacity-40"
              />
              <span className={!githubToken.trim() ? "text-zinc-500" : ""}>
                Include my private repo <span className="font-medium text-zinc-200">aggregate counts only</span>{" "}
                when analyzing my own username (no repo names or code exposed).
              </span>
            </label>

            <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
              Privacy: Stored only in <code className="font-mono">sessionStorage</code> (cleared when tab closes),
              never cached or logged on the server (<code className="font-mono">cache: &quot;no-store&quot;</code>).
              When analyzing another user, private repos are strictly filtered out.
            </p>
          </div>

          {/* Optional Gemini Override */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
              Gemini API Key Override (Optional)
            </label>
            <p className="mt-1 text-xs text-zinc-500">
              By default, GitHub Analyzer uses the server&apos;s{" "}
              <code className="font-mono">GEMINI_API_KEY</code> in <code className="font-mono">.env</code>.
              You can optionally supply a personal <code className="font-mono">AQ...</code> or{" "}
              <code className="font-mono">AIza...</code> key here.
            </p>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onSaveApiKey(e.target.value)}
              placeholder="AQ... or AIza..."
              className="mt-2.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-zinc-800 pt-4">
            <button
              onClick={() => {
                onClearAll();
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All Keys
            </button>
            <button
              onClick={onClose}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
