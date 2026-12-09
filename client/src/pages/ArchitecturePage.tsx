export function ArchitecturePage() {
  return (
    <div className="page">
      <div className="kicker">Team / project information</div>
      <h1>Architecture &amp; Open Payments Mapping</h1>
      <p className="lede">
        UniPay Ethiopia is an application layer plus a local simulated provider environment. It
        models Open Payments resource names and modular adapters without claiming live CBE,
        Telebirr, Rafiki, or ILP connectivity.
      </p>
      <div className="arch" style={{ marginTop: 20 }}>
        <article className="card card-accent">
          <h3>Implemented now</h3>
          <ul style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>Merchant payment requests, QR generation, and copyable payment links</li>
            <li>Customer resolve → provider source → quote → explicit consent flow</li>
            <li>State machine with success, failure, cancel, and duplicate protection</li>
            <li>
              Modular backend services backed by <code>SimulatedProviderAdapter</code>
            </li>
            <li>Configurable demo fee, settlement delay, event log, receipts, and reset</li>
          </ul>
        </article>
        <article className="card card-accent">
          <h3>Simulated</h3>
          <ul style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>Incoming payment, quote, and outgoing payment resources</li>
            <li>GNAP-style customer consent (Approve / Cancel only — never PIN or OTP)</li>
            <li>Provider settlement delay and webhook-like event log</li>
            <li>CBE, Telebirr, and UniPay Test Wallet as labeled illustrative providers</li>
          </ul>
        </article>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h3>Open Payments mapping</h3>
        <div className="flow">
          <div className="step">
            <b>1</b>
            <strong>Payment Pointer</strong>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              $unipay.demo/ju-cafeteria identifies the merchant receiving destination.
            </p>
          </div>
          <div className="step">
            <b>2</b>
            <strong>Incoming payment</strong>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              Created with the ETB amount and expiry when the merchant requests payment.
            </p>
          </div>
          <div className="step">
            <b>3</b>
            <strong>Quote</strong>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              Shows receive amount, illustrative fee, and total debit with assetScale 2.
            </p>
          </div>
          <div className="step">
            <b>4</b>
            <strong>Outgoing payment</strong>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              Created only after explicit authorization, then processed by the adapter.
            </p>
          </div>
        </div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h3>Future integration (Interledger, Rafiki &amp; Inclusive Assisted Access)</h3>
        <p className="muted" style={{ marginBottom: 0 }}>
          A production deployment would implement the backend <code>PaymentProvider</code> interface
          with authorized Open Payments / Rafiki clients, provider-hosted interactive GNAP consent,
          and Interledger STREAM settlement across participating FSPs. It could also extend to
          trusted campus pharmacy/shop assisted-access points with Safe-Pay Shield verification in
          Amharic, Afaan Oromo, and English. All live connections require formal provider
          partnerships and National Bank of Ethiopia regulatory compliance.
        </p>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h3>Group 4 — Jimma University</h3>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Interdisciplinary hackathon team (Information Science, Medicine, Economics, Public Health,
          B.A. GeS, and Media &amp; Communication) exploring campus vendor payment interoperability
          at Jimma University.
        </p>
      </section>
    </div>
  );
}
