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
 * Local simulated provider adapter for the UniPay Ethiopia hackathon demo.
 * Models Open Payments resource shapes and a configurable settlement delay
 * without connecting to live CBE, Telebirr, Rafiki, or Interledger networks.
 */
export class SimulatedProviderAdapter implements PaymentProvider {
  readonly adapterName = "SimulatedProviderAdapter";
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
      sourceRail: `${input.sourceProvider.shortName} (simulated)`,
      destinationRail: `${input.destinationProvider.shortName} (simulated)`,
      routingLayer: "Simulated Open Payments / ILP bridge (local demo only)",
      note: "No real bank API, Telebirr API, Rafiki node, or ILP STREAM packets were invoked.",
    };

    if (input.demoOutcome === "failure") {
      return {
        succeeded: false,
        settlementReference: id("sim_fail"),
        failureReason: `Simulated ${input.sourceProvider.shortName} provider declined the demo payment.`,
        simulated: true,
        providerTrace: trace,
      };
    }

    return {
      succeeded: true,
      settlementReference: id("sim_stl"),
      simulated: true,
      providerTrace: trace,
    };
  }
}
