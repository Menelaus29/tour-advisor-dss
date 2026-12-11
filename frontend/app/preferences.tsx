"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type Language = "en" | "vi";
type Theme = "light" | "dark";

type Preferences = {
  language: Language;
  setLanguage: (language: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const PreferencesContext = createContext<Preferences | null>(null);

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [language, updateLanguage] = useState<Language>("en");
  const [theme, updateTheme] = useState<Theme>("light");

  useEffect(() => {
    const initialLanguage =
      document.documentElement.lang === "vi" ? "vi" : "en";
    const initialTheme =
      document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    // The document attributes are set before paint by the bootstrap script.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    updateLanguage(initialLanguage);
    updateTheme(initialTheme);
  }, []);

  const setLanguage = useCallback((value: Language) => {
    updateLanguage(value);
    document.documentElement.lang = value;
    try {
      localStorage.setItem("tour-advisor-language", value);
    } catch {
      /* Preferences remain in memory. */
    }
  }, []);

  const setTheme = useCallback((value: Theme) => {
    updateTheme(value);
    document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem("tour-advisor-theme", value);
    } catch {
      /* Preferences remain in memory. */
    }
  }, []);

  const value = useMemo(
    () => ({ language, setLanguage, theme, setTheme }),
    [language, setLanguage, theme, setTheme],
  );
  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context)
    throw new Error("usePreferences must be used within PreferencesProvider");
  return context;
}
