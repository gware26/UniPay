export const PAYMENT_STATES = [
  "CREATED",
  "RESOLVED",
  "QUOTED",
  "AWAITING_AUTHORIZATION",
  "AUTHORIZED",
  "PROCESSING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "EXPIRED",
] as const;

export type PaymentState = (typeof PAYMENT_STATES)[number];

export type DemoOutcome = "success" | "failure";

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
  verificationStatus?: MerchantVerificationStatus;
}

export interface Customer {
  id: string;
  name: string;
  campus: string;
  paymentPointer: string;
  defaultProviderId: string;
  simulatedBalanceEtb: number;
}

export interface IncomingPaymentResource {
  id: string;
  walletAddress: string;
  incomingAmount: Amount;
  expiresAt: string;
  simulated: true;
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

export interface OutgoingPaymentResource {
  id: string;
  quoteId: string;
  walletAddress: string;
  receiveAmount: Amount;
  debitAmount: Amount;
  state: PaymentState;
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
  incomingPayment: IncomingPaymentResource | null;
  quote: QuoteResource | null;
  outgoingPayment: OutgoingPaymentResource | null;
  customerId: string | null;
  sourceProviderId: string | null;
  failReason: string | null;
  demoOutcome: DemoOutcome;
  paymentLink: string;
  settlementReference?: string | null;
  providerTrace?: {
    adapter: string;
    sourceRail: string;
    destinationRail: string;
    routingLayer: string;
    note: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  authorizedAt: string | null;
  processedAt: string | null;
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

export interface HydratedTransactionRecord extends TransactionRecord {
  merchantName: string;
  customerName: string;
  description: string;
  merchantReference: string;
  sourceProviderName: string;
  destinationProviderName: string;
}

export interface SimulatedEvent {
  id: string;
  type:
    | "incoming_payment.created"
    | "payment_request.resolved"
    | "quote.created"
    | "outgoing_payment.authorized"
    | "outgoing_payment.processing"
    | "outgoing_payment.completed"
    | "incoming_payment.completed"
    | "outgoing_payment.failed"
    | "payment_request.cancelled"
    | "payment_request.expired"
    | "payment_request.route_rejected"
    | "payment.duplicate_blocked"
    | "transaction.reconciled"
    | "auth.session";
  paymentRequestId: string;
  summary: string;
  simulated: true;
  createdAt: string;
}

export interface DemoConfig {
  feeEtb: number;
  processDelayMs: number;
  defaultOutcome: DemoOutcome;
}

export type UserRole = "customer" | "merchant";
export type MerchantVerificationStatus = "VERIFIED_DEMO" | "PENDING_REVIEW";

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  profileId: string;
  passwordHash: string;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: string;
  verificationStatus?: MerchantVerificationStatus;
  isDemo: boolean;
  createdAt: string;
}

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

export interface StoreData {
  users: UserAccount[];
  merchants: Merchant[];
  customers: Customer[];
  providers: Provider[];
  paymentRequests: PaymentRequest[];
  transactions: TransactionRecord[];
  events: SimulatedEvent[];
  demoConfig: DemoConfig;
}

export interface ApiErrorBody {
  error: string;
  details?: string;
}
