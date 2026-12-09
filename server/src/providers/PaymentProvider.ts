import type {
  Amount,
  Customer,
  DemoOutcome,
  IncomingPaymentResource,
  Merchant,
  OutgoingPaymentResource,
  PaymentRequest,
  Provider,
  QuoteResource,
} from "../types.js";

export interface ProviderQuoteInput {
  paymentRequest: PaymentRequest;
  sourceProvider: Provider;
  destinationProvider: Provider;
  feeEtb: number;
}

export interface ProviderExecutionInput {
  paymentRequest: PaymentRequest;
  customer: Customer;
  merchant: Merchant;
  sourceProvider: Provider;
  destinationProvider: Provider;
  quote: QuoteResource;
  outgoingPayment: OutgoingPaymentResource;
  demoOutcome: DemoOutcome;
  processDelayMs: number;
}

export interface ProviderExecutionResult {
  succeeded: boolean;
  settlementReference: string;
  failureReason?: string;
  simulated: true;
  providerTrace: {
    adapter: string;
    sourceRail: string;
    destinationRail: string;
    routingLayer: string;
    note: string;
  };
}

/**
 * Abstraction for payment provider integrations.
 * Future real Open Payments / Rafiki / FSP adapters can implement this interface
 * without rewriting UniPay's payment-request or UI layers.
 */
export interface PaymentProvider {
  readonly adapterName: string;
  readonly isSimulated: boolean;
  createIncomingPayment(merchant: Merchant, amount: Amount, expiresAt: string, id: string): IncomingPaymentResource;
  createQuote(input: ProviderQuoteInput, quoteId: string): QuoteResource;
  executePayment(input: ProviderExecutionInput): Promise<ProviderExecutionResult>;
}
