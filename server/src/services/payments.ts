import type {
  Customer,
  DemoOutcome,
  HydratedTransactionRecord,
  Merchant,
  PaymentRequest,
  ProtocolTraceStep,
  Provider,
  QuoteResource,
  SimulatedEvent,
  StoreData,
  TransactionRecord,
} from "../types.js";
import { etbToAmount, id } from "../ids.js";
import { assertTransition, isProcessed, isTerminal } from "../stateMachine.js";
import type { JsonStore } from "../store.js";
import { ProviderRegistry } from "../providers/ProviderRegistry.js";

export const PROTOTYPE_DISCLAIMER =
  "UniPay Ethiopia is running in a simulated environment. Payment providers and transactions shown here are simulated unless explicitly identified as real, approved integrations.";

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: string,
  ) {
    super(message);
  }
}

export class NotificationService {
  constructor(private store: JsonStore) {}

  emit(type: SimulatedEvent["type"], paymentRequestId: string, summary: string): SimulatedEvent {
    const evt: SimulatedEvent = {
      id: id("evt"),
      type,
      paymentRequestId,
      summary,
      simulated: true,
      createdAt: new Date().toISOString(),
    };
    this.store.data.events.unshift(evt);
    if (this.store.data.events.length > 80) {
      this.store.data.events.length = 80;
    }
    return evt;
  }

  list(): SimulatedEvent[] {
    return this.store.data.events;
  }
}

export interface TransactionFilters {
  providerId?: string;
  status?: "SUCCEEDED" | "FAILED" | "CANCELLED";
  q?: string;
  minAmount?: number;
  maxAmount?: number;
  dateFrom?: string;
  dateTo?: string;
}

export class TransactionService {
  constructor(private store: JsonStore) {}

