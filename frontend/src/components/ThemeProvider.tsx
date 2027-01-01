"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

type ThemeMode = "dark" | "light";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeClass(mode: ThemeMode) {
  document.documentElement.classList.remove("dark", "light");
  document.documentElement.classList.add(mode);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, updatePreferences } = useAuth();
  const [theme, setThemeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("craftbox-theme");
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
        applyThemeClass(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const prefTheme = user?.preferences?.theme;
    if (prefTheme === "light" || prefTheme === "dark") {
      setThemeState(prefTheme);
      applyThemeClass(prefTheme);
      try {
        localStorage.setItem("craftbox-theme", prefTheme);
      } catch {
        // ignore
      }
    }
  }, [user?.id, user?.preferences?.theme]);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      applyThemeClass(next);
      try {
        localStorage.setItem("craftbox-theme", next);
      } catch {
        // ignore
      }
      if (user) {
        void updatePreferences({ theme: next });
      }
    },
    [user, updatePreferences]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? "Switch to Day Mode" : "Switch to Night Mode"}
      aria-label={isDark ? "Switch to Day Mode" : "Switch to Night Mode"}
      className="inline-flex items-center gap-1.5 rounded-xl border border-craft-border bg-craft-card px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500/60"
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-amber-400" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-indigo-600" />
      )}
      {!compact && <span>{isDark ? "Day" : "Night"}</span>}
    </button>
  );
}
