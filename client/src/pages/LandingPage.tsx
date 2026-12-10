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
          <div className="kicker">UniPay Campus · Jimma University Pilot</div>
          <h1>One Connected Payment Experience Across Participating Providers.</h1>
          <p className="lede">
            A unified, Open Payments-powered payment experience and integration platform connecting
            customers, merchants, and financial service providers — designed to complement existing
            Ethiopian infrastructure such as EthSwitch and Ethiopay.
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
            One student pays with Simulated Bank A and another pays with Simulated Wallet B. Both
            payments settle into one unified merchant dashboard.
          </p>
          <div className="row">
            <span>Customer source</span>
            <strong>Abebe Kebede · Bank A (CBE example)</strong>
          </div>
          <div className="row">
            <span>Merchant destination</span>
            <strong>JU Cafeteria · Wallet B (Telebirr example)</strong>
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
          <h2>The problem we investigate</h2>
          <p className="muted">
            Ethiopia already has shared national payment infrastructure (such as EthSwitch, Ethiopay
            Instant Payment System, interoperable QR, and Request-to-Pay). UniPay investigates a
            specific gap on top of those rails: even when networks are interoperable, can customers,
            small merchants, and developers still face inconsistent payment journeys, separate
            channel reconciliation, and fragmented provider APIs?
          </p>
        </article>
        <article className="card">
          <h2>One coordinated ecosystem</h2>
          <ul className="muted" style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>
              <strong>Customers:</strong> Choose a supported source, review fees, authorize
              explicitly, and keep receipts.
            </li>
            <li>
              <strong>Merchants:</strong> Create requests, share QR/links, confirm payments, and
              reconcile channels in one place.
            </li>
            <li>
              <strong>Providers &amp; developers:</strong> Connect through common{" "}
              <code>PaymentProvider</code> adapter interfaces and Open Payments standards.
            </li>
          </ul>
        </article>
      </section>

      <section style={{ marginTop: 36 }}>
        <h2>How it works</h2>
        <div className="steps">
          {[
            ["1", "Merchant request", "Cafeteria creates a 150 ETB request and QR/link."],
            ["2", "Scan & resolve", "Student opens the link; UniPay resolves the pointer."],
            ["3", "Select source", "Student picks a supported bank or wallet rail."],
            ["4", "Safe-Pay Quote", "Amount, illustrative fee, and recipient are reviewed."],
            ["5", "Unified reconcile", "Merchant confirms and reconciles across channels."],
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
        <h2>How the technologies fit</h2>
        <p className="muted" style={{ maxWidth: "70ch", marginBottom: 16 }}>
          Open Payments and Interledger are not substitutes for Ethiopia&apos;s national switch.
          UniPay models how open standards could coexist with and complement existing infrastructure.
        </p>
        <div className="grid grid-3">
          <article className="card">
            <Wallet size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Open Payments &amp; Rafiki</h3>
            <p className="small muted">
              <strong>Open Payments</strong> standardizes Payment Pointers, Incoming Payments,
              Quotes, and Outgoing Payments where supported. <strong>Rafiki</strong> provides a
              potential open-source foundation for compatible services.
            </p>
          </article>
          <article className="card">
            <Building2 size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>EthSwitch / EIPS Coexistence</h3>
            <p className="small muted">
              <strong>EthSwitch / Ethiopay</strong> already powers national instant payments and
              interoperable QR. UniPay is designed to complement approved national rails rather than
              compete with or replace them.
            </p>
          </article>
          <article className="card">
            <Code2 size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>ILP &amp; Provider Adapters</h3>
            <p className="small muted">
              <strong>Interledger (ILP)</strong> routes value between connected networks where
              supported. In this prototype, <code>SimulatedProviderAdapter</code> represents two
              simulated provider rails locally.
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
