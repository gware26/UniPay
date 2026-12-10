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
  ListChecks,
  PlusCircle,
  QrCode,
  Search,
  Store,
} from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import { PageSkeleton } from "../components/Skeleton";
import type { Merchant, MerchantSummary, PaymentRequest, TransactionRecord } from "../types";

type MerchantTab = "overview" | "requests" | "transactions" | "providers";

export function MerchantPage() {
  const { data, session } = useDemo();
  const [params, setParams] = useSearchParams();
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [merchantId, setMerchantId] = useState(params.get("merchant") || data?.merchant.id || "");
  const [activeTab, setActiveTab] = useState<MerchantTab>("overview");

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
      // ignore transient error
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

  if (!data) {
    return <PageSkeleton rows={2} />;
  }

  if (!session) {
    return (
      <div className="page">
        <div className="card" style={{ maxWidth: 560 }}>
          <div className="kicker">Merchant workspace</div>
          <h1>Signed out</h1>
          <p className="muted">
            Sign in with a merchant or customer profile to issue QR payment requests and monitor
            reconciliation.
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
      </div>
    );
  }

  return (
    <div className="page">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div className="kicker">Merchant Workspace · Unified Coordination</div>
          <h1>{merchant?.name ?? "Merchant"}</h1>
          <p className="muted" style={{ margin: 0 }}>
            <span>{merchant?.category}</span> · <span>{merchant?.location}</span> ·{" "}
            <span className="mono">{merchant?.paymentPointer}</span>
          </p>
        </div>

        <div className="field" style={{ marginBottom: 0, minWidth: 230 }}>
          <label htmlFor="merchant-switcher">Active merchant profile</label>
          <select
            id="merchant-switcher"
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
      </div>

      <div className="kpi-grid" aria-label="Daily and monthly merchant summaries">
        <div className="kpi">
          <div className="kpi-label">Pending requests</div>
          <div className="kpi-value">{summary?.pendingRequestsCount ?? pendingRequests.length}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Today ({summary?.daily.count ?? 0} settled)</div>
          <div className="kpi-value">{etb(summary?.daily.volumeEtb ?? 0)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">This month ({summary?.monthly.count ?? 0} settled)</div>
          <div className="kpi-value">{etb(summary?.monthly.volumeEtb ?? 0)}</div>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Merchant workspace sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          className={`tab-btn ${activeTab === "overview" ? "active" : ""}`}
          onClick={() => setActiveTab("overview")}
        >
          <BarChart3 size={16} aria-hidden="true" /> Overview &amp; Reports
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "requests"}
          className={`tab-btn ${activeTab === "requests" ? "active" : ""}`}
          onClick={() => setActiveTab("requests")}
        >
          <QrCode size={16} aria-hidden="true" /> Requests &amp; QR ({pendingRequests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "transactions"}
          className={`tab-btn ${activeTab === "transactions" ? "active" : ""}`}
          onClick={() => setActiveTab("transactions")}
        >
          <ListChecks size={16} aria-hidden="true" /> Transactions &amp; Reconcile ({txs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "providers"}
          className={`tab-btn ${activeTab === "providers" ? "active" : ""}`}
          onClick={() => setActiveTab("providers")}
        >
          <Activity size={16} aria-hidden="true" /> Providers &amp; Profile
        </button>
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-2">
          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h3 style={{ margin: 0 }}>Provider Channel Breakdown</h3>
              <span className="badge ok">
                {summary?.reconciledCount ?? 0} / {summary?.succeededCount ?? 0} reconciled
              </span>
            </div>
            <p className="small muted" style={{ marginTop: 8 }}>
              Payments from participating simulated rails converge into one unified merchant ledger.
            </p>

            {!summary || summary.byProvider.length === 0 ? (
              <div className="card-subtle" style={{ marginTop: 14 }}>
                <p className="muted small" style={{ margin: 0 }}>
                  Complete a payment from Simulated Bank A or Simulated Wallet B to view channel
                  volume and reconciliation totals.
                </p>
              </div>
            ) : (
              <>
                <div
                  style={{ display: "grid", gap: 12, marginTop: 16 }}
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
                            marginTop: 5,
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

                <div className="table-wrap" style={{ marginTop: 18 }}>
                  <table className="table" style={{ minWidth: 360 }}>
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
              <button type="button" className="btn btn-primary" onClick={() => setActiveTab("requests")}>
                <PlusCircle size={15} aria-hidden="true" /> New payment request
              </button>
              <button type="button" className="btn" disabled={txs.length === 0} onClick={exportCsv}>
                <Download size={15} aria-hidden="true" /> Export CSV
              </button>
            </div>
          </section>

          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h3 style={{ margin: 0 }}>Recent Activity</h3>
              <button type="button" className="chip" onClick={() => setActiveTab("transactions")}>
                Manage all
              </button>
            </div>
            <p className="small muted" style={{ marginTop: 8 }}>
              Status updates strictly after backend provider adapter confirmation.
            </p>
            {txs.length === 0 ? (
              <div className="card-subtle" style={{ marginTop: 14 }}>
                <p className="muted small" style={{ margin: 0 }}>
                  No settled or declined transactions recorded for this merchant yet.
                </p>
              </div>
            ) : (
              <div className="grid" style={{ gap: 10, marginTop: 14 }}>
                {txs.slice(0, 5).map((t) => (
                  <div
                    key={t.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      border: "1px solid var(--color-border)",
                      borderRadius: "var(--radius-md)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 14 }}>{t.description}</strong>
                      <div className="small muted">
                        {t.sourceProviderName} · {t.customerName} · {when(t.createdAt)}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div className="num" style={{ fontWeight: 700, fontSize: 14 }}>
                        {etb(t.receiveAmountEtb)}
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === "requests" && (
        <div className="grid" style={{ gap: 20 }}>
          <div className="grid grid-2">
            <form className="card" onSubmit={onCreate} noValidate>
              <h3>Create payment request</h3>
              <p className="small muted">
                Tap a campus POS preset or enter custom ETB details to eliminate cash-change delays.
              </p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                {[
                  ["Cafeteria Lunch", "150", "Lunch — Cafeteria Meal"],
                  ["Tea & Injera", "45", "Breakfast / Tea"],
                  ["Coffee", "25", "Coffee & Snack"],
                  ["Bookstore Manual", "90", "Lab Manual & Stationary"],
                  ["Clinic Rx", "120", "Clinic Pharmacy Prescription"],
                ].map(([label, presetAmt, presetDesc]) => (
                  <button
                    key={label}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setAmount(presetAmt);
                      setDescription(presetDesc);
                    }}
                  >
                    {label} · {presetAmt} ETB
                  </button>
                ))}
              </div>
              <div className="field" style={{ marginTop: 14 }}>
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
                <label htmlFor="ref">Optional invoice / counter reference</label>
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
                <PlusCircle size={16} aria-hidden="true" /> Create request &amp; QR
              </button>
            </form>

            <div className="card">
              {activeRequest ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <h3 style={{ margin: 0 }}>Active request QR</h3>
                    <StatusBadge status={activeRequest.status} />
                  </div>
                  <p style={{ marginTop: 8 }}>
                    {activeRequest.description} ·{" "}
                    <strong className="num">{etb(activeRequest.amountEtb)}</strong>
                  </p>
                  {activeRequest.status === "SUCCEEDED" && (
                    <div
                      className="alert-box"
                      style={{
                        background: "var(--color-ok-bg)",
                        border: "1px solid var(--color-ok-border)",
                        color: "var(--color-ok-text)",
                        marginBottom: 12,
                      }}
                    >
                      <Check size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>
                        Payment confirmed via{" "}
                        <strong>{activeRequest.sourceProvider?.shortName ?? "provider"}</strong>.
                        Unified ledger and reports updated.
                      </span>
                    </div>
                  )}
                  <div className="qr-box" aria-label="Payment request QR code">
                    <QRCodeSVG value={activeRequest.paymentLink} size={184} />
                  </div>
                  <p className="small muted" style={{ marginTop: 12 }}>
                    QR encodes only the request identifier. Status advances solely upon provider confirmation.
                  </p>
                  <p className="mono small">{activeRequest.paymentLink}</p>
                  <div className="actions">
                    <button className="btn" type="button" onClick={() => void copyLink()}>
                      {copied ? (
                        <>
                          <Check size={15} aria-hidden="true" /> Copied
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
                <div className="center" style={{ padding: "28px 16px" }}>
                  <QrCode size={28} color="#64748B" aria-hidden="true" />
                  <h3 style={{ marginTop: 10 }}>No request selected</h3>
                  <p className="muted small">
                    Create a payment request or choose one below to display its QR code.
                  </p>
                </div>
              )}
            </div>
          </div>

          <section className="card">
            <h3>Payment requests ({pendingRequests.length} awaiting completion)</h3>
            {requests.length === 0 ? (
              <p className="muted small">No requests issued yet for this merchant.</p>
            ) : (
              <div className="table-wrap" style={{ marginTop: 10 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Description &amp; ID</th>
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
                            className="chip"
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
        </div>
      )}

      {activeTab === "transactions" && (
        <section className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <div>
              <h3 style={{ margin: 0 }}>
                Unified Ledger ({summary?.succeededCount ?? 0} paid · {summary?.failedCount ?? 0} failed ·{" "}
                {summary?.cancelledCount ?? 0} cancelled)
              </h3>
              <p className="small muted" style={{ margin: "4px 0 0" }}>
                Search, filter by provider or date, mark items reconciled, and export CSV reports.
              </p>
            </div>
            <button type="button" className="btn" disabled={txs.length === 0} onClick={exportCsv}>
              <Download size={15} aria-hidden="true" /> Export CSV
            </button>
          </div>

          <div className="grid grid-2" style={{ gap: 12, marginBottom: 16 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="tx-search">
                <Search size={13} aria-hidden="true" style={{ marginRight: 4, verticalAlign: "-2px" }} />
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
                {data.providers.map((p) => (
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
              <div style={{ display: "flex", gap: 8 }}>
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
            <div className="card-subtle">
              <p className="muted small" style={{ margin: 0 }}>
                No transactions match the current filters. Entries appear here only after provider
                confirmation.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Details &amp; channel</th>
                    <th>Net ETB</th>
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
                            className="chip"
                            style={
                              t.reconciled
                                ? {
                                    background: "var(--color-ok-bg)",
                                    color: "var(--color-ok-text)",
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
      )}

      {activeTab === "providers" && (
        <div className="grid grid-2">
          <section className="card">
            <h3>
              <Store size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
              Business Profile
            </h3>
            <div className="grid" style={{ gap: 12, marginTop: 14 }}>
              <div>
                <div className="small muted">Business Name</div>
                <strong>{merchant?.name}</strong>
              </div>
              <div>
                <div className="small muted">Category &amp; Location</div>
                <div>
                  {merchant?.category} · {merchant?.location}
                </div>
              </div>
              <div>
                <div className="small muted">Reusable Payment Identity</div>
                <div className="mono small">{merchant?.paymentPointer}</div>
              </div>
              <div>
                <div className="small muted">Configured Destination Provider</div>
                <div>
                  {data.providers.find((p) => p.id === merchant?.destinationProviderId)?.shortName ??
                    merchant?.destinationProviderId}
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <h3>Connected Provider Adapters</h3>
            <p className="small muted">
              Registered adapters in <code>ProviderRegistry</code>. Live Ethiopian rails require
              approved institutional agreements.
            </p>
            <div className="grid" style={{ gap: 10, marginTop: 12 }}>
              {data.providers.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 14px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--color-border)",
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
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  border: "1px dashed var(--color-border-strong)",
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
            <div className="actions">
              <Link className="btn" to="/simulator">
                Configure in Provider Console
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
