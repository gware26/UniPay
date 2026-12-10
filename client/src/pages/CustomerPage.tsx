import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, History, Play, QrCode } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { Provider, TransactionRecord } from "../types";

export function CustomerPage() {
  const { data, session } = useDemo();
  const navigate = useNavigate();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api.providers().then(setProviders);
  }, []);

  useEffect(() => {
    if (!data) return;
    void api.customerTx(data.customer.id).then(setTxs);
  }, [data]);

  const openRequest = (e: FormEvent) => {
    e.preventDefault();
    const id = extractRequestId(manual);
    if (!id) {
      setError("Enter a payment link or request id (pr_…).");
      return;
    }
    navigate(`/pay/${id}`);
  };

  if (!data) {
    return (
      <div className="page center" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading customer workspace…</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="page card card-accent" style={{ maxWidth: 560 }}>
        <div className="kicker">Customer workspace</div>
        <h1>Signed out</h1>
        <p className="muted">
          You have logged out of your customer session. Sign in to access your dashboard, scan QR
          codes, or view transaction history.
        </p>
        <div className="actions">
          <Link className="btn btn-primary" to="/auth">
            Sign in / Create account
          </Link>
          <Link className="btn" to="/demo">
            Quick Start
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="kicker">Customer workspace</div>
      <h1>Welcome, {data.customer.name}</h1>
      <p className="muted" style={{ margin: 0 }}>
        Payment identity: <span className="mono">{data.customer.paymentPointer}</span> ·{" "}
        {data.customer.campus}
      </p>
      <p className="small muted">
        Fictional test profile — providers below are simulated and no real balances are used.
      </p>

      <div className="actions">
        <Link className="btn btn-primary" to="/customer/scan">
          <QrCode size={16} aria-hidden="true" /> Scan QR
        </Link>
        {data.sampleRequestId && (
          <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
            <Play size={16} aria-hidden="true" /> Open 150 ETB sample request
          </Link>
        )}
        <Link className="btn" to="/customer/history">
          <History size={16} aria-hidden="true" /> Transaction history
        </Link>
        <Link className="btn" to="/assisted">
          Assisted access
        </Link>
        <Link className="btn" to="/auth">
          Switch account
        </Link>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <form className="card card-accent" onSubmit={openRequest} noValidate>
          <h3>Enter payment link or reference</h3>
          <div className="field">
            <label htmlFor="manual">Payment link or request ID</label>
            <input
              id="manual"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="http://localhost:5173/pay/pr_… or pr_sample_lunch150"
            />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-navy" type="submit">
            Open payment request <ArrowRight size={15} aria-hidden="true" />
          </button>
        </form>

        <section className="card">
          <h3>Available payment providers</h3>
          {providers.map((p) => (
            <div key={p.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--color-border-subtle)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <strong>
                  {p.shortName} — {p.name}
                </strong>
                <span className="badge muted">Simulated</span>
              </div>
              <div className="small muted" style={{ marginTop: 4 }}>
                {p.description}
              </div>
            </div>
          ))}
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>Recent transactions</h3>
        {txs.length === 0 ? (
          <p className="muted">
            No transactions yet. Scan a QR code or open the 150 ETB sample request above.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Merchant</th>
                  <th>Route</th>
                  <th>Total debit</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {txs.slice(0, 6).map((t) => (
                  <tr key={t.id}>
                    <td>{when(t.createdAt)}</td>
                    <td>
                      <div>{t.merchantName}</div>
                      <div className="small muted">{t.description}</div>
                    </td>
                    <td className="small">
                      {t.sourceProviderName} → {t.destinationProviderName}
                    </td>
                    <td className="num">{etb(t.debitAmountEtb)}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td>
                      <Link to={`/receipt/${t.paymentRequestId}`}>View receipt</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
