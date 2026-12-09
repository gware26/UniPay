import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { LOCALES, type Locale } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest, Provider } from "../types";

type Step = "details" | "source" | "review" | "processing" | "result";

const STEP_LIST: { key: Step; label: string }[] = [
  { key: "details", label: "1. Request" },
  { key: "source", label: "2. Source" },
  { key: "review", label: "3. Safe-Pay Quote" },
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
      <div className="page card">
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
  if (!request) {
    return (
      <div className="page center" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Resolving payment request…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <p className="kicker">Customer-controlled payment</p>
      <h1>{request.merchant.name}</h1>
      <p className="muted">{request.description}</p>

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
        <div className="card card-accent">
          <h3>Payment request details</h3>
          <div className="row">
            <span>Merchant</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>Payment identity</span>
            <span className="mono small">{request.merchant.paymentPointer}</span>
          </div>
          <div className="row">
            <span>Destination provider</span>
            <span>{request.destinationProvider.shortName} (simulated)</span>
          </div>
          <div className="row">
            <span>Requested amount</span>
            <strong className="num">{etb(request.amountEtb)}</strong>
          </div>
          <div className="row">
            <span>Reference</span>
            <span className="mono small">{request.merchantReference}</span>
          </div>
          <div className="row">
            <span>Request ID</span>
            <span className="mono small">{request.id}</span>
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
        <div className="card card-accent">
          <h3>Select a simulated payment source</h3>
          <p className="small muted">
            These options are illustrative. They are not live provider logins.
          </p>
          <div className="grid" style={{ marginTop: 12 }} role="radiogroup" aria-label="Payment source">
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
                    <strong>{p.shortName} — Simulated provider</strong>
                    <div className="small muted">{p.name}</div>
                    <div className="small muted">{p.description}</div>
                  </div>
                  {selected && <CheckCircle2 size={20} color="#0f766e" aria-hidden="true" />}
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
        <div className="card card-accent">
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
            <div>
              <label htmlFor="shield-lang" className="skip">
                Safe-Pay Shield language
              </label>
              <select
                id="shield-lang"
                aria-label="Safe-Pay Shield language"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                style={{
                  minHeight: 40,
                  border: "1px solid var(--color-border)",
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
          </div>

          <div className="alert-box alert-shield" style={{ marginBottom: 16 }}>
            <ShieldCheck size={18} color="#0f766e" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong style={{ color: "var(--color-primary)" }}>{shieldCopy.safePayTitle}</strong>
              <p className="small muted" style={{ margin: "4px 0 0" }}>
                {shieldCopy.safePayRule}
              </p>
            </div>
          </div>

          <div className="row">
            <span>Destination merchant</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>Merchant payment identity</span>
            <span className="mono small">{request.merchant.paymentPointer}</span>
          </div>
          <div className="row">
            <span>Source provider</span>
            <span>{request.sourceProvider?.shortName} (simulated)</span>
          </div>
          <div className="row">
            <span>Destination provider</span>
            <span>{request.destinationProvider.shortName} (simulated)</span>
          </div>
          <div className="row">
            <span>Payment reference</span>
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
            <strong className="num" style={{ fontSize: 18 }}>
              {etb(Number(request.quote.debitAmount.value) / 100)}
            </strong>
          </div>
          <p className="small muted">
            Fee is a configurable demo value, not an actual CBE or Telebirr tariff. Authorization is
            simulated — UniPay never asks for a bank PIN, password, or OTP.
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
          <h3>Processing your demo payment…</h3>
          <p className="muted" style={{ maxWidth: "44ch" }}>
            Waiting for the simulated provider adapter to confirm settlement. Success is never
            shown before confirmation.
          </p>
        </div>
      )}

      {step === "result" && (
        <div className="card card-accent" role="status" aria-live="polite">
          <div className="center" style={{ padding: "8px 0 18px" }}>
            <StatusBadge status={request.status} />
            <h2 style={{ marginBottom: 4 }}>
              {request.status === "SUCCEEDED" && "Demo payment succeeded"}
              {request.status === "FAILED" && "Demo payment failed"}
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
            <span>{request.sourceProvider?.shortName ?? "Not selected"} (simulated)</span>
          </div>
          <div className="row">
            <span>Destination provider</span>
            <span>{request.destinationProvider.shortName} (simulated)</span>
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
              <ShieldCheck size={16} color="#0f766e" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{duplicateTestMsg}</span>
            </div>
          )}

          <div className="actions">
            <Link className="btn btn-primary" to={`/receipt/${request.id}`}>
              View receipt
            </Link>
            <Link className="btn" to="/customer">
              Return to dashboard
            </Link>
            <Link className="btn" to="/customer/history">
              Transaction history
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
    </div>
  );
}
