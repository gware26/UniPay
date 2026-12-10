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
 * Simulated adapter representing a participating bank rail (Demo Bank A).
 * Demonstrates how bank-specific quote rules and settlement responses sit behind
 * UniPay's common PaymentProvider interface without touching live banking APIs.
 */
export class DemoBankAAdapter implements PaymentProvider {
  readonly adapterName = "DemoBankAAdapter";
  readonly providerId = "prv_bank_a";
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
    await sleep(Math.max(0, input.processDelayMs));

    const trace = {
      adapter: this.adapterName,
      sourceRail: `${input.sourceProvider.shortName} (Simulated Bank Rail)`,
      destinationRail: `${input.destinationProvider.shortName} (Simulated Rail)`,
      routingLayer: "Simulated Open Payments / Interledger coordination bridge",
      note: "Demo Bank A adapter simulation only. No live bank or EthSwitch API was invoked.",
    };

    if (input.demoOutcome === "failure") {
      return {
        succeeded: false,
        settlementReference: id("bnka_fail"),
        failureReason: "Demo Bank A simulated adapter declined the transaction.",
        simulated: true,
        providerTrace: trace,
      };
    }

    return {
      succeeded: true,
      settlementReference: id("bnka_stl"),
      simulated: true,
      providerTrace: trace,
    };
  }
}