  record(request: PaymentRequest, status: TransactionRecord["status"]): void {
    const merchant = this.store.data.merchants.find((m) => m.id === request.merchantId);
    if (!merchant) return;
    const customerId = request.customerId ?? this.store.data.customers[0]?.id ?? "cst_unknown";
    const sourceProviderId = request.sourceProviderId ?? "unselected";
    const existing = this.store.data.transactions.find((t) => t.paymentRequestId === request.id);
    if (existing) {
      existing.status = status;
      return;
    }
    const feeEtb =
      status === "CANCELLED" ? 0 : request.quote ? Number(request.quote.feeAmount.value) / 100 : 0;
    const debitAmountEtb =
      status === "CANCELLED"
        ? request.amountEtb
        : request.quote
          ? Number(request.quote.debitAmount.value) / 100
          : request.amountEtb;
    this.store.data.transactions.unshift({
      id: id("tx"),
      paymentRequestId: request.id,
      merchantId: request.merchantId,
      customerId,
      sourceProviderId,
      destinationProviderId: merchant.destinationProviderId,
      receiveAmountEtb: request.amountEtb,
      debitAmountEtb,
      feeEtb,
      status,
      reconciled: false,
      reconciledAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  reconcile(transactionId: string, reconciled?: boolean): HydratedTransactionRecord {
    const tx = this.store.data.transactions.find((t) => t.id === transactionId);
    if (!tx) throw new HttpError(404, "Transaction not found");
    if (tx.status !== "SUCCEEDED") {
      throw new HttpError(409, "Only succeeded transactions can be marked reconciled");
    }
    const next = typeof reconciled === "boolean" ? reconciled : !tx.reconciled;
    tx.reconciled = next;
    tx.reconciledAt = next ? new Date().toISOString() : null;
    this.store.persist();
    return this.hydrate(tx);
  }

  filter(records: TransactionRecord[], filters: TransactionFilters): HydratedTransactionRecord[] {
    const q = filters.q?.trim().toLowerCase();
    const fromMs = filters.dateFrom ? new Date(filters.dateFrom).getTime() : null;
    const toRaw = filters.dateTo?.trim();
    const toMs = toRaw
      ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(toRaw) ? `${toRaw}T23:59:59.999Z` : toRaw).getTime()
      : null;

    return records
      .map((t) => this.hydrate(t))
      .filter((t) => {
        if (filters.providerId && t.sourceProviderId !== filters.providerId) return false;
        if (filters.status && t.status !== filters.status) return false;
        if (typeof filters.minAmount === "number" && t.receiveAmountEtb < filters.minAmount) return false;
        if (typeof filters.maxAmount === "number" && t.receiveAmountEtb > filters.maxAmount) return false;
        const createdMs = new Date(t.createdAt).getTime();
        if (fromMs && Number.isFinite(fromMs) && createdMs < fromMs) return false;
        if (toMs && Number.isFinite(toMs) && createdMs > toMs) return false;
        if (q) {
          const haystack = `${t.id} ${t.paymentRequestId} ${t.merchantReference} ${t.description} ${t.customerName} ${t.sourceProviderName}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
  }

  hydrate(tx: TransactionRecord): HydratedTransactionRecord {
    const merchant = this.store.data.merchants.find((m) => m.id === tx.merchantId);
    const customer = this.store.data.customers.find((c) => c.id === tx.customerId);
    const req = this.store.data.paymentRequests.find((r) => r.id === tx.paymentRequestId);
    const src = this.store.data.providers.find((p) => p.id === tx.sourceProviderId);
    const dst = this.store.data.providers.find((p) => p.id === tx.destinationProviderId);
    return {
      ...tx,
      reconciled: Boolean(tx.reconciled),
      reconciledAt: tx.reconciledAt ?? null,
      merchantName: merchant?.name ?? tx.merchantId,
      customerName: customer?.name ?? "Customer",
      description: req?.description ?? "Campus payment",
      merchantReference: req?.merchantReference ?? tx.paymentRequestId,
      sourceProviderName: src?.shortName ?? "Not selected",
      destinationProviderName: dst?.shortName ?? tx.destinationProviderId,
    };
  }
}

export class PaymentRequestService {
  constructor(
    private store: JsonStore,
    private registry: ProviderRegistry,
    private notifications: NotificationService,
    private publicAppUrl: string,
  ) {}

  create(input: {
    merchantId: string;
    amountEtb: number;
    description: string;
    merchantReference?: string;
    destinationProviderId?: string;
    publicAppUrlOverride?: string;
  }): PaymentRequest {
    const merchant = this.store.data.merchants.find((m) => m.id === input.merchantId);
    if (!merchant) throw new HttpError(404, "Merchant not found");
    const resolvedDestId = input.destinationProviderId?.trim() || merchant.destinationProviderId;
    const destExists = this.store.data.providers.some((p) => p.id === resolvedDestId);
    if (!destExists) throw new HttpError(400, "Selected receiving provider does not exist");
    const roundedAmount = roundEtb(input.amountEtb);
    if (!(roundedAmount >= 0.01) || !Number.isFinite(input.amountEtb) || input.amountEtb > 1000000) {
      throw new HttpError(400, "Amount must be between 0.01 and 1,000,000 ETB");
    }
    const description = input.description.trim();
    if (!description) throw new HttpError(400, "Description cannot be empty");

    const requestId = id("pr");
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 60 * 1000);
    const incomingId = id("ip");
    const adapter = this.registry.resolve(resolvedDestId);
    const request: PaymentRequest = {
      id: requestId,
      merchantId: merchant.id,
      destinationProviderId: resolvedDestId,
      amountEtb: roundedAmount,
      currency: "ETB",
      description,
      merchantReference: input.merchantReference?.trim() || id("ref").slice(4, 12).toUpperCase(),
      status: "CREATED",
      incomingPayment: adapter.createIncomingPayment(
        merchant,
        etbToAmount(roundedAmount),
        expires.toISOString(),
        incomingId,
      ),
      quote: null,
      outgoingPayment: null,
      customerId: null,
      sourceProviderId: null,
      failReason: null,
      demoOutcome: this.store.data.demoConfig.defaultOutcome,
      paymentLink: `${(input.publicAppUrlOverride || this.publicAppUrl).replace(/\/$/, "")}/pay/${requestId}`,
      settlementReference: null,
      providerTrace: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      authorizedAt: null,
      processedAt: null,
    };
    this.store.data.paymentRequests.unshift(request);
    this.notifications.emit(
      "incoming_payment.created",
      requestId,
      `Created ${request.amountEtb.toFixed(2)} ETB request for ${merchant.name}.`,
    );
    this.store.persist();
    return request;
  }
}

export class QuoteService {
  constructor(
    private store: JsonStore,
    private registry: ProviderRegistry,
    private notifications: NotificationService,
  ) {}

  createQuote(
    request: PaymentRequest,
    sourceProvider: Provider,
    destinationProvider: Provider,
    customerId: string,
  ): QuoteResource {
    if (isTerminal(request.status) || request.status === "PROCESSING" || request.status === "AUTHORIZED") {
      throw new HttpError(409, "This payment request can no longer be quoted");
    }

    if (request.status === "CREATED") {
      assertTransition(request.status, "RESOLVED");
      request.status = "RESOLVED";
      request.customerId = customerId;
    }

    if (request.status === "RESOLVED") {
      assertTransition(request.status, "QUOTED");
    } else if (request.status !== "QUOTED" && request.status !== "AWAITING_AUTHORIZATION") {
      throw new HttpError(409, `Cannot create a quote from status ${request.status}`);
    }

    const adapter = this.registry.resolve(sourceProvider.id);
    const quote = adapter.createQuote(
      {
        paymentRequest: request,
        sourceProvider,
        destinationProvider,
        feeEtb: this.store.data.demoConfig.feeEtb,
      },
      id("qt"),
    );

    request.quote = quote;
    request.sourceProviderId = sourceProvider.id;
    request.customerId = customerId;
    if (request.status === "RESOLVED") {
      request.status = "QUOTED";
    }
    if (request.status === "QUOTED") {
      assertTransition("QUOTED", "AWAITING_AUTHORIZATION");
      request.status = "AWAITING_AUTHORIZATION";
    }
    request.updatedAt = new Date().toISOString();
    this.notifications.emit(
      "quote.created",
      request.id,
      `Quoted via ${adapter.adapterName} (${sourceProvider.shortName} -> ${destinationProvider.shortName}): ${request.amountEtb.toFixed(2)} ETB + ${this.store.data.demoConfig.feeEtb.toFixed(2)} ETB fee.`,
    );
    this.store.persist();
    return quote;
  }
}

export class AuthorizationService {
  constructor(
    private store: JsonStore,
    private notifications: NotificationService,
  ) {}

  authorize(request: PaymentRequest, customer: Customer, demoOutcome: DemoOutcome): PaymentRequest {
    if (request.status === "SUCCEEDED") {
      this.notifications.emit(
        "payment.duplicate_blocked",
        request.id,
        `Blocked duplicate payment attempt for already completed request ${request.id}.`,
      );
      this.store.persist();
      throw new HttpError(409, "This payment request has already been completed", "DUPLICATE");
    }
    if (request.status === "FAILED") {
      throw new HttpError(409, "This payment request already failed and cannot be retried");
    }
    if (request.status === "CANCELLED") {
      throw new HttpError(409, "This payment request was cancelled");
    }
    if (request.status === "PROCESSING" || request.status === "AUTHORIZED") {
      throw new HttpError(409, "Payment is already authorized or processing");
    }
    if (!request.quote || !request.sourceProviderId) {
      throw new HttpError(400, "Create a quote before authorizing payment");
    }
    if (request.status !== "AWAITING_AUTHORIZATION" && request.status !== "QUOTED") {
      throw new HttpError(409, `Cannot authorize from status ${request.status}`);
    }

    if (request.status === "QUOTED") {
      assertTransition("QUOTED", "AWAITING_AUTHORIZATION");
      request.status = "AWAITING_AUTHORIZATION";
    }

    assertTransition(request.status, "AUTHORIZED");
    request.status = "AUTHORIZED";
    request.customerId = customer.id;
    request.authorizedAt = new Date().toISOString();
    request.demoOutcome = demoOutcome;
    request.outgoingPayment = {
      id: id("op"),
      quoteId: request.quote.id,
      walletAddress: customer.paymentPointer,
      receiveAmount: request.quote.receiveAmount,
      debitAmount: request.quote.debitAmount,
      state: "AUTHORIZED",
      simulated: true,
    };
    request.updatedAt = request.authorizedAt;
    this.notifications.emit(
      "outgoing_payment.authorized",
      request.id,
      `Customer ${customer.name} authorized simulated outgoing payment ${request.outgoingPayment.id}.`,
    );
    this.store.persist();
    return request;
  }
}

export class PaymentProcessingService {
  private locks = new Set<string>();

  constructor(
    private store: JsonStore,
    private registry: ProviderRegistry,
    private transactions: TransactionService,
    private notifications: NotificationService,
  ) {}

  async process(
    request: PaymentRequest,
    customer: Customer,
    merchant: Merchant,
    sourceProvider: Provider,
    destinationProvider: Provider,
  ): Promise<PaymentRequest> {
    if (this.locks.has(request.id) || request.status === "PROCESSING") {
      throw new HttpError(409, "Payment is already being processed");
    }
    if (request.status === "SUCCEEDED") {
      throw new HttpError(409, "This payment request has already been completed", "DUPLICATE");
    }
    if (request.status !== "AUTHORIZED" || !request.quote || !request.outgoingPayment) {
      throw new HttpError(409, `Cannot process payment from status ${request.status}`);
    }

    const adapter = this.registry.resolve(sourceProvider.id);

    assertTransition("AUTHORIZED", "PROCESSING");
    request.status = "PROCESSING";
    request.outgoingPayment.state = "PROCESSING";
    request.updatedAt = new Date().toISOString();
    this.notifications.emit(
      "outgoing_payment.processing",
      request.id,
      `Submitting simulated transfer to ${adapter.adapterName}.`,
    );
    this.store.persist();
    await this.store.flush();

    this.locks.add(request.id);
    try {
      const outcome = await adapter.executePayment({
        paymentRequest: request,
        customer,
        merchant,
        sourceProvider,
        destinationProvider,
        quote: request.quote,
        outgoingPayment: request.outgoingPayment,
        demoOutcome: request.demoOutcome,
        processDelayMs: this.store.data.demoConfig.processDelayMs,
      });

      // Re-pull latest shared store snapshot before final commit so concurrent requests are preserved
      await this.store.sync();
      const latest = this.store.data.paymentRequests.find((p) => p.id === request.id);
      if (!latest || latest.status !== "PROCESSING") return latest ?? request;

      const debitEtb = roundEtb(Number(latest.quote?.debitAmount.value ?? latest.amountEtb * 100) / 100);
      const receiveEtb = roundEtb(Number(latest.quote?.receiveAmount.value ?? latest.amountEtb * 100) / 100);
      const customerAccount = this.store.data.customers.find((c) => c.id === customer.id);
      const merchantAccount = this.store.data.merchants.find((m) => m.id === merchant.id);

      latest.settlementReference = outcome.settlementReference;
      latest.providerTrace = outcome.providerTrace;
      latest.processedAt = new Date().toISOString();
      latest.updatedAt = latest.processedAt;

      if (outcome.succeeded && customerAccount && customerAccount.simulatedBalanceEtb < debitEtb) {
        assertTransition("PROCESSING", "FAILED");
        latest.status = "FAILED";
        latest.failReason = `Insufficient simulated balance (${customerAccount.simulatedBalanceEtb.toFixed(2)} ETB available, ${debitEtb.toFixed(2)} ETB required).`;
        if (latest.outgoingPayment) latest.outgoingPayment.state = "FAILED";
        this.transactions.record(latest, "FAILED");
        this.notifications.emit("outgoing_payment.failed", latest.id, latest.failReason);
      } else if (!outcome.succeeded) {
        assertTransition("PROCESSING", "FAILED");
        latest.status = "FAILED";
        latest.failReason = outcome.failureReason ?? "Simulated provider declined the payment.";
        if (latest.outgoingPayment) latest.outgoingPayment.state = "FAILED";
        this.transactions.record(latest, "FAILED");
        this.notifications.emit("outgoing_payment.failed", latest.id, latest.failReason);
      } else {
        assertTransition("PROCESSING", "SUCCEEDED");
        latest.status = "SUCCEEDED";
        latest.failReason = null;
        if (latest.outgoingPayment) latest.outgoingPayment.state = "SUCCEEDED";
        if (customerAccount) {
          customerAccount.simulatedBalanceEtb = roundEtb(customerAccount.simulatedBalanceEtb - debitEtb);
        }
        if (merchantAccount) {
          merchantAccount.simulatedBalanceEtb = roundEtb(merchantAccount.simulatedBalanceEtb + receiveEtb);
        }
        this.transactions.record(latest, "SUCCEEDED");
        this.notifications.emit(
          "outgoing_payment.completed",
          latest.id,
          `Simulated payment succeeded via ${adapter.adapterName} (${outcome.settlementReference}).`,
        );
        this.notifications.emit(
          "incoming_payment.completed",
          latest.id,
          `Recipient credit simulated for ${merchant.name} (${latest.incomingPayment?.id ?? latest.id}).`,
        );
      }
      this.store.persist();
      return latest;
    } finally {
      this.locks.delete(request.id);
    }
  }
}

export class PaymentServices {
  readonly registry: ProviderRegistry;
  readonly notifications: NotificationService;
  readonly transactionService: TransactionService;
  readonly requestService: PaymentRequestService;
  readonly quoteService: QuoteService;
  readonly authorizationService: AuthorizationService;
  readonly processingService: PaymentProcessingService;

  constructor(
    private store: JsonStore,
    private publicAppUrl: string,
    registry = new ProviderRegistry(),
  ) {
    this.registry = registry;
    this.notifications = new NotificationService(store);
    this.transactionService = new TransactionService(store);
    this.requestService = new PaymentRequestService(
      store,
      registry,
      this.notifications,
      publicAppUrl,
    );
    this.quoteService = new QuoteService(store, registry, this.notifications);
    this.authorizationService = new AuthorizationService(store, this.notifications);
    this.processingService = new PaymentProcessingService(
      store,
      registry,
      this.transactionService,
      this.notifications,
    );
  }

  get snapshot(): StoreData {
    return this.store.data;
  }

  get adapterInfo() {
    return {
      adapterName: "ProviderRegistry (DemoBankAAdapter, DemoWalletBAdapter)",
      adapters: this.registry.listAdapters(),
      isSimulated: true,
    };
  }

  providers(): Provider[] {
    return this.store.data.providers;
  }

  merchants(): Merchant[] {
    return this.store.data.merchants;
  }

  customers(): Customer[] {
    return this.store.data.customers;
  }

  createCustomer(input: {
    name: string;
    campus: string;
    defaultProviderId: string;
  }): Customer {
    this.provider(input.defaultProviderId);
    const name = input.name.trim();
    const campus = input.campus.trim();
    if (!name || !campus) throw new HttpError(400, "Name and campus are required");
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 24);
    const customer: Customer = {
      id: id("cst"),
      name,
      campus,
      paymentPointer: `$unipay.sandbox/${slug || "student"}-${id("u").slice(2, 6)}`,
      defaultProviderId: input.defaultProviderId,
      simulatedBalanceEtb: 1000,
    };
    this.store.data.customers.push(customer);
    this.notifications.emit(
      "auth.session",
      customer.id,
      `Created simulated customer profile ${customer.name} (${customer.paymentPointer}).`,
    );
    this.store.persist();
    return customer;
  }

  createMerchant(input: {
    name: string;
    category?: string;
    location: string;
    paymentPointer?: string;
    destinationProviderId: string;
  }): Merchant {
    this.provider(input.destinationProviderId);
    const name = input.name.trim();
    const location = input.location.trim();
    if (!name || !location) throw new HttpError(400, "Merchant name and location are required");
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 24);
    const merchant: Merchant = {
      id: id("mch"),
      name,
      category: input.category?.trim() || "Campus Merchant",
      location,
      paymentPointer: input.paymentPointer?.trim() || `$unipay.sandbox/${slug || "merchant"}`,
      destinationProviderId: input.destinationProviderId,
      simulatedBalanceEtb: 0,
      verificationStatus: "PENDING_REVIEW",
    };
    this.store.data.merchants.push(merchant);
    this.notifications.emit(
      "auth.session",
      merchant.id,
      `Created simulated merchant profile ${merchant.name} (${merchant.paymentPointer}).`,
    );
    this.store.persist();
    return merchant;
  }

  merchant(idValue: string): Merchant {
    const found = this.store.data.merchants.find((m) => m.id === idValue);
    if (!found) throw new HttpError(404, "Merchant not found");
    return found;
  }

  customer(idValue: string): Customer {
    const found = this.store.data.customers.find((c) => c.id === idValue);
    if (!found) throw new HttpError(404, "Customer not found");
    return found;
  }

  provider(idValue: string): Provider {
    const found = this.store.data.providers.find((p) => p.id === idValue);
    if (!found) throw new HttpError(404, "Provider not found");
    return found;
  }

  paymentRequest(idValue: string): PaymentRequest {
    const found = this.store.data.paymentRequests.find((p) => p.id === idValue);
    if (!found) throw new HttpError(404, "Payment request not found");
    this.expireIfPastDue(found);
    return found;
  }

  transaction(idValue: string): TransactionRecord {
    const found = this.store.data.transactions.find((t) => t.id === idValue);
    if (!found) throw new HttpError(404, "Transaction not found");
    return found;
  }

  createPaymentRequest(input: {
    merchantId: string;
    amountEtb: number;
    description: string;
    merchantReference?: string;
    destinationProviderId?: string;
    publicAppUrlOverride?: string;
  }): PaymentRequest {
    return this.requestService.create(input);
  }

  checkCompatibility(sourceProviderId: string, destinationProviderId: string) {
    const source = this.provider(sourceProviderId);
    const dest = this.provider(destinationProviderId);

    const routeMap: Record<string, string[]> = {
      prv_bank_a: ["prv_bank_a", "prv_wallet_b"],
      prv_wallet_b: ["prv_wallet_b", "prv_bank_a"],
      prv_test: ["prv_test"],
    };

    const allowedDests = routeMap[source.id] ?? [source.id];
    const compatible = allowedDests.includes(dest.id);

    const supportedSourceProviders = this.store.data.providers.filter((p) =>
      (routeMap[p.id] ?? [p.id]).includes(dest.id),
    );
    const supportedSourceIds = supportedSourceProviders.map((p) => p.id);
    const supportedSourceNames = supportedSourceProviders.map((p) => p.shortName);

    if (!compatible) {
      return {
        compatible: false,
        code: "UNSUPPORTED_ROUTE" as const,
        reason: `${source.shortName} cannot settle directly to ${dest.shortName}. Supported sources for ${dest.shortName}: ${supportedSourceNames.join(", ")}.`,
        supportedSourceIds,
        supportedSourceNames,
      };
    }

    return {
      compatible: true,
      code: source.id === dest.id ? ("SAME_PROVIDER" as const) : ("INTEROPERABLE_SANDBOX" as const),
      reason:
        source.id === dest.id
          ? `Direct ${source.shortName} transfer supported.`
          : `Compatible simulated bridge from ${source.shortName} to ${dest.shortName}.`,
      supportedSourceIds,
      supportedSourceNames,
    };
  }

  resolve(requestId: string, customerId: string): PaymentRequest {
    const request = this.paymentRequest(requestId);
    this.customer(customerId);
    if (
      request.customerId &&
      request.customerId !== customerId &&
      (isTerminal(request.status) || request.status === "AUTHORIZED" || request.status === "PROCESSING")
    ) {
      throw new HttpError(403, "Forbidden: this payment request belongs to another customer.");
    }
    this.ensureNotExpired(request);
    if (request.status === "CREATED") {
      assertTransition(request.status, "RESOLVED");
      request.status = "RESOLVED";
      request.customerId = customerId;
      request.updatedAt = new Date().toISOString();
      this.notifications.emit(
        "payment_request.resolved",
        request.id,
        `Resolved Payment Pointer ${request.incomingPayment?.walletAddress ?? ""} for ${request.amountEtb.toFixed(2)} ETB.`,
      );
      this.store.persist();
    } else if (!request.customerId) {
      request.customerId = customerId;
      request.updatedAt = new Date().toISOString();
      this.store.persist();
    }
    return request;
  }

  quote(requestId: string, sourceProviderId: string, customerId: string): QuoteResource {
    const request = this.paymentRequest(requestId);
    this.customer(customerId);
    const sourceProvider = this.provider(sourceProviderId);
    const merchant = this.merchant(request.merchantId);
    const destId = request.destinationProviderId ?? merchant.destinationProviderId;
    const destinationProvider = this.provider(destId);
    this.ensureNotExpired(request);
    const compat = this.checkCompatibility(sourceProvider.id, destinationProvider.id);
    if (!compat.compatible) {
      this.notifications.emit(
        "payment_request.route_rejected",
        request.id,
        `Rejected unsupported route ${sourceProvider.shortName} -> ${destinationProvider.shortName}.`,
      );
      this.store.persist();
      throw new HttpError(422, compat.reason, "UNSUPPORTED_ROUTE");
    }
    return this.quoteService.createQuote(request, sourceProvider, destinationProvider, customerId);
  }

  cancel(requestId: string, customerId?: string): PaymentRequest {
    const request = this.paymentRequest(requestId);
    if (isProcessed(request.status) || request.status === "SUCCEEDED") {
      throw new HttpError(409, "A processed payment cannot be cancelled");
    }
    if (request.status === "CANCELLED") return request;
    assertTransition(request.status, "CANCELLED");
    if (customerId && !request.customerId) {
      this.customer(customerId);
      request.customerId = customerId;
    }
    request.status = "CANCELLED";
    request.updatedAt = new Date().toISOString();
    this.transactionService.record(request, "CANCELLED");
    this.notifications.emit(
      "payment_request.cancelled",
      request.id,
      "Customer cancelled the payment request prior to processing.",
    );
    this.store.persist();
    return request;
  }

  authorizeOnly(input: {
    requestId: string;
    customerId: string;
    approved: boolean;
    demoOutcome?: DemoOutcome;
  }): PaymentRequest {
    const request = this.paymentRequest(input.requestId);
    const customer = this.customer(input.customerId);
    this.ensureNotExpired(request);

    if (!input.approved) {
      return this.cancel(request.id, customer.id);
    }

    const outcome = input.demoOutcome ?? this.store.data.demoConfig.defaultOutcome;
    return this.authorizationService.authorize(request, customer, outcome);
  }

  async processAuthorized(requestId: string): Promise<PaymentRequest> {
    const request = this.paymentRequest(requestId);
    this.ensureNotExpired(request);
    if (!request.customerId || !request.sourceProviderId) {
      throw new HttpError(409, "Payment request is missing customer or source provider");
    }
    const customer = this.customer(request.customerId);
    const merchant = this.merchant(request.merchantId);
    const sourceProvider = this.provider(request.sourceProviderId);
    const destinationProvider = this.provider(
      request.destinationProviderId ?? merchant.destinationProviderId,
    );
    return this.processingService.process(
      request,
      customer,
      merchant,
      sourceProvider,
      destinationProvider,
    );
  }

  async authorizeAndProcess(input: {
    requestId: string;
    customerId: string;
    approved: boolean;
    demoOutcome?: DemoOutcome;
  }): Promise<PaymentRequest> {
    const authorized = this.authorizeOnly(input);
    if (!input.approved || authorized.status === "CANCELLED") {
      return authorized;
    }
    return this.processAuthorized(authorized.id);
  }

  merchantTransactions(
    merchantId: string,
    filters: TransactionFilters = {},
  ): HydratedTransactionRecord[] {
    this.merchant(merchantId);
    const records = this.store.data.transactions.filter((t) => t.merchantId === merchantId);
    return this.transactionService.filter(records, filters);
  }

  merchantSummary(merchantId: string) {
    this.merchant(merchantId);
    const txs = this.merchantTransactions(merchantId);
    const reqs = this.merchantRequests(merchantId);
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);

    const paid = txs.filter((t) => t.status === "SUCCEEDED");
    const todayPaid = paid.filter((t) => t.createdAt.slice(0, 10) === todayKey);
    const monthPaid = paid.filter((t) => t.createdAt.slice(0, 7) === monthKey);

    const byProvider = new Map<
      string,
      { providerId: string; providerName: string; count: number; volumeEtb: number; feesEtb: number }
    >();
    for (const tx of paid) {
      const cur = byProvider.get(tx.sourceProviderId) ?? {
        providerId: tx.sourceProviderId,
        providerName: tx.sourceProviderName,
        count: 0,
        volumeEtb: 0,
        feesEtb: 0,
      };
      cur.count += 1;
      cur.volumeEtb = roundEtb(cur.volumeEtb + tx.receiveAmountEtb);
      cur.feesEtb = roundEtb(cur.feesEtb + tx.feeEtb);
      byProvider.set(tx.sourceProviderId, cur);
    }

    return {
      merchantId,
      pendingRequestsCount: reqs.filter((r) => !isTerminal(r.status)).length,
      totalTransactions: txs.length,
      succeededCount: paid.length,
      failedCount: txs.filter((t) => t.status === "FAILED").length,
      cancelledCount: txs.filter((t) => t.status === "CANCELLED").length,
      reconciledCount: paid.filter((t) => t.reconciled).length,
      daily: {
        date: todayKey,
        count: todayPaid.length,
        volumeEtb: roundEtb(todayPaid.reduce((s, t) => s + t.receiveAmountEtb, 0)),
      },
      monthly: {
        month: monthKey,
        count: monthPaid.length,
        volumeEtb: roundEtb(monthPaid.reduce((s, t) => s + t.receiveAmountEtb, 0)),
      },
      byProvider: Array.from(byProvider.values()),
    };
  }

  reconcileTransaction(transactionId: string, reconciled?: boolean): HydratedTransactionRecord {
    const updated = this.transactionService.reconcile(transactionId, reconciled);
    this.notifications.emit(
      "transaction.reconciled",
      updated.paymentRequestId,
      `Transaction ${updated.id} marked ${updated.reconciled ? "reconciled" : "unreconciled"}.`,
    );
    this.store.persist();
    return updated;
  }

  customerTransactions(customerId: string): HydratedTransactionRecord[] {
    this.customer(customerId);
    const records = this.store.data.transactions.filter((t) => t.customerId === customerId);
    return records.map((t) => this.transactionService.hydrate(t));
  }

  merchantRequests(merchantId: string): PaymentRequest[] {
    this.merchant(merchantId);
    const list = this.store.data.paymentRequests.filter((p) => p.merchantId === merchantId);
    for (const r of list) {
      this.expireIfPastDue(r);
    }
    return list;
  }

  events(): SimulatedEvent[] {
    return this.notifications.list();
  }

  setDemoConfig(patch: {
    defaultOutcome?: DemoOutcome;
    feeEtb?: number;
    processDelayMs?: number;
  }): StoreData["demoConfig"] {
    if (patch.defaultOutcome) this.store.data.demoConfig.defaultOutcome = patch.defaultOutcome;
    if (typeof patch.feeEtb === "number") {
      if (!(patch.feeEtb >= 0)) throw new HttpError(400, "Fee must be zero or greater");
      this.store.data.demoConfig.feeEtb = roundEtb(patch.feeEtb);
    }
    if (typeof patch.processDelayMs === "number") {
      if (patch.processDelayMs < 0 || patch.processDelayMs > 5000) {
        throw new HttpError(400, "Delay must be between 0 and 5000 ms");
      }
      this.store.data.demoConfig.processDelayMs = Math.round(patch.processDelayMs);
    }
    this.store.persist();
    return this.store.data.demoConfig;
  }

  reset(): StoreData {
    return this.store.reset();
  }

  hydrate(request: PaymentRequest, publicAppUrlOverride?: string) {
    const merchant = this.merchant(request.merchantId);
    const destination = this.provider(
      request.destinationProviderId ?? merchant.destinationProviderId,
    );
    const source = request.sourceProviderId ? this.provider(request.sourceProviderId) : null;
    const customer = request.customerId ? this.customer(request.customerId) : null;
    const paymentLink = publicAppUrlOverride
      ? `${publicAppUrlOverride.replace(/\/$/, "")}/pay/${request.id}`
      : request.paymentLink;
    return {
      ...request,
      paymentLink,
      merchant,
      destinationProvider: destination,
      sourceProvider: source,
      customer,
      protocolSteps: buildProtocolTrace(request, merchant, destination, source, customer),
      disclaimer: PROTOTYPE_DISCLAIMER,
    };
  }

  private expireIfPastDue(request: PaymentRequest): boolean {
    const expires = request.incomingPayment?.expiresAt;
    if (!expires) return false;
    if (
      new Date(expires).getTime() < Date.now() &&
      !isTerminal(request.status) &&
      request.status !== "AUTHORIZED" &&
      request.status !== "PROCESSING"
    ) {
      assertTransition(request.status, "EXPIRED");
      request.status = "EXPIRED";
      request.failReason = "This payment request expired before payment authorization.";
      request.updatedAt = new Date().toISOString();
      this.notifications.emit(
        "payment_request.expired",
        request.id,
        `Payment request ${request.id} expired past its deadline.`,
      );
      this.store.persist();
      return true;
    }
    return false;
  }

  private ensureNotExpired(request: PaymentRequest): void {
    if (this.expireIfPastDue(request) || request.status === "EXPIRED") {
      throw new HttpError(410, "This payment request has expired");
    }
  }
}

function buildProtocolTrace(
  request: PaymentRequest,
  merchant: Merchant,
  destination: Provider,
  source: Provider | null,
  customer: Customer | null,
): ProtocolTraceStep[] {
  const isCancelled = request.status === "CANCELLED";
  const isFailed = request.status === "FAILED";
  const hasQuote = Boolean(request.quote);
  const hasAuth = Boolean(request.outgoingPayment || request.authorizedAt);
  const isSettled = request.status === "SUCCEEDED";
  const isProcessing = request.status === "PROCESSING" || request.status === "AUTHORIZED";

  return [
    {
      stepNumber: 1,
      actorFlow: `Client App -> Wallet Address Server -> Recipient AS & RS (${destination.shortName})`,
      title: "1. Non-Interactive Grant & Incoming Payment",
      grantType: "non_interactive",
      endpoint: "POST /grant -> POST /incoming-payments",
      status: request.incomingPayment ? "completed" : "active",
      payloadPreview: {
        walletAddress: merchant.paymentPointer,
        incomingPaymentId: request.incomingPayment?.id ?? null,
        incomingAmount: request.incomingPayment?.incomingAmount ?? etbToAmount(request.amountEtb),
      },
      simulated: true,
    },
    {
      stepNumber: 2,
      actorFlow: `Client App -> Sender AS & RS (${source?.shortName ?? "Select Source"})`,
      title: "2. Non-Interactive Grant & Quote Lock",
      grantType: "non_interactive",
      endpoint: "POST /grant -> POST /quotes",
      status: hasQuote ? "completed" : isCancelled ? "cancelled" : "active",
      payloadPreview: hasQuote
        ? {
            quoteId: request.quote?.id,
            receiveAmount: request.quote?.receiveAmount,
            feeAmount: request.quote?.feeAmount,
            debitAmount: request.quote?.debitAmount,
          }
        : {
            receiver: request.incomingPayment?.id ?? request.id,
            note: "Awaiting source provider selection for quote generation",
          },
      simulated: true,
    },
    {
      stepNumber: 3,
      actorFlow: `Client App -> Sender AS -> Identity Provider (IdP) -> ${customer?.name ?? "Customer"}`,
      title: "3. Interactive GNAP Grant, IdP Consent & Continuation",
      grantType: "interactive_gnap",
      endpoint: "POST /grant (interactive) -> IdP Redirect -> POST /continue/{id}",
      status: isCancelled
        ? "cancelled"
        : hasAuth
          ? "completed"
          : hasQuote
            ? "active"
            : "pending",
      payloadPreview: {
        payerWalletAddress: customer?.paymentPointer ?? "unassigned",
        consentMode: "Explicit Safe-Pay Authorization (zero bank PIN/OTP collected)",
        continuationState: hasAuth
          ? `authorized (${request.authorizedAt})`
          : isCancelled
            ? "cancelled_by_customer"
            : "awaiting_customer_consent",
      },
      simulated: true,
    },
    {
      stepNumber: 4,
      actorFlow: `Sender RS -> ${source?.adapterName ?? "ProviderAdapter"} -> Simulated Settlement & Webhooks`,
      title: "4. Outgoing Payment & Completion Webhooks",
      grantType: "settlement_webhook",
      endpoint: "POST /outgoing-payments -> Webhooks (completed)",
      status: isSettled
        ? "completed"
        : isFailed
          ? "failed"
          : isCancelled
            ? "cancelled"
            : isProcessing
              ? "active"
              : "pending",
      payloadPreview: {
        outgoingPaymentId: request.outgoingPayment?.id ?? null,
        settlementReference: request.settlementReference ?? null,
        webhooksEmitted: isSettled
          ? ["outgoing_payment.created", "outgoing_payment.completed", "incoming_payment.completed"]
          : isFailed
            ? ["outgoing_payment.created", "outgoing_payment.failed"]
            : hasAuth
              ? ["outgoing_payment.created"]
              : [],
      },
      simulated: true,
    },
  ];
}

function roundEtb(n: number): number {
  return Math.round(n * 100) / 100;
}

export { HttpError };
