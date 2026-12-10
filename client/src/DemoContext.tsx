import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Locale } from "./i18n";
import type { DemoPayload } from "./types";

const STORAGE_CUSTOMER_KEY = "unipay_demo_customer_id";

interface DemoContextValue {
  data: DemoPayload | null;
  loading: boolean;
  error: string | null;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  setActiveCustomerId: (id: string) => void;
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
  const [rawData, setRawData] = useState<DemoPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locale, setLocale] = useState<Locale>("en");
  const [activeCustomerId, setActiveCustomerIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_CUSTOMER_KEY);
    } catch {
      return null;
    }
  });

  const setActiveCustomerId = (id: string) => {
    setActiveCustomerIdState(id);
    try {
      localStorage.setItem(STORAGE_CUSTOMER_KEY, id);
    } catch {
      // ignore storage failure
    }
  };

  const refresh = async () => {
    try {
      setError(null);
      const next = await api.demo();
      setRawData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load demo");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const data = useMemo<DemoPayload | null>(() => {
    if (!rawData) return null;
    const selectedCustomer =
      rawData.customers?.find((c) => c.id === activeCustomerId) ?? rawData.customer;
    return {
      ...rawData,
      customer: selectedCustomer,
    };
  }, [rawData, activeCustomerId]);

  const value = useMemo<DemoContextValue>(
    () => ({
      data,
      loading,
      error,
      locale,
      setLocale,
      setActiveCustomerId,
      refresh,
      reset: async () => {
        await api.reset();
        setActiveCustomerIdState(null);
        try {
          localStorage.removeItem(STORAGE_CUSTOMER_KEY);
        } catch {
          // ignore
        }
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
