import { Link } from "react-router-dom";
import { ArrowRight, Code2, Lock, QrCode, ShieldCheck, Store, Wallet } from "lucide-react";
import { EthiopianGeometricAccent } from "../components/BrandMotif";

export function LandingPage() {
  return (
    <div className="pub-page">
      {/* Calm, Immediate Hero */}
      <section className="hero-grid">
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="kicker">UniPay Ethiopia · Open Payments</div>
          <h1>One Payment Identity. Any Provider.</h1>
          <p className="lede">
            Customers pay campus merchants with one QR code from their preferred bank or wallet —
            and merchants reconcile everything in one dashboard.
          </p>

          <div className="actions" style={{ marginTop: 24 }}>
            <Link className="btn btn-primary" to="/pay/pr_sample_lunch150">
              Try 150 ETB Checkout <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="btn btn-navy" to="/merchant">
              <Store size={16} aria-hidden="true" /> Merchant POS
            </Link>
            <Link className="btn" to="/auth">
              Sign In
            </Link>
          </div>

          <div className="trust-strip" aria-label="Key principles">
            <span className="trust-pill">
              <Lock size={13} color="#2563EB" aria-hidden="true" />
              Zero PINs collected
            </span>
            <span className="trust-pill">
              <ShieldCheck size={13} color="#2563EB" aria-hidden="true" />
              Customer consent first
            </span>
          </div>
        </div>

        {/* Clean Single Preview Card */}
        <div style={{ position: "relative" }}>
          <EthiopianGeometricAccent className="hero-motif" />
          <aside className="hero-preview" aria-label="Sample checkout card">
            <div className="hero-preview-dark">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12,
                  color: "#93C5FD",
                  marginBottom: 8,
                }}
              >
                <span>CAMPUS CHECKOUT</span>
                <span className="mono">$unipay.sandbox/ju-cafeteria</span>
              </div>
              <div style={{ fontSize: 14, color: "#CBD5E1" }}>Jimma University Cafeteria</div>
              <div
                className="num"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 34,
                  fontWeight: 800,
                  marginTop: 4,
                }}
              >
                150.00 ETB
              </div>
            </div>

            <div className="row">
              <span>Pay from</span>
              <strong>Simulated Bank A</strong>
            </div>
            <div className="row">
              <span>Service fee</span>
              <span className="num">2.00 ETB</span>
            </div>
            <div className="row" style={{ borderBottom: 0 }}>
              <span>Total</span>
              <strong className="num" style={{ color: "var(--color-primary)" }}>
                152.00 ETB
              </strong>
            </div>
            <div className="actions" style={{ marginTop: 14 }}>
              <Link className="btn btn-primary" style={{ width: "100%" }} to="/pay/pr_sample_lunch150">
                Open Live Flow <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* Simple 3-Step Flow */}
      <section style={{ marginTop: 44 }}>
        <div className="kicker">Simple Flow</div>
        <h2>Three Steps to Pay</h2>
        <div className="grid grid-3" style={{ marginTop: 14 }}>
          <div className="card">
            <QrCode size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>1. Merchant creates QR</h3>
            <p className="small muted" style={{ margin: 0 }}>
              Enter an ETB amount and share one QR code — no separate terminal needed per wallet.
            </p>
          </div>
          <div className="card">
            <Wallet size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>2. Customer approves</h3>
            <p className="small muted" style={{ margin: 0 }}>
              Pick a provider, check the fee upfront, and tap approve with zero PIN entry here.
            </p>
          </div>
          <div className="card">
            <Store size={20} color="#16A34A" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>3. Instant confirmation</h3>
            <p className="small muted" style={{ margin: 0 }}>
              Both sides get a digital receipt and transactions reconcile in one merchant ledger.
            </p>
          </div>
        </div>
      </section>

      {/* Clean Footer Strip */}
      <section
        className="card"
        style={{
          marginTop: 32,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <strong style={{ color: "var(--color-navy)", fontSize: 16 }}>
            Want to see the Open Payments protocol &amp; Interledger testnet?
          </strong>
          <p className="small muted" style={{ margin: "4px 0 0" }}>
            Inspect live wallet metadata, GNAP flows, and how UniPay complements EthSwitch.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="btn" to="/simulator">
            <Code2 size={15} aria-hidden="true" /> Provider Console
          </Link>
          <Link className="btn btn-navy" to="/architecture">
            How It Works
          </Link>
        </div>
      </section>
    </div>
  );
}
