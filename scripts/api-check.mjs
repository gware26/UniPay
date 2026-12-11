const base = process.env.API_BASE || "http://localhost:4000";

async function call(path, init = {}, token = null) {
  const headers = { "Content-Type": "application/json", ...(init.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, {
    ...init,
    headers,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || res.statusText);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

async function expectStatus(path, init, token, expectedStatus, label) {
  try {
    await call(path, init, token);
    throw new Error(`Expected HTTP ${expectedStatus} (${label}), got 2xx`);
  } catch (err) {
    if (err.status !== expectedStatus) {
      throw new Error(`Expected HTTP ${expectedStatus} (${label}), got ${err.status}: ${err.message}`);
    }
  }
}

async function main() {
  await call("/api/demo/reset", { method: "POST" });
  const health = await call("/api/health");
  if (!health.ok || health.mode !== "simulated") throw new Error("health failed");

  const demo = await call("/api/demo");
  if (!demo.sampleRequestId) throw new Error("expected seeded sampleRequestId");
  if (demo.providers.length < 2) throw new Error("expected Demo Bank A and Demo Wallet B");

  // 1. Unauthenticated endpoints reject with 401
  await expectStatus(
    "/api/payment-requests",
    { method: "POST", body: JSON.stringify({ merchantId: demo.merchant.id, amountEtb: 100, description: "Test" }) },
    null,
    401,
    "unauthenticated create payment request",
  );
  await expectStatus(`/api/merchants/${demo.merchant.id}/transactions`, {}, null, 401, "unauthenticated merchant txs");

  // 2. Demo logins + Invalid password test
  const merchantAuth = await call("/api/auth/demo", {
    method: "POST",
    body: JSON.stringify({ role: "merchant" }),
  });
  const customerAuth = await call("/api/auth/demo", {
    method: "POST",
    body: JSON.stringify({ role: "customer" }),
  });
  const uniqueSuffix = Date.now();
  const hannaAuth = await call("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Hanna Tadesse",
      email: `hanna.${uniqueSuffix}@unipay.test`,
      password: "Password123!",
      accountType: "customer",
      settlementProviderId: "prv_wallet_b",
    }),
  });
  if (!merchantAuth.token || !customerAuth.token || !hannaAuth.token) {
    throw new Error("expected JWT-like session tokens for demo accounts");
  }

  await expectStatus(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify({ email: "customer@unipay.demo", password: "WrongPassword" }) },
    null,
    401,
    "invalid password login",
  );

  // 3. Cross-role & Cross-user IDOR protection checks (403)
  await expectStatus(
    "/api/payment-requests",
    { method: "POST", body: JSON.stringify({ merchantId: demo.merchant.id, amountEtb: 100, description: "Unauthorized" }) },
    customerAuth.token,
    403,
    "customer creating merchant request",
  );
  await expectStatus(
    `/api/merchants/mch_ju_bookstore/transactions`,
    {},
    merchantAuth.token,
    403,
    "cross-merchant IDOR read",
  );
  await expectStatus(
    `/api/customers/cst_hanna/transactions`,
    {},
    customerAuth.token,
    403,
    "cross-customer IDOR read",
  );

  // 4. Register new merchant -> starts PENDING_REVIEW (never auto-verified)
  const newMerchant = await call("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Dawit Mekonnen",
      email: `dawit.${uniqueSuffix}@unipay.test`,
      phone: "+251911223344",
      password: "Password123!",
      accountType: "merchant",
      businessName: "Campus Stationery",
      businessCategory: "Retail & Bookstore",
      businessLocation: "Main Gate, Jimma University",
      settlementProviderId: "prv_bank_a",
    }),
  });
  if (newMerchant.user.verificationStatus !== "PENDING_REVIEW") {
    throw new Error("expected registered merchant verificationStatus to be PENDING_REVIEW");
  }

  // 5. Configurable fee
  await call("/api/demo/config", {
    method: "PATCH",
    body: JSON.stringify({ feeEtb: 5 }),
  });

  // Scenario 1: 150 ETB payment via Demo Bank A (Abebe: 1250 -> 1095, Cafeteria: 1200 -> 1350)
  const req1 = await call(
    "/api/payment-requests",
    {
      method: "POST",
      body: JSON.stringify({
        merchantId: demo.merchant.id,
        amountEtb: 150,
        description: "Lunch Bank A",
      }),
    },
    merchantAuth.token,
  );
  await call(
    `/api/payment-requests/${req1.id}/resolve`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe" }) },
    customerAuth.token,
  );
  const quoted1 = await call(
    `/api/payment-requests/${req1.id}/quote`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe", sourceProviderId: "prv_bank_a" }) },
    customerAuth.token,
  );
  if (quoted1.quote.feeAmount.value !== "500" || quoted1.quote.debitAmount.value !== "15500") {
    throw new Error("expected configurable 5 ETB fee in quote");
  }
  const auth1 = await call(
    `/api/payments/${req1.id}/authorize`,
    {
      method: "POST",
      body: JSON.stringify({
        customerId: "cst_abebe",
        approved: true,
        demoOutcome: "success",
        autoProcess: false,
      }),
    },
    customerAuth.token,
  );
  if (auth1.status !== "AUTHORIZED") throw new Error("expected AUTHORIZED");
  const paid1 = await call(`/api/payments/${req1.id}/process`, { method: "POST" }, customerAuth.token);
  if (paid1.status !== "SUCCEEDED" || paid1.providerTrace?.adapter !== "DemoBankAAdapter") {
    throw new Error("expected SUCCEEDED via DemoBankAAdapter");
  }

  const demoAfter1 = await call("/api/demo");
  if (demoAfter1.customer.simulatedBalanceEtb !== 1095 || demoAfter1.merchant.simulatedBalanceEtb !== 1350) {
    throw new Error(
      `unexpected balances after 150 ETB + 5 ETB fee: customer=${demoAfter1.customer.simulatedBalanceEtb}, merchant=${demoAfter1.merchant.simulatedBalanceEtb}`,
    );
  }

  // Scenario 6: Duplicate payment prevention
  await expectStatus(
    `/api/payments/${req1.id}/authorize`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe", approved: true }) },
    customerAuth.token,
    409,
    "duplicate payment attempt",
  );

  // Scenario 2: Second payment via Demo Wallet B (Hanna)
  const req2 = await call(
    "/api/payment-requests",
    {
      method: "POST",
      body: JSON.stringify({
        merchantId: demo.merchant.id,
        amountEtb: 220,
        description: "Dinner Wallet B",
      }),
    },
    merchantAuth.token,
  );
  await call(
    `/api/payment-requests/${req2.id}/resolve`,
    { method: "POST", body: JSON.stringify({ customerId: hannaAuth.account.id }) },
    hannaAuth.token,
  );
  await call(
    `/api/payment-requests/${req2.id}/quote`,
    { method: "POST", body: JSON.stringify({ customerId: hannaAuth.account.id, sourceProviderId: "prv_wallet_b" }) },
    hannaAuth.token,
  );
  const paid2 = await call(
    `/api/payments/${req2.id}/authorize`,
    { method: "POST", body: JSON.stringify({ customerId: hannaAuth.account.id, approved: true, demoOutcome: "success" }) },
    hannaAuth.token,
  );
  if (paid2.status !== "SUCCEEDED" || paid2.providerTrace?.adapter !== "DemoWalletBAdapter") {
    throw new Error("expected SUCCEEDED via DemoWalletBAdapter");
  }

  // Scenario 3: Failed payment (balances unchanged!)
  const failReq = await call(
    "/api/payment-requests",
    {
      method: "POST",
      body: JSON.stringify({
        merchantId: demo.merchant.id,
        amountEtb: 80,
        description: "Tea",
      }),
    },
    merchantAuth.token,
  );
  await call(
    `/api/payment-requests/${failReq.id}/resolve`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe" }) },
    customerAuth.token,
  );
  await call(
    `/api/payment-requests/${failReq.id}/quote`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe", sourceProviderId: "prv_bank_a" }) },
    customerAuth.token,
  );
  const failed = await call(
    `/api/payments/${failReq.id}/authorize`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe", approved: true, demoOutcome: "failure" }) },
    customerAuth.token,
  );
  if (failed.status !== "FAILED") throw new Error("expected FAILED");

  // Scenario 4: Cancellation (feeEtb must be 0!)
  const cancelReq = await call(
    "/api/payment-requests",
    {
      method: "POST",
      body: JSON.stringify({
        merchantId: demo.merchant.id,
        amountEtb: 40,
        description: "Water",
      }),
    },
    merchantAuth.token,
  );
  const cancelled = await call(
    `/api/payment-requests/${cancelReq.id}/cancel`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe" }) },
    customerAuth.token,
  );
  if (cancelled.status !== "CANCELLED") throw new Error("expected CANCELLED");
  const abebeTxs = await call(`/api/customers/cst_abebe/transactions`, {}, customerAuth.token);
  const cancelTx = abebeTxs.find((t) => t.paymentRequestId === cancelReq.id);
  if (!cancelTx || cancelTx.feeEtb !== 0) throw new Error("cancelled tx must have zero fee");

  // Scenario 5: Transaction filtering (including same-day dateTo!), reconciliation & summary
  const today = new Date().toISOString().slice(0, 10);
  const filtered = await call(
    `/api/merchants/${demo.merchant.id}/transactions?providerId=prv_wallet_b&status=SUCCEEDED&minAmount=200&dateFrom=${today}&dateTo=${today}`,
    {},
    merchantAuth.token,
  );
  if (filtered.length !== 1 || filtered[0].paymentRequestId !== req2.id) {
    throw new Error(`expected 1 filtered Wallet B transaction on ${today}, got ${filtered.length}`);
  }
  const reconciled = await call(
    `/api/transactions/${filtered[0].id}/reconcile`,
    { method: "POST", body: JSON.stringify({ reconciled: true }) },
    merchantAuth.token,
  );
  if (!reconciled.reconciled) throw new Error("expected reconciled true");

  // Registered customer cannot read Abebe's receipt (IDOR protection)
  await expectStatus(`/api/receipts/${req1.id}`, {}, hannaAuth.token, 403, "cross-customer receipt access");

  const summary = await call(`/api/merchants/${demo.merchant.id}/summary`, {}, merchantAuth.token);
  if (summary.succeededCount !== 2 || summary.byProvider.length !== 2 || summary.reconciledCount !== 1) {
    throw new Error("expected unified summary across Bank A and Wallet B");
  }

  const receipt = await call(`/api/receipts/${req1.id}`, {}, customerAuth.token);
  if (receipt.id !== req1.id) throw new Error("receipt endpoint failed");

  // Scenario 6: +251 Phone Validation, Profile Settings Update & Sandbox Password Recovery
  await expectStatus("/api/account/profile", { method: "PATCH", body: JSON.stringify({ fullName: "NoAuth" }) }, undefined, 401, "unauthenticated profile update");
  await expectStatus(
    "/api/auth/register",
    {
      method: "POST",
      body: JSON.stringify({
        fullName: "Bad Phone",
        email: "badphone@campus.et",
        phone: "12345",
        password: "Password123",
        accountType: "customer",
      }),
    },
    undefined,
    400,
    "invalid Ethiopian phone number",
  );

  const phoneReg = await call("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Dawit Tesfaye",
      email: "dawit@campus.et",
      phone: "0922334455",
      password: "Password123",
      accountType: "customer",
    }),
  });
  if (phoneReg.user.phone !== "+251922334455") {
    throw new Error(`expected normalized +251922334455, got ${phoneReg.user.phone}`);
  }

  const profUpdated = await call(
    "/api/account/profile",
    {
      method: "PATCH",
      body: JSON.stringify({
        fullName: "Dawit Tesfaye Bekele",
        phone: "+251 911 887 766",
        location: "Addis Ababa Campus",
        providerId: "prv_wallet_b",
      }),
    },
    phoneReg.token,
  );
  if (profUpdated.user.phone !== "+251911887766" || profUpdated.account.defaultProviderId !== "prv_wallet_b") {
    throw new Error("profile update did not persist phone or provider");
  }

  // Demo account password cannot be reset via recovery endpoint
  await expectStatus(
    "/api/auth/forgot-password",
    { method: "POST", body: JSON.stringify({ email: "customer@unipay.demo" }) },
    undefined,
    403,
    "protect seeded demo account password",
  );

  // Non-demo registered user can recover and reset password cleanly
  const recovery = await call("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: "dawit@campus.et" }),
  });
  if (!recovery.sandboxResetToken) throw new Error("expected sandboxResetToken");
  await call("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({
      email: "dawit@campus.et",
      token: recovery.sandboxResetToken,
      newPassword: "NewPassword456",
    }),
  });
  const relogin = await call("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "dawit@campus.et", password: "NewPassword456" }),
  });
  if (!relogin.token) throw new Error("expected login after password reset");

  // Scenario 7: Route Compatibility Check & UniPay Voice Multilingual Intents (EN / AM / OM)
  const badCompat = await call("/api/providers/compatibility?sourceId=prv_test&destId=prv_wallet_b");
  if (badCompat.compatible !== false || badCompat.code !== "UNSUPPORTED_ROUTE") {
    throw new Error("expected prv_test -> prv_wallet_b to report UNSUPPORTED_ROUTE");
  }
  const goodCompat = await call("/api/providers/compatibility?sourceId=prv_bank_a&destId=prv_wallet_b");
  if (goodCompat.compatible !== true) throw new Error("expected prv_bank_a -> prv_wallet_b compatible");

  const voiceReq = await call(
    "/api/payment-requests",
    {
      method: "POST",
      body: JSON.stringify({
        merchantId: demo.merchant.id,
        amountEtb: 150,
        description: "Voice Accessible Lunch",
        destinationProviderId: "prv_wallet_b",
      }),
    },
    merchantAuth.token,
  );
  await expectStatus(
    `/api/payment-requests/${voiceReq.id}/quote`,
    { method: "POST", body: JSON.stringify({ customerId: "cst_abebe", sourceProviderId: "prv_test" }) },
    customerAuth.token,
    422,
    "reject unsupported route quote",
  );

  const caps = await call("/api/voice/capabilities");
  if (!Array.isArray(caps.supportedLocales) || caps.supportedLocales.length !== 3) {
    throw new Error("expected 3 supported locales in voice capabilities");
  }

  // Afaan Oromo provider selection
  const omSelect = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({ transcript: "Baankii A fayyadami", locale: "om", requestId: voiceReq.id }),
  });
  if (omSelect.intent !== "SELECT_PROVIDER" || omSelect.providerId !== "prv_bank_a") {
    throw new Error(`expected Afaan Oromo provider select, got ${JSON.stringify(omSelect)}`);
  }

  // Amharic amount inquiry
  const amAmount = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({ transcript: "ስንት ነው?", locale: "am", requestId: voiceReq.id }),
  });
  if (amAmount.intent !== "EXPLAIN_AMOUNT" || !amAmount.spokenReply.includes("150")) {
    throw new Error(`expected Amharic amount explain, got ${JSON.stringify(amAmount)}`);
  }

  // Language switch command
  const switchOm = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({ transcript: "Switch language to Afaan Oromo", locale: "en", requestId: voiceReq.id }),
  });
  if (switchOm.intent !== "CHANGE_LANGUAGE" || switchOm.targetLocale !== "om") {
    throw new Error("expected language change intent to om");
  }

  // Amount mismatch guard
  const mismatch = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({ transcript: "Pay 250 birr", locale: "en", requestId: voiceReq.id }),
  });
  if (!mismatch.disambiguationRequired) throw new Error("expected amount mismatch disambiguation");

  // Unavailable provider guard
  const unavail = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({ transcript: "Use CBE", locale: "en", requestId: voiceReq.id }),
  });
  if (!unavail.disambiguationRequired) throw new Error("expected unavailable CBE disambiguation");

  // PIN safety guard
  const pinBlock = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({ transcript: "my pin is 1234", locale: "en", requestId: voiceReq.id }),
  });
  if (pinBlock.intent !== "SECURITY_BLOCK" || !pinBlock.securityBlocked) {
    throw new Error("expected PIN security block");
  }

  // Voice confirm must NEVER auto-complete financial authorization
  const confirmPrep = await call("/api/voice/interpret", {
    method: "POST",
    body: JSON.stringify({
      transcript: "mirkaneessi",
      locale: "om",
      requestId: voiceReq.id,
      checkoutStep: "review",
    }),
  });
  if (confirmPrep.intent !== "PREPARE_CONFIRMATION" || !confirmPrep.requiresExplicitConfirm) {
    throw new Error("expected PREPARE_CONFIRMATION with explicit confirm requirement");
  }
  const reqAfterVoice = await call(`/api/payment-requests/${voiceReq.id}`, {}, customerAuth.token);
  if (reqAfterVoice.status === "SUCCEEDED") {
    throw new Error("voice command must never authorize payment directly");
  }

  if (caps.addisAiConfigured) {
    const omTts = await call("/api/voice/tts", {
      method: "POST",
      body: JSON.stringify({ text: "Baankii A fayyadami", locale: "om" }),
    });
    if (
      !omTts.ok ||
      omTts.provider !== "addis_ai" ||
      typeof omTts.audioDataUri !== "string" ||
      !omTts.audioDataUri.startsWith("data:audio/mpeg;base64,")
    ) {
      throw new Error(`expected Addis AI Afaan Oromo TTS audio, got ${JSON.stringify(omTts)}`);
    }

    const amTts = await call("/api/voice/tts", {
      method: "POST",
      body: JSON.stringify({ text: "መቶ ሃምሳ ብር", locale: "am" }),
    });
    if (
      !amTts.ok ||
      amTts.provider !== "addis_ai" ||
      typeof amTts.audioDataUri !== "string" ||
      !amTts.audioDataUri.startsWith("data:audio/mpeg;base64,")
    ) {
      throw new Error(`expected Addis AI Amharic TTS audio, got ${JSON.stringify(amTts)}`);
    }

    const omStt = await call("/api/voice/stt", {
      method: "POST",
      body: JSON.stringify({
        audioBase64: omTts.audioDataUri,
        mimeType: omTts.mimeType || "audio/mpeg",
        locale: "om",
      }),
    });
    if (!omStt.ok || omStt.provider !== "addis_ai" || !omStt.transcript?.trim()) {
      throw new Error(`expected Addis AI Afaan Oromo STT transcript, got ${JSON.stringify(omStt)}`);
    }

    const aiFallback = await call("/api/voice/interpret", {
      method: "POST",
      body: JSON.stringify({
        transcript: "maalan gochuu qaba amma?",
        locale: "om",
        requestId: voiceReq.id,
      }),
    });
    if (!aiFallback.ok || !aiFallback.spokenReply?.trim()) {
      throw new Error(`expected valid Addis AI fallback reply, got ${JSON.stringify(aiFallback)}`);
    }
  }

  await call("/api/auth/logout", { method: "POST" }, merchantAuth.token);
  await call("/api/demo/reset", { method: "POST" });
  console.log(
    "ALL API, RBAC, IDOR, +251 PHONE, PROFILE, RECOVERY, COMPATIBILITY, VOICE (EN/AM/OM) & SAFETY CHECKS PASSED!",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
