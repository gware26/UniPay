import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, History, Play, QrCode, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId, when } from "../format";
import { PageSkeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import type { Provider, TransactionRecord } from "../types";

export function CustomerPage() {
  const { data, session, loginAsCustomer, refresh } = useDemo();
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
      <div className="page card" style={{ maxWidth: 480 }}>
        <div className="kicker">Customer Wallet</div>
        <h1>Sign in</h1>
        <p className="muted">Enter your customer account to scan QR codes and send payments.</p>
        <div className="actions">
          <Link className="btn btn-primary" to="/login?next=/customer">
            Sign in / Create account
          </Link>
          <button
            type="button"
            className="btn"
            onClick={() => void loginAsCustomer(data.customer.id)}
          >
            Enter as {data.customer.name}
          </button>
        </div>
      </div>
    );
  }

  if (session.role !== "customer") {
    return (
      <div className="page card" style={{ maxWidth: 500 }}>
        <div className="kicker">Role Switch</div>
        <h1>Signed in as Merchant</h1>
        <p className="muted">
          You are currently viewing UniPay as <strong>{data.merchant.name}</strong>. Switch to
          your customer wallet to make payments.
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => loginAsCustomer(data.customer.id)}
          >
            Switch to {data.customer.name}
          </button>
          <Link className="btn" to="/merchant">
            Back to Merchant POS
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      {/* Clean Interledger-style Wallet Header */}
      <section className="card" style={{ background: "var(--color-navy)", color: "#FFFFFF", border: 0 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: "#93C5FD", fontWeight: 700, letterSpacing: "0.08em" }}>
              SIMULATED WALLET BALANCE
            </div>
            <div
              className="num"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(30px, 4vw, 40px)",
                fontWeight: 800,
                marginTop: 4,
              }}
            >
              {etb(data.customer.simulatedBalanceEtb)}
            </div>
            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <strong>{data.customer.name}</strong>
              <span className="mono small" style={{ color: "#CBD5E1" }}>
                {data.customer.paymentPointer}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="chip"
              onClick={() => void refresh()}
              aria-label="Refresh balance"
              style={{ background: "rgba(255,255,255,0.1)", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.2)" }}
            >
              <RefreshCw size={13} aria-hidden="true" />
            </button>
            <Link
              className="chip"
              to="/login"
              style={{ textDecoration: "none", background: "rgba(255,255,255,0.1)", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.2)" }}
            >
              Account
            </Link>
          </div>
        </div>

        <div className="actions" style={{ marginTop: 22 }}>
          <Link className="btn btn-primary" to="/customer/scan">
            <QrCode size={16} aria-hidden="true" /> Scan QR / Pay
          </Link>
          {data.sampleRequestId && (
            <Link
              className="btn"
              to={`/pay/${data.sampleRequestId}`}
              style={{ background: "rgba(255,255,255,0.12)", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.2)" }}
            >
              <Play size={15} aria-hidden="true" /> Pay 150 ETB Sample
            </Link>
          )}
        </div>
      </section>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        {/* Direct Link Entry */}
        <form className="card" onSubmit={openRequest} noValidate>
          <h3 style={{ marginBottom: 10 }}>Pay with Link or Reference</h3>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="manual"
              aria-label="Payment link or request ID"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Paste link or pr_…"
              style={{
                flex: 1,
                minHeight: 44,
                border: "1px solid var(--color-border-strong)",
                borderRadius: "var(--radius-md)",
                padding: "8px 12px",
              }}
            />
            <button className="btn btn-navy" type="submit">
              Pay <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          {error && (
            <p className="error" role="alert" style={{ marginTop: 8, marginBottom: 0 }}>
              {error}
            </p>
          )}
        </form>

        {/* Payment Providers */}
        <section className="card">
          <h3 style={{ marginBottom: 10 }}>Available Providers (Simulated)</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {providers.map((p) => (
              <span key={p.id} className="badge muted" style={{ padding: "6px 12px", fontSize: 13 }}>
                {p.shortName}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="card" style={{ marginTop: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0 }}>Recent Transactions</h3>
          <Link className="chip" to="/customer/history" style={{ textDecoration: "none" }}>
            <History size={14} aria-hidden="true" /> View All
          </Link>
        </div>
        {txs.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            No payments yet. Tap <strong>Pay 150 ETB Sample</strong> above to test a payment.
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
