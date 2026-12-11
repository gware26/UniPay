import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, ShieldAlert, Store, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { getCopy, localizeError } from "../i18n";

export function QuickDemoPage() {
  const { loginDemo, reset, locale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const launchRole = async (role: "customer" | "merchant") => {
    setBusy(role);
    setError(null);
    try {
      await loginDemo(role);
      navigate(role === "merchant" ? "/merchant" : "/customer");
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="page" style={{ maxWidth: 880 }}>
      <div className="page-head">
        <div>
          <span className="kicker">{copy.auth.demoHeading}</span>
          <h1>{copy.auth.demoHeading}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {copy.brand.subtitle}
          </p>
        </div>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={async () => {
            setBusy("reset");
            try {
              await reset();
            } finally {
              setBusy(null);
            }
          }}
        >
          {busy === "reset" ? "..." : copy.simulator.resetBtn}
        </button>
      </div>

      {error && (
        <div className="notice bad" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="grid grid-2">
        <section className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <Wallet size={20} color="#F59E0B" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>{copy.auth.demoCustomerTitle}</h2>
          </div>
          <p className="muted">{copy.auth.demoCustomerDesc}</p>
          <div className="mono small" style={{ marginBottom: 14 }}>
            customer@unipay.demo · Demo@123
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy !== null}
            onClick={() => void launchRole("customer")}
          >
            {busy === "customer" ? copy.auth.signingIn : copy.auth.continueCustomer}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </section>

        <section className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <Store size={20} color="#10B981" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>{copy.auth.demoMerchantTitle}</h2>
          </div>
          <p className="muted">{copy.auth.demoMerchantDesc}</p>
          <div className="mono small" style={{ marginBottom: 14 }}>
            merchant@unipay.demo · Demo@123
          </div>
          <button
            type="button"
            className="btn btn-navy"
            disabled={busy !== null}
            onClick={() => void launchRole("merchant")}
          >
            {busy === "merchant" ? copy.auth.signingIn : copy.auth.continueMerchant}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </section>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <CheckCircle2 size={18} color="#10B981" aria-hidden="true" />
          <h3 style={{ margin: 0 }}>{copy.landing.howItWorksTitle}</h3>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {copy.landing.step1Title}: {copy.landing.step1Desc} · {copy.landing.step2Title}:{" "}
          {copy.landing.step2Desc} · {copy.landing.step3Title}: {copy.landing.step3Desc}
        </p>
        <div className="actions">
          <Link className="btn btn-primary" to="/pay/req-ju-lunch-150">
            {copy.customer.openDemoRequest}
          </Link>
          <Link className="btn" to="/login">
            {copy.auth.signInBtn}
          </Link>
        </div>
      </section>

      <div className="notice" style={{ marginTop: 16 }}>
        <ShieldAlert size={16} color="#F59E0B" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span className="small muted">{copy.banner.notice}</span>
      </div>
    </div>
  );
}
