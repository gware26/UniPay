import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Play, Store, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { EthiopianGeometricAccent } from "../components/BrandMotif";

export function LandingPage() {
  const { data, loginAsCustomer, loginAsMerchant } = useDemo();
  const navigate = useNavigate();

  const enterCustomer = () => {
    loginAsCustomer(data?.customer.id || "cst_abebe");
    navigate("/customer");
  };

  const enterMerchant = () => {
    loginAsMerchant(data?.merchant.id || "mch_ju_cafeteria");
    navigate("/merchant");
  };

  return (
    <div className="pub-page" style={{ maxWidth: 960 }}>
      {/* Clean Hero */}
      <section style={{ position: "relative", padding: "24px 0 12px" }}>
        <EthiopianGeometricAccent className="hero-motif" />
        <div style={{ position: "relative", zIndex: 1, maxWidth: 640 }}>
          <div className="kicker">UniPay Ethiopia</div>
          <h1 style={{ fontSize: "clamp(32px, 4.4vw, 48px)", marginBottom: 14 }}>
            Different Providers. One Payment Experience.
          </h1>
          <p className="lede" style={{ fontSize: 18 }}>
            Pay and receive payments through one connected platform.
          </p>
        </div>

        {/* Two Clear Entry Points */}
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
                Make payments from your preferred provider with one scan.
              </p>
            </div>
            <div className="actions" style={{ marginTop: 6 }}>
              <button type="button" className="btn btn-primary" onClick={enterCustomer}>
                Open Customer Wallet <ArrowRight size={15} aria-hidden="true" />
              </button>
              <Link className="btn" to="/pay/pr_sample_lunch150">
                <Play size={14} aria-hidden="true" /> Pay 150 ETB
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
                Accept payments with instant QR codes and track received funds.
              </p>
            </div>
            <div className="actions" style={{ marginTop: 6 }}>
              <button type="button" className="btn btn-navy" onClick={enterMerchant}>
                Open Merchant POS <ArrowRight size={15} aria-hidden="true" />
              </button>
              <Link className="btn" to="/auth">
                Sign in / Register
              </Link>
            </div>
          </article>
        </div>

        {/* Concise Utility Bar */}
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
            Preloaded scenario: Pay <strong>150 ETB</strong> to <strong>Jimma University Cafeteria</strong>{" "}
            using simulated providers.
          </span>
          <div style={{ display: "flex", gap: 10 }}>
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
