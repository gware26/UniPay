import "dotenv/config";
import cors from "cors";
import express from "express";
import { z } from "zod";
import { JsonStore } from "./store.js";
import { AuthService } from "./services/auth.js";
import { HttpError, PaymentServices, PROTOTYPE_DISCLAIMER } from "./services/payments.js";
import { OpenPaymentsTestnetService } from "./services/openPaymentsTestnet.js";
import { getVoiceCapabilities, interpretVoiceCommand } from "./services/voice.js";
import { isAddisAiConfigured, synthesizeWithAddisAi, transcribeWithAddisAi } from "./services/addisAi.js";
import { SEEDED_IDS } from "./seed.js";
import { id } from "./ids.js";

const PORT = Number(process.env.PORT ?? 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
const PUBLIC_APP_URL =
  process.env.PUBLIC_APP_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:5173");
const DEMO_FEE_ETB = Number(process.env.DEMO_FEE_ETB ?? 2);
const DEMO_PROCESS_DELAY_MS = Number(process.env.DEMO_PROCESS_DELAY_MS ?? 1400);

const store = new JsonStore(DEMO_FEE_ETB, DEMO_PROCESS_DELAY_MS, PUBLIC_APP_URL);
const payments = new PaymentServices(store, PUBLIC_APP_URL);
const auth = new AuthService(store, payments);
const opTestnet = new OpenPaymentsTestnetService(payments.notifications);

function bearerToken(req: express.Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return undefined;
  return header.slice(7).trim();
}

function requireAuth(req: express.Request) {
  const token = bearerToken(req);
  if (!token) {
    throw new HttpError(401, "Authentication required. Please sign in.");
  }
  const user = auth.fromToken(token);
  if (!user) throw new HttpError(401, "Session expired or invalid. Please sign in again.");
  return user;
}

function requireRole(req: express.Request, role: "customer" | "merchant") {
  const user = requireAuth(req);
  if (user.role !== role) {
    throw new HttpError(403, `Forbidden: ${role} account required for this action.`);
  }
  return user;
}

function optionalAuth(req: express.Request) {
  const token = bearerToken(req);
  if (!token) return null;
  const user = auth.fromToken(token);
  if (!user) throw new HttpError(401, "Session expired or invalid. Please sign in again.");
  return user;
}

function requestBaseUrl(req: express.Request): string {
  if (process.env.PUBLIC_APP_URL && !process.env.VERCEL) {
    return process.env.PUBLIC_APP_URL;
  }
  const proto =
    (req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0]?.trim() ||
    req.protocol ||
    "https";
  const host =
    (req.headers["x-forwarded-host"] as string | undefined)?.split(",")[0]?.trim() ||
    req.get("host");
  if (host && process.env.VERCEL) {
    return `${proto}://${host}`;
  }
  return PUBLIC_APP_URL;
}

const app = express();
app.set("etag", false);
app.set("trust proxy", 1);

const authBuckets = new Map<string, number[]>();

function authRateLimit(bucket: string, maxRequests: number, windowMs: number): express.RequestHandler {
  return (req, _res, next) => {
    const now = Date.now();
    const key = `${bucket}:${req.ip || "local"}`;
    const recent = (authBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      next(new HttpError(429, "Too many authentication attempts. Please wait a few minutes and try again."));
      return;
    }
    recent.push(now);
    authBuckets.set(key, recent);
    next();
  };
}
app.use(
  cors({
    origin: process.env.VERCEL ? true : CLIENT_ORIGIN,
  }),
);
const standardJsonParser = express.json({ limit: "64kb" });
app.use((req, res, next) => {
  if (req.path === "/api/voice/stt") {
    next();
    return;
  }
  standardJsonParser(req, res, next);
});
async function commitJson(res: express.Response, data: unknown, status = 200) {
  await store.flush();
  res.status(status).json(data);
}

app.use("/api", async (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  if (req.path !== "/health" && req.path !== "/demo/reset") {
    try {
      await store.sync();
    } catch (err) {
      next(err);
      return;
    }
  }
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "unipay-ethiopia",
    mode: "simulated",
    adapter: payments.adapterInfo,
    time: new Date().toISOString(),
  });
});

