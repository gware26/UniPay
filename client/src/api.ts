import type {
  Customer,
  DemoPayload,
  Merchant,
  PaymentRequest,
  Provider,
  SimulatedEvent,
  TransactionRecord,
} from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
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
  events: () => request<SimulatedEvent[]>("/api/events"),
  providers: () => request<Provider[]>("/api/providers"),
  merchants: () => request<Merchant[]>("/api/merchants"),
  createMerchant: (body: {
    name: string;
    location: string;
    paymentPointer?: string;
    destinationProviderId: string;
  }) => request<Merchant>("/api/merchants", { method: "POST", body: JSON.stringify(body) }),
  merchant: (id: string) => request<Merchant>(`/api/merchants/${id}`),
  customers: () => request<Customer[]>("/api/customers"),
  createCustomer: (body: { name: string; campus: string; defaultProviderId: string }) =>
    request<Customer>("/api/customers", { method: "POST", body: JSON.stringify(body) }),
  customer: (id: string) => request<Customer>(`/api/customers/${id}`),
  merchantRequests: (id: string) => request<PaymentRequest[]>(`/api/merchants/${id}/payment-requests`),
  merchantTx: (id: string) => request<TransactionRecord[]>(`/api/merchants/${id}/transactions`),
  customerTx: (id: string) => request<TransactionRecord[]>(`/api/customers/${id}/transactions`),
  createRequest: (body: {
    merchantId: string;
    amountEtb: number;
    description: string;
    merchantReference?: string;
  }) =>
    request<PaymentRequest>("/api/payment-requests", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getRequest: (id: string) => request<PaymentRequest>(`/api/payment-requests/${id}`),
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
};
