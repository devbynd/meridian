"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type Theme = "dark" | "light";
const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void } | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, updateTheme] = useState<Theme>("dark");

  useEffect(() => {
    const sync = () => {
      const current = document.documentElement.dataset.theme;
      updateTheme(current === "light" ? "light" : "dark");
    };
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const syncPreference = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem("theme"); } catch {}
      document.documentElement.dataset.theme = saved === "light" || saved === "dark"
        ? saved
        : saved === "bynd-red" || saved === "bynd-purple" || media.matches ? "light" : "dark";
      sync();
    };
    sync();
    media.addEventListener("change", syncPreference);
    window.addEventListener("storage", syncPreference);
    return () => {
      media.removeEventListener("change", syncPreference);
      window.removeEventListener("storage", syncPreference);
    };
  }, []);

  function setTheme(next: Theme) {
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    updateTheme(next);
  }

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is missing");
  return context;
}

export function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "sidebar" } = {}) {
  const { theme, setTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} theme`;
  const isSidebar = variant === "sidebar";
  const Icon = nextTheme === "light" ? Sun : Moon;
  return (
    <button
      type="button"
      className={isSidebar ? "studio-rail-item studio-desktop-item" : "inline-grid size-9 shrink-0 place-items-center rounded-lg border border-edge bg-tile text-muted transition hover:bg-sunken hover:text-ink"}
      aria-label={label}
      title={label}
      onClick={() => setTheme(nextTheme)}
    >
      <Icon size={isSidebar ? 18 : 17} />
      {isSidebar && (
        <span className="studio-rail-label">{nextTheme === "light" ? "Light mode" : "Dark mode"}</span>
      )}
    </button>
  );
}
