import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, LogIn, QrCode, ShieldCheck, Store, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { getCopy, localizeError } from "../i18n";
import { EthiopianGeometricAccent } from "../components/BrandMotif";

export function LandingPage() {
  const { loginDemo, locale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"customer" | "merchant" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enterDemo = async (role: "customer" | "merchant") => {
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
    <div className="pub-page" style={{ maxWidth: 1000 }}>
      <section style={{ position: "relative", padding: "24px 0 12px" }}>
        <EthiopianGeometricAccent className="hero-motif" />
        <div style={{ position: "relative", zIndex: 1, maxWidth: 680 }}>
          <div className="kicker">{copy.landing.eyebrow}</div>
          <h1 style={{ fontSize: "clamp(30px, 4.2vw, 44px)", marginBottom: 14 }}>
            {copy.landing.title}
          </h1>
          <p className="lede" style={{ fontSize: 17 }}>
            {copy.landing.lead}
          </p>
        </div>

        {error && (
          <div className="notice bad" role="alert" style={{ marginTop: 18 }}>
            {error}
          </div>
        )}

        <div className="grid grid-2" style={{ marginTop: 28, position: "relative", zIndex: 1 }}>
          <article className="card" style={{ display: "grid", gap: 16, alignContent: "space-between" }}>
            <div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "var(--color-primary-soft)",
                  color: "var(--color-primary)",
                  display: "grid",
                  placeItems: "center",
                  marginBottom: 14,
                }}
              >
                <Wallet size={22} aria-hidden="true" />
              </div>
              <h2 style={{ fontSize: 21, marginBottom: 6 }}>{copy.landing.customerEntry}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {copy.auth.demoCustomerDesc}
              </p>
            </div>
            <div className="actions" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy !== null}
                onClick={() => void enterDemo("customer")}
              >
                {busy === "customer" ? copy.auth.signingIn : copy.auth.continueCustomer}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              <Link className="btn" to="/login">
                <LogIn size={14} aria-hidden="true" /> {copy.landing.signInLink}
              </Link>
            </div>
          </article>

          <article className="card" style={{ display: "grid", gap: 16, alignContent: "space-between" }}>
            <div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "var(--color-ok-bg)",
                  color: "var(--color-ok-text)",
                  display: "grid",
                  placeItems: "center",
                  marginBottom: 14,
                }}
              >
                <Store size={22} aria-hidden="true" />
              </div>
              <h2 style={{ fontSize: 21, marginBottom: 6 }}>{copy.landing.merchantEntry}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {copy.auth.demoMerchantDesc}
              </p>
            </div>
            <div className="actions" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-navy"
                disabled={busy !== null}
                onClick={() => void enterDemo("merchant")}
              >
                {busy === "merchant" ? copy.auth.signingIn : copy.auth.continueMerchant}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              <Link className="btn" to="/register">
                {copy.landing.registerLink}
              </Link>
            </div>
          </article>
        </div>

        <section style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 20, marginBottom: 14 }}>{copy.landing.howItWorksTitle}</h2>
          <div className="grid grid-3">
            <div className="card-subtle">
              <QrCode size={18} color="#F59E0B" aria-hidden="true" style={{ marginBottom: 8 }} />
              <strong style={{ display: "block", marginBottom: 4 }}>{copy.landing.step1Title}</strong>
              <p className="small muted" style={{ margin: 0 }}>
                {copy.landing.step1Desc}
              </p>
            </div>
            <div className="card-subtle">
              <Wallet size={18} color="#10B981" aria-hidden="true" style={{ marginBottom: 8 }} />
              <strong style={{ display: "block", marginBottom: 4 }}>{copy.landing.step2Title}</strong>
              <p className="small muted" style={{ margin: 0 }}>
                {copy.landing.step2Desc}
              </p>
            </div>
            <div className="card-subtle">
              <CheckCircle2 size={18} color="#F59E0B" aria-hidden="true" style={{ marginBottom: 8 }} />
              <strong style={{ display: "block", marginBottom: 4 }}>{copy.landing.step3Title}</strong>
              <p className="small muted" style={{ margin: 0 }}>
                {copy.landing.step3Desc}
              </p>
            </div>
          </div>
        </section>

        <div className="notice" style={{ marginTop: 24 }}>
          <ShieldCheck size={18} color="#10B981" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong style={{ display: "block", fontSize: 14 }}>{copy.landing.honestNoteTitle}</strong>
            <span className="small muted">{copy.landing.honestNoteBody}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
