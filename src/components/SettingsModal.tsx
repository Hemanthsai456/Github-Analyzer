"use client";

import { KeyRound, Trash2, X } from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onClearHistory: () => void;
}

export function SettingsModal({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  onClearHistory,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Workspace Settings</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
              Google AI Studio Key Override (Optional)
            </label>
            <p className="mt-1 text-xs text-zinc-500">
              By default, GitHub Analyzer uses the server&apos;s <code className="font-mono">GEMINI_API_KEY</code> in <code className="font-mono">.env</code>.
              You can optionally supply a personal <code className="font-mono">AQ...</code> or <code className="font-mono">AIza...</code> key here (stored in your browser).
            </p>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onSaveApiKey(e.target.value)}
              placeholder="AQ... or AIza..."
              className="mt-2.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <button
              onClick={() => {
                onClearHistory();
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Cached API Key
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
