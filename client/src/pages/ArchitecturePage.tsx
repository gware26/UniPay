import { Link } from "react-router-dom";
import { ArrowRight, Layers, ShieldCheck } from "lucide-react";

const TEAM_MEMBERS = [
  ["Gudina Ware", "Information Science", "Product coordination & solution design"],
  ["Abdi Geremu", "Information Science", "Open Payments research & prototype integration"],
  ["Fedu Aden", "Medicine", "Healthcare-user perspective & domain validation"],
  ["Salahadin Abdulsam", "Economics", "Cost, incentives & sustainability analysis"],
  ["Luul Hagos Hailu", "Public Health", "Inclusion, access & impact assessment"],
  ["Bethlehem Tesfaye", "Medicine", "User needs & service-workflow research"],
  ["Adenan Jemal", "B.A. GeS", "Local context & stakeholder mapping"],
  ["Jemal Shelema", "Media & Communication", "Communication, visual story & pitch"],
  ["Abdi Naim Abdi", "Information Science", "Testing, documentation & user experience"],
] as const;

const TECH_ROLES = [
  ["Open Payments", "Standardized payment communication, quotes, and consent where supported"],
  ["Interledger (ILP)", "Value transfer between connected payment networks where supported"],
  ["Rafiki", "Potential open-source foundation for compatible Open Payments / ILP services"],
  ["EthSwitch / EIPS", "Existing Ethiopian national switch & instant rails that UniPay would complement via approved integrations"],
  ["UniPay Coordination Engine", "The unified customer, merchant reconciliation, and provider-adapter layer developed in this project"],
] as const;

const ECOSYSTEM_BENCHMARK = [
  ["EthSwitch / EthioPay", "National instant interoperability, QR, Request-to-Pay, and announced interoperable merchant portal"],
  ["Chapa", "Payment collection, merchant dashboard, developer APIs, and reconciliation"],
  ["Santim Pay", "Merchant gateway services and multi-provider checkout integrations"],
  ["UniPay (Research Focus)", "Consistent customer UX, Open Payments-compatible adapter layer, unified campus reconciliation, and assisted-access inclusion"],
] as const;

export function ArchitecturePage() {
  return (
    <div className="pub-page">
      <div className="kicker">Architecture &amp; Honest Scope</div>
      <h1>UniPay Coordination &amp; Integration Layer</h1>
      <p className="lede">
        UniPay Ethiopia is a unified payment experience and integration layer — not a replacement
        for EthSwitch, banks, or licensed payment gateways. This prototype simulates participating
        provider integrations locally without transferring real ETB.
      </p>

      <div className="grid grid-2" style={{ marginTop: 24 }}>
        <article className="card">
          <h3>
            <Layers size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6, color: "#2563EB" }} />
            Implemented in Prototype
          </h3>
          <ul style={{ paddingLeft: 20, margin: "10px 0 0", display: "grid", gap: 6 }}>
            <li>Customer checkout flow: resolve request, pick simulated source, review quote, authorize</li>
            <li>Merchant workspace: payment requests, QR/links, channel analytics, CSV export &amp; reconciliation</li>
            <li>Multiple simulated provider rails flowing into one unified merchant ledger</li>
            <li>
              Modular coordination engine backed by <code>ProviderRegistry</code>,{" "}
              <code>DemoBankAAdapter</code>, and <code>DemoWalletBAdapter</code>
            </li>
            <li>Passwordless profile switching, Safe-Pay Shield preview, and provider sandbox console</li>
          </ul>
        </article>
        <article className="card">
          <h3>
            <ShieldCheck size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6, color: "#101B35" }} />
            What UniPay Does Not Promise (v1)
          </h3>
          <ul style={{ paddingLeft: 20, margin: "10px 0 0", display: "grid", gap: 6 }}>
            <li>Connecting every Ethiopian bank and wallet out of the box</li>
            <li>Live bank-to-wallet transfers without authorized banking APIs</li>
            <li>Zero transaction fees or guaranteed instant settlement</li>
            <li>Replacing EthSwitch, EthioPay, Chapa, or national financial infrastructure</li>
            <li>Unverified translations — Amharic and Afaan Oromo slots await native linguist review</li>
          </ul>
        </article>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Technology Responsibilities</h3>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Technology / Layer</th>
                <th>Role in UniPay</th>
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
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Ethiopian Ecosystem Context &amp; Competitor Benchmarking</h3>
        <p className="small muted">
          Before finalizing any pilot, Group 4 benchmarks existing Ethiopian capabilities so UniPay
          solves specific, validated campus gaps rather than duplicating national infrastructure.
        </p>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Capabilities &amp; Investigation Focus</th>
              </tr>
            </thead>
            <tbody>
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
        <h3>Group 4 — Jimma University</h3>
        <p className="small muted">
          Interdisciplinary fintech product team (Vendor Payments track) exploring campus payment
          experiences, reconciliation, and inclusive access at Jimma University.
        </p>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Team member</th>
                <th>Discipline</th>
                <th>Proposed contribution</th>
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
