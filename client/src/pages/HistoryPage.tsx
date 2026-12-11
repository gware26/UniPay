import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ReceiptText } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { getCopy, localizeError } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import { PageSkeleton } from "../components/Skeleton";
import type { TransactionRecord } from "../types";

export function HistoryPage() {
  const { data, locale } = useDemo();
  const copy = getCopy(locale);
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
          const msg = err instanceof Error ? err.message : copy.errors.generic;
          setError(localizeError(msg, locale));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data?.customer.id, locale]);

  if (!data || loading) {
    return <PageSkeleton rows={2} />;
  }

  const filtered = filter === "ALL" ? txs : txs.filter((t) => t.status === filter);

  return (
    <div className="page">
      <div className="kicker">{copy.nav.demoRoleCustomer}</div>
      <h1>{copy.history.title}</h1>
      <p className="muted" style={{ marginTop: 4 }}>
        {copy.history.subtitle} — <strong>{data.customer.name}</strong>
      </p>

      <div className="tabs" role="tablist" aria-label={copy.customer.statusCol}>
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
              ? `${copy.history.allStatuses} (${txs.length})`
              : copy.status[status]}
          </button>
        ))}
      </div>

      <div className="card">
        {error ? (
          <div className="notice bad" role="alert">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="card-subtle" style={{ textAlign: "center", padding: 28 }}>
            <ReceiptText size={26} color="#A8A29E" aria-hidden="true" />
            <p className="muted small" style={{ margin: "10px 0 0" }}>
              {copy.history.empty}
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{copy.receipt.createdAt}</th>
                  <th>{copy.customer.merchantCol}</th>
                  <th>{copy.customer.providerCol}</th>
                  <th>{copy.customer.amountCol}</th>
                  <th>{copy.customer.statusCol}</th>
                  <th>{copy.customer.receiptCol}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td>{when(t.createdAt, locale)}</td>
                    <td>
                      <div>{t.merchantName}</div>
                      <div className="small muted">{t.description}</div>
                    </td>
                    <td className="small">
                      {t.sourceProviderName} → {t.destinationProviderName}
                    </td>
                    <td className="num">
                      <div>{etb(t.debitAmountEtb, locale)}</div>
                      <div className="small muted">
                        {copy.receipt.fee}: {etb(t.feeEtb, locale)}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td>
                      <Link to={`/receipt/${t.paymentRequestId}`}>{copy.history.openReceipt}</Link>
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
