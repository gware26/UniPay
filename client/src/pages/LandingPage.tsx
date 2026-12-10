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

export function LandingPage() {
  return (
    <div className="page">
      <section className="hero">
        <div>
          <div className="kicker">One Connected Payment Ecosystem</div>
          <h1>Different Financial Providers. One Connected Payment Experience.</h1>
          <p className="lede">
            UniPay Ethiopia is a unified payment coordination and interoperability platform connecting
            customers, merchants, and participating financial service providers — complementing
            existing Ethiopian infrastructure such as EthSwitch, EIPS, and licensed providers.
          </p>
          <div className="trust-strip" aria-label="Platform principles">
            <span className="trust-pill">
              <Lock size={14} color="#0f766e" aria-hidden="true" />
              Customer-controlled consent
            </span>
            <span className="trust-pill">
              <ShieldCheck size={14} color="#0f766e" aria-hidden="true" />
              Complements EthSwitch / EIPS
            </span>
            <span className="trust-pill">
              <CheckCircle2 size={14} color="#0f766e" aria-hidden="true" />
              Unified merchant reconciliation
            </span>
          </div>
          <div className="actions">
            <Link className="btn btn-primary" to="/demo">
              Explore Prototype <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="btn btn-navy" to="/merchant">
              <Store size={16} aria-hidden="true" /> Merchant Dashboard
            </Link>
          </div>
        </div>

        <aside className="card card-accent" aria-label="Campus scenario summary">
          <div className="kicker">UniPay Campus MVP</div>
          <h3>150.00 ETB Cafeteria Lunch</h3>
          <p className="muted small" style={{ marginTop: 0 }}>
            One student pays with Demo Bank A and another pays with Demo Wallet B. Both simulated
            payments appear in one unified merchant dashboard.
          </p>
          <div className="row">
            <span>Customer source options</span>
            <strong>Demo Bank A · Demo Wallet B</strong>
          </div>
          <div className="row">
            <span>Merchant destination</span>
            <strong>Jimma University Cafeteria</strong>
          </div>
          <div className="row">
            <span>Payment Pointer</span>
            <span className="mono small">$unipay.demo/ju-cafeteria</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Sample amount</span>
            <strong className="num">150.00 ETB</strong>
          </div>
          <div className="actions" style={{ marginTop: 14 }}>
            <Link className="btn btn-primary" style={{ width: "100%" }} to="/pay/pr_sample_lunch150">
              Try 150 ETB sample flow <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </section>

      <section className="grid grid-2" style={{ marginTop: 32 }}>
        <article className="card">
          <h2>The challenges UniPay investigates</h2>
          <p className="muted">
            Different financial providers can have different systems, interfaces, APIs, and payment
            processes. UniPay investigates how to reduce fragmented payment journeys, repeated
            developer integrations, inconsistent confirmation steps, and scattered merchant
            reconciliation records — while complementing existing platforms such as EthSwitch, EIPS,
            and Chapa.
          </p>
        </article>
        <article className="card">
          <h2>Three connected modules</h2>
          <ul className="muted" style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>
              <strong>Customer Application:</strong> Scan/resolve QR requests, pick a participating
              source, review quotes and fees, authorize safely, and keep digital receipts.
            </li>
            <li>
              <strong>Merchant Dashboard:</strong> Create requests, track pending/failed/paid
              states, filter transactions, view daily/monthly summaries, and reconcile channels.
            </li>
            <li>
              <strong>Provider Integration Layer:</strong> Modular{" "}
              <code>PaymentProvider</code> adapters (Demo Bank A and Demo Wallet B in this
              sandbox).
            </li>
          </ul>
        </article>
      </section>

      <section style={{ marginTop: 36 }}>
        <h2>How it works</h2>
        <div className="steps">
          {[
            ["1", "Merchant request", "Cafeteria creates a 150 ETB request and QR/link."],
            ["2", "Resolve pointer", "Customer scans QR or opens the request link."],
            ["3", "Select adapter", "Customer chooses Demo Bank A or Demo Wallet B."],
            ["4", "Quote & consent", "Fee and total are reviewed before explicit approval."],
            ["5", "Confirm & reconcile", "Merchant updates only after provider confirmation."],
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

      <section style={{ marginTop: 36 }}>
        <h2>Open Payments, ILP, Rafiki &amp; National Infrastructure</h2>
        <p className="muted" style={{ maxWidth: "70ch", marginBottom: 16 }}>
          Open Payments and Interledger are not substitutes for Ethiopia&apos;s national switch.
          Each layer has a distinct responsibility in the architecture.
        </p>
        <div className="grid grid-3">
          <article className="card">
            <Wallet size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Open Payments &amp; Rafiki</h3>
            <p className="small muted">
              <strong>Open Payments</strong> standardizes Payment Pointers, Incoming Payments,
              Quotes, and Outgoing Payments. <strong>Rafiki</strong> is an optional open-source
              implementation foundation.
            </p>
          </article>
          <article className="card">
            <Building2 size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>EthSwitch / EIPS</h3>
            <p className="small muted">
              <strong>EthSwitch / EIPS</strong> already powers national instant payments and
              interoperable QR. UniPay complements existing rails rather than replacing them.
            </p>
          </article>
          <article className="card">
            <Code2 size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>ILP &amp; Provider Adapters</h3>
            <p className="small muted">
              <strong>Interledger (ILP)</strong> routes value across connected networks where
              supported. Locally, <code>DemoBankAAdapter</code> and{" "}
              <code>DemoWalletBAdapter</code> simulate distinct rails.
            </p>
          </article>
        </div>
      </section>

      <div className="actions" style={{ marginTop: 28 }}>
        <Link className="btn" to="/customer">
          <QrCode size={16} aria-hidden="true" /> Customer dashboard
        </Link>
        <Link className="btn" to="/simulator">
          <Sliders size={16} aria-hidden="true" /> Provider sandbox
        </Link>
        <Link className="btn" to="/architecture">
          Architecture &amp; scope
        </Link>
      </div>
    </div>
  );
}
