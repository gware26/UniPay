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

  // Verify configurable fee
  await call("/api/demo/config", {
    method: "PATCH",
    body: JSON.stringify({ feeEtb: 5 }),
  });

  // Scenario A: Merchant creates 150 ETB request -> resolve -> quote -> two-step authorize + process -> success
  const created = await call("/api/payment-requests", {
    method: "POST",
    body: JSON.stringify({
      merchantId: demo.merchant.id,
      amountEtb: 150,
      description: "Lunch",
    }),
  });
  await call(`/api/payment-requests/${created.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ customerId: demo.customer.id }),
  });
  const quoted = await call(`/api/payment-requests/${created.id}/quote`, {
    method: "POST",
    body: JSON.stringify({
      customerId: demo.customer.id,
      sourceProviderId: demo.customer.defaultProviderId,
    }),
  });
  if (quoted.quote.feeAmount.value !== "500" || quoted.quote.debitAmount.value !== "15500") {
    throw new Error("expected configurable 5 ETB fee in quote");
  }

  const authorized = await call(`/api/payments/${created.id}/authorize`, {
    method: "POST",
    body: JSON.stringify({
      customerId: demo.customer.id,
      approved: true,
      demoOutcome: "success",
      autoProcess: false,
    }),
  });
  if (authorized.status !== "AUTHORIZED") throw new Error("expected AUTHORIZED, got " + authorized.status);

  const paid = await call(`/api/payments/${created.id}/process`, { method: "POST" });
  if (paid.status !== "SUCCEEDED") throw new Error("expected SUCCEEDED, got " + paid.status);

  const statusCheck = await call(`/api/payments/${created.id}/status`);
  if (statusCheck.status !== "SUCCEEDED") throw new Error("status endpoint mismatch");

  // Scenario D: Duplicate payment protection
  let duplicateBlocked = false;
  try {
    await call(`/api/payments/${created.id}/authorize`, {
      method: "POST",
      body: JSON.stringify({ customerId: demo.customer.id, approved: true }),
    });
  } catch (err) {
    duplicateBlocked = err.status === 409;
  }
  if (!duplicateBlocked) throw new Error("duplicate was not blocked");

  // Scenario B: Simulated failure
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
    body: JSON.stringify({ customerId: demo.customer.id }),
  });
  await call(`/api/payment-requests/${failReq.id}/quote`, {
    method: "POST",
    body: JSON.stringify({
      customerId: demo.customer.id,
      sourceProviderId: demo.customer.defaultProviderId,
    }),
  });
  const failed = await call(`/api/payments/${failReq.id}/authorize`, {
    method: "POST",
    body: JSON.stringify({ customerId: demo.customer.id, approved: true, demoOutcome: "failure" }),
  });
  if (failed.status !== "FAILED") throw new Error("expected FAILED");

  // Scenario C: Cancellation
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
    body: JSON.stringify({ customerId: demo.customer.id }),
  });
  if (cancelled.status !== "CANCELLED") throw new Error("expected CANCELLED");

  // Verify hydrated transaction history and events
  const customerTxs = await call(`/api/customers/${demo.customer.id}/transactions`);
  if (customerTxs.length < 3 || !customerTxs[0].merchantName) {
    throw new Error("expected hydrated customer transactions");
  }
  const events = await call("/api/events");
  if (!Array.isArray(events) || events.length === 0) {
    throw new Error("expected simulated events");
  }

  // Verify merchant & customer creation endpoints
  const newMerchant = await call("/api/merchants", {
    method: "POST",
    body: JSON.stringify({
      name: "Campus Pharmacy",
      location: "Main Gate, Jimma University",
      destinationProviderId: "prv_telebirr",
    }),
  });
  if (!newMerchant.id) throw new Error("expected new merchant id");

  const newCustomer = await call("/api/customers", {
    method: "POST",
    body: JSON.stringify({
      name: "Hanna Tadesse",
      campus: "Jimma University",
      defaultProviderId: "prv_cbe",
    }),
  });
  if (!newCustomer.id) throw new Error("expected new customer id");

  await call("/api/demo/reset", { method: "POST" });
  console.log("API checks passed: seed, fee config, two-step success, duplicate, failure, cancel, events, merchants, customers");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
