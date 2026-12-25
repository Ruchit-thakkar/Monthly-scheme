"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode, persistToDb?: boolean) => Promise<void>;
  toggleTheme: (persistToDb?: boolean) => Promise<void>;
  syncingTheme: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "monthly-scheme-theme";

function applyThemeClass(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
}

export function ThemeProvider({
  children,
  initialTheme = "light",
}: {
  children: ReactNode;
  initialTheme?: ThemeMode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);
  const [syncingTheme, setSyncingTheme] = useState(false);

  const setTheme = useCallback(async (mode: ThemeMode, persistToDb = true) => {
    setThemeState(mode);
    applyThemeClass(mode);

    if (!persistToDb) return;

    setSyncingTheme(true);
    try {
      const supabase = createClient();
      const { data: claimsData } = await supabase.auth.getClaims();
      if (claimsData?.claims?.sub) {
        await supabase
          .from("app_settings")
          .update({ theme_mode: mode })
          .eq("singleton_key", true);
      }
    } catch {
      // Keep local theme active even if remote sync fails momentarily.
    } finally {
      setSyncingTheme(false);
    }
  }, []);

  const toggleTheme = useCallback(
    async (persistToDb = true) => {
      const next: ThemeMode = theme === "dark" ? "light" : "dark";
      await setTheme(next, persistToDb);
    },
    [theme, setTheme]
  );

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, syncingTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
