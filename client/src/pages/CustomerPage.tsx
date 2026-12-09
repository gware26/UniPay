import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { QrCode, History, Play } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { Provider, TransactionRecord } from "../types";

export function CustomerPage() {
  const { data } = useDemo();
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

  if (!data) return <div className="page">Loading…</div>;

  return (
    <div className="page">
      <div className="kicker">Customer workspace</div>
      <h1>Welcome, {data.customer.name}</h1>
      <p className="muted">
        Demo account identity: <span className="mono">{data.customer.paymentPointer}</span> ·{" "}
        {data.customer.campus}
      </p>
      <p className="small muted">
        This is a fictional demonstration account. Providers below are simulated; no real bank
        balances or credentials are used.
      </p>

      <div className="actions">
        <Link className="btn btn-primary" to="/customer/scan">
          <QrCode size={16} /> Scan QR
        </Link>
        {data.sampleRequestId && (
          <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
            <Play size={16} /> Open 150 ETB sample request
          </Link>
        )}
        <Link className="btn" to="/customer/history">
          <History size={16} /> Transaction history
        </Link>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <form className="card" onSubmit={openRequest}>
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
          {error && <p className="error">{error}</p>}
          <button className="btn btn-navy" type="submit">
            Open payment request
          </button>
        </form>
        <section className="card">
          <h3>Available demo payment providers</h3>
          {providers.map((p) => (
            <div key={p.id} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong>
                  {p.shortName} — {p.name}
                </strong>
                <span className="badge muted">Simulated</span>
              </div>
              <div className="small muted">{p.description}</div>
            </div>
          ))}
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>Recent transactions</h3>
        {txs.length === 0 ? (
          <p className="muted">No demo transactions yet. Scan a QR or open the sample request above.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Merchant</th>
                <th>Route</th>
                <th>Total debit</th>
                <th>Status</th>
                <th></th>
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
                  <td>{etb(t.debitAmountEtb)}</td>
                  <td>
                    <StatusBadge status={t.status} />
                  </td>
                  <td>
                    <Link to={`/receipt/${t.paymentRequestId}`}>Receipt</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
