import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, HandHelping, ShieldAlert, ShieldCheck, Volume2 } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId } from "../format";
import { LOCALES, type Locale } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest } from "../types";

export function AssistedAccessPage() {
  const { data, locale, setLocale } = useDemo();
  const navigate = useNavigate();
  const [lookupInput, setLookupInput] = useState("pr_sample_lunch150");
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [customerConfirmed, setCustomerConfirmed] = useState(false);
  const [loadingReq, setLoadingReq] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shield = LOCALES[locale];

  const loadRequest = async (rawId: string) => {
    const id = extractRequestId(rawId);
    if (!id) {
      setError("Enter a valid UniPay payment link or request ID (pr_…).");
      return;
    }
    setError(null);
    setLoadingReq(true);
    setCustomerConfirmed(false);
    try {
      const req = await api.getRequest(id);
      setRequest(req);
    } catch (err) {
      setRequest(null);
      setError(err instanceof Error ? err.message : "Could not find that payment request.");
    } finally {
      setLoadingReq(false);
    }
  };

  useEffect(() => {
    const sampleId = data?.sampleRequestId;
    if (sampleId) {
      setLookupInput(sampleId);
      void loadRequest(sampleId);
    }
  }, [data?.sampleRequestId]);

  const onLookup = (e: FormEvent) => {
    e.preventDefault();
    void loadRequest(lookupInput);
  };

  const feeEtb = data?.demoConfig.feeEtb ?? 2;

  return (
    <div className="page">
      <div className="kicker">Inclusive Access Prototype</div>
      <h1>Assisted-Access &amp; Safe-Pay Verification</h1>
      <p className="lede">
        Demonstrates how a verified campus shop or pharmacy helper can assist a customer with
        request lookup while keeping payment authorization strictly under the customer&apos;s
        control.
      </p>

      <div className="alert-box alert-shield" style={{ marginTop: 18 }}>
        <ShieldAlert size={18} color="#2563EB" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <div>
          <strong>Prototype scope notice:</strong> Live agent floats, offline settlement, and USSD
          provider fallbacks are not active in this prototype and require formal provider approval.
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card">
          <h3>
            <HandHelping size={18} color="#2563EB" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            1. Helper lookup &amp; language readiness
          </h3>
          <p className="small muted">
            Trusted campus point example: <strong>Campus Gate Pharmacy (Assisted Point)</strong>
          </p>

          <form onSubmit={onLookup} noValidate>
            <div className="field">
              <label htmlFor="assisted-req">Customer&apos;s payment link or request ID</label>
              <input
                id="assisted-req"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="pr_sample_lunch150 or payment URL"
              />
            </div>

            <div className="field">
              <label htmlFor="assisted-lang">Preferred language slot</label>
              <select
                id="assisted-lang"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
              >
                {(Object.keys(LOCALES) as Locale[]).map((code) => (
                  <option key={code} value={code}>
                    {LOCALES[code].localeName}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            <button className="btn btn-navy" type="submit" disabled={loadingReq}>
              {loadingReq ? "Looking up…" : "Load payment request"}
            </button>
          </form>

          <div className="card-subtle" style={{ marginTop: 18 }}>
            <strong className="small" style={{ color: "var(--color-navy)" }}>
              Safeguard rules
            </strong>
            <ul className="small muted" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
              <li>Helper connectivity bridges request lookup only; it never settles offline.</li>
              <li>Zero PIN sharing: never ask for, view, or enter the customer&apos;s PIN/OTP.</li>
              <li>If recipient name or amount mismatches, stop and cancel immediately.</li>
            </ul>
          </div>
        </section>

        <section className="card">
          <h3>
            <Volume2 size={18} color="#2563EB" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            2. Read aloud with customer
          </h3>

          {!request ? (
            <p className="muted small">
              Load a payment request on the left (e.g. <code>pr_sample_lunch150</code>) to display
              its Safe-Pay verification details.
            </p>
          ) : (
            <>
              <div className="alert-box alert-shield" style={{ marginBottom: 14 }}>
                <ShieldCheck size={18} color="#2563EB" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <strong style={{ color: "var(--color-navy)" }}>{shield.safePayTitle}</strong>
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    {shield.safePayRule}
                  </p>
                  {shield.translationNote && (
                    <p className="small muted" style={{ margin: "4px 0 0", fontStyle: "italic" }}>
                      {shield.translationNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="row">
                <span>Recipient merchant</span>
                <strong>{request.merchant.name}</strong>
              </div>
              <div className="row">
                <span>Payment Pointer</span>
                <span className="mono small">{request.merchant.paymentPointer}</span>
              </div>
              <div className="row">
                <span>Description</span>
                <span>{request.description}</span>
              </div>
              <div className="row">
                <span>Requested amount</span>
                <strong className="num">{etb(request.amountEtb)}</strong>
              </div>
              <div className="row">
                <span>Illustrative fee</span>
                <span className="num">{etb(feeEtb)}</span>
              </div>
              <div className="row">
                <span>Reference</span>
                <span className="mono small">{request.merchantReference}</span>
              </div>
              <div className="row" style={{ borderBottom: 0 }}>
                <span>Status</span>
                <StatusBadge status={request.status} />
              </div>

              <label
                htmlFor="customer-verbal-confirm"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 12,
                  border: "1px solid var(--color-border-strong)",
                  cursor: "pointer",
                  background: customerConfirmed ? "var(--color-ok-bg)" : "var(--color-surface)",
                }}
              >
                <input
                  id="customer-verbal-confirm"
                  type="checkbox"
                  checked={customerConfirmed}
                  onChange={(e) => setCustomerConfirmed(e.target.checked)}
                  style={{ width: 20, height: 20, marginTop: 2, accentColor: "var(--color-primary)" }}
                />
                <span className="small" style={{ fontWeight: 600 }}>
                  Customer verbally confirmed merchant name, ETB amount, and fee.
                </span>
              </label>

              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!customerConfirmed}
                  onClick={() => navigate(`/pay/${request.id}`)}
                >
                  <CheckCircle2 size={16} aria-hidden="true" /> Continue to customer authorization{" "}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <Link className="btn" to="/customer">
                  Back to customer
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
