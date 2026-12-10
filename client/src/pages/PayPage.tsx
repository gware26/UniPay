import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { LOCALES, type Locale } from "../i18n";
import { PageSkeleton } from "../components/Skeleton";
import { ProtocolInspector } from "../components/ProtocolInspector";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest, Provider } from "../types";

type Step = "details" | "source" | "review" | "processing" | "result";

const STEP_LIST: { key: Step; label: string }[] = [
  { key: "details", label: "1. Request" },
  { key: "source", label: "2. Provider" },
  { key: "review", label: "3. Quote & Consent" },
  { key: "processing", label: "4. Processing" },
  { key: "result", label: "5. Result" },
];

export function PayPage() {
  const { id = "" } = useParams();
  const { data, locale, setLocale } = useDemo();
  const navigate = useNavigate();
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [step, setStep] = useState<Step>("details");
  const [error, setError] = useState<string | null>(null);
  const [duplicateTestMsg, setDuplicateTestMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shieldCopy = LOCALES[locale];
  const currentStepIndex = STEP_LIST.findIndex((s) => s.key === step);

  useEffect(() => {
    void api.providers().then((list) => {
      setProviders(list);
      const preferred = data?.customer.defaultProviderId ?? list[0]?.id;
      if (preferred) setSourceId(preferred);
    });
  }, [data]);

  useEffect(() => {
    if (!id || !data) return;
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
          resolved.status === "CANCELLED"
        ) {
          setStep("result");
        } else if (resolved.status === "PROCESSING") {
          setStep("processing");
        } else if (resolved.status === "AWAITING_AUTHORIZATION" && resolved.quote) {
          setStep("review");
        } else {
          setStep("details");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not resolve payment request");
      }
    })();
  }, [id, data]);

  useEffect(() => {
    if (step !== "processing" || !request) return;
    const timer = setInterval(() => {
      void api
        .status(request.id)
        .then((latest) => {
          if (
            latest.status === "SUCCEEDED" ||
            latest.status === "FAILED" ||
            latest.status === "CANCELLED"
          ) {
            setRequest(latest);
            setStep("result");
          }
        })
        .catch(() => undefined);
    }, 600);
    return () => clearInterval(timer);
  }, [step, request?.id]);

  const quote = async () => {
    if (!request || !data) return;
    setBusy(true);
    setError(null);
    try {
      const quoted = await api.quote(request.id, data.customer.id, sourceId);
      setRequest(quoted);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quote failed");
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed");
      setStep(request.quote ? "review" : "details");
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
      setDuplicateTestMsg(`Blocked by backend idempotency guard: ${msg}`);
    }
  };

  if (error && !request) {
    return (
      <div className="page card" style={{ maxWidth: 620 }}>
        <h1>Payment request not available</h1>
        <p className="error" role="alert">
          {error}
        </p>
        <div className="actions">
          <Link className="btn" to="/customer">
            Back to customer dashboard
          </Link>
        </div>
      </div>
    );
  }
  if (!request) return <PageSkeleton rows={1} />;

  return (
    <div className="page" style={{ maxWidth: 580 }}>
      <p className="kicker">Checkout</p>
      <h1 style={{ fontSize: 30 }}>{request.merchant.name}</h1>
      <p className="muted" style={{ marginBottom: 8 }}>{request.description}</p>

      <nav className="stepper" aria-label="Payment progress">
        {STEP_LIST.map((item, idx) => {
          const stateClass =
            idx < currentStepIndex ? "done" : idx === currentStepIndex ? "active" : "";
          return (
            <span
              key={item.key}
              className={`stepper-item ${stateClass}`}
              aria-current={idx === currentStepIndex ? "step" : undefined}
            >
              {idx < currentStepIndex && <Check size={13} aria-hidden="true" />}
              <span>{item.label}</span>
            </span>
          );
        })}
      </nav>

      {step === "details" && (
        <div className="card">
          <div className="hero-preview-dark" style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 12, color: "#93C5FD", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Requested Amount
            </div>
            <div className="num" style={{ fontFamily: "var(--font-display)", fontSize: 34, fontWeight: 800, marginTop: 4 }}>
              {etb(request.amountEtb)}
            </div>
            <div className="mono small" style={{ color: "#CBD5E1", marginTop: 4 }}>
              {request.merchant.paymentPointer}
            </div>
          </div>

          <div className="row">
            <span>Recipient merchant</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>Destination rail</span>
            <span>{request.destinationProvider.shortName} (Simulated)</span>
          </div>
          <div className="row">
            <span>Reference</span>
            <span className="mono small">{request.merchantReference}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Status</span>
            <StatusBadge status={request.status} />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => setStep("source")}>
              Select payment source
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void authorize(false)}
            >
              Cancel payment
            </button>
          </div>
        </div>
      )}

      {step === "source" && (
        <div className="card">
          <h3>Choose Payment Source</h3>
          <p className="small muted">
            Select a simulated provider. No PINs or passwords required.
          </p>
          <div className="grid" style={{ marginTop: 12, gap: 10 }} role="radiogroup" aria-label="Payment source">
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
                    <span className="badge muted">Select</span>
                  )}
                </button>
              );
            })}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!sourceId || busy}
              onClick={() => void quote()}
            >
              {busy ? "Generating quote…" : "Get quote"}
            </button>
            <button type="button" className="btn" onClick={() => setStep("details")}>
              Back
            </button>
          </div>
        </div>
      )}

      {step === "review" && request.quote && (
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <h3 style={{ margin: 0 }}>Review quote &amp; authorize</h3>
            <select
              aria-label="Language readiness selector"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              style={{
                minHeight: 38,
                border: "1px solid var(--color-border-strong)",
                borderRadius: 10,
                padding: "6px 10px",
                fontSize: 13,
                background: "var(--color-surface)",
              }}
            >
              {(Object.keys(LOCALES) as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALES[code].localeName}
                </option>
              ))}
            </select>
          </div>

          <div className="alert-box alert-shield" style={{ marginBottom: 16 }}>
            <ShieldCheck size={18} color="#2563EB" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong style={{ color: "var(--color-navy)" }}>{shieldCopy.safePayTitle}</strong>
              <p className="small muted" style={{ margin: "4px 0 0" }}>
                {shieldCopy.safePayRule}
              </p>
              {shieldCopy.translationNote && (
                <p className="small muted" style={{ margin: "4px 0 0", fontStyle: "italic" }}>
                  {shieldCopy.translationNote}
                </p>
              )}
            </div>
          </div>

          <div className="row">
            <span>Recipient merchant</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>Payment identity</span>
            <span className="mono small">{request.merchant.paymentPointer}</span>
          </div>
          <div className="row">
            <span>Selected provider</span>
            <span>{request.sourceProvider?.shortName} (Simulated)</span>
          </div>
          <div className="row">
            <span>Destination rail</span>
            <span>{request.destinationProvider.shortName} (Simulated)</span>
          </div>
          <div className="row">
            <span>Reference</span>
            <span className="mono small">{request.merchantReference}</span>
          </div>
          <div className="row">
            <span>Requested amount</span>
            <span className="num">{etb(request.amountEtb)}</span>
          </div>
          <div className="row">
            <span>Illustrative service fee</span>
            <span className="num">{etb(Number(request.quote.feeAmount.value) / 100)}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Total amount</span>
            <strong className="num" style={{ fontSize: 20, color: "var(--color-primary)" }}>
              {etb(Number(request.quote.debitAmount.value) / 100)}
            </strong>
          </div>
          <p className="small muted">
            Fee is a configurable sandbox value, not an actual bank or wallet tariff. Authorization is
            simulated — UniPay never asks for a bank PIN or OTP.
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void authorize(true)}
            >
              {busy ? "Authorizing…" : shieldCopy.approveLabel}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => setStep("source")}>
              Change provider
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => void authorize(false)}
            >
              {shieldCopy.cancelLabel}
            </button>
          </div>
        </div>
      )}

      {step === "processing" && (
        <div className="card center" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <h3>Processing payment via {request.sourceProvider?.shortName ?? "provider"}…</h3>
          <p className="muted" style={{ maxWidth: "44ch" }}>
            Waiting for the provider adapter to confirm the result. UniPay never displays success
            before confirmation.
          </p>
        </div>
      )}

      {step === "result" && (
        <div className="card" role="status" aria-live="polite">
          <div className="center" style={{ padding: "8px 0 18px" }}>
            <StatusBadge status={request.status} />
            <h2 style={{ marginBottom: 4 }}>
              {request.status === "SUCCEEDED" && "Payment succeeded"}
              {request.status === "FAILED" && "Payment failed"}
              {request.status === "CANCELLED" && "Payment cancelled"}
            </h2>
            {request.failReason && (
              <div className="alert-box alert-error" role="alert">
                <ShieldAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{request.failReason}</span>
              </div>
            )}
          </div>

          <div className="row">
            <span>Transaction / request reference</span>
            <span className="mono small">{request.settlementReference ?? request.id}</span>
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
            <span>Source provider</span>
            <span>{request.sourceProvider?.shortName ?? "Not selected"} (Simulated)</span>
          </div>
          <div className="row">
            <span>Destination rail</span>
            <span>{request.destinationProvider.shortName} (Simulated)</span>
          </div>
          <div className="row">
            <span>Date and time</span>
            <span>{when(request.processedAt ?? request.updatedAt)}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Status</span>
            <StatusBadge status={request.status} />
          </div>

          <p className="small muted" style={{ marginTop: 12 }}>
            {request.disclaimer}
          </p>

          {duplicateTestMsg && (
            <div className="alert-box alert-shield" role="status" style={{ marginTop: 8 }}>
              <ShieldCheck size={16} color="#2563EB" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{duplicateTestMsg}</span>
            </div>
          )}

          <div className="actions">
            <Link className="btn btn-primary" to={`/receipt/${request.id}`}>
              View receipt
            </Link>
            <Link className="btn" to="/customer">
              Customer dashboard
            </Link>
            <Link className="btn" to="/customer/history">
              History
            </Link>
            <button type="button" className="btn" onClick={() => navigate("/merchant")}>
              Merchant dashboard
            </button>
            {request.status === "SUCCEEDED" && (
              <button type="button" className="btn" onClick={() => void testDuplicate()}>
                Test duplicate protection
              </button>
            )}
          </div>
        </div>
      )}

      <ProtocolInspector steps={request.protocolSteps} />
    </div>
  );
}
