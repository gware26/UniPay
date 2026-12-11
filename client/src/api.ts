import type {
  Customer,
  DemoPayload,
  Merchant,
  MerchantSummary,
  PaymentRequest,
  Provider,
  PublicUserAccount,
  SimulatedEvent,
  TransactionRecord,
  UserRole,
} from "./types";

let authToken: string | null = null;

export function setApiAuthToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(path, {
    ...init,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface TxFilterParams {
  providerId?: string;
  status?: string;
  q?: string;
  minAmount?: string;
  dateFrom?: string;
}

export interface AuthResponse {
  ok: boolean;
  token: string;
  user: PublicUserAccount;
  role: UserRole;
  account: Customer | Merchant;
  simulated: boolean;
}

export const api = {
  health: () => request<{ ok: boolean; mode: string }>("/api/health"),
  demo: () => request<DemoPayload>("/api/demo"),
  reset: () => request<{ ok: boolean }>("/api/demo/reset", { method: "POST" }),
  setConfig: (body: {
    defaultOutcome?: "success" | "failure";
    feeEtb?: number;
    processDelayMs?: number;
  }) =>
    request<{ defaultOutcome: "success" | "failure"; feeEtb: number; processDelayMs: number }>(
      "/api/demo/config",
      { method: "PATCH", body: JSON.stringify(body) },
    ),
  authLoginEmail: (body: { email: string; password: string; rememberMe?: boolean }) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  authRegister: (body: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    accountType: UserRole;
    businessName?: string;
    businessCategory?: string;
    businessLocation?: string;
    settlementProviderId?: string;
  }) =>
    request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  authDemo: (role: UserRole) =>
    request<AuthResponse>("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({ role }),
    }),
  authMe: () => request<{ ok: boolean; user: PublicUserAccount }>("/api/auth/me"),
  authLogin: (body: { role: UserRole; id: string }) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  authLogout: (id?: string) =>
    request<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify(id ? { id } : {}),
    }),
  authForgotPassword: (email: string) =>
    request<{
      ok: boolean;
      email: string;
      sandboxResetToken: string;
      expiresAt: string;
      simulated: boolean;
    }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  authResetPassword: (body: { email: string; token: string; newPassword: string }) =>
    request<{ ok: boolean; email: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateProfile: (body: {
    fullName?: string;
    phone?: string;
    location?: string;
    businessName?: string;
    businessCategory?: string;
    providerId?: string;
  }) =>
    request<{ ok: boolean; user: PublicUserAccount; account: Customer | Merchant }>(
      "/api/account/profile",
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
    ),
  events: () => request<SimulatedEvent[]>("/api/events"),
  providers: () => request<Provider[]>("/api/providers"),
  merchants: () => request<Merchant[]>("/api/merchants"),
  createMerchant: (body: {
    name: string;
    category?: string;
    location: string;
    paymentPointer?: string;
    destinationProviderId: string;
  }) => request<Merchant>("/api/merchants", { method: "POST", body: JSON.stringify(body) }),
  merchant: (id: string) => request<Merchant>(`/api/merchants/${id}`),
  merchantSummary: (id: string) => request<MerchantSummary>(`/api/merchants/${id}/summary`),
  customers: () => request<Customer[]>("/api/customers"),
  createCustomer: (body: { name: string; campus: string; defaultProviderId: string }) =>
    request<Customer>("/api/customers", { method: "POST", body: JSON.stringify(body) }),
  customer: (id: string) => request<Customer>(`/api/customers/${id}`),
  merchantRequests: (id: string) => request<PaymentRequest[]>(`/api/merchants/${id}/payment-requests`),
  merchantTx: (id: string, filters?: TxFilterParams) => {
    const qs = new URLSearchParams();
    if (filters?.providerId) qs.set("providerId", filters.providerId);
    if (filters?.status) qs.set("status", filters.status);
    if (filters?.q) qs.set("q", filters.q);
    if (filters?.minAmount) qs.set("minAmount", filters.minAmount);
    if (filters?.dateFrom) qs.set("dateFrom", filters.dateFrom);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<TransactionRecord[]>(`/api/merchants/${id}/transactions${suffix}`);
  },
  reconcileTx: (id: string, reconciled?: boolean) =>
    request<TransactionRecord>(`/api/transactions/${id}/reconcile`, {
      method: "POST",
      body: JSON.stringify(typeof reconciled === "boolean" ? { reconciled } : {}),
    }),
  customerTx: (id: string) => request<TransactionRecord[]>(`/api/customers/${id}/transactions`),
  createRequest: (body: {
    merchantId: string;
    amountEtb: number;
    description: string;
    merchantReference?: string;
    destinationProviderId?: string;
  }) =>
    request<PaymentRequest>("/api/payment-requests", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  providerCompatibility: (sourceId: string, destId: string) =>
    request<{
      compatible: boolean;
      code: "SAME_PROVIDER" | "INTEROPERABLE_SANDBOX" | "UNSUPPORTED_ROUTE";
      reason: string;
      supportedSourceIds: string[];
      supportedSourceNames: string[];
    }>(`/api/providers/compatibility?sourceId=${encodeURIComponent(sourceId)}&destId=${encodeURIComponent(destId)}`),
  voiceCapabilities: () =>
    request<{
      externalCloudSpeechConfigured: boolean;
      addisAiConfigured?: boolean;
      intentEngine: string;
      supportedLocales: Array<{
        code: "en" | "am" | "om";
        name: string;
        speechRecognitionMode: string;
        textToSpeechMode: string;
      }>;
      safetyNotice: string;
    }>("/api/voice/capabilities"),
  voiceInterpret: (body: {
    transcript: string;
    locale: "en" | "am" | "om";
    requestId?: string;
    selectedProviderId?: string | null;
    checkoutStep?: "source" | "review" | "processing" | "result";
  }) =>
    request<{
      ok: boolean;
      intent: string;
      confidence: number;
      engine?: "structured_rules" | "addis_ai";
      locale: "en" | "am" | "om";
      targetLocale?: "en" | "am" | "om";
      providerId?: string;
      disambiguationRequired?: boolean;
      disambiguationReason?: string;
      securityBlocked?: boolean;
      requiresExplicitConfirm?: boolean;
      spokenReply: string;
      suggestedAction:
        | { type: "none" }
        | { type: "set_locale"; locale: "en" | "am" | "om" }
        | { type: "select_provider"; providerId: string }
        | { type: "review_quote" }
        | { type: "focus_confirm" }
        | { type: "prompt_cancel" }
        | { type: "repeat_summary" }
        | { type: "announce_status" }
        | { type: "show_help" };
    }>("/api/voice/interpret", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  voiceTts: (body: { text: string; locale: "en" | "am" | "om" }) =>
    request<{
      ok: boolean;
      provider: "addis_ai" | "browser";
      fallbackToBrowser: boolean;
      audioDataUri?: string;
      mimeType?: string;
      voiceId?: string;
      voiceName?: string;
      durationSeconds?: number | null;
      cached?: boolean;
    }>("/api/voice/tts", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  voiceStt: (body: { audioBase64: string; mimeType: string; locale: "en" | "am" | "om" }) =>
    request<{
      ok: boolean;
      provider: "addis_ai";
      transcript: string;
      model: string;
      computeMs: number | null;
      language: string;
    }>("/api/voice/stt", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getRequest: (id: string) => request<PaymentRequest>(`/api/payment-requests/${id}`),
  receipt: (id: string) => request<PaymentRequest>(`/api/receipts/${id}`),
  resolve: (id: string, customerId: string) =>
    request<PaymentRequest>(`/api/payment-requests/${id}/resolve`, {
      method: "POST",
      body: JSON.stringify({ customerId }),
    }),
  quote: (id: string, customerId: string, sourceProviderId: string) =>
    request<PaymentRequest>(`/api/payment-requests/${id}/quote`, {
      method: "POST",
      body: JSON.stringify({ customerId, sourceProviderId }),
    }),
  cancel: (id: string, customerId?: string) =>
    request<PaymentRequest>(`/api/payment-requests/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify(customerId ? { customerId } : {}),
    }),
  authorize: (
    id: string,
    body: {
      customerId: string;
      approved: boolean;
      demoOutcome?: "success" | "failure";
      autoProcess?: boolean;
    },
  ) =>
    request<PaymentRequest>(`/api/payments/${id}/authorize`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  process: (id: string) =>
    request<PaymentRequest>(`/api/payments/${id}/process`, {
      method: "POST",
    }),
  status: (id: string) => request<PaymentRequest>(`/api/payments/${id}/status`),
  openPaymentsStatus: () =>
    request<{
      configured: boolean;
      clientWalletAddress: string | null;
      defaultSenderWallet: string | null;
      defaultReceiverWallet: string | null;
      testWalletHome: string;
      docsUrl: string;
    }>("/api/open-payments/status"),
  openPaymentsInspect: (walletAddress: string) =>
    request<{
      id: string;
      publicName: string | null;
      assetCode: string;
      assetScale: number;
      authServer: string;
      resourceServer: string;
      keysCount: number;
      liveDiscovery: boolean;
    }>("/api/open-payments/inspect-wallet", {
      method: "POST",
      body: JSON.stringify({ walletAddress }),
    }),
  openPaymentsStart: (body: {
    senderWalletAddress: string;
    receiverWalletAddress: string;
    amount: number;
    description: string;
    returnUrl: string;
  }) =>
    request<{
      status: "INTERACTION_REQUIRED";
      redirectUrl: string;
      sessionToken: string;
      incomingPayment: { id: string; incomingAmount?: unknown };
      quote: {
        id: string;
        receiveAmount: { value: string; assetCode: string; assetScale: number };
        debitAmount: { value: string; assetCode: string; assetScale: number };
      };
      senderWallet: { id: string; assetCode: string; assetScale: number };
      receiverWallet: { id: string; assetCode: string; assetScale: number };
    }>("/api/open-payments/start", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  openPaymentsComplete: (body: { sessionToken: string; interactRef: string }) =>
    request<{
      status: "SUCCEEDED";
      outgoingPayment: {
        id: string;
        walletAddress: string;
        receiver: string;
        debitAmount: { value: string; assetCode: string; assetScale: number };
        receiveAmount: { value: string; assetCode: string; assetScale: number };
        sentAmount: { value: string; assetCode: string; assetScale: number };
        failed: boolean;
        createdAt: string;
      };
      incomingPaymentUrl: string;
      testnetLive: boolean;
    }>("/api/open-payments/complete", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
