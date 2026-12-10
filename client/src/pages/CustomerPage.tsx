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
      setError("Enter a valid payment link or request ID (pr_…).");
      return;
    }
    navigate(`/pay/${id}`);
  };

  if (!data) return <PageSkeleton rows={2} />;

  if (!session) {
    return (
      <div className="page card" style={{ maxWidth: 520 }}>
        <div className="kicker">Customer Wallet</div>
        <h1>Sign in to continue</h1>
        <p className="muted">Choose a customer profile to scan QR codes and pay merchants.</p>
        <div className="actions">
          <Link className="btn btn-primary" to="/auth">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      {/* Top Wallet Identity Card */}
      <section
        className="card"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div className="kicker">Customer Wallet</div>
          <h1 style={{ fontSize: 28, marginBottom: 4 }}>{data.customer.name}</h1>
          <div className="mono small muted">{data.customer.paymentPointer}</div>
        </div>
        <div className="actions" style={{ marginTop: 0 }}>
          <Link className="btn btn-primary" to="/customer/scan">
            <QrCode size={16} aria-hidden="true" /> Scan QR
          </Link>
          {data.sampleRequestId && (
            <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
              <Play size={16} aria-hidden="true" /> Pay 150 ETB
            </Link>
          )}
          <Link className="btn" to="/auth">
            Switch
          </Link>
        </div>
      </section>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        {/* Pay by Link */}
        <form className="card" onSubmit={openRequest} noValidate>
          <h3>Pay by Link or ID</h3>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="manual">Payment link or ID</label>
            <input
              id="manual"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="pr_sample_lunch150"
            />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-navy" type="submit">
            Continue <ArrowRight size={15} aria-hidden="true" />
          </button>
        </form>

        {/* Payment Sources */}
        <section className="card">
          <h3>
            <Wallet size={17} color="#2563EB" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Connected Accounts (Simulated)
          </h3>
          <div className="grid" style={{ gap: 8, marginTop: 12 }}>
            {providers.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--color-border)",
                }}
              >
                <strong style={{ fontSize: 14 }}>{p.shortName}</strong>
                <span className="badge muted">Simulated</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="card" style={{ marginTop: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 10,
          }}
        >
          <h3 style={{ margin: 0 }}>Recent Payments</h3>
          <Link className="chip" to="/customer/history" style={{ textDecoration: "none" }}>
            <History size={14} aria-hidden="true" /> All History
          </Link>
        </div>
        {txs.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            No payments yet. Click <strong>Pay 150 ETB</strong> above to try a full checkout.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Provider</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>When</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {txs.slice(0, 6).map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.merchantName}</strong>
                      <div className="small muted">{t.description}</div>
                    </td>
                    <td className="small">{t.sourceProviderName}</td>
                    <td className="num">{etb(t.debitAmountEtb)}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="small muted">{when(t.createdAt)}</td>
                    <td>
                      <Link to={`/receipt/${t.paymentRequestId}`}>Receipt</Link>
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
