import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Code2,
  Lock,
  QrCode,
  ShieldCheck,
  Sliders,
  Store,
  Wallet,
} from "lucide-react";
import { EthiopianGeometricAccent } from "../components/BrandMotif";

export function LandingPage() {
  return (
    <div className="pub-page">
      {/* Editorial Hero */}
      <section className="hero-grid">
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="kicker">One Connected Payment Ecosystem</div>
          <h1>Different Financial Providers. One Connected Payment Experience.</h1>
          <p className="lede">
            UniPay brings customers, merchants, and participating financial service providers
            together through one unified payment coordination platform — complementing Ethiopia&apos;s
            existing EthSwitch and EIPS infrastructure.
          </p>
          <div className="trust-strip" aria-label="Core safeguards">
            <span className="trust-pill">
              <Lock size={14} color="#2563EB" aria-hidden="true" />
              Zero PIN or OTP collection
            </span>
            <span className="trust-pill">
              <ShieldCheck size={14} color="#2563EB" aria-hidden="true" />
              Complements EthSwitch / EIPS
            </span>
            <span className="trust-pill">
              <CheckCircle2 size={14} color="#16A34A" aria-hidden="true" />
              Unified merchant ledger
            </span>
          </div>
          <div className="actions">
            <Link className="btn btn-primary" to="/demo">
              Start Guided Walkthrough <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="btn btn-navy" to="/merchant">
              <Store size={16} aria-hidden="true" /> Merchant Dashboard
            </Link>
            <Link className="btn" to="/auth">
              Sign In
            </Link>
          </div>
        </div>

        {/* Product Interface Preview + Subtle Ethiopian Geometric Motif */}
        <div style={{ position: "relative" }}>
          <EthiopianGeometricAccent className="hero-motif" />
          <aside className="hero-preview" aria-label="Product interface preview">
            <div className="hero-preview-dark">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 12,
                  color: "#93C5FD",
                  marginBottom: 8,
                }}
              >
                <span>SAFE-PAY CHECKOUT PREVIEW</span>
                <span className="mono">$unipay.sandbox/ju-cafeteria</span>
              </div>
              <div style={{ fontSize: 14, color: "#CBD5E1" }}>Jimma University Cafeteria</div>
              <div
                className="num"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 32,
                  fontWeight: 800,
                  marginTop: 4,
                }}
              >
                150.00 ETB
              </div>
              <div style={{ fontSize: 13, color: "#94A3B8", marginTop: 4 }}>
                Lunch · Ref JU-LUNCH-150
              </div>
            </div>

            <div className="row">
              <span>Selected source</span>
              <strong>Simulated Bank A</strong>
            </div>
            <div className="row">
              <span>Settlement rail</span>
              <strong>Simulated Wallet B</strong>
            </div>
            <div className="row">
              <span>Illustrative fee</span>
              <span className="num">2.00 ETB</span>
            </div>
            <div className="row" style={{ borderBottom: 0 }}>
              <span>Total debit</span>
              <strong className="num" style={{ color: "var(--color-primary)" }}>
                152.00 ETB
              </strong>
            </div>
            <div className="actions" style={{ marginTop: 14 }}>
              <Link
                className="btn btn-primary"
                style={{ width: "100%" }}
                to="/pay/pr_sample_lunch150"
              >
                Run 150 ETB Sample Payment <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* Visual Ecosystem Connection */}
      <section className="card" style={{ marginTop: 28 }}>
        <div className="kicker">Coordinated Architecture</div>
        <h2>Connecting Customers, Merchants, and Participating Providers</h2>
        <p className="muted" style={{ maxWidth: "68ch" }}>
          UniPay is not three separate apps. It is one coordination layer where customers choose a
          supported source, merchants manage multi-channel reconciliation, and providers integrate
          through standardized adapters.
        </p>

        <div className="eco-diagram">
          <div className="eco-node">
            <Wallet size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Customers</h3>
            <p className="small muted" style={{ margin: 0 }}>
              Scan QR or open link, pick Simulated Bank A or Simulated Wallet B, verify fees, and
              authorize explicitly.
            </p>
          </div>
          <ArrowRight size={20} color="#64748B" aria-hidden="true" style={{ margin: "0 auto" }} />
          <div className="eco-node eco-node-center">
            <ShieldCheck size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>UniPay Coordination Engine</h3>
            <p className="small muted" style={{ margin: 0 }}>
              Enforces state transitions, duplicate protection, quotes, audit logs, and Open
              Payments abstractions.
            </p>
          </div>
          <ArrowRight size={20} color="#64748B" aria-hidden="true" style={{ margin: "0 auto" }} />
          <div className="eco-node">
            <Store size={20} color="#101B35" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Merchants &amp; Providers</h3>
            <p className="small muted" style={{ margin: 0 }}>
              Confirmed payments, daily/monthly analytics, CSV reconciliation, and pluggable{" "}
              <code>PaymentProvider</code> adapters.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section style={{ marginTop: 48 }}>
        <div className="kicker">End-to-End Workflow</div>
        <h2>How UniPay Works</h2>
        <div className="steps" style={{ marginTop: 16 }}>
          {[
            ["1", "Merchant request", "Create an ETB request with QR code and payment link."],
            ["2", "Resolve pointer", "Customer scans QR or opens link to load merchant details."],
            ["3", "Select source", "Choose Simulated Bank A or Simulated Wallet B as funding source."],
            ["4", "Review & authorize", "Inspect quote, disclosed fee, and authorize safely."],
            ["5", "Confirm & reconcile", "Merchant settles and reconciles across channels."],
          ].map(([n, t, d]) => (
            <div className="step" key={n}>
              <b>{n}</b>
              <div style={{ fontWeight: 700, color: "var(--color-navy)" }}>{t}</div>
              <p className="small muted" style={{ margin: "6px 0 0" }}>
                {d}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Three Participant Benefits */}
      <section style={{ marginTop: 48 }}>
        <div className="kicker">Ecosystem Value</div>
        <h2>Designed for Every Participant</h2>
        <div className="grid grid-3" style={{ marginTop: 16 }}>
          <article className="card">
            <QrCode size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 12 }}>Customer Benefits</h3>
            <p className="small muted" style={{ marginBottom: 0 }}>
              One consistent checkout flow across participating providers with transparent fee
              quotes, explicit consent, digital receipts, and searchable history.
            </p>
          </article>
          <article className="card">
            <Store size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 12 }}>Merchant Benefits</h3>
            <p className="small muted" style={{ marginBottom: 0 }}>
              Accept payments from different simulated customer channels into one dashboard with
              daily/monthly summaries, filters, and CSV reconciliation.
            </p>
          </article>
          <article className="card">
            <Code2 size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ marginTop: 12 }}>Provider &amp; Developer Layer</h3>
            <p className="small muted" style={{ marginBottom: 0 }}>
              Standardized <code>PaymentProvider</code> adapters (<code>DemoBankAAdapter</code>,{" "}
              <code>DemoWalletBAdapter</code>) mapped to Open Payments concepts and future EthSwitch
              / Rafiki integrations.
            </p>
          </article>
        </div>
      </section>

      {/* Trust & Infrastructure Coexistence */}
      <section className="card" style={{ marginTop: 48 }}>
        <div className="grid grid-2" style={{ alignItems: "center" }}>
          <div>
            <div className="kicker">Trust, Security &amp; Honest Scope</div>
            <h2>Built to Complement National Infrastructure</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              UniPay is not a bank, does not hold deposits, and does not replace EthSwitch, EIPS, or
              Chapa. It never requests real bank PINs or OTPs and marks every simulated provider
              explicitly until formal, approved integrations are established.
            </p>
          </div>
          <div className="actions" style={{ justifyContent: "flex-end", marginTop: 0 }}>
            <Link className="btn btn-primary" to="/simulator">
              <Sliders size={16} aria-hidden="true" /> Provider Integration
            </Link>
            <Link className="btn" to="/architecture">
              <Building2 size={16} aria-hidden="true" /> Architecture &amp; Scope
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
