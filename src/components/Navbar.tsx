"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseGithubUrl } from "@/lib/github";
import {
  clearClientSettings,
  loadClientSettings,
  saveGeminiApiKey,
  saveGithubToken,
  saveIncludePrivateAggregate,
} from "@/lib/client-settings";
import { SettingsModal } from "@/components/SettingsModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GitBranch, Loader2, Search, Settings } from "lucide-react";

interface NavbarProps {
  showSearch?: boolean;
  initialQuery?: string;
}

export function Navbar({
  showSearch = false,
  initialQuery = "",
}: NavbarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [navigating, setNavigating] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [includePrivate, setIncludePrivate] = useState(false);
  const [savedTokenActive, setSavedTokenActive] = useState(false);

  useEffect(() => {
    const s = loadClientSettings();
    setApiKey(s.geminiApiKey);
    setGithubToken(s.githubToken);
    setIncludePrivate(s.includePrivateAggregate);
    setSavedTokenActive(s.githubToken.trim().length > 0);
  }, []);

  const commitSettings = () => {
    saveGeminiApiKey(apiKey);
    saveGithubToken(githubToken);
    saveIncludePrivateAggregate(includePrivate);
    setSavedTokenActive(githubToken.trim().length > 0);
    setSettingsOpen(false);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseGithubUrl(query);
    if (!parsed.ok) return;
    setNavigating(true);
    router.push(`/dashboard?user=${encodeURIComponent(parsed.username)}`);
    setTimeout(() => setNavigating(false), 600);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-left">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <GitBranch className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">
                GitHub Analyzer
              </span>
              <span className="ml-2 hidden rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
                v2
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {showSearch && (
              <form
                onSubmit={handleSearch}
                className="hidden max-w-sm flex-1 items-center gap-2 sm:flex"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Analyze another GitHub user..."
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={navigating}
                  className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
                >
                  {navigating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Run"}
                </button>
              </form>
            )}

            <ThemeToggle />

            <button
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                savedTokenActive
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                  : "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-white"
              }`}
              title="Analysis Mode & API Settings"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {savedTokenActive ? "Deep Scan On" : "Settings"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <SettingsModal
        open={settingsOpen}
        onClose={commitSettings}
        apiKey={apiKey}
        onSaveApiKey={setApiKey}
        githubToken={githubToken}
        onSaveGithubToken={setGithubToken}
        includePrivateAggregate={includePrivate}
        onToggleIncludePrivate={setIncludePrivate}
        onClearAll={() => {
          setApiKey("");
          setGithubToken("");
          setIncludePrivate(false);
          setSavedTokenActive(false);
          clearClientSettings();
        }}
      />
    </>
  );
}
