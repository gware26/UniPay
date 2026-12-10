import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Locale } from "./i18n";
import type { DemoPayload } from "./types";

const STORAGE_SESSION_KEY = "unipay_session_v2";

export interface UserSession {
  role: "customer" | "merchant";
  id: string;
}

interface DemoContextValue {
  data: DemoPayload | null;
  loading: boolean;
  error: string | null;
  locale: Locale;
  session: UserSession | null;
  setLocale: (locale: Locale) => void;
  loginAsCustomer: (id: string) => void;
  loginAsMerchant: (id: string) => void;
  logout: () => void;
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
  const [session, setSession] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SESSION_KEY);
      if (saved) return JSON.parse(saved) as UserSession;
    } catch {
      // ignore
    }
    return { role: "customer", id: "cst_abebe" };
  });

  const persistSession = (next: UserSession | null) => {
    setSession(next);
    try {
      if (next) {
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const refresh = async () => {
    try {
      setError(null);
      const next = await api.demo();
      setRawData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load application data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const data = useMemo<DemoPayload | null>(() => {
    if (!rawData) return null;
    const activeCustomer =
      session?.role === "customer"
        ? rawData.customers?.find((c) => c.id === session.id) ?? rawData.customer
        : rawData.customer;
    const activeMerchant =
      session?.role === "merchant"
        ? rawData.merchants?.find((m) => m.id === session.id) ?? rawData.merchant
        : rawData.merchant;
    return {
      ...rawData,
      customer: activeCustomer,
      merchant: activeMerchant,
    };
  }, [rawData, session]);

  const value = useMemo<DemoContextValue>(
    () => ({
      data,
      loading,
      error,
      locale,
      session,
      setLocale,
      loginAsCustomer: (id) => {
        persistSession({ role: "customer", id });
        void api.authLogin({ role: "customer", id }).catch(() => undefined);
      },
      loginAsMerchant: (id) => {
        persistSession({ role: "merchant", id });
        void api.authLogin({ role: "merchant", id }).catch(() => undefined);
      },
      logout: () => {
        const currentId = session?.id;
        persistSession(null);
        void api.authLogout(currentId).catch(() => undefined);
      },
      refresh,
      reset: async () => {
        await api.reset();
        persistSession({ role: "customer", id: "cst_abebe" });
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
    [data, loading, error, locale, session],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used within DemoProvider");
  return ctx;
}
