import { Link } from "react-router-dom";
import { ArrowRight, Compass, Layers, ShieldCheck } from "lucide-react";

const TEAM_MEMBERS = [
  ["Gudina Ware", "Information Science", "Product coordination & solution design"],
  ["Abdi Geremu", "Information Science", "Open Payments research & prototype integration"],
  ["Fedu Aden", "Medicine", "Healthcare-user perspective & clinic workflow validation"],
  ["Salahadin Abdulsam", "Economics", "Fee economics, incentives & merchant viability analysis"],
  ["Luul Hagos Hailu", "Public Health", "Inclusion, assisted-access & community health impact"],
  ["Bethlehem Tesfaye", "Medicine", "Patient micro-payment needs & service-workflow research"],
  ["Adenan Jemal", "B.A. GeS", "Local context, inclusion & stakeholder mapping"],
  ["Jemal Shelema", "Media & Communication", "Communication, visual story & product narrative"],
  ["Abdi Naim Abdi", "Information Science", "Testing, documentation & user experience"],
] as const;

const TECH_ROLES = [
  ["Open Payments", "Standardized HTTP APIs (Wallet Address, Grant, Incoming Payment, Quote, Outgoing Payment) where supported"],
  ["GNAP Authorization", "Non-interactive grants for receiving/quotes and interactive IdP user consent + continuation for debits"],
  ["Interledger (ILP)", "Packetized value-transfer layer using STREAM and two-phase commits across connected FSP ledgers"],
  ["Rafiki", "Open-source Digital Public Good providing FSP Open Payments RS/AS, ILP connector, and ledger accounting"],
  ["EthSwitch / EIPS", "Existing Ethiopian national switch & instant rails that UniPay would complement via approved integrations"],
  ["UniPay Coordination Engine", "The unified customer UX, merchant reconciliation, and modular PaymentProvider adapter layer built in this workspace"],
] as const;

const ADAPTER_MAPPING = [
  ["createIncomingPayment()", "POST /incoming-payments (Recipient RS)", "Non-interactive grant -> ETB integer amount (assetScale: 2)"],
  ["createQuote()", "POST /quotes (Sender RS)", "Rate & transparent fee lock returning debitAmount vs receiveAmount"],
  ["authorize()", "POST /grant + IdP Consent + POST /continue/{id}", "Interactive Safe-Pay consent without sharing bank PINs or passwords"],
  ["executePayment()", "POST /outgoing-payments + STREAM + Webhooks", "Deposits liquidity, simulates settlement, emits outgoing & incoming webhooks"],
] as const;

const ECOSYSTEM_BENCHMARK = [
  ["EthSwitch / EthioPay", "National instant interoperability, QR, Request-to-Pay, and announced interoperable merchant portal"],
  ["Chapa", "Payment collection, merchant dashboard, developer APIs, and reconciliation"],
  ["Santim Pay", "Merchant gateway services and multi-provider checkout integrations"],
  ["UniPay (Campus Focus)", "Consistent customer UX, Open Payments-compatible adapter layer, unified multi-channel reconciliation & Safe-Pay Assisted Access"],
] as const;

const USE_CASE_CANVAS = [
  {
    quadrant: "Quadrant 1 · Problem & Personas",
    title: "Campus Queues, Cash Change & Multi-Wallet Silos",
    body: "Jimma University students face peak-hour cafeteria queues and cash-change shortages, while campus shops, bookstores, and clinics juggle disconnected provider QRs or lack one unified reconciliation view.",
  },
  {
    quadrant: "Quadrant 2 · Open Payments & GNAP Flow",
    title: "3-Resource Sequence + Safe-Pay Consent",
    body: "1) Merchant generates Incoming Payment + QR ($unipay.sandbox/...), 2) Customer selects source FSP & locks Quote (integer ETB, scale 2), 3) Interactive IdP consent triggers GNAP continuation, 4) Outgoing Payment & webhooks update both ledgers.",
  },
  {
    quadrant: "Quadrant 3 · Business Economics & Feasibility",
    title: "ERP Reconciliation & Multi-Channel Consolidation",
    body: "Campus vendors avoid duplicate POS devices and manual end-of-day notebook matching. Transparent configurable fee quotes and 1-click CSV exports lower bookkeeping friction while complementing EthSwitch/EIPS.",
  },
  {
    quadrant: "Quadrant 4 · NBE Policy & Social Impact",
    title: "Privacy-First GNAP, Clinic Access & Inclusion",
    body: "Never stores banking PINs or OTPs (delegated consent aligns with NBE open-banking sandbox goals), supports Assisted Access at JU Student Clinic Pharmacy, and structures EN / AM / OM localization slots for accessibility.",
  },
] as const;

