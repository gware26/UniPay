import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, HandHelping, ShieldAlert } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId } from "../format";
import { getCopy, localeLabels, localizeError } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import { UniPayVoiceAssistant } from "../components/UniPayVoiceAssistant";
import type { PaymentRequest } from "../types";

export function AssistedAccessPage() {
  const { data, locale, setLocale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const [lookupInput, setLookupInput] = useState("pr_sample_lunch150");
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [customerConfirmed, setCustomerConfirmed] = useState(false);
  const [loadingReq, setLoadingReq] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRequest = async (rawId: string) => {
    const id = extractRequestId(rawId);
    if (!id) {
      setError(copy.scan.manualLabel);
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
      const msg = err instanceof Error ? err.message : copy.pay.notFoundTitle;
      setError(localizeError(msg, locale));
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
      <div className="kicker">{copy.nav.assisted}</div>
      <h1>{copy.assisted.title}</h1>
      <p className="lede">{copy.assisted.subtitle}</p>

      <div className="notice" style={{ marginTop: 18 }}>
        <ShieldAlert size={18} color="#F59E0B" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span className="small">{copy.assisted.notice}</span>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20, alignItems: "start" }}>
        <section className="card">
          <h3>
            <HandHelping
              size={18}
              color="#F59E0B"
              aria-hidden="true"
              style={{ verticalAlign: "-3px", marginRight: 6 }}
            />
            {copy.assisted.ussdTitle}
          </h3>

          <div className="actions" style={{ marginTop: 10 }} role="group" aria-label="Language selection">
            {(["en", "am", "om"] as const).map((loc) => (
              <button
                key={loc}
                type="button"
                className={`chip ${locale === loc ? "btn-primary" : ""}`}
                onClick={() => setLocale(loc)}
              >
                {localeLabels[loc]}
              </button>
            ))}
          </div>

          <form onSubmit={onLookup} style={{ marginTop: 14 }}>
            <div className="field">
              <label htmlFor="assisted-id">{copy.scan.manualLabel}</label>
              <input
                id="assisted-id"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
              />
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary" type="submit" disabled={loadingReq} style={{ marginTop: 10 }}>
              {copy.scan.resolveBtn}
            </button>
          </form>

          {request && (
            <div style={{ marginTop: 18 }}>
              <div className="row">
                <span>{copy.pay.quoteMerchant}</span>
                <strong>{request.merchant.name}</strong>
              </div>
              <div className="row">
                <span>{copy.merchant.descLabel}</span>
                <span>{request.description}</span>
              </div>
              <div className="row">
                <span>{copy.pay.quoteRequested}</span>
                <strong className="num">{etb(request.amountEtb, locale)}</strong>
              </div>
              <div className="row">
                <span>{copy.pay.quoteFee}</span>
                <span className="num">{etb(feeEtb, locale)}</span>
              </div>
              <div className="row" style={{ borderBottom: 0 }}>
                <span>{copy.receipt.status}</span>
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
                  background: customerConfirmed ? "var(--color-ok-bg)" : "var(--color-surface-muted)",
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
                  {locale === "am"
                    ? "ደንበኛው የነጋዴውን ስም፣ መጠን እና ክፍያ በቃል አረጋግጧል።"
                    : locale === "om"
                      ? "Maamilli maqaa daldalaa, hamma Birrii fi kaffaltii tajaajilaa afaaniin mirkaneesseera."
                      : "Customer confirmed merchant name, ETB amount, and fee."}
                </span>
              </label>

              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!customerConfirmed}
                  onClick={() => navigate(`/pay/${request.id}`)}
                >
                  <CheckCircle2 size={16} aria-hidden="true" /> {copy.pay.approvePayBtn}{" "}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <Link className="btn" to="/customer">
                  {copy.pay.backDashboard}
                </Link>
              </div>
            </div>
          )}
        </section>

        <div>
          {request ? (
            <UniPayVoiceAssistant
              request={request}
              onPromptCancel={() => setCustomerConfirmed(false)}
              onFocusConfirm={() => navigate(`/pay/${request.id}`)}
            />
          ) : (
            <section className="card">
              <p className="muted small">{copy.pay.notFoundBody}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
