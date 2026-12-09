import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Locale } from "./i18n";
import type { DemoPayload } from "./types";

interface DemoContextValue {
  data: DemoPayload | null;
  loading: boolean;
  error: string | null;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  refresh: () => Promise<void>;
  reset: () => Promise<void>;
  setOutcome: (outcome: "success" | "failure") => Promise<void>;
  setConfig: (patch: {
    defaultOutcome?: "success" | "failure";
    feeEtb?: number;
    processDelayMs?: number;
  }) => Promise<void>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DemoPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locale, setLocale] = useState<Locale>("en");

  const refresh = async () => {
    try {
      setError(null);
      const next = await api.demo();
      setData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load demo");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo<DemoContextValue>(
    () => ({
      data,
      loading,
      error,
      locale,
      setLocale,
      refresh,
      reset: async () => {
        await api.reset();
        await refresh();
      },
      setOutcome: async (outcome) => {
        await api.setConfig({ defaultOutcome: outcome });
        await refresh();
      },
      setConfig: async (patch) => {
        await api.setConfig(patch);
        await refresh();
      },
    }),
    [data, loading, error, locale],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used within DemoProvider");
  return ctx;
}
