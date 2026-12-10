import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, History, Play, QrCode, Wallet } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId, when } from "../format";
import { PageSkeleton } from "../components/Skeleton";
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

  if (!data) return <PageSkeleton rows={2} />;

  if (!session) {
    return (
      <div className="page card" style={{ maxWidth: 560 }}>
        <div className="kicker">Customer Workspace</div>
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
      <div className="kicker">Customer Application</div>
      <h1>Welcome, {data.customer.name}</h1>
      <p className="muted" style={{ margin: 0 }}>
        Payment identity: <span className="mono">{data.customer.paymentPointer}</span> ·{" "}
        {data.customer.campus}
      </p>

      <div className="actions">
        <Link className="btn btn-primary" to="/customer/scan">
          <QrCode size={16} aria-hidden="true" /> Scan QR to Pay
        </Link>
        {data.sampleRequestId && (
          <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
            <Play size={16} aria-hidden="true" /> Pay 150 ETB Sample
          </Link>
        )}
        <Link className="btn" to="/customer/history">
          <History size={16} aria-hidden="true" /> History
        </Link>
        <Link className="btn" to="/auth">
          Switch Account
        </Link>
      </div>

      <div className="grid grid-2" style={{ marginTop: 22 }}>
        <form className="card" onSubmit={openRequest} noValidate>
          <h3>Initiate payment by link or ID</h3>
          <p className="small muted">
            Paste a merchant payment link or request reference to resolve its quote and authorize
            safely.
          </p>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="manual">Payment link or request ID</label>
            <input
              id="manual"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="pr_sample_lunch150 or https://…/pay/pr_…"
            />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-navy" type="submit">
            Resolve Request <ArrowRight size={15} aria-hidden="true" />
          </button>
        </form>

        <section className="card">
          <h3>
            <Wallet size={17} color="#2563EB" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Available Payment Sources
          </h3>
          <p className="small muted">
            Simulated participating accounts available in this prototype environment.
          </p>
          <div className="grid" style={{ gap: 10, marginTop: 12 }}>
            {providers.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid var(--color-border)",
                }}
              >
                <div>
                  <strong>{p.shortName}</strong>
                  <div className="small muted">{p.description}</div>
                </div>
                <span className="badge muted">Simulated</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>Recent transactions</h3>
          <Link className="small" to="/customer/history" style={{ fontWeight: 600, color: "var(--color-primary)" }}>
            View all history →
          </Link>
        </div>
        {txs.length === 0 ? (
          <p className="muted small">
            No transactions yet. Scan a QR code or open the 150 ETB cafeteria sample above.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Merchant</th>
                  <th>Source → Destination</th>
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
