import { Link } from "react-router-dom";
import { ArrowRight, QrCode, ShieldCheck, Sliders, Store, Wallet } from "lucide-react";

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
          <div className="actions">
            <Link className="btn btn-primary" to="/demo">
              Explore Demo <ArrowRight size={16} />
            </Link>
            <Link className="btn btn-navy" to="/merchant">
              Merchant Dashboard
            </Link>
          </div>
        </div>
        <div className="card">
          <div className="kicker">Primary demonstration</div>
          <h3>150 ETB cafeteria lunch</h3>
          <p className="muted">
            Abebe Kebede (demo customer, simulated CBE source) pays Jimma University Cafeteria (demo
            merchant, Telebirr-connected destination identity). The transfer is processed by a local
            simulated provider adapter — not live CBE or Telebirr rails.
          </p>
          <p className="mono small">$unipay.demo/ju-cafeteria</p>
        </div>
      </section>

      <section className="grid grid-2" style={{ marginTop: 36 }}>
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
          <ul className="muted">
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
              <strong>{t}</strong>
              <p className="small muted">{d}</p>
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
            <Wallet size={20} color="#0f766e" />
            <h3>Open Payments &amp; Payment Pointers</h3>
            <p className="small muted">
              <strong>Open Payments</strong> defines a standard RESTful flow for third-party payment
              initiation. <strong>Payment Pointers</strong> (e.g.{" "}
              <code className="small">$unipay.demo/ju-cafeteria</code>) give merchants a reusable
              receiving identity.
            </p>
          </article>
          <article className="card">
            <QrCode size={20} color="#0f766e" />
            <h3>Incoming, Quote &amp; Outgoing</h3>
            <p className="small muted">
              <strong>Incoming Payments</strong> represent the merchant&apos;s request,{" "}
              <strong>Quotes</strong> disclose send/receive amounts and demo fees, and{" "}
              <strong>Outgoing Payments</strong> are created only after explicit customer consent.
            </p>
          </article>
          <article className="card">
            <ShieldCheck size={20} color="#0f766e" />
            <h3>Interledger Protocol &amp; Rafiki</h3>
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
          <Store size={16} /> Customer dashboard
        </Link>
        <Link className="btn" to="/simulator">
          <Sliders size={16} /> Provider simulator
        </Link>
        <Link className="btn" to="/architecture">
          Architecture notes
        </Link>
      </div>
    </div>
  );
}