app.get("/api/demo", (_req, res) => {
  const merchant = payments.merchant(SEEDED_IDS.cafeteria);
  const customer = payments.customer(SEEDED_IDS.customer);
  const sampleRequest =
    store.data.paymentRequests.find((r) => r.id === SEEDED_IDS.sampleRequest) ??
    store.data.paymentRequests[0] ??
    null;
  res.json({
    merchant,
    merchants: payments.merchants(),
    customer,
    customers: payments.customers(),
    providers: payments.providers(),
    demoConfig: store.data.demoConfig,
    adapter: payments.adapterInfo,
    sampleRequestId: sampleRequest?.id ?? null,
    disclaimer: PROTOTYPE_DISCLAIMER,
  });
});

app.post("/api/auth/login", authRateLimit("login", 30, 5 * 60_000), async (req, res, next) => {
  try {
    const emailBody = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
        rememberMe: z.boolean().optional(),
      })
      .safeParse(req.body);

    if (emailBody.success) {
      await commitJson(res, auth.loginWithEmail(emailBody.data));
      return;
    }

    const legacyBody = z
      .object({
        role: z.enum(["customer", "merchant"]),
        id: z.string().min(1),
      })
      .safeParse(req.body);

    if (legacyBody.success) {
      await commitJson(res, auth.loginSeededLegacy(legacyBody.data.role, legacyBody.data.id));
      return;
    }

    throw new HttpError(400, "Please provide a valid email address and password.");
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/register", authRateLimit("register", 20, 5 * 60_000), async (req, res, next) => {
  try {
    const body = z
      .object({
        fullName: z.string().trim().min(2, "Full name is required (at least 2 characters)").max(80),
        email: z.string().trim().email("Enter a valid email address"),
        phone: z.string().trim().max(24).optional(),
        password: z.string().min(6, "Password must be at least 6 characters").max(128),
        accountType: z.enum(["customer", "merchant"]),
        businessName: z.string().trim().max(80).optional(),
        businessCategory: z.string().trim().max(60).optional(),
        businessLocation: z.string().trim().max(120).optional(),
        settlementProviderId: z.string().optional(),
      })
      .parse(req.body);
    await commitJson(res, auth.register(body), 201);
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/demo", async (req, res, next) => {
  try {
    const body = z.object({ role: z.enum(["customer", "merchant"]) }).parse(req.body);
    await commitJson(res, auth.loginDemo(body.role));
  } catch (err) {
    next(err);
  }
});

