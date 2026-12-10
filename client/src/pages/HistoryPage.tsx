import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ReceiptText } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import { PageSkeleton } from "../components/Skeleton";
import type { TransactionRecord } from "../types";

export function HistoryPage() {
  const { data } = useDemo();
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "SUCCEEDED" | "FAILED" | "CANCELLED">("ALL");

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    setError(null);
    void api
      .customerTx(data.customer.id)
      .then((list) => {
        if (!cancelled) setTxs(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load transaction history.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data?.customer.id]);

  if (!data || loading) {
    return <PageSkeleton rows={2} />;
  }

  const filtered = filter === "ALL" ? txs : txs.filter((t) => t.status === filter);

  return (
    <div className="page">
      <div className="kicker">Customer Records</div>
      <h1>Transaction History</h1>
      <p className="muted" style={{ marginTop: 4 }}>
        Simulated customer debit history for <strong>{data.customer.name}</strong>.
      </p>

      <div className="tabs" role="tablist" aria-label="Filter transactions by status">
        {(["ALL", "SUCCEEDED", "FAILED", "CANCELLED"] as const).map((status) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={filter === status}
            className={`tab-btn ${filter === status ? "active" : ""}`}
            onClick={() => setFilter(status)}
          >
            {status === "ALL"
              ? `All (${txs.length})`
              : status === "SUCCEEDED"
                ? "Paid"
                : status === "FAILED"
                  ? "Failed"
                  : "Cancelled"}
          </button>
        ))}
      </div>

      <div className="card">
        {error ? (
          <div className="alert-box alert-error" role="alert">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="card-subtle" style={{ textAlign: "center", padding: 28 }}>
            <ReceiptText size={26} color="#64748B" aria-hidden="true" />
            <p className="muted small" style={{ margin: "10px 0 0" }}>
              No transactions match this filter yet.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Merchant &amp; item</th>
                  <th>Providers</th>
                  <th>Total debit</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td>{when(t.createdAt)}</td>
                    <td>
                      <div>{t.merchantName}</div>
                      <div className="small muted">{t.description}</div>
                    </td>
                    <td className="small">
                      {t.sourceProviderName} → {t.destinationProviderName}
                    </td>
                    <td className="num">
                      <div>{etb(t.debitAmountEtb)}</div>
                      <div className="small muted">Fee: {etb(t.feeEtb)}</div>
                    </td>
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
      </div>
    </div>
  );
}
