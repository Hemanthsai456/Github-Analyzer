"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "ga_theme";

function applyTheme(mode: ThemeMode) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.dataset.theme = mode;
}

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = (window.localStorage.getItem(STORAGE_KEY) as ThemeMode | null) ?? "system";
    const initial: ThemeMode =
      saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
    setMode(initial);
    applyTheme(initial);
    setMounted(true);

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const current = (window.localStorage.getItem(STORAGE_KEY) as ThemeMode | null) ?? "system";
      if (current === "system") applyTheme("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const selectMode = (next: ThemeMode) => {
    setMode(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    applyTheme(next);
  };

  if (!mounted) {
    return (
      <div
        className="h-8 w-[84px] rounded-xl border border-zinc-800 bg-zinc-900/80"
        aria-hidden="true"
      />
    );
  }

  const options: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
    { id: "light", label: "Light theme", icon: Sun },
    { id: "system", label: "System default theme", icon: Monitor },
    { id: "dark", label: "Dark theme", icon: Moon },
  ];

  return (
    <div
      className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-0.5"
      role="group"
      aria-label="Theme selection"
    >
      {options.map(({ id, label, icon: Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => selectMode(id)}
            title={label}
            aria-label={label}
            aria-pressed={active}
            className={`rounded-lg p-1.5 transition-colors ${
              active
                ? "bg-emerald-500/15 text-emerald-400"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
