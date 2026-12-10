import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  Activity,
  BarChart3,
  Check,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  PlusCircle,
  QrCode,
  Search,
} from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { Merchant, MerchantSummary, PaymentRequest, TransactionRecord } from "../types";

export function MerchantPage() {
  const { data, session } = useDemo();
  const [params, setParams] = useSearchParams();
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [merchantId, setMerchantId] = useState(params.get("merchant") || data?.merchant.id || "");
  const [amount, setAmount] = useState("150");
  const [description, setDescription] = useState("Lunch");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [summary, setSummary] = useState<MerchantSummary | null>(null);
  const [copied, setCopied] = useState(false);

  // Transaction filters (Scenario 5)
  const [filterQuery, setFilterQuery] = useState("");
  const [filterProvider, setFilterProvider] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterMinAmount, setFilterMinAmount] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");

  useEffect(() => {
    void api.merchants().then(setMerchants);
  }, []);

  useEffect(() => {
    if (!merchantId && data?.merchant.id) setMerchantId(data.merchant.id);
  }, [data, merchantId]);

  const load = async (id: string) => {
    const [r, t, s] = await Promise.all([
      api.merchantRequests(id),
      api.merchantTx(id, {
        providerId: filterProvider || undefined,
        status: filterStatus || undefined,
        q: filterQuery || undefined,
        minAmount: filterMinAmount || undefined,
        dateFrom: filterDateFrom || undefined,
      }),
      api.merchantSummary(id),
    ]);
    setRequests(r);
    setTxs(t);
    setSummary(s);
    setSelectedId((prev) => prev ?? r[0]?.id ?? null);
  };

  useEffect(() => {
    if (!merchantId) return;
    void load(merchantId);
    const timer = setInterval(() => void load(merchantId), 2000);
    return () => clearInterval(timer);
  }, [merchantId, filterProvider, filterStatus, filterQuery, filterMinAmount, filterDateFrom]);

  const merchant = useMemo(
    () => merchants.find((m) => m.id === merchantId) ?? data?.merchant,
    [merchants, merchantId, data],
  );

  const activeRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? null,
    [requests, selectedId],
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => !["SUCCEEDED", "FAILED", "CANCELLED"].includes(r.status)),
    [requests],
  );

  const maxProviderVol = useMemo(
    () => Math.max(1, ...(summary?.byProvider.map((p) => p.volumeEtb) ?? [1])),
    [summary],
  );

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);
    const amountEtb = Number(amount);
    if (!(amountEtb > 0)) {
      setError("Amount must be greater than zero.");
      return;
    }
    if (!description.trim()) {
      setError("Description cannot be empty.");
      return;
    }
    try {
      const req = await api.createRequest({
        merchantId,
        amountEtb,
        description: description.trim(),
        merchantReference: reference.trim() || undefined,
      });
      setSelectedId(req.id);
      await load(merchantId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create request");
    }
  };

  const copyLink = async () => {
    if (!activeRequest) return;
    await navigator.clipboard.writeText(activeRequest.paymentLink);
    setCopied(true);
  };

  const toggleReconciled = async (tx: TransactionRecord) => {
    try {
      const updated = await api.reconcileTx(tx.id, !tx.reconciled);
      setTxs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      if (merchantId) {
        const s = await api.merchantSummary(merchantId);
        setSummary(s);
      }
    } catch {
      // ignore
    }
  };

  const exportCsv = () => {
    const headers = [
      "Transaction ID",
      "Request ID",
      "Merchant Reference",
      "Customer",
      "Description",
      "Source Provider",
      "Destination Rail",
      "Net Merchant ETB",
      "Illustrative Fee ETB",
      "Total Customer Debit ETB",
      "Status",
      "Reconciled",
      "Timestamp",
    ];
    const rows = txs.map((t) => [
      t.id,
      t.paymentRequestId,
      t.merchantReference,
      `"${t.customerName.replace(/"/g, '""')}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      t.sourceProviderName,
      t.destinationProviderName,
      t.receiveAmountEtb.toFixed(2),
      t.feeEtb.toFixed(2),
      t.debitAmountEtb.toFixed(2),
      t.status,
      t.reconciled ? "YES" : "NO",
      t.createdAt,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `unipay-${merchantId}-reconciliation.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!session) {
    return (
      <div className="page card card-accent" style={{ maxWidth: 560 }}>
        <div className="kicker">Merchant workspace</div>
        <h1>Signed out</h1>
        <p className="muted">
          You have logged out. Sign in as a merchant or customer to create payment requests and
          monitor transactions.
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
      <div className="kicker">Merchant Dashboard · Unified Coordination &amp; Reconciliation</div>
      <h1>{merchant?.name ?? "Merchant"}</h1>
      <p className="muted" style={{ margin: 0 }}>
        <span>{merchant?.category}</span> · <span>{merchant?.location}</span> · Payment identity:{" "}
        <span className="mono">{merchant?.paymentPointer}</span>
      </p>

      <div className="kpi-grid" aria-label="Daily and monthly merchant summaries">
        <div className="kpi">
          <div className="kpi-label">Pending requests</div>
          <div className="kpi-value">{summary?.pendingRequestsCount ?? pendingRequests.length}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Today ({summary?.daily.count ?? 0} paid)</div>
          <div className="kpi-value">{etb(summary?.daily.volumeEtb ?? 0)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">This month ({summary?.monthly.count ?? 0} paid)</div>
          <div className="kpi-value">{etb(summary?.monthly.volumeEtb ?? 0)}</div>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <form className="card card-accent" onSubmit={onCreate} noValidate>
          <h3>Create payment request</h3>
          <div className="field">
            <label htmlFor="merchant">Merchant</label>
            <select
              id="merchant"
              value={merchantId}
              onChange={(e) => {
                setMerchantId(e.target.value);
                setParams({ merchant: e.target.value });
                setSelectedId(null);
              }}
            >
              {merchants.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="amount">Amount (ETB)</label>
            <input
              id="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="desc">Description</label>
            <input
              id="desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ref">Optional reference</label>
            <input
              id="ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. COUNTER-01"
            />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary" type="submit">
            <PlusCircle size={16} aria-hidden="true" /> Create request
          </button>
        </form>

        <div className="card">
          {activeRequest ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0 }}>Payment request QR</h3>
                <StatusBadge status={activeRequest.status} />
              </div>
              <p style={{ marginTop: 8 }}>
                {activeRequest.description} ·{" "}
                <strong className="num">{etb(activeRequest.amountEtb)}</strong>
              </p>
              <div className="qr-box" aria-label="Payment request QR code">
                <QRCodeSVG value={activeRequest.paymentLink} size={184} />
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>
                QR identifies this payment request. It is not a payment network. Status updates only
                after provider adapter confirmation.
              </p>
              <p className="mono small">{activeRequest.paymentLink}</p>
              <div className="actions">
                <button className="btn" type="button" onClick={() => void copyLink()}>
                  {copied ? (
                    <>
                      <Check size={15} aria-hidden="true" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={15} aria-hidden="true" /> Copy payment link
                    </>
                  )}
                </button>
                <Link className="btn btn-navy" to={`/pay/${activeRequest.id}`}>
                  <ExternalLink size={15} aria-hidden="true" /> Open as customer
                </Link>
              </div>
              {copied && (
                <span className="skip" role="status" aria-live="polite">
                  Payment link copied to clipboard.
                </span>
              )}
            </>
          ) : (
            <div className="center">
              <QrCode size={28} color="#475569" aria-hidden="true" />
              <h3>No request selected</h3>
              <p className="muted small">
                Create a payment request to generate a QR code and a copyable payment link.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card">
          <h3>
            <BarChart3 size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Provider channel analytics &amp; reconciliation
          </h3>
          <p className="small muted">
            Payments from Demo Bank A and Demo Wallet B converge in one merchant ledger (
            {summary?.reconciledCount ?? 0} of {summary?.succeededCount ?? 0} paid reconciled).
          </p>

          {!summary || summary.byProvider.length === 0 ? (
            <p className="muted small">
              Complete a payment from Demo Bank A or Demo Wallet B to view channel volume bars and
              reconciliation totals.
            </p>
          ) : (
            <>
              <div
                style={{ display: "grid", gap: 12, marginTop: 14 }}
                role="img"
                aria-label="Bar chart of settled ETB volume by provider channel"
              >
                {summary.byProvider.map((row) => {
                  const pct = Math.max(8, Math.round((row.volumeEtb / maxProviderVol) * 100));
                  return (
                    <div key={row.providerId}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                        <strong>
                          {row.providerName} ({row.count} paid)
                        </strong>
                        <span className="num">{etb(row.volumeEtb)}</span>
                      </div>
                      <div
                        style={{
                          height: 10,
                          borderRadius: 999,
                          background: "var(--color-surface-muted)",
                          marginTop: 4,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: "100%",
                            borderRadius: 999,
                            background:
                              row.providerId === "prv_wallet_b"
                                ? "var(--color-navy)"
                                : "var(--color-primary)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="table-wrap" style={{ marginTop: 16 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Channel</th>
                      <th>Count</th>
                      <th>Net ETB</th>
                      <th>Fees ETB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.byProvider.map((row) => (
                      <tr key={row.providerId}>
                        <td>{row.providerName}</td>
                        <td className="num">{row.count}</td>
                        <td className="num">{etb(row.volumeEtb)}</td>
                        <td className="num muted">{etb(row.feesEtb)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="actions">
            <button type="button" className="btn" disabled={txs.length === 0} onClick={exportCsv}>
              <Download size={15} aria-hidden="true" /> Export reconciliation CSV
            </button>
          </div>
        </section>

        <section className="card">
          <h3>
            <Activity size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Connected provider adapters
          </h3>
          <p className="small muted">
            Status of configured adapters in <code>ProviderRegistry</code>. External Ethiopian rails
            remain disconnected until approved partnerships exist.
          </p>
          <div className="grid" style={{ marginTop: 10 }}>
            {(data?.providers ?? []).map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid var(--color-border-subtle)",
                }}
              >
                <div>
                  <strong>{p.shortName}</strong>
                  <div className="mono small muted">{p.adapterName}</div>
                </div>
                <span className="badge ok">Simulated Ready</span>
              </div>
            ))}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px dashed var(--color-border)",
                background: "var(--color-surface-muted)",
              }}
            >
              <div>
                <strong>EthSwitch / EIPS / Open Payments</strong>
                <div className="small muted">Requires formal approval &amp; credentials</div>
              </div>
              <span className="badge muted">Future</span>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card">
          <h3>Payment requests ({pendingRequests.length} pending)</h3>
          {requests.length === 0 ? (
            <p className="muted">No requests yet. Create one using the form above.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div>{r.description}</div>
                        <div className="mono small muted">{r.id}</div>
                      </td>
                      <td className="num">{etb(r.amountEtb)}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="chip chip-light"
                          onClick={() => {
                            setSelectedId(r.id);
                            setCopied(false);
                          }}
                        >
                          Show QR
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <h3>
            Transactions ({summary?.succeededCount ?? 0} paid · {summary?.failedCount ?? 0} failed ·{" "}
            {summary?.cancelledCount ?? 0} cancelled)
          </h3>

          <div className="grid grid-2" style={{ gap: 10, marginBottom: 14 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="tx-search">
                <Search size={13} aria-hidden="true" style={{ marginRight: 4 }} />
                Search
              </label>
              <input
                id="tx-search"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Ref, item, customer…"
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="tx-provider">Provider</label>
              <select
                id="tx-provider"
                value={filterProvider}
                onChange={(e) => setFilterProvider(e.target.value)}
              >
                <option value="">All providers</option>
                {(data?.providers ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="tx-status">Status</label>
              <select
                id="tx-status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="SUCCEEDED">Paid</option>
                <option value="FAILED">Failed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="tx-min">Min ETB / From date</label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  id="tx-min"
                  type="number"
                  min="0"
                  placeholder="Min ETB"
                  value={filterMinAmount}
                  onChange={(e) => setFilterMinAmount(e.target.value)}
                  aria-label="Minimum amount in ETB"
                />
                <input
                  type="date"
                  value={filterDateFrom}
                  onChange={(e) => setFilterDateFrom(e.target.value)}
                  aria-label="Filter from date"
                />
              </div>
            </div>
          </div>

          {txs.length === 0 ? (
            <p className="muted">
              No transactions match the current filter. Requests appear here only after provider
              confirmation.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Details &amp; channel</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Reconcile</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.map((t) => (
                    <tr key={t.id}>
                      <td>{when(t.createdAt)}</td>
                      <td>
                        <div>
                          {t.description} · <span className="small muted">{t.customerName}</span>
                        </div>
                        <div className="small muted">
                          {t.sourceProviderName} → {t.destinationProviderName} ·{" "}
                          <Link to={`/receipt/${t.paymentRequestId}`}>Receipt</Link>
                        </div>
                      </td>
                      <td className="num">{etb(t.receiveAmountEtb)}</td>
                      <td>
                        <StatusBadge status={t.status} />
                      </td>
                      <td>
                        {t.status === "SUCCEEDED" ? (
                          <button
                            type="button"
                            aria-pressed={t.reconciled}
                            className="chip chip-light"
                            style={
                              t.reconciled
                                ? {
                                    background: "var(--color-ok-bg)",
                                    color: "var(--color-ok)",
                                    borderColor: "var(--color-ok-border)",
                                  }
                                : undefined
                            }
                            onClick={() => void toggleReconciled(t)}
                          >
                            <CheckSquare size={13} aria-hidden="true" />
                            <span>{t.reconciled ? "Reconciled" : "Mark"}</span>
                          </button>
                        ) : (
                          <span className="small muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
