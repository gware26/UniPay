const base = "http://localhost:4000";

async function call(path, init) {
  const res = await fetch(base + path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const body = await res.json();
  if (!res.ok) {
    const err = new Error(body.error || res.statusText);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

async function main() {
  await call("/api/demo/reset", { method: "POST" });
  const health = await call("/api/health");
  if (!health.ok || health.mode !== "simulated") throw new Error("health failed");

  const demo = await call("/api/demo");
  if (!demo.sampleRequestId) throw new Error("expected seeded sampleRequestId");
  if (demo.providers.length < 2) throw new Error("expected Demo Bank A and Demo Wallet B");

  // Demo auth login / logout
  const loginRes = await call("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ role: "merchant", id: demo.merchant.id }),
  });
  if (!loginRes.ok || !loginRes.token) throw new Error("auth login failed");

  // Configurable fee
  await call("/api/demo/config", {
    method: "PATCH",
    body: JSON.stringify({ feeEtb: 5 }),
  });

  // Scenario 1: 150 ETB payment via Demo Bank A (Abebe)
  const req1 = await call("/api/payment-requests", {
    method: "POST",
    body: JSON.stringify({
      merchantId: demo.merchant.id,
      amountEtb: 150,
      description: "Lunch Bank A",
    }),
  });
  await call(`/api/payment-requests/${req1.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_abebe" }),
  });
  const quoted1 = await call(`/api/payment-requests/${req1.id}/quote`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_abebe", sourceProviderId: "prv_bank_a" }),
  });
  if (quoted1.quote.feeAmount.value !== "500" || quoted1.quote.debitAmount.value !== "15500") {
    throw new Error("expected configurable 5 ETB fee in quote");
  }
  const auth1 = await call(`/api/payments/${req1.id}/authorize`, {
    method: "POST",
    body: JSON.stringify({
      customerId: "cst_abebe",
      approved: true,
      demoOutcome: "success",
      autoProcess: false,
    }),
  });
  if (auth1.status !== "AUTHORIZED") throw new Error("expected AUTHORIZED");
  const paid1 = await call(`/api/payments/${req1.id}/process`, { method: "POST" });
  if (paid1.status !== "SUCCEEDED" || paid1.providerTrace?.adapter !== "DemoBankAAdapter") {
    throw new Error("expected SUCCEEDED via DemoBankAAdapter");
  }

  // Scenario 6: Duplicate payment prevention
  let duplicateBlocked = false;
  try {
    await call(`/api/payments/${req1.id}/authorize`, {
      method: "POST",
      body: JSON.stringify({ customerId: "cst_abebe", approved: true }),
    });
  } catch (err) {
    duplicateBlocked = err.status === 409;
  }
  if (!duplicateBlocked) throw new Error("duplicate was not blocked");

  // Scenario 2: Second payment via Demo Wallet B (Hanna)
  const req2 = await call("/api/payment-requests", {
    method: "POST",
    body: JSON.stringify({
      merchantId: demo.merchant.id,
      amountEtb: 220,
      description: "Dinner Wallet B",
    }),
  });
  await call(`/api/payment-requests/${req2.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_hanna" }),
  });
  await call(`/api/payment-requests/${req2.id}/quote`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_hanna", sourceProviderId: "prv_wallet_b" }),
  });
  const paid2 = await call(`/api/payments/${req2.id}/authorize`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_hanna", approved: true, demoOutcome: "success" }),
  });
  if (paid2.status !== "SUCCEEDED" || paid2.providerTrace?.adapter !== "DemoWalletBAdapter") {
    throw new Error("expected SUCCEEDED via DemoWalletBAdapter");
  }

  // Scenario 3: Failed payment
  const failReq = await call("/api/payment-requests", {
    method: "POST",
    body: JSON.stringify({
      merchantId: demo.merchant.id,
      amountEtb: 80,
      description: "Tea",
    }),
  });
  await call(`/api/payment-requests/${failReq.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_abebe" }),
  });
  await call(`/api/payment-requests/${failReq.id}/quote`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_abebe", sourceProviderId: "prv_bank_a" }),
  });
  const failed = await call(`/api/payments/${failReq.id}/authorize`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_abebe", approved: true, demoOutcome: "failure" }),
  });
  if (failed.status !== "FAILED") throw new Error("expected FAILED");

  // Scenario 4: Cancellation
  const cancelReq = await call("/api/payment-requests", {
    method: "POST",
    body: JSON.stringify({
      merchantId: demo.merchant.id,
      amountEtb: 40,
      description: "Water",
    }),
  });
  const cancelled = await call(`/api/payment-requests/${cancelReq.id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ customerId: "cst_abebe" }),
  });
  if (cancelled.status !== "CANCELLED") throw new Error("expected CANCELLED");

  // Scenario 5: Transaction filtering, summary, reconciliation & receipt
  const filtered = await call(
    `/api/merchants/${demo.merchant.id}/transactions?providerId=prv_wallet_b&status=SUCCEEDED&minAmount=200`,
  );
  if (filtered.length !== 1 || filtered[0].paymentRequestId !== req2.id) {
    throw new Error("expected filtered Wallet B transaction");
  }
  const reconciled = await call(`/api/transactions/${filtered[0].id}/reconcile`, {
    method: "POST",
    body: JSON.stringify({ reconciled: true }),
  });
  if (!reconciled.reconciled) throw new Error("expected reconciled true");

  const summary = await call(`/api/merchants/${demo.merchant.id}/summary`);
  if (summary.succeededCount !== 2 || summary.byProvider.length !== 2 || summary.reconciledCount !== 1) {
    throw new Error("expected unified summary across Bank A and Wallet B");
  }

  const receipt = await call(`/api/receipts/${req1.id}`);
  if (receipt.id !== req1.id) throw new Error("receipt endpoint failed");

  await call("/api/auth/logout", { method: "POST", body: JSON.stringify({ id: demo.merchant.id }) });
  await call("/api/demo/reset", { method: "POST" });
  console.log("API checks passed: Bank A, Wallet B, auth, fee config, duplicate, failure, cancel, filters, reconciliation, summary, receipt");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
