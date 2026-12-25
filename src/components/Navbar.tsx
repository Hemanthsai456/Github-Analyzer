"use client";

import { useEffect, useRef, useState } from "react";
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

const NAV_HEIGHT = 64;

export function Navbar({
  showSearch = false,
  initialQuery = "",
}: NavbarProps) {
  const router = useRouter();
  const headerRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [navigating, setNavigating] = useState(false);
  const [scrolled, setScrolled] = useState(false);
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

  // Continuous scroll-linked hide/reveal: tracks scroll delta 1:1 via GPU transform.
  useEffect(() => {
    let lastY = window.scrollY;
    let offset = 0;
    let rafId = 0;

    const applyOffset = () => {
      rafId = 0;
      const header = headerRef.current;
      if (!header) return;

      const currentY = Math.max(0, window.scrollY);
      const height = header.offsetHeight || NAV_HEIGHT;
      const delta = currentY - lastY;
      lastY = currentY;

      if (currentY <= 0) {
        offset = 0;
      } else {
        offset = Math.max(0, Math.min(height, offset + delta));
      }

      header.style.transform = `translate3d(0, -${offset}px, 0)`;
      setScrolled((prev) => {
        const next = currentY > 8;
        return prev === next ? prev : next;
      });
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyOffset);
      }
    };

    // Keep header fully visible if Settings modal is open.
    if (settingsOpen && headerRef.current) {
      offset = 0;
      headerRef.current.style.transform = "translate3d(0, 0, 0)";
      return;
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [settingsOpen]);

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
      <header
        ref={headerRef}
        className={`fixed left-0 right-0 top-0 z-40 border-b backdrop-blur-md will-change-transform ${
          scrolled
            ? "border-zinc-800/90 bg-zinc-950/90 shadow-sm shadow-black/10"
            : "border-zinc-800/70 bg-zinc-950/80"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-left">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <GitBranch className="h-4 w-4" />
            </div>
            <span className="whitespace-nowrap text-sm font-bold tracking-tight text-white">
              GitHub Analyzer
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {showSearch && (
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
      </header>

      {/* Layout spacer matching fixed header height */}
      <div className="h-16" aria-hidden="true" />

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
