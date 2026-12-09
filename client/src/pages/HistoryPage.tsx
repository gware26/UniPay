import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { TransactionRecord } from "../types";

export function HistoryPage() {
  const { data } = useDemo();
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [filter, setFilter] = useState<"ALL" | "SUCCEEDED" | "FAILED" | "CANCELLED">("ALL");

  useEffect(() => {
    if (!data) return;
    void api.customerTx(data.customer.id).then(setTxs);
  }, [data]);

  const filtered = filter === "ALL" ? txs : txs.filter((t) => t.status === filter);

  return (
    <div className="page">
      <div className="kicker">Customer records</div>
      <h1>Transaction history</h1>
      <div className="actions" style={{ marginTop: 8, marginBottom: 16 }} role="group" aria-label="Filter transactions by status">
        {(["ALL", "SUCCEEDED", "FAILED", "CANCELLED"] as const).map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={filter === status}
            className={`btn ${filter === status ? "btn-primary" : ""}`}
            onClick={() => setFilter(status)}
          >
            {status === "ALL"
              ? "All"
              : status === "SUCCEEDED"
                ? "Paid"
                : status === "FAILED"
                  ? "Failed"
                  : "Cancelled"}
          </button>
        ))}
      </div>
      <div className="card">
        {filtered.length === 0 ? (
          <p className="muted">No demo transactions match this filter.</p>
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
