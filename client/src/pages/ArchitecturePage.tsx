import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const PROTOCOL_ROLES = [
  ["Open Payments", "Standard REST APIs for payment requests, quotes, and user consent.", "Simulated locally + optional live Testnet bridge"],
  ["Interledger (ILP)", "Protocol routing value packets across connected ledgers.", "Represented in adapter routing layer"],
  ["Rafiki", "Open-source FSP server implementing Open Payments & ILP.", "Future bank / wallet FSP integration"],
  ["EthSwitch / EIPS", "Existing Ethiopian national payment switch.", "Complemented via future approved integrations"],
] as const;

export function ArchitecturePage() {
  return (
    <div className="pub-page" style={{ maxWidth: 880 }}>
      <div className="kicker">Technical Overview</div>
      <h1>How UniPay Works</h1>
      <p className="lede">
        UniPay coordinates payments between customers, merchants, and participating providers through
        one clean workflow. Simulated providers run locally; no real bank accounts or funds move here.
      </p>

      <div className="grid grid-3" style={{ marginTop: 24 }}>
        <article className="card">
          <h3>1. Request</h3>
          <p className="small muted" style={{ margin: 0 }}>
            Merchant creates an ETB request with a QR code and payment link.
          </p>
        </article>
        <article className="card">
          <h3>2. Consent</h3>
          <p className="small muted" style={{ margin: 0 }}>
            Customer selects a provider, reviews transparent fees, and approves safely without a PIN.
          </p>
        </article>
        <article className="card">
          <h3>3. Settlement</h3>
          <p className="small muted" style={{ margin: 0 }}>
            Provider adapter returns success or decline; balances, status, and receipts update once
            confirmed.
          </p>
        </article>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>Standards &amp; Implementation Status</h3>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Layer</th>
                <th>Role</th>
                <th>Status in UniPay</th>
              </tr>
            </thead>
            <tbody>
              {PROTOCOL_ROLES.map(([name, role, status]) => (
                <tr key={name}>
                  <td>
                    <strong>{name}</strong>
                  </td>
                  <td className="muted small">{role}</td>
                  <td className="small">{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="actions">
        <Link className="btn btn-primary" to="/pay/pr_sample_lunch150">
          Try 150 ETB Checkout <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link className="btn" to="/simulator">
          Open Sandbox Controls
        </Link>
      </div>
    </div>
  );
}