export function ArchitecturePage() {
  return (
    <div className="pub-page">
      <div className="kicker">Architecture, Use-Case Canvas &amp; Honest Scope</div>
      <h1>UniPay Coordination &amp; Integration Layer</h1>
      <p className="lede">
        UniPay Ethiopia is a unified payment experience and integration layer designed to complement
        Ethiopia&apos;s EthSwitch and EIPS infrastructure. All participating providers in this
        environment are simulated locally without moving real ETB.
      </p>

      {/* 4-Quadrant Campus Open Payments Use-Case Canvas */}
      <section style={{ marginTop: 24 }}>
        <div className="kicker">
          <Compass size={14} aria-hidden="true" /> 1-Page Campus Open Payments Use-Case Canvas
        </div>
        <h2>Problem, Protocol, Economics &amp; Policy Alignment</h2>
        <div className="grid grid-2" style={{ marginTop: 14 }}>
          {USE_CASE_CANVAS.map((item) => (
            <article className="card" key={item.quadrant}>
              <div className="kicker">{item.quadrant}</div>
              <h3>{item.title}</h3>
              <p className="small muted" style={{ marginBottom: 0 }}>
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <article className="card">
          <h3>
            <Layers size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6, color: "#2563EB" }} />
            Implemented in Sandbox
          </h3>
          <ul style={{ paddingLeft: 20, margin: "10px 0 0", display: "grid", gap: 6 }}>
            <li>5-step checkout flow with GNAP &amp; Open Payments JSON sequence inspector</li>
            <li>Merchant workspace: POS presets, dynamic QR/links, analytics, CSV export &amp; reconciliation</li>
            <li>4 seeded campus merchants including Jimma University Cafeteria &amp; Student Clinic Pharmacy</li>
            <li>
              Modular <code>ProviderRegistry</code> dispatching <code>DemoBankAAdapter</code> and{" "}
              <code>DemoWalletBAdapter</code> behind one <code>PaymentProvider</code> interface
            </li>
            <li>Interactive Sign In / Create Account with live Payment Pointer generation</li>
            <li>
              Optional <code>@interledger/open-payments</code> Testnet Bridge for public Wallet
              Address discovery &amp; env-configured <code>wallet.interledger-test.dev</code> GNAP
              transfers
            </li>
          </ul>
        </article>
        <article className="card">
          <h3>
            <ShieldCheck size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6, color: "#101B35" }} />
            Explicit Scope Boundaries (v1)
          </h3>
          <ul style={{ paddingLeft: 20, margin: "10px 0 0", display: "grid", gap: 6 }}>
            <li>Does not connect to live Telebirr, CBE, or commercial bank APIs without approval</li>
            <li>Does not transfer real money or replace EthSwitch / EthioPay national rails</li>
            <li>Does not claim zero fees unless an integrated FSP explicitly returns zero-fee quotes</li>
            <li>
              Local campus rails are simulated; live GNAP checkout runs only when Interledger Test
              Wallet credentials (<code>OP_WALLET_ADDRESS</code>, <code>OP_KEY_ID</code>,{" "}
              <code>OP_PRIVATE_KEY</code>) are provided
            </li>
            <li>Amharic and Afaan Oromo copy slots await native review before non-English copy is published</li>
          </ul>
        </article>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Open Payments Adapter Mapping Roadmap</h3>
        <p className="small muted">
          How each method in UniPay&apos;s modular <code>PaymentProvider</code> contract maps to
          standard Open Payments / Rafiki APIs when transitioning from simulation to live testbeds
          (such as <code>wallet.interledger-test.dev</code>):
        </p>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th>UniPay Adapter Method</th>
                <th>Target Open Payments Endpoint</th>
                <th>Protocol Responsibility</th>
              </tr>
            </thead>
            <tbody>
              {ADAPTER_MAPPING.map(([method, endpoint, note]) => (
                <tr key={method}>
                  <td className="mono small">
                    <strong>{method}</strong>
                  </td>
                  <td className="mono small">{endpoint}</td>
                  <td className="muted small">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Technology Stack &amp; Ecosystem Benchmarking</h3>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Technology / Platform</th>
                <th>Role &amp; Focus in UniPay</th>
              </tr>
            </thead>
            <tbody>
              {TECH_ROLES.map(([name, role]) => (
                <tr key={name}>
                  <td>
                    <strong>{name}</strong>
                  </td>
                  <td className="muted">{role}</td>
                </tr>
              ))}
              {ECOSYSTEM_BENCHMARK.map(([platform, focus]) => (
                <tr key={platform}>
                  <td>
                    <strong>{platform}</strong>
                  </td>
                  <td className="muted">{focus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Group 4 — Interdisciplinary Jimma University Team</h3>
        <p className="small muted">
          Combining Information Science, Medicine, Public Health, Economics, GeS, and Media &amp;
          Communication to bridge protocol engineering, merchant economics, clinic access, and NBE policy.
        </p>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Team member</th>
                <th>Discipline</th>
                <th>Contribution</th>
              </tr>
            </thead>
            <tbody>
              {TEAM_MEMBERS.map(([name, discipline, role]) => (
                <tr key={name}>
                  <td>
                    <strong>{name}</strong>
                  </td>
                  <td>{discipline}</td>
                  <td className="muted">{role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="actions">
        <Link className="btn btn-primary" to="/demo">
          Guided Walkthrough <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link className="btn" to="/simulator">
          Provider Sandbox Console
        </Link>
      </div>
    </div>
  );
}
