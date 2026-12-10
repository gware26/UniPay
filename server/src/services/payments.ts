import type {
  Customer,
  DemoOutcome,
  HydratedTransactionRecord,
  Merchant,
  PaymentRequest,
  Provider,
  QuoteResource,
  SimulatedEvent,
  StoreData,
  TransactionRecord,
} from "../types.js";
import { etbToAmount, id } from "../ids.js";
import { assertTransition, isProcessed, isTerminal } from "../stateMachine.js";
import type { JsonStore } from "../store.js";
import type { PaymentProvider } from "../providers/PaymentProvider.js";
import { SimulatedProviderAdapter } from "../providers/SimulatedProviderAdapter.js";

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
    if (this.store.data.events.length > 50) {
      this.store.data.events.length = 50;
    }
    return evt;
  }

  list(): SimulatedEvent[] {
    return this.store.data.events;
  }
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
    const feeEtb = request.quote ? Number(request.quote.feeAmount.value) / 100 : 0;
    const debitAmountEtb = request.quote ? Number(request.quote.debitAmount.value) / 100 : request.amountEtb;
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
      createdAt: new Date().toISOString(),
    });
  }

  hydrate(tx: TransactionRecord): HydratedTransactionRecord {
    const merchant = this.store.data.merchants.find((m) => m.id === tx.merchantId);
    const req = this.store.data.paymentRequests.find((r) => r.id === tx.paymentRequestId);
    const src = this.store.data.providers.find((p) => p.id === tx.sourceProviderId);
    const dst = this.store.data.providers.find((p) => p.id === tx.destinationProviderId);
    return {
      ...tx,
      merchantName: merchant?.name ?? tx.merchantId,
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
    private providerAdapter: PaymentProvider,
    private notifications: NotificationService,
    private publicAppUrl: string,
  ) {}

  create(input: {
    merchantId: string;
    amountEtb: number;
    description: string;
    merchantReference?: string;
    publicAppUrlOverride?: string;
  }): PaymentRequest {
    const merchant = this.store.data.merchants.find((m) => m.id === input.merchantId);
    if (!merchant) throw new HttpError(404, "Merchant not found");
    if (!(input.amountEtb > 0) || !Number.isFinite(input.amountEtb)) {
      throw new HttpError(400, "Amount must be greater than zero");
    }
    const description = input.description.trim();
    if (!description) throw new HttpError(400, "Description cannot be empty");

    const requestId = id("pr");
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 60 * 1000);
    const incomingId = id("ip");
    const request: PaymentRequest = {
      id: requestId,
      merchantId: merchant.id,
      amountEtb: roundEtb(input.amountEtb),
      currency: "ETB",
      description,
      merchantReference: input.merchantReference?.trim() || id("ref").slice(4, 12).toUpperCase(),
      status: "CREATED",
      incomingPayment: this.providerAdapter.createIncomingPayment(
        merchant,
        etbToAmount(input.amountEtb),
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
    private providerAdapter: PaymentProvider,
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

    const quote = this.providerAdapter.createQuote(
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
      `Quoted ${sourceProvider.shortName} -> ${destinationProvider.shortName}: ${request.amountEtb.toFixed(2)} ETB + ${this.store.data.demoConfig.feeEtb.toFixed(2)} ETB demo fee.`,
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
      throw new HttpError(409, "This payment request has already been completed", "DUPLICATE");
    }
    if (request.status === "FAILED") {
      throw new HttpError(409, "This payment request already failed and cannot be retried in this demo");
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
    private providerAdapter: PaymentProvider,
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

    assertTransition("AUTHORIZED", "PROCESSING");
    request.status = "PROCESSING";
    request.outgoingPayment.state = "PROCESSING";
    request.updatedAt = new Date().toISOString();
    this.notifications.emit(
      "outgoing_payment.processing",
      request.id,
      `Submitting simulated transfer to ${this.providerAdapter.adapterName}.`,
    );
    this.store.persist();

    this.locks.add(request.id);
    try {
      const outcome = await this.providerAdapter.executePayment({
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

      const latest = this.store.data.paymentRequests.find((p) => p.id === request.id);
      if (!latest || latest.status !== "PROCESSING") return request;

      latest.settlementReference = outcome.settlementReference;
      latest.providerTrace = outcome.providerTrace;
      latest.processedAt = new Date().toISOString();
      latest.updatedAt = latest.processedAt;

      if (!outcome.succeeded) {
        assertTransition("PROCESSING", "FAILED");
        latest.status = "FAILED";
        latest.failReason = outcome.failureReason ?? "Simulated provider declined the demo payment.";
        if (latest.outgoingPayment) latest.outgoingPayment.state = "FAILED";
        this.transactions.record(latest, "FAILED");
        this.notifications.emit(
          "outgoing_payment.failed",
          latest.id,
          latest.failReason,
        );
      } else {
        assertTransition("PROCESSING", "SUCCEEDED");
        latest.status = "SUCCEEDED";
        latest.failReason = null;
        if (latest.outgoingPayment) latest.outgoingPayment.state = "SUCCEEDED";
        this.transactions.record(latest, "SUCCEEDED");
        this.notifications.emit(
          "outgoing_payment.completed",
          latest.id,
          `Simulated payment succeeded (${outcome.settlementReference}). Merchant marked Paid.`,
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
  readonly notifications: NotificationService;
  readonly transactionService: TransactionService;
  readonly requestService: PaymentRequestService;
  readonly quoteService: QuoteService;
  readonly authorizationService: AuthorizationService;
  readonly processingService: PaymentProcessingService;

  constructor(
    private store: JsonStore,
    private publicAppUrl: string,
    private providerAdapter: PaymentProvider = new SimulatedProviderAdapter(),
  ) {
    this.notifications = new NotificationService(store);
    this.transactionService = new TransactionService(store);
    this.requestService = new PaymentRequestService(
      store,
      providerAdapter,
      this.notifications,
      publicAppUrl,
    );
    this.quoteService = new QuoteService(store, providerAdapter, this.notifications);
    this.authorizationService = new AuthorizationService(store, this.notifications);
    this.processingService = new PaymentProcessingService(
      store,
      providerAdapter,
      this.transactionService,
      this.notifications,
    );
  }

  get snapshot(): StoreData {
    return this.store.data;
  }

  get adapterInfo() {
    return {
      adapterName: this.providerAdapter.adapterName,
      isSimulated: this.providerAdapter.isSimulated,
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
      paymentPointer: `$unipay.demo/${slug || "student"}-${id("u").slice(2, 6)}`,
      defaultProviderId: input.defaultProviderId,
    };
    this.store.data.customers.push(customer);
    this.store.persist();
    return customer;
  }

  createMerchant(input: {
    name: string;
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
      location,
      paymentPointer: input.paymentPointer?.trim() || `$unipay.demo/${slug || "merchant"}`,
      destinationProviderId: input.destinationProviderId,
    };
    this.store.data.merchants.push(merchant);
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
    return found;
  }

  createPaymentRequest(input: {
    merchantId: string;
    amountEtb: number;
    description: string;
    merchantReference?: string;
    publicAppUrlOverride?: string;
  }): PaymentRequest {
    return this.requestService.create(input);
  }

  resolve(requestId: string, customerId: string): PaymentRequest {
    const request = this.paymentRequest(requestId);
    this.customer(customerId);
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
    const destinationProvider = this.provider(merchant.destinationProviderId);
    this.ensureNotExpired(request);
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
      "Customer cancelled the demo payment request prior to processing.",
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
    const destinationProvider = this.provider(merchant.destinationProviderId);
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

  merchantTransactions(merchantId: string): HydratedTransactionRecord[] {
    this.merchant(merchantId);
    return this.store.data.transactions
      .filter((t) => t.merchantId === merchantId)
      .map((t) => this.transactionService.hydrate(t));
  }

  customerTransactions(customerId: string): HydratedTransactionRecord[] {
    this.customer(customerId);
    return this.store.data.transactions
      .filter((t) => t.customerId === customerId)
      .map((t) => this.transactionService.hydrate(t));
  }

  merchantRequests(merchantId: string): PaymentRequest[] {
    this.merchant(merchantId);
    return this.store.data.paymentRequests.filter((p) => p.merchantId === merchantId);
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
    const destination = this.provider(merchant.destinationProviderId);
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
      disclaimer:
        "UniPay Hackathon Demo: Transactions are simulated. No real money is transferred. CBE and Telebirr are illustrative provider examples, not live integrations.",
    };
  }

  private ensureNotExpired(request: PaymentRequest): void {
    const expires = request.incomingPayment?.expiresAt;
    if (!expires) return;
    if (new Date(expires).getTime() < Date.now() && !isTerminal(request.status)) {
      throw new HttpError(410, "This payment request has expired");
    }
  }
}

function roundEtb(n: number): number {
  return Math.round(n * 100) / 100;
}

export { HttpError };
