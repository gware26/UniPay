export type PaymentState =
  | "CREATED"
  | "RESOLVED"
  | "QUOTED"
  | "AWAITING_AUTHORIZATION"
  | "AUTHORIZED"
  | "PROCESSING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED";

export interface Amount {
  value: string;
  assetCode: "ETB";
  assetScale: 2;
}

export interface Provider {
  id: string;
  name: string;
  shortName: string;
  kind: "bank" | "mobile_money" | "test_wallet";
  adapterName: string;
  status: "simulated_ready";
  simulated: true;
  description: string;
}

export interface Merchant {
  id: string;
  name: string;
  category: string;
  location: string;
  paymentPointer: string;
  destinationProviderId: string;
  simulatedBalanceEtb: number;
}

export interface Customer {
  id: string;
  name: string;
  campus: string;
  paymentPointer: string;
  defaultProviderId: string;
  simulatedBalanceEtb: number;
}

export interface QuoteResource {
  id: string;
  paymentRequestId: string;
  sourceProviderId: string;
  receiveAmount: Amount;
  debitAmount: Amount;
  feeAmount: Amount;
  createdAt: string;
  simulated: true;
}

export interface ProviderTrace {
  adapter: string;
  sourceRail: string;
  destinationRail: string;
  routingLayer: string;
  note: string;
}

export interface ProtocolTraceStep {
  stepNumber: number;
  actorFlow: string;
  title: string;
  grantType: "non_interactive" | "interactive_gnap" | "settlement_webhook";
  endpoint: string;
  status: "completed" | "active" | "pending" | "failed" | "cancelled";
  payloadPreview?: Record<string, unknown>;
  simulated: true;
}

export interface PaymentRequest {
  id: string;
  merchantId: string;
  destinationProviderId?: string;
  amountEtb: number;
  currency: "ETB";
  description: string;
  merchantReference: string;
  status: PaymentState;
  incomingPayment: {
    id: string;
    walletAddress: string;
    incomingAmount: Amount;
    expiresAt: string;
    simulated: true;
  } | null;
  quote: QuoteResource | null;
  outgoingPayment: {
    id: string;
    quoteId: string;
    walletAddress: string;
    receiveAmount: Amount;
    debitAmount: Amount;
    state: PaymentState;
    simulated: true;
  } | null;
  customerId: string | null;
  sourceProviderId: string | null;
  failReason: string | null;
  demoOutcome: "success" | "failure";
  paymentLink: string;
  settlementReference?: string | null;
  providerTrace?: ProviderTrace | null;
  protocolSteps?: ProtocolTraceStep[];
  createdAt: string;
  updatedAt: string;
  authorizedAt: string | null;
  processedAt: string | null;
  merchant: Merchant;
  destinationProvider: Provider;
  sourceProvider: Provider | null;
  customer: Customer | null;
  disclaimer: string;
}

export interface TransactionRecord {
  id: string;
  paymentRequestId: string;
  merchantId: string;
  customerId: string;
  sourceProviderId: string;
  destinationProviderId: string;
  receiveAmountEtb: number;
  debitAmountEtb: number;
  feeEtb: number;
  status: "SUCCEEDED" | "FAILED" | "CANCELLED";
  reconciled: boolean;
  reconciledAt: string | null;
  createdAt: string;
  merchantName: string;
  customerName: string;
  description: string;
  merchantReference: string;
  sourceProviderName: string;
  destinationProviderName: string;
}

export interface MerchantSummary {
  merchantId: string;
  pendingRequestsCount: number;
  totalTransactions: number;
  succeededCount: number;
  failedCount: number;
  cancelledCount: number;
  reconciledCount: number;
  daily: { date: string; count: number; volumeEtb: number };
  monthly: { month: string; count: number; volumeEtb: number };
  byProvider: Array<{
    providerId: string;
    providerName: string;
    count: number;
    volumeEtb: number;
    feesEtb: number;
  }>;
}

export interface SimulatedEvent {
  id: string;
  type: string;
  paymentRequestId: string;
  summary: string;
  simulated: true;
  createdAt: string;
}

export type UserRole = "customer" | "merchant";
export type MerchantVerificationStatus = "VERIFIED_DEMO" | "PENDING_REVIEW";

export interface PublicUserAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  profileId: string;
  verificationStatus?: MerchantVerificationStatus;
  isDemo: boolean;
  createdAt: string;
}

export interface DemoPayload {
  merchant: Merchant;
  merchants: Merchant[];
  customer: Customer;
  customers: Customer[];
  providers: Provider[];
  demoConfig: {
    feeEtb: number;
    processDelayMs: number;
    defaultOutcome: "success" | "failure";
  };
  adapter: {
    adapterName: string;
    adapters: Array<{ providerId: string; adapterName: string; isSimulated: boolean }>;
    isSimulated: boolean;
  };
  sampleRequestId: string | null;
  disclaimer: string;
}