app.get("/api/auth/me", (req, res, next) => {
  try {
    const token = bearerToken(req);
    if (!token) throw new HttpError(401, "Authentication required");
    const user = auth.fromToken(token);
    if (!user) throw new HttpError(401, "Invalid or expired session");
    res.json({ ok: true, user });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/logout", async (req, res, next) => {
  try {
    const token = bearerToken(req);
    const user = token ? auth.fromToken(token) : null;
    const actor = user?.profileId ?? "session";
    payments.notifications.emit("auth.session", actor, "User signed out of prototype session.");
    store.persist();
    await commitJson(res, { ok: true });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/forgot-password", authRateLimit("recovery", 10, 5 * 60_000), async (req, res, next) => {
  try {
    const body = z.object({ email: z.string().trim().email("Enter a valid email address") }).parse(req.body);
    await commitJson(res, auth.requestPasswordRecovery(body.email));
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/reset-password", authRateLimit("recovery", 10, 5 * 60_000), async (req, res, next) => {
  try {
    const body = z
      .object({
        email: z.string().trim().email("Enter a valid email address"),
        token: z.string().trim().min(4, "Recovery token is required"),
        newPassword: z.string().min(6, "Password must be at least 6 characters").max(128),
      })
      .parse(req.body);
    await commitJson(res, auth.confirmPasswordReset(body));
  } catch (err) {
    next(err);
  }
});

app.patch("/api/account/profile", async (req, res, next) => {
  try {
    const user = requireAuth(req);
    const body = z
      .object({
        fullName: z.string().trim().min(2).max(80).optional(),
        phone: z.string().trim().max(24).optional(),
        location: z.string().trim().max(120).optional(),
        businessName: z.string().trim().max(80).optional(),
        businessCategory: z.string().trim().max(60).optional(),
        providerId: z.string().optional(),
      })
      .parse(req.body);
    await commitJson(res, auth.updateProfile(user.id, body));
  } catch (err) {
    next(err);
  }
});

app.post("/api/demo/reset", async (_req, res, next) => {
  try {
    const data = payments.reset();
    await commitJson(res, { ok: true, demoConfig: data.demoConfig });
  } catch (err) {
    next(err);
  }
});

app.patch("/api/demo/config", async (req, res, next) => {
  try {
    const body = z
      .object({
        defaultOutcome: z.enum(["success", "failure"]).optional(),
        feeEtb: z.number().min(0).max(500).optional(),
        processDelayMs: z.number().min(0).max(5000).optional(),
      })
      .parse(req.body);
    await commitJson(res, payments.setDemoConfig(body));
  } catch (err) {
    next(err);
  }
});

app.get("/api/events", (_req, res) => {
  res.json(payments.events());
});

app.get("/api/providers", (_req, res) => {
  res.json(payments.providers());
});

app.get("/api/merchants", (_req, res) => {
  res.json(payments.merchants());
});

app.post("/api/merchants", async (req, res, next) => {
  try {
    requireRole(req, "merchant");
    const body = z
      .object({
        name: z.string().trim().min(2).max(80),
        category: z.string().trim().max(60).optional(),
        location: z.string().trim().min(2).max(120),
        paymentPointer: z.string().trim().max(100).optional(),
        destinationProviderId: z.string().min(1),
      })
      .parse(req.body);
    await commitJson(res, payments.createMerchant(body), 201);
  } catch (err) {
    next(err);
  }
});

app.get("/api/merchants/:id", (req, res, next) => {
  try {
    res.json(payments.merchant(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/merchants/:id/summary", (req, res, next) => {
  try {
    const user = requireRole(req, "merchant");
    if (user.profileId !== req.params.id) {
      throw new HttpError(403, "Forbidden: you can only view your own merchant summary.");
    }
    res.json(payments.merchantSummary(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/merchants/:id/transactions", (req, res, next) => {
  try {
    const user = requireRole(req, "merchant");
    if (user.profileId !== req.params.id) {
      throw new HttpError(403, "Forbidden: you can only view your own merchant transactions.");
    }
    const query = z
      .object({
        providerId: z.string().optional(),
        status: z.enum(["SUCCEEDED", "FAILED", "CANCELLED"]).optional(),
        q: z.string().optional(),
        minAmount: z.coerce.number().optional(),
        maxAmount: z.coerce.number().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
      })
      .parse(req.query);
    res.json(payments.merchantTransactions(req.params.id, query));
  } catch (err) {
    next(err);
  }
});

app.get("/api/merchants/:id/payment-requests", async (req, res, next) => {
  try {
    const user = requireRole(req, "merchant");
    if (user.profileId !== req.params.id) {
      throw new HttpError(403, "Forbidden: you can only view your own payment requests.");
    }
    const base = requestBaseUrl(req);
    await commitJson(
      res,
      payments.merchantRequests(req.params.id).map((r) => payments.hydrate(r, base)),
    );
  } catch (err) {
    next(err);
  }
});

app.post("/api/transactions/:id/reconcile", async (req, res, next) => {
  try {
    const user = requireRole(req, "merchant");
    const existing = payments.transaction(req.params.id);
    if (existing.merchantId !== user.profileId) {
      throw new HttpError(403, "Forbidden: you can only reconcile your own merchant transactions.");
    }
    const body = z
      .object({
        reconciled: z.boolean().optional(),
      })
      .optional()
      .parse(req.body);
    await commitJson(res, payments.reconcileTransaction(req.params.id, body?.reconciled));
  } catch (err) {
    next(err);
  }
});

app.get("/api/customers", (_req, res) => {
  res.json(payments.customers());
});

app.post("/api/customers", async (req, res, next) => {
  try {
    requireRole(req, "customer");
    const body = z
      .object({
        name: z.string().trim().min(2).max(80),
        campus: z.string().trim().min(2).max(120),
        defaultProviderId: z.string().min(1),
      })
      .parse(req.body);
    await commitJson(res, payments.createCustomer(body), 201);
  } catch (err) {
    next(err);
  }
});

app.get("/api/customers/:id", (req, res, next) => {
  try {
    res.json(payments.customer(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/customers/:id/transactions", (req, res, next) => {
  try {
    const user = requireRole(req, "customer");
    if (user.profileId !== req.params.id) {
      throw new HttpError(403, "Forbidden: you can only view your own transactions.");
    }
    res.json(payments.customerTransactions(req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/providers/compatibility", (req, res, next) => {
  try {
    const sourceId = typeof req.query.sourceId === "string" ? req.query.sourceId : "";
    const destId = typeof req.query.destId === "string" ? req.query.destId : "";
    if (!sourceId || !destId) {
      throw new HttpError(400, "sourceId and destId query parameters are required");
    }
    res.json(payments.checkCompatibility(sourceId, destId));
  } catch (err) {
    next(err);
  }
});

app.get("/api/voice/capabilities", (_req, res) => {
  res.json(getVoiceCapabilities());
});

app.post("/api/voice/interpret", authRateLimit("voice", 60, 60_000), async (req, res, next) => {
  try {
    const body = z
      .object({
        transcript: z.string().max(300),
        locale: z.enum(["en", "am", "om"]),
        requestId: z.string().optional(),
        selectedProviderId: z.string().nullable().optional(),
        checkoutStep: z.enum(["source", "review", "processing", "result"]).optional(),
      })
      .parse(req.body);

    const providers = payments.providers();
    let context: Parameters<typeof interpretVoiceCommand>[0]["context"] = {
      availableProviders: providers.map((p) => ({ id: p.id, shortName: p.shortName })),
      selectedProviderId: body.selectedProviderId,
      checkoutStep: body.checkoutStep,
    };

    if (body.requestId) {
      const reqObj = payments.paymentRequest(body.requestId);
      const hydrated = payments.hydrate(reqObj);
      const destId = hydrated.destinationProvider.id;
      const compatIds = providers
        .filter((p) => payments.checkCompatibility(p.id, destId).compatible)
        .map((p) => p.id);
      const feeEtb = hydrated.quote
        ? Number(hydrated.quote.feeAmount.value) / 100
        : store.data.demoConfig.feeEtb;
      const totalEtb = hydrated.quote
        ? Number(hydrated.quote.debitAmount.value) / 100
        : hydrated.amountEtb + feeEtb;

      context = {
        ...context,
        requestId: hydrated.id,
        merchantName: hydrated.merchant.name,
        amountEtb: hydrated.amountEtb,
        feeEtb,
        totalEtb,
        status: hydrated.status,
        destinationProviderId: destId,
        destinationProviderName: hydrated.destinationProvider.shortName,
        compatibleProviderIds: compatIds,
      };
    }

    res.json(
      await interpretVoiceCommand({
        transcript: body.transcript,
        locale: body.locale,
        context,
      }),
    );
  } catch (err) {
    next(err);
  }
});

app.post("/api/voice/tts", authRateLimit("voice-tts", 60, 60_000), async (req, res, next) => {
  try {
    const body = z
      .object({
        text: z.string().trim().min(1).max(600),
        locale: z.enum(["en", "am", "om"]),
      })
      .parse(req.body);

    if (body.locale === "en" || !isAddisAiConfigured()) {
      res.json({
        ok: false,
        fallbackToBrowser: true,
        provider: "browser",
      });
      return;
    }

    try {
      const result = await synthesizeWithAddisAi({
        text: body.text,
        locale: body.locale,
      });
      if (!result) {
        res.json({
          ok: false,
          fallbackToBrowser: true,
          provider: "browser",
        });
        return;
      }

      res.json({
        ok: true,
        provider: "addis_ai",
        fallbackToBrowser: false,
        ...result,
      });
    } catch (ttsErr) {
      console.warn("Addis AI TTS fallback:", ttsErr instanceof Error ? ttsErr.message : ttsErr);
      res.json({
        ok: false,
        fallbackToBrowser: true,
        provider: "browser",
      });
    }
  } catch (err) {
    next(err);
  }
});

app.post(
  "/api/voice/stt",
  express.json({ limit: "3mb" }),
  authRateLimit("voice-stt", 40, 60_000),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          audioBase64: z.string().min(16).max(2_800_000),
          mimeType: z.string().trim().min(3).max(80).default("audio/webm"),
          locale: z.enum(["en", "am", "om"]),
        })
        .parse(req.body);

      if (body.locale === "en") {
        throw new HttpError(400, "Server STT is configured for Amharic and Afaan Oromo; use browser speech for English.");
      }
      if (!isAddisAiConfigured()) {
        throw new HttpError(503, "Addis AI speech recognition is not configured on this server.");
      }

      const rawBase64 = body.audioBase64.includes(",")
        ? body.audioBase64.slice(body.audioBase64.indexOf(",") + 1)
        : body.audioBase64;
      const audioBuffer = Buffer.from(rawBase64, "base64");
      if (audioBuffer.length < 32 || audioBuffer.length > 2 * 1024 * 1024) {
        throw new HttpError(400, "Recorded audio clip is empty or exceeds the 2 MB limit.");
      }

      const sttResult = await transcribeWithAddisAi({
        audioBuffer,
        mimeType: body.mimeType,
        locale: body.locale,
      });

      res.json({
        ok: true,
        provider: "addis_ai",
        ...sttResult,
      });
    } catch (err) {
      next(err);
    }
  },
);

app.post("/api/payment-requests", async (req, res, next) => {
  try {
    const user = requireRole(req, "merchant");
    const body = z
      .object({
        merchantId: z.string().min(1),
        amountEtb: z.number().min(0.01, "Amount must be at least 0.01 ETB").max(1000000),
        description: z.string().trim().min(1, "Description cannot be empty").max(120),
        merchantReference: z.string().trim().max(40).optional(),
        destinationProviderId: z.string().min(1).optional(),
      })
      .parse(req.body);
    if (body.merchantId !== user.profileId) {
      throw new HttpError(403, "Forbidden: cannot create payment requests for another merchant.");
    }
    const base = requestBaseUrl(req);
    const created = payments.createPaymentRequest({ ...body, publicAppUrlOverride: base });
    await commitJson(res, payments.hydrate(created, base), 201);
  } catch (err) {
    next(err);
  }
});

app.get("/api/payment-requests/:id", async (req, res, next) => {
  try {
    const found = payments.paymentRequest(req.params.id);
    const caller = optionalAuth(req);
    if (caller?.role === "merchant" && caller.profileId !== found.merchantId && found.id !== SEEDED_IDS.sampleRequest) {
      throw new HttpError(403, "Forbidden: this request belongs to another merchant.");
    }
    if (
      caller?.role === "customer" &&
      found.customerId &&
      found.customerId !== caller.profileId &&
      found.id !== SEEDED_IDS.sampleRequest
    ) {
      throw new HttpError(403, "Forbidden: this payment request belongs to another customer.");
    }
    await commitJson(res, payments.hydrate(found, requestBaseUrl(req)));
  } catch (err) {
    next(err);
  }
});

app.get("/api/receipts/:id", async (req, res, next) => {
  try {
    const found = payments.paymentRequest(req.params.id);
    if (found.id !== SEEDED_IDS.sampleRequest) {
      const user = requireAuth(req);
      const isOwningMerchant = user.role === "merchant" && found.merchantId === user.profileId;
      const isOwningCustomer = user.role === "customer" && found.customerId === user.profileId;
      if (!isOwningMerchant && !isOwningCustomer) {
        throw new HttpError(403, "Forbidden: you do not have access to this receipt.");
      }
    }
    await commitJson(res, payments.hydrate(found, requestBaseUrl(req)));
  } catch (err) {
    next(err);
  }
});

app.post("/api/payment-requests/:id/resolve", async (req, res, next) => {
  try {
    const user = requireRole(req, "customer");
    const body = z.object({ customerId: z.string().min(1) }).parse(req.body);
    if (body.customerId !== user.profileId) {
      throw new HttpError(403, "Forbidden: customerId does not match active session.");
    }
    const resolved = payments.resolve(req.params.id, body.customerId);
    await commitJson(res, payments.hydrate(resolved, requestBaseUrl(req)));
  } catch (err) {
    next(err);
  }
});

app.post("/api/payment-requests/:id/quote", async (req, res, next) => {
  try {
    const user = requireRole(req, "customer");
    const body = z
      .object({
        customerId: z.string().min(1),
        sourceProviderId: z.string().min(1),
      })
      .parse(req.body);
    if (body.customerId !== user.profileId) {
      throw new HttpError(403, "Forbidden: customerId does not match active session.");
    }
    payments.quote(req.params.id, body.sourceProviderId, body.customerId);
    await commitJson(res, payments.hydrate(payments.paymentRequest(req.params.id), requestBaseUrl(req)));
  } catch (err) {
    next(err);
  }
});

app.post("/api/payment-requests/:id/cancel", async (req, res, next) => {
  try {
    const user = requireRole(req, "customer");
    const body = z.object({ customerId: z.string().optional() }).optional().parse(req.body);
    const targetCustomerId = body?.customerId ?? user.profileId;
    if (targetCustomerId !== user.profileId) {
      throw new HttpError(403, "Forbidden: customerId does not match active session.");
    }
    const existing = payments.paymentRequest(req.params.id);
    if (existing.customerId && existing.customerId !== user.profileId) {
      throw new HttpError(403, "Forbidden: cannot cancel another customer's payment request.");
    }
    await commitJson(
      res,
      payments.hydrate(payments.cancel(req.params.id, targetCustomerId), requestBaseUrl(req)),
    );
  } catch (err) {
    next(err);
  }
});

app.post("/api/payments/:id/authorize", async (req, res, next) => {
  try {
    const user = requireRole(req, "customer");
    const body = z
      .object({
        customerId: z.string().min(1),
        approved: z.boolean(),
        demoOutcome: z.enum(["success", "failure"]).optional(),
        autoProcess: z.boolean().optional(),
      })
      .parse(req.body);

    if (body.customerId !== user.profileId) {
      throw new HttpError(403, "Forbidden: customerId does not match active session.");
    }

    const base = requestBaseUrl(req);
    if (body.autoProcess === false) {
      const authorized = payments.authorizeOnly({
        requestId: req.params.id,
        customerId: body.customerId,
        approved: body.approved,
        demoOutcome: body.demoOutcome,
      });
      await commitJson(res, payments.hydrate(authorized, base));
      return;
    }

    const result = await payments.authorizeAndProcess({
      requestId: req.params.id,
      customerId: body.customerId,
      approved: body.approved,
      demoOutcome: body.demoOutcome,
    });
    await commitJson(res, payments.hydrate(result, base));
  } catch (err) {
    next(err);
  }
});

app.post("/api/payments/:id/process", async (req, res, next) => {
  try {
    const user = requireRole(req, "customer");
    const existing = payments.paymentRequest(req.params.id);
    if (existing.customerId && existing.customerId !== user.profileId) {
      throw new HttpError(403, "Forbidden: cannot process another customer's payment.");
    }
    const result = await payments.processAuthorized(req.params.id);
    await commitJson(res, payments.hydrate(result, requestBaseUrl(req)));
  } catch (err) {
    next(err);
  }
});

app.get("/api/payments/:id/status", async (req, res, next) => {
  try {
    const found = payments.paymentRequest(req.params.id);
    const caller = optionalAuth(req);
    if (caller?.role === "merchant" && caller.profileId !== found.merchantId) {
      throw new HttpError(403, "Forbidden: this request belongs to another merchant.");
    }
    if (caller?.role === "customer" && found.customerId && found.customerId !== caller.profileId) {
      throw new HttpError(403, "Forbidden: this request belongs to another customer.");
    }
    await commitJson(res, payments.hydrate(found, requestBaseUrl(req)));
  } catch (err) {
    next(err);
  }
});

// Live Interledger Open Payments Testnet endpoints (wallet.interledger-test.dev)
app.get("/api/open-payments/status", (_req, res) => {
  res.json(opTestnet.status());
});

app.post("/api/open-payments/inspect-wallet", async (req, res, next) => {
  try {
    const body = z.object({ walletAddress: z.string().min(1) }).parse(req.body);
    const result = await opTestnet.inspectWallet(body.walletAddress);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.post("/api/open-payments/start", async (req, res, next) => {
  try {
    const body = z
      .object({
        senderWalletAddress: z.string().min(1),
        receiverWalletAddress: z.string().min(1),
        amount: z.coerce.number().positive(),
        description: z.string().min(1),
        returnUrl: z.string().url(),
      })
      .parse(req.body);
    const result = await opTestnet.startTestnetPayment(body);
    await commitJson(res, result);
  } catch (err) {
    next(err);
  }
});

app.post("/api/open-payments/complete", async (req, res, next) => {
  try {
    const body = z
      .object({
        sessionToken: z.string().min(1),
        interactRef: z.string().min(1),
      })
      .parse(req.body);
    const result = await opTestnet.completeTestnetPayment(body);
    await commitJson(res, result);
  } catch (err) {
    next(err);
  }
});

app.use(async (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  await store.flush().catch(() => undefined);
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: "Invalid request", details: err.issues[0]?.message });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  const message = err instanceof Error ? err.message : "Unexpected error";
  const status = (err as { status?: number }).status ?? 500;
  res.status(status).json({
    error: status >= 500 ? "Server error" : message,
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`UniPay demo API listening on http://localhost:${PORT}`);
  });
}

export default app;
