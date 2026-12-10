import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { PageSkeleton } from "../components/Skeleton";
import { ProtocolInspector } from "../components/ProtocolInspector";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest, Provider } from "../types";

type Step = "source" | "review" | "processing" | "result";

const STEP_LIST: { key: Step; label: string }[] = [
  { key: "source", label: "1. Provider" },
  { key: "review", label: "2. Review & Approve" },
  { key: "processing", label: "3. Processing" },
  { key: "result", label: "4. Receipt" },
];

export function PayPage() {
  const { id = "" } = useParams();
  const { data, session, loginDemo, refresh } = useDemo();
  const navigate = useNavigate();
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [step, setStep] = useState<Step>("source");
  const [error, setError] = useState<string | null>(null);
  const [duplicateTestMsg, setDuplicateTestMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const currentStepIndex = STEP_LIST.findIndex((s) => s.key === step);
  const isCustomer = session?.role === "customer";

  useEffect(() => {
    void api.providers().then((list) => {
      setProviders(list);
      const preferred = data?.customer.defaultProviderId ?? list[0]?.id;
      if (preferred) setSourceId(preferred);
    });
  }, [data?.customer.defaultProviderId]);

  useEffect(() => {
    if (!id || !data || !isCustomer) return;
    setError(null);
    setDuplicateTestMsg(null);
    void (async () => {
      try {
        const resolved = await api.resolve(id, data.customer.id);
        setRequest(resolved);
        if (resolved.sourceProviderId) setSourceId(resolved.sourceProviderId);
        if (
          resolved.status === "SUCCEEDED" ||
          resolved.status === "FAILED" ||
          resolved.status === "CANCELLED" ||
          resolved.status === "EXPIRED"
        ) {
          setStep("result");
        } else if (resolved.status === "PROCESSING") {
          setStep("processing");
        } else if (resolved.status === "AWAITING_AUTHORIZATION" && resolved.quote) {
          setStep("review");
        } else {
          setStep("source");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load payment request");
      }
    })();
  }, [id, data?.customer.id, isCustomer]);

  useEffect(() => {
    if (step !== "processing" || !request || busy) return;
    const timer = setInterval(() => {
      void api
        .status(request.id)
        .then((latest) => {
          if (
            latest.status === "SUCCEEDED" ||
            latest.status === "FAILED" ||
            latest.status === "CANCELLED" ||
            latest.status === "EXPIRED"
          ) {
            setRequest(latest);
            setStep("result");
            void refresh();
          }
        })
        .catch(() => undefined);
    }, 600);
    return () => clearInterval(timer);
  }, [step, request?.id, busy]);

  const quote = async () => {
    if (!request || !data) return;
    setBusy(true);
    setError(null);
    try {
      const quoted = await api.quote(request.id, data.customer.id, sourceId);
      setRequest(quoted);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not calculate quote");
    } finally {
      setBusy(false);
    }
  };

  const authorize = async (approved: boolean) => {
    if (!request || !data) return;
    setBusy(true);
    setError(null);
    try {
      if (!approved) {
        const cancelled = await api.authorize(request.id, {
          customerId: data.customer.id,
          approved: false,
        });
        setRequest(cancelled);
        setStep("result");
        await refresh();
        return;
      }

      const authorized = await api.authorize(request.id, {
        customerId: data.customer.id,
        approved: true,
        demoOutcome: data.demoConfig.defaultOutcome,
        autoProcess: false,
      });
      setRequest(authorized);
      setStep("processing");

      const result = await api.process(authorized.id);
      setRequest(result);
      setStep("result");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed");
      setStep(request.quote ? "review" : "source");
    } finally {
      setBusy(false);
    }
  };

  const testDuplicate = async () => {
    if (!request || !data) return;
    setDuplicateTestMsg(null);
    try {
      await api.authorize(request.id, {
        customerId: data.customer.id,
        approved: true,
        demoOutcome: "success",
      });
      setDuplicateTestMsg("Unexpected: duplicate request was not blocked.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Duplicate blocked";
      setDuplicateTestMsg(`Duplicate protection active: ${msg}`);
    }
  };

  if (!isCustomer) {
    return (
      <div className="page card" style={{ maxWidth: 500 }}>
        <div className="kicker">Customer Checkout</div>
        <h1>{session?.role === "merchant" ? "Switch to Customer to Pay" : "Sign in to Pay"}</h1>
        <p className="muted">
          Authorizing payments requires a customer account. Sign in or continue with the customer
          demo account.
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void loginDemo("customer").finally(() => setBusy(false));
            }}
          >
            Continue as Customer Demo
          </button>
          <Link className="btn" to={`/login?next=${encodeURIComponent(`/pay/${id}`)}`}>
            Sign in with Email
          </Link>
        </div>
      </div>
    );
  }

  if (error && !request) {
    return (
      <div className="page card" style={{ maxWidth: 540 }}>
        <h1>Request not found</h1>
        <p className="error" role="alert">
          {error}
        </p>
        <div className="actions">
          <Link className="btn" to="/customer">
            Back to Wallet
          </Link>
        </div>
      </div>
    );
  }
  if (!request) return <PageSkeleton rows={1} />;

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <nav className="stepper" aria-label="Payment progress" style={{ marginTop: 0 }}>
        {STEP_LIST.map((item, idx) => {
          const stateClass =
            idx < currentStepIndex ? "done" : idx === currentStepIndex ? "active" : "";
          return (
            <span
              key={item.key}
              className={`stepper-item ${stateClass}`}
              aria-current={idx === currentStepIndex ? "step" : undefined}
            >
              {idx < currentStepIndex && <Check size={12} aria-hidden="true" />}
              <span>{item.label}</span>
            </span>
          );
        })}
      </nav>

      {/* Step 1: Request Details + Choose Provider in One Calm Card */}
      {step === "source" && (
        <div className="card">
          <div className="hero-preview-dark" style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: "#93C5FD", fontWeight: 700, letterSpacing: "0.08em" }}>
                PAY TO MERCHANT
              </span>
              <StatusBadge status={request.status} />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>{request.merchant.name}</div>
            <div className="num" style={{ fontFamily: "var(--font-display)", fontSize: 36, fontWeight: 800, marginTop: 4 }}>
              {etb(request.amountEtb)}
            </div>
            <div style={{ fontSize: 13, color: "#CBD5E1", marginTop: 4 }}>
              {request.description} · Ref {request.merchantReference}
            </div>
          </div>

          <h3 style={{ marginBottom: 10 }}>Select Payment Provider (Simulated)</h3>
          <div className="grid" style={{ gap: 10 }} role="radiogroup" aria-label="Payment source">
            {providers.map((p) => {
              const selected = sourceId === p.id;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  key={p.id}
                  className={`provider ${selected ? "selected" : ""}`}
                  onClick={() => setSourceId(p.id)}
                >
                  <div>
                    <strong>{p.shortName}</strong>
                    <div className="small muted">Simulated {p.kind.replace("_", " ")}</div>
                  </div>
                  {selected ? (
                    <CheckCircle2 size={20} color="#2563EB" aria-hidden="true" />
                  ) : (
                    <span className="badge muted">Simulated</span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <p className="error" role="alert" style={{ marginTop: 10 }}>
              {error}
            </p>
          )}

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={!sourceId || busy}
              onClick={() => void quote()}
            >
              {busy ? "Loading quote…" : "Review & Continue"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void authorize(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Review Fee & Explicitly Authorize */}
      {step === "review" && request.quote && (
        <div className="card">
          <h2 style={{ marginBottom: 4 }}>Confirm Payment</h2>
          <p className="small muted" style={{ marginBottom: 16 }}>
            Review details before authorizing from your simulated account.
          </p>

          <div className="row">
            <span>Paying to</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>Description</span>
            <span>{request.description}</span>
          </div>
          <div className="row">
            <span>From</span>
            <span>{request.sourceProvider?.shortName} (Simulated)</span>
          </div>
          <div className="row">
            <span>To</span>
            <span>{request.destinationProvider.shortName} (Simulated)</span>
          </div>
          <div className="row">
            <span>Amount</span>
            <span className="num">{etb(request.amountEtb)}</span>
          </div>
          <div className="row">
            <span>Service fee (Simulated)</span>
            <span className="num">{etb(Number(request.quote.feeAmount.value) / 100)}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <strong>Total debit</strong>
            <strong className="num" style={{ fontSize: 22, color: "var(--color-primary)" }}>
              {etb(Number(request.quote.debitAmount.value) / 100)}
            </strong>
          </div>

          <div
            className="small muted"
            style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}
          >
            <Lock size={13} aria-hidden="true" />
            <span>No bank PIN or OTP is ever collected here.</span>
          </div>

          {error && (
            <p className="error" role="alert" style={{ marginTop: 10 }}>
              {error}
            </p>
          )}

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={busy}
              onClick={() => void authorize(true)}
            >
              {busy ? "Authorizing…" : "Approve Payment"}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => setStep("source")}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void authorize(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Processing */}
      {step === "processing" && (
        <div className="card center" role="status" aria-live="polite" style={{ padding: "40px 24px" }}>
          <div className="spinner" aria-hidden="true" />
          <h3>Processing via {request.sourceProvider?.shortName ?? "provider"}…</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Waiting for simulated provider settlement confirmation.
          </p>
        </div>
      )}

      {/* Step 4: Confirmed Result & Receipt */}
      {step === "result" && (
        <div className="card" role="status" aria-live="polite">
          <div className="center" style={{ padding: "8px 0 18px" }}>
            <StatusBadge status={request.status} />
            <h2 style={{ marginTop: 10, marginBottom: 4 }}>
              {request.status === "SUCCEEDED" && "Payment Confirmed"}
              {request.status === "FAILED" && "Payment Failed"}
              {request.status === "CANCELLED" && "Payment Cancelled"}
              {request.status === "EXPIRED" && "Payment Request Expired"}
            </h2>
            {request.failReason && (
              <div className="alert-box alert-error" role="alert" style={{ marginTop: 12, textAlign: "left" }}>
                <ShieldAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{request.failReason}</span>
              </div>
            )}
          </div>

          <div className="row">
            <span>Merchant</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>Amount</span>
            <strong className="num">{etb(request.amountEtb)}</strong>
          </div>
          <div className="row">
            <span>Provider</span>
            <span>{request.sourceProvider?.shortName ?? "None"} (Simulated)</span>
          </div>
          <div className="row">
            <span>Reference</span>
            <span className="mono small">{request.settlementReference ?? request.id}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Time</span>
            <span className="small muted">{when(request.processedAt ?? request.updatedAt)}</span>
          </div>

          {duplicateTestMsg && (
            <div className="alert-box alert-shield" role="status" style={{ marginTop: 12 }}>
              <CheckCircle2 size={16} color="#2563EB" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{duplicateTestMsg}</span>
            </div>
          )}

          <div className="actions">
            <Link className="btn btn-primary" to={`/receipt/${request.id}`}>
              View Receipt
            </Link>
            <Link className="btn" to="/customer">
              Wallet
            </Link>
            <button type="button" className="btn" onClick={() => navigate("/merchant")}>
              Merchant POS
            </button>
            {request.status === "SUCCEEDED" && (
              <button type="button" className="chip" onClick={() => void testDuplicate()}>
                Test Duplicate Block
              </button>
            )}
          </div>
        </div>
      )}

      <ProtocolInspector steps={request.protocolSteps} title="Technical Open Payments Details" />
    </div>
  );
}
