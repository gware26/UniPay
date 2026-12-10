import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, LogIn, Store, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { EthiopianGeometricAccent } from "../components/BrandMotif";

export function LandingPage() {
  const { loginDemo } = useDemo();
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
      setError(err instanceof Error ? err.message : "Could not enter demo workspace.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="pub-page" style={{ maxWidth: 960 }}>
      <section style={{ position: "relative", padding: "24px 0 12px" }}>
        <EthiopianGeometricAccent className="hero-motif" />
        <div style={{ position: "relative", zIndex: 1, maxWidth: 640 }}>
          <div className="kicker">UniPay</div>
          <h1 style={{ fontSize: "clamp(32px, 4.4vw, 48px)", marginBottom: 14 }}>
            Different Providers. One Payment Experience.
          </h1>
          <p className="lede" style={{ fontSize: 18 }}>
            Pay and receive payments through one connected platform.
          </p>
        </div>

        {/* Two Clear Entry Points */}
        {error && (
          <div className="alert-box alert-error" role="alert" style={{ marginTop: 18 }}>
            {error}
          </div>
        )}
        <div className="grid grid-2" style={{ marginTop: 32, position: "relative", zIndex: 1 }}>
          <article className="card" style={{ display: "grid", gap: 14, alignContent: "space-between" }}>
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
              <h2 style={{ fontSize: 22, marginBottom: 6 }}>Customer</h2>
              <p className="muted" style={{ margin: 0 }}>
                Make payments across participating providers with one scan.
              </p>
            </div>
            <div className="actions" style={{ marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy !== null}
                onClick={() => void enterDemo("customer")}
              >
                {busy === "customer" ? "Signing in…" : "Continue as Customer"}{" "}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              <Link className="btn" to="/login">
                <LogIn size={14} aria-hidden="true" /> Sign in
              </Link>
            </div>
          </article>

          <article className="card" style={{ display: "grid", gap: 14, alignContent: "space-between" }}>
            <div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "var(--color-surface-muted)",
                  color: "var(--color-navy)",
                  display: "grid",
                  placeItems: "center",
                  marginBottom: 14,
                }}
              >
                <Store size={22} aria-hidden="true" />
              </div>
              <h2 style={{ fontSize: 22, marginBottom: 6 }}>Merchant</h2>
              <p className="muted" style={{ margin: 0 }}>
                Accept payments with QR codes and track confirmations live.
              </p>
            </div>
            <div className="actions" style={{ marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-navy"
                disabled={busy !== null}
                onClick={() => void enterDemo("merchant")}
              >
                {busy === "merchant" ? "Signing in…" : "Continue as Merchant"}{" "}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              <Link className="btn" to="/register">
                Create Account
              </Link>
            </div>
          </article>
        </div>

        <div
          className="card-subtle"
          style={{
            marginTop: 22,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span className="small muted">
            Evaluators can launch either demo dashboard above or sign in at <strong>/login</strong>.
          </span>
          <div style={{ display: "flex", gap: 10 }}>
            <Link className="chip" to="/demo" style={{ textDecoration: "none" }}>
              Demo Access
            </Link>
            <Link className="chip" to="/simulator" style={{ textDecoration: "none" }}>
              Sandbox Controls
            </Link>
            <Link className="chip" to="/architecture" style={{ textDecoration: "none" }}>
              Technical Info
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
