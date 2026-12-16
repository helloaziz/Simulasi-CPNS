"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

const APP_THEME_KEY = "app_dark_mode";

interface AppThemeContextValue {
  isDark: boolean;
  toggleDark: () => void;
  setDark: (value: boolean) => void;
  isExamActive: boolean;
  setExamActive: (active: boolean) => void;
}

const AppThemeContext = React.createContext<AppThemeContextValue>({
  isDark: true,
  toggleDark: () => {},
  setDark: () => {},
  isExamActive: false,
  setExamActive: () => {},
});

export function useAppTheme() {
  return React.useContext(AppThemeContext);
}

export function ThemeInitScript() {
  const code = `
    try {
      var saved = localStorage.getItem("${APP_THEME_KEY}");
      document.documentElement.setAttribute("data-theme", saved === "false" ? "light" : "dark");
    } catch (e) {
      document.documentElement.setAttribute("data-theme", "dark");
    }
  `;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = React.useState<boolean>(true);
  const [isExamActive, setExamActive] = React.useState<boolean>(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(APP_THEME_KEY);
      const nextDark = saved === "false" ? false : true;
      setIsDark(nextDark);
      document.documentElement.setAttribute(
        "data-theme",
        nextDark ? "dark" : "light"
      );
    } catch {
      document.documentElement.setAttribute("data-theme", "dark");
    }

    return () => {
      document.documentElement.removeAttribute("data-theme");
    };
  }, []);

  React.useEffect(() => {
    if (isExamActive) return;
    document.documentElement.setAttribute(
      "data-theme",
      isDark ? "dark" : "light"
    );
  }, [isDark, isExamActive]);

  const setDark = React.useCallback((value: boolean) => {
    setIsDark(value);
    try {
      window.localStorage.setItem(APP_THEME_KEY, String(value));
    } catch {
      // Abaikan
    }
    document.documentElement.setAttribute(
      "data-theme",
      value ? "dark" : "light"
    );
  }, []);

  const toggleDark = React.useCallback(() => {
    setDark(!isDark);
  }, [isDark, setDark]);

  const value = React.useMemo(
    () => ({
      isDark,
      toggleDark,
      setDark,
      isExamActive,
      setExamActive,
    }),
    [isDark, toggleDark, setDark, isExamActive]
  );

  return (
    <AppThemeContext.Provider value={value}>
      {children}
    </AppThemeContext.Provider>
  );
}

export function ThemeToggleButton({
  variant = "compact",
}: {
  variant?: "compact" | "sidebar";
}) {
  const { isDark, toggleDark, isExamActive } = useAppTheme();

  if (isExamActive) {
    return null;
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={toggleDark}
        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
          isDark
            ? "border-[#2C3E5E] bg-[#19243B] text-[#E2E8F0] hover:border-[#3E5682] hover:bg-[#202E4A]"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        }`}
        aria-label={isDark ? "Ubah ke Mode Terang" : "Ubah ke Mode Gelap"}
      >
        <span className="flex items-center gap-2">
          {isDark ? (
            <Moon className="h-3.5 w-3.5 text-[#7DD3FC]" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-amber-500" />
          )}
          <span>{isDark ? "Mode Gelap" : "Mode Terang"}</span>
        </span>
        <span
          className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors ${
            isDark ? "bg-[#0284C7]" : "bg-slate-300"
          }`}
        >
          <span
            className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
              isDark ? "translate-x-4" : "translate-x-0.5"
            }`}
          />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleDark}
      title={isDark ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
      aria-label={isDark ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
        isDark
          ? "border-[#2C3E5E] bg-[#19243B] text-[#E2E8F0] hover:border-[#3E5682] hover:bg-[#202E4A]"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      {isDark ? (
        <>
          <Moon className="h-3.5 w-3.5 text-[#7DD3FC]" />
          <span>Gelap</span>
        </>
      ) : (
        <>
          <Sun className="h-3.5 w-3.5 text-amber-500" />
          <span>Terang</span>
        </>
      )}
    </button>
  );
}
