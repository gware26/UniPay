import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { LOCALES, type Locale } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest, Provider } from "../types";

type Step = "details" | "source" | "review" | "processing" | "result";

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
        <p className="error">{error}</p>
        <Link className="btn" to="/customer">
          Back to customer dashboard
        </Link>
      </div>
    );
  }
  if (!request) return <div className="page center">Resolving payment request…</div>;

  return (
    <div className="page">
      <p className="kicker">Customer-controlled payment</p>
      <h1>{request.merchant.name}</h1>
      <p className="muted">{request.description}</p>

      {step === "details" && (
        <div className="card">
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
            <span>Amount</span>
            <strong>{etb(request.amountEtb)}</strong>
          </div>
          <div className="row">
            <span>Reference</span>
            <span className="mono small">{request.merchantReference}</span>
          </div>
          <div className="row">
            <span>Request ID</span>
            <span className="mono small">{request.id}</span>
          </div>
          <div className="row">
            <span>Status</span>
            <StatusBadge status={request.status} />
          </div>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button className="btn btn-primary" onClick={() => setStep("source")}>
              Select payment source
            </button>
            <button className="btn btn-danger" disabled={busy} onClick={() => void authorize(false)}>
              Cancel payment
            </button>
          </div>
        </div>
      )}

      {step === "source" && (
        <div className="card">
          <h3>Select a simulated payment source</h3>
          <p className="small muted">
            These options are illustrative. They are not live provider logins.
          </p>
          <div className="grid" style={{ marginTop: 12 }}>
            {providers.map((p) => (
              <button
                type="button"
                key={p.id}
                className={`provider ${sourceId === p.id ? "selected" : ""}`}
                onClick={() => setSourceId(p.id)}
              >
                <div>
                  <strong>
                    {p.shortName} — Simulated provider
                  </strong>
                  <div className="small muted">{p.name}</div>
                  <div className="small muted">{p.description}</div>
                </div>
              </button>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button
              className="btn btn-primary"
              disabled={!sourceId || busy}
              onClick={() => void quote()}
            >
              Get quote
            </button>
            <button className="btn" onClick={() => setStep("details")}>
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
              marginBottom: 12,
            }}
          >
            <h3 style={{ margin: 0 }}>Review quote &amp; authorize</h3>
            <select
              aria-label="Safe-Pay Shield language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              style={{
                border: "1px solid var(--line)",
                borderRadius: 10,
                padding: "6px 10px",
                fontSize: 13,
              }}
            >
              {(Object.keys(LOCALES) as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALES[code].localeName}
                </option>
              ))}
            </select>
          </div>

          <div
            style={{
              background: "#f0fdfa",
              border: "1px solid #99f6e4",
              borderRadius: 12,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <strong style={{ color: "var(--teal)", display: "flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={16} /> {shieldCopy.safePayTitle}
            </strong>
            <p className="small muted" style={{ margin: "4px 0 0" }}>
              {shieldCopy.safePayRule}
            </p>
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
            <span>{etb(request.amountEtb)}</span>
          </div>
          <div className="row">
            <span>Illustrative service fee</span>
            <span>{etb(Number(request.quote.feeAmount.value) / 100)}</span>
          </div>
          <div className="row">
            <span>Total amount</span>
            <strong>{etb(Number(request.quote.debitAmount.value) / 100)}</strong>
          </div>
          <p className="small muted">
            Fee is a configurable demo value, not an actual CBE or Telebirr tariff. Authorization is
            simulated — UniPay never asks for a bank PIN, password, or OTP.
          </p>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void authorize(true)}
            >
              {shieldCopy.approveLabel}
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() => setStep("source")}
            >
              Change provider
            </button>
            <button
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
        <div className="card center">
          <div className="spinner" aria-hidden />
          <h3>Processing your demo payment…</h3>
          <p className="muted">
            Waiting for the simulated provider adapter to confirm settlement. Success is never
            shown before confirmation.
          </p>
        </div>
      )}

      {step === "result" && (
        <div className="card">
          <div className="center" style={{ padding: "12px 0 18px" }}>
            <StatusBadge status={request.status} />
            <h2>
              {request.status === "SUCCEEDED" && "Demo payment succeeded"}
              {request.status === "FAILED" && "Demo payment failed"}
              {request.status === "CANCELLED" && "Payment cancelled"}
            </h2>
            {request.failReason && <p className="error">{request.failReason}</p>}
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
            <strong>{etb(request.amountEtb)}</strong>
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
          <div className="row">
            <span>Status</span>
            <StatusBadge status={request.status} />
          </div>

          <p className="small muted" style={{ marginTop: 12 }}>
            {request.disclaimer}
          </p>

          {duplicateTestMsg && (
            <p className="oktext small" style={{ marginTop: 8 }}>
              {duplicateTestMsg}
            </p>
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
            <button className="btn" type="button" onClick={() => navigate("/merchant")}>
              Merchant dashboard
            </button>
            {request.status === "SUCCEEDED" && (
              <button className="btn" type="button" onClick={() => void testDuplicate()}>
                Test duplicate protection
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
