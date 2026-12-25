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
import {
  Compass,
  FolderGit2,
  GitBranch,
  Loader2,
  PenTool,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";

export type NavTabId = "overview" | "repos" | "brand" | "roadmap";

interface NavbarProps {
  showSearch?: boolean;
  initialQuery?: string;
  activeTab?: NavTabId;
  onSelectTab?: (tab: NavTabId) => void;
}

const NAV_TABS: Array<{
  id: NavTabId;
  label: string;
  icon: typeof Sparkles;
  dev?: boolean;
}> = [
  { id: "overview", label: "Overview", icon: Sparkles },
  { id: "repos", label: "Repositories", icon: FolderGit2 },
  { id: "brand", label: "Brand Studio", icon: PenTool, dev: true },
  { id: "roadmap", label: "Roadmap", icon: Compass, dev: true },
];

export function Navbar({
  showSearch = false,
  initialQuery = "",
  activeTab,
  onSelectTab,
}: NavbarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [navigating, setNavigating] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [includePrivate, setIncludePrivate] = useState(false);
  const [savedTokenActive, setSavedTokenActive] = useState(false);

  const hasTabs = typeof activeTab === "string" && typeof onSelectTab === "function";

  useEffect(() => {
    const s = loadClientSettings();
    setApiKey(s.geminiApiKey);
    setGithubToken(s.githubToken);
    setIncludePrivate(s.includePrivateAggregate);
    setSavedTokenActive(s.githubToken.trim().length > 0);
  }, []);

  // Keep navbar fixed and visible; only deepen border/shadow after scrolling.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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

  const renderTabs = (compact = false) =>
    NAV_TABS.map((tab) => {
      const active = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectTab?.(tab.id)}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition-colors ${
            compact ? "px-3 py-1.5 text-[11px]" : "px-3 py-1.5 text-xs"
          } ${
            active
              ? "bg-emerald-500 text-zinc-950"
              : "border border-zinc-800/80 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
          }`}
        >
          <tab.icon className="h-3.5 w-3.5" />
          <span>{tab.label}</span>
          {tab.dev && (
            <span
              className={`rounded px-1 py-0.5 font-mono text-[9px] uppercase ${
                active
                  ? "bg-zinc-950/20 text-zinc-950"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              dev
            </span>
          )}
        </button>
      );
    });

  return (
    <>
      <header
        className={`fixed left-0 right-0 top-0 z-40 border-b backdrop-blur-md transition-colors ${
          scrolled
            ? "border-zinc-800/90 bg-zinc-950/90 shadow-sm shadow-black/10"
            : "border-zinc-800/70 bg-zinc-950/80"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-left">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <GitBranch className="h-4 w-4" />
            </div>
            <span className="whitespace-nowrap text-sm font-bold tracking-tight text-white">
              GitHub Analyzer
            </span>
          </Link>

          {/* Center: Section Tabs (Desktop) */}
          {hasTabs && (
            <nav
              aria-label="Dashboard sections"
              className="hidden items-center gap-1.5 lg:flex"
            >
              {renderTabs()}
            </nav>
          )}

          {/* Right: Optional fallback inline search + Theme + Settings */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {showSearch && !hasTabs && (
              <form
                onSubmit={handleSearch}
                className="hidden items-center gap-2 md:flex"
              >
                <div className="relative w-52 lg:w-64">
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
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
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

        {/* Mobile/Tablet Section Tabs inside fixed header */}
        {hasTabs && (
          <nav
            aria-label="Dashboard sections mobile"
            className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-800/70 px-4 py-2 lg:hidden"
          >
            {renderTabs(true)}
          </nav>
        )}
      </header>

      {/* Layout spacer matching fixed header height */}
      <div className={hasTabs ? "h-[112px] lg:h-16" : "h-16"} aria-hidden="true" />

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
