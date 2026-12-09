import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, QrCode, ShieldCheck, Sliders, Store, Wallet } from "lucide-react";

export function LandingPage() {
  return (
    <div className="page">
      <section className="hero">
        <div>
          <div className="kicker">Jimma University campus demo</div>
          <h1>One Payment Identity. Multiple Providers.</h1>
          <p className="lede">
            UniPay explores a simpler way for customers and merchants to transact across participating
            financial service providers — without UniPay ever holding a PIN or moving real money in
            this prototype.
          </p>
          <div className="trust-strip" aria-label="Prototype safeguards">
            <span className="trust-pill">
              <Lock size={14} color="#0f766e" aria-hidden="true" />
              Zero PIN or OTP collection
            </span>
            <span className="trust-pill">
              <ShieldCheck size={14} color="#0f766e" aria-hidden="true" />
              Simulated Provider Sandbox
            </span>
            <span className="trust-pill">
              <CheckCircle2 size={14} color="#0f766e" aria-hidden="true" />
              Explicit Customer Consent
            </span>
          </div>
          <div className="actions">
            <Link className="btn btn-primary" to="/demo">
              Explore Demo <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="btn btn-navy" to="/merchant">
              <Store size={16} aria-hidden="true" /> Merchant Dashboard
            </Link>
          </div>
        </div>

        <aside className="card card-accent" aria-label="Primary demonstration summary">
          <div className="kicker">Primary demonstration</div>
          <h3>150.00 ETB Cafeteria Lunch</h3>
          <p className="muted small" style={{ marginTop: 0 }}>
            Simulated interoperability path between a student funding source and a merchant
            payment identity.
          </p>
          <div className="row">
            <span>Customer source</span>
            <strong>Abebe Kebede · CBE (Simulated)</strong>
          </div>
          <div className="row">
            <span>Merchant destination</span>
            <strong>JU Cafeteria · Telebirr (Simulated)</strong>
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
          <h2>The campus friction</h2>
          <p className="muted">
            At a Jimma University cafeteria or campus shop, a student may keep funds with one
            provider while the merchant prefers another. Checkout then becomes a mix of extra
            transfers, cash, change shortages, and screenshot confirmation. UniPay does not replace
            EthSwitch or Ethiopay; it explores a shared request-and-authorize experience on top of
            participating providers.
          </p>
        </article>
        <article className="card">
          <h2>The proposed layer</h2>
          <ul className="muted" style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>Reusable merchant payment identity (Payment Pointer).</li>
            <li>QR code and payment-link requests for exact ETB amounts.</li>
            <li>Supported payment-source selection before authorization.</li>
            <li>Customer-controlled authorization with explicit fee &amp; recipient review.</li>
            <li>Payment confirmation recorded only after simulated provider settlement.</li>
          </ul>
        </article>
      </section>

      <section style={{ marginTop: 36 }}>
        <h2>How it works</h2>
        <div className="steps">
          {[
            ["1", "Merchant request", "Cafeteria creates a 150 ETB lunch request."],
            ["2", "Scan QR", "Student opens the payment link or scans the QR."],
            ["3", "Select source", "Student picks a simulated provider such as CBE."],
            ["4", "Review & authorize", "Quote, fees, and recipient are shown before approval."],
            ["5", "Confirmation", "Merchant dashboard updates only after simulated success."],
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
        <h2>Technology &amp; Open Payments architecture</h2>
        <p className="muted" style={{ maxWidth: "68ch", marginBottom: 16 }}>
          This prototype models Open Payments concepts locally using a simulated provider adapter.
          Live Open Payments HTTP APIs, Rafiki nodes, and Interledger packet routing are not active
          in this demo.
        </p>
        <div className="grid grid-3">
          <article className="card">
            <Wallet size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Open Payments &amp; Payment Pointers</h3>
            <p className="small muted">
              <strong>Open Payments</strong> defines a standard RESTful flow for third-party payment
              initiation. <strong>Payment Pointers</strong> (e.g.{" "}
              <code className="small">$unipay.demo/ju-cafeteria</code>) give merchants a reusable
              receiving identity.
            </p>
          </article>
          <article className="card">
            <QrCode size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Incoming, Quote &amp; Outgoing</h3>
            <p className="small muted">
              <strong>Incoming Payments</strong> represent the merchant&apos;s request,{" "}
              <strong>Quotes</strong> disclose send/receive amounts and demo fees, and{" "}
              <strong>Outgoing Payments</strong> are created only after explicit customer consent.
            </p>
          </article>
          <article className="card">
            <ShieldCheck size={20} color="#0f766e" aria-hidden="true" />
            <h3 style={{ marginTop: 10 }}>Interledger Protocol &amp; Rafiki</h3>
            <p className="small muted">
              <strong>Interledger (ILP)</strong> routes value across independent ledgers, while{" "}
              <strong>Rafiki</strong> is open-source server software implementing Open Payments and
              ILP. Both are represented conceptually here via{" "}
              <code className="small">SimulatedProviderAdapter</code>.
            </p>
          </article>
        </div>
      </section>

      <div className="actions" style={{ marginTop: 28 }}>
        <Link className="btn" to="/customer">
          <Store size={16} aria-hidden="true" /> Customer dashboard
        </Link>
        <Link className="btn" to="/simulator">
          <Sliders size={16} aria-hidden="true" /> Provider simulator
        </Link>
        <Link className="btn" to="/architecture">
          Architecture notes
        </Link>
      </div>
    </div>
  );
}
