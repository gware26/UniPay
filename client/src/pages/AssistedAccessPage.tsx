import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, HandHelping, ShieldAlert, ShieldCheck, Volume2 } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId } from "../format";
import { LOCALES, type Locale } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest } from "../types";

const ASSISTED_COPY: Record<
  Locale,
  {
    stepTitle: string;
    readAloudIntro: string;
    confirmCheck: string;
    zeroPinNote: string;
  }
> = {
  en: {
    stepTitle: "Read aloud with customer (English)",
    readAloudIntro: "Verify these exact details with the customer before handing back control:",
    confirmCheck: "Customer confirmed merchant name, ETB amount, and fee verbally.",
    zeroPinNote:
      "Agent rule: Never ask for, view, enter, or store the customer's bank PIN, password, or OTP.",
  },
  am: {
    stepTitle: "ለደንበኛው ጮክ ብለው ያንብቡ (Amharic)",
    readAloudIntro: "ደንበኛው ከማጽደቁ በፊት እነዚህን ዝርዝሮች በጋራ ያረጋግጡ:",
    confirmCheck: "ደንበኛው የነጋዴውን ስም፣ የብር መጠን እና የአገልግሎት ክፍያ አረጋግጧል።",
    zeroPinNote:
      "የወኪል ህግ: የደንበኛውን የባንክ PIN፣ የይለፍ ቃል ወይም OTP በፍጹም አይጠይቁ ወይም አይመልከቱ።",
  },
  om: {
    stepTitle: "Maamilaaf sagalee ol kaasanii dubbisaa (Afaan Oromo)",
    readAloudIntro: "Osoo maamilli hin mirkaneessin dura odeeffannoo kana waliin mirkaneessaa:",
    confirmCheck: "Maamilli maqaa daldalaa, maallaqa ETB fi kaffaltii tajaajilaa mirkaneesseera.",
    zeroPinNote:
      "Seera bakka bu'aa: PIN baankii, jecha iccitii ykn OTP maamilaa gonkumaa hin gaafatinaa, hin ilaalinaa.",
  },
};

export function AssistedAccessPage() {
  const { data, locale, setLocale } = useDemo();
  const navigate = useNavigate();
  const [lookupInput, setLookupInput] = useState("pr_sample_lunch150");
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [customerConfirmed, setCustomerConfirmed] = useState(false);
  const [loadingReq, setLoadingReq] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shield = LOCALES[locale];
  const assisted = ASSISTED_COPY[locale];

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
      <h1>Assisted-Access &amp; Safe-Pay Shield</h1>
      <p className="lede">
        Demonstrates how a verified campus pharmacy or shop helper can assist a customer with
        limited mobile data or digital-payment familiarity — while keeping authorization strictly
        under the customer&apos;s control.
      </p>

      <div className="alert-box alert-shield" style={{ marginTop: 18 }}>
        <ShieldAlert size={18} color="#0f766e" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <div>
          <strong>Prototype scope notice:</strong> This screen illustrates the assisted-access
          workflow from Group 4&apos;s proposal. Live agent floats, offline settlement, and USSD
          provider fallbacks are not active in this demo and require formal provider authorization.
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card card-accent">
          <h3>
            <HandHelping size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            1. Agent lookup &amp; language selection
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
              <label htmlFor="assisted-lang">Customer&apos;s preferred language</label>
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

          <div
            style={{
              marginTop: 18,
              padding: 14,
              borderRadius: 12,
              background: "var(--color-surface-muted)",
              border: "1px solid var(--color-border-subtle)",
            }}
          >
            <strong className="small" style={{ color: "var(--color-navy)" }}>
              Safeguard rules
            </strong>
            <ul className="small muted" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
              <li>Agent connectivity bridges request lookup only; it never settles offline.</li>
              <li>{assisted.zeroPinNote}</li>
              <li>If recipient name or amount mismatches, stop and cancel immediately.</li>
            </ul>
          </div>
        </section>

        <section className="card card-accent">
          <h3>
            <Volume2 size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            2. {assisted.stepTitle}
          </h3>

          {!request ? (
            <p className="muted small">
              Load a payment request on the left (e.g. <code>pr_sample_lunch150</code>) to display
              its Safe-Pay Shield read-aloud card.
            </p>
          ) : (
            <>
              <p className="small muted">{assisted.readAloudIntro}</p>

              <div className="alert-box alert-shield" style={{ marginBottom: 14 }}>
                <ShieldCheck size={18} color="#0f766e" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <strong style={{ color: "var(--color-primary)" }}>{shield.safePayTitle}</strong>
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    {shield.safePayRule}
                  </p>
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
                <span>Item / description</span>
                <span>{request.description}</span>
              </div>
              <div className="row">
                <span>Requested amount</span>
                <strong className="num">{etb(request.amountEtb)}</strong>
              </div>
              <div className="row">
                <span>Illustrative demo fee</span>
                <span className="num">{etb(feeEtb)}</span>
              </div>
              <div className="row">
                <span>Reference</span>
                <span className="mono small">{request.merchantReference}</span>
              </div>
              <div className="row" style={{ borderBottom: 0 }}>
                <span>Current status</span>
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
                  border: "1px solid var(--color-border)",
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
                  {assisted.confirmCheck}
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
