import { etbToAmount, id } from "../ids.js";
import type {
  Amount,
  IncomingPaymentResource,
  Merchant,
  QuoteResource,
} from "../types.js";
import type {
  PaymentProvider,
  ProviderExecutionInput,
  ProviderExecutionResult,
  ProviderQuoteInput,
} from "./PaymentProvider.js";

function roundEtb(n: number): number {
  return Math.round(n * 100) / 100;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulated adapter representing a participating mobile wallet rail (Demo Wallet B).
 * Uses its own adapter configuration and simulated response characteristics while
 * conforming to the exact same PaymentProvider contract as DemoBankAAdapter.
 */
export class DemoWalletBAdapter implements PaymentProvider {
  readonly adapterName = "DemoWalletBAdapter";
  readonly providerId = "prv_wallet_b";
  readonly isSimulated = true;

  createIncomingPayment(
    merchant: Merchant,
    amount: Amount,
    expiresAt: string,
    incomingId: string,
  ): IncomingPaymentResource {
    return {
      id: incomingId,
      walletAddress: merchant.paymentPointer,
      incomingAmount: amount,
      expiresAt,
      simulated: true,
    };
  }

  createQuote(input: ProviderQuoteInput, quoteId: string): QuoteResource {
    const receive = roundEtb(input.paymentRequest.amountEtb);
    // Wallet B uses the configurable demo fee (capped slightly differently only if > 0, or exact configured fee)
    const fee = roundEtb(input.feeEtb);
    const debit = roundEtb(receive + fee);

    return {
      id: quoteId,
      paymentRequestId: input.paymentRequest.id,
      sourceProviderId: input.sourceProvider.id,
      receiveAmount: etbToAmount(receive),
      feeAmount: etbToAmount(fee),
      debitAmount: etbToAmount(debit),
      createdAt: new Date().toISOString(),
      simulated: true,
    };
  }

  async executePayment(input: ProviderExecutionInput): Promise<ProviderExecutionResult> {
    // Mobile wallet adapter simulates slightly snappier confirmation latency
    await sleep(Math.max(0, Math.round(input.processDelayMs * 0.8)));

    const trace = {
      adapter: this.adapterName,
      sourceRail: `${input.sourceProvider.shortName} (Simulated Mobile Wallet Rail)`,
      destinationRail: `${input.destinationProvider.shortName} (Simulated Rail)`,
      routingLayer: "Simulated Open Payments / Interledger coordination bridge",
      note: "Demo Wallet B adapter simulation only. No live mobile-money API was invoked.",
    };

    if (input.demoOutcome === "failure") {
      return {
        succeeded: false,
        settlementReference: id("wltb_fail"),
        failureReason: "Demo Wallet B simulated adapter rejected the payment.",
        simulated: true,
        providerTrace: trace,
      };
    }

    return {
      succeeded: true,
      settlementReference: id("wltb_stl"),
      simulated: true,
      providerTrace: trace,
    };
  }
}
