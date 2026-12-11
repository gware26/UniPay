import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setApiAuthToken, type AuthResponse } from "./api";
import type { Locale } from "./i18n";
import type { DemoPayload, PublicUserAccount, UserRole } from "./types";

const STORAGE_AUTH_KEY = "unipay_auth_v3";
const STORAGE_LOCALE_KEY = "unipay_locale_v1";

function loadStoredLocale(): Locale {
  try {
    const raw = localStorage.getItem(STORAGE_LOCALE_KEY);
    if (raw === "am" || raw === "en" || raw === "om") return raw;
  } catch {
    // ignore storage errors
  }
  return "en";
}

export interface UserSession {
  role: UserRole;
  id: string;
  token: string;
  user: PublicUserAccount;
}

interface StoredAuth {
  token: string;
  user: PublicUserAccount;
}

function loadStoredAuth(): StoredAuth | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_AUTH_KEY) ?? sessionStorage.getItem(STORAGE_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (parsed?.token && parsed?.user?.profileId) {
      setApiAuthToken(parsed.token);
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveStoredAuth(auth: StoredAuth | null, remember = true) {
  setApiAuthToken(auth?.token ?? null);
  try {
    localStorage.removeItem(STORAGE_AUTH_KEY);
    sessionStorage.removeItem(STORAGE_AUTH_KEY);
    if (!auth) return;
    const serialized = JSON.stringify(auth);
    if (remember) {
      localStorage.setItem(STORAGE_AUTH_KEY, serialized);
    } else {
      sessionStorage.setItem(STORAGE_AUTH_KEY, serialized);
    }
  } catch {
    // ignore storage errors
  }
}

interface DemoContextValue {
  data: DemoPayload | null;
  loading: boolean;
  authReady: boolean;
  error: string | null;
  locale: Locale;
  session: UserSession | null;
  user: PublicUserAccount | null;
  setLocale: (locale: Locale) => void;
  loginWithEmail: (input: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }) => Promise<AuthResponse>;
  registerAccount: (input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    accountType: UserRole;
    businessName?: string;
    businessCategory?: string;
    businessLocation?: string;
    settlementProviderId?: string;
  }) => Promise<AuthResponse>;
  loginDemo: (role: UserRole) => Promise<AuthResponse>;
  updateProfile: (patch: {
    fullName?: string;
    phone?: string;
    location?: string;
    businessName?: string;
    businessCategory?: string;
    providerId?: string;
  }) => Promise<void>;
  loginAsCustomer: (id: string) => Promise<void>;
  loginAsMerchant: (id: string) => Promise<void>;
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
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locale, setLocaleState] = useState<Locale>(() => loadStoredLocale());
  const [authState, setAuthState] = useState<StoredAuth | null>(() => loadStoredAuth());

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_LOCALE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const applyAuth = (res: AuthResponse, remember = true) => {
    const next: StoredAuth = { token: res.token, user: res.user };
    saveStoredAuth(next, remember);
    setAuthState(next);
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
    const initial = loadStoredAuth();
    if (!initial) {
      setAuthReady(true);
      return;
    }
    void api
      .authMe()
      .then((res) => {
        const next: StoredAuth = { token: initial.token, user: res.user };
        setAuthState(next);
      })
      .catch(() => {
        saveStoredAuth(null);
        setAuthState(null);
      })
      .finally(() => setAuthReady(true));
  }, []);

  const session: UserSession | null = authState
    ? {
        role: authState.user.role,
        id: authState.user.profileId,
        token: authState.token,
        user: authState.user,
      }
    : null;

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
  }, [rawData, session?.role, session?.id]);

  const value = useMemo<DemoContextValue>(
    () => ({
      data,
      loading,
      authReady,
      error,
      locale,
      session,
      user: authState?.user ?? null,
      setLocale,
      loginWithEmail: async (input) => {
        const res = await api.authLoginEmail(input);
        applyAuth(res, input.rememberMe ?? true);
        await refresh();
        return res;
      },
      registerAccount: async (input) => {
        const res = await api.authRegister(input);
        applyAuth(res, true);
        await refresh();
        return res;
      },
      loginDemo: async (role) => {
        const res = await api.authDemo(role);
        applyAuth(res, true);
        await refresh();
        return res;
      },
      updateProfile: async (patch) => {
        const res = await api.updateProfile(patch);
        if (authState) {
          const remember = localStorage.getItem(STORAGE_AUTH_KEY) !== null;
          const next: StoredAuth = { token: authState.token, user: res.user };
          saveStoredAuth(next, remember);
          setAuthState(next);
        }
        await refresh();
      },
      loginAsCustomer: async (id) => {
        const res = id === "cst_abebe" ? await api.authDemo("customer") : await api.authLogin({ role: "customer", id });
        applyAuth(res, true);
        await refresh();
      },
      loginAsMerchant: async (id) => {
        const res = id === "mch_ju_cafeteria" ? await api.authDemo("merchant") : await api.authLogin({ role: "merchant", id });
        applyAuth(res, true);
        await refresh();
      },
      logout: () => {
        const currentId = authState?.user.profileId;
        saveStoredAuth(null);
        setAuthState(null);
        void api.authLogout(currentId).catch(() => undefined);
      },
      refresh,
      reset: async () => {
        const nextRole: UserRole = authState?.user.role === "merchant" ? "merchant" : "customer";
        await api.reset();
        const res = await api.authDemo(nextRole);
        applyAuth(res, true);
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
    [data, loading, authReady, error, locale, authState],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used within DemoProvider");
  return ctx;
}
