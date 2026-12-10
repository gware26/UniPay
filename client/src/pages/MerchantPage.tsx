import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Check, CheckSquare, Copy, Download, ExternalLink, PlusCircle, QrCode } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { Merchant, PaymentRequest, TransactionRecord } from "../types";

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
  const [copied, setCopied] = useState(false);
  const [reconciledIds, setReconciledIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void api.merchants().then(setMerchants);
  }, []);

  useEffect(() => {
    if (!merchantId && data?.merchant.id) setMerchantId(data.merchant.id);
  }, [data, merchantId]);

  const load = async (id: string) => {
    const [r, t] = await Promise.all([api.merchantRequests(id), api.merchantTx(id)]);
    setRequests(r);
    setTxs(t);
    setSelectedId((prev) => prev ?? r[0]?.id ?? null);
  };

  useEffect(() => {
    if (!merchantId) return;
    void load(merchantId);
    const timer = setInterval(() => void load(merchantId), 2000);
    return () => clearInterval(timer);
  }, [merchantId]);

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

  const successfulTxs = useMemo(() => txs.filter((t) => t.status === "SUCCEEDED"), [txs]);
  const failedOrCancelledTxs = useMemo(() => txs.filter((t) => t.status !== "SUCCEEDED"), [txs]);
  const settledVolume = useMemo(
    () => successfulTxs.reduce((sum, t) => sum + t.receiveAmountEtb, 0),
    [successfulTxs],
  );

  const channelBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { channel: string; count: number; netEtb: number; feeEtb: number }
    >();
    for (const tx of successfulTxs) {
      const key = tx.sourceProviderName || tx.sourceProviderId;
      const cur = map.get(key) ?? { channel: key, count: 0, netEtb: 0, feeEtb: 0 };
      cur.count += 1;
      cur.netEtb += tx.receiveAmountEtb;
      cur.feeEtb += tx.feeEtb;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [successfulTxs]);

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

  const toggleReconciled = (txId: string) => {
    setReconciledIds((prev) => ({ ...prev, [txId]: !prev[txId] }));
  };

  const exportCsv = () => {
    const headers = [
      "Transaction ID",
      "Request ID",
      "Merchant Reference",
      "Description",
      "Source Channel",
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
      `"${t.description.replace(/"/g, '""')}"`,
      t.sourceProviderName,
      t.destinationProviderName,
      t.receiveAmountEtb.toFixed(2),
      t.feeEtb.toFixed(2),
      t.debitAmountEtb.toFixed(2),
      t.status,
      reconciledIds[t.id] ? "YES" : "NO",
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
      <div className="kicker">Merchant workspace · Unified Settlement &amp; Reconciliation</div>
      <h1>{merchant?.name ?? "Merchant"}</h1>
      <p className="muted" style={{ margin: 0 }}>
        Payment identity: <span className="mono">{merchant?.paymentPointer}</span> ·{" "}
        {merchant?.location}
      </p>

      <div className="kpi-grid" aria-label="Merchant summary">
        <div className="kpi">
          <div className="kpi-label">Pending requests</div>
          <div className="kpi-value">{pendingRequests.length}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Confirmed payments</div>
          <div className="kpi-value">{successfulTxs.length}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Unified settled volume</div>
          <div className="kpi-value">{etb(settledVolume)}</div>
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
                after simulated provider confirmation.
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

      <section className="card" style={{ marginTop: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 10,
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>Channel reconciliation &amp; reports</h3>
            <p className="small muted" style={{ margin: "4px 0 0" }}>
              Payments from different customer sources appear in one unified ledger for
              reconciliation.
            </p>
          </div>
          <button
            type="button"
            className="btn"
            disabled={txs.length === 0}
            onClick={exportCsv}
          >
            <Download size={15} aria-hidden="true" /> Export reconciliation CSV
          </button>
        </div>

        {channelBreakdown.length === 0 ? (
          <p className="muted small">
            Complete a payment from Bank A (CBE example) or Wallet B (Telebirr example) to see
            multi-channel reconciliation totals.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer funding channel</th>
                  <th>Paid count</th>
                  <th>Net merchant ETB</th>
                  <th>Disclosed fees</th>
                </tr>
              </thead>
              <tbody>
                {channelBreakdown.map((row) => (
                  <tr key={row.channel}>
                    <td>
                      <strong>{row.channel}</strong>
                    </td>
                    <td className="num">{row.count}</td>
                    <td className="num">
                      <strong>{etb(row.netEtb)}</strong>
                    </td>
                    <td className="num muted">{etb(row.feeEtb)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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
            Transaction monitor ({successfulTxs.length} paid · {failedOrCancelledTxs.length}{" "}
            failed/cancelled)
          </h3>
          {txs.length === 0 ? (
            <p className="muted">
              No transactions yet. Requests appear here only after the simulated provider confirms
              success, failure, or cancellation.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Item &amp; route</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Reconcile</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.map((t) => {
                    const isRec = Boolean(reconciledIds[t.id]);
                    return (
                      <tr key={t.id}>
                        <td>{when(t.createdAt)}</td>
                        <td>
                          <div>{t.description}</div>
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
                              aria-pressed={isRec}
                              className={`chip chip-light`}
                              style={
                                isRec
                                  ? {
                                      background: "var(--color-ok-bg)",
                                      color: "var(--color-ok)",
                                      borderColor: "var(--color-ok-border)",
                                    }
                                  : undefined
                              }
                              onClick={() => toggleReconciled(t.id)}
                            >
                              <CheckSquare size={13} aria-hidden="true" />
                              <span>{isRec ? "Reconciled" : "Mark"}</span>
                            </button>
                          ) : (
                            <span className="small muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
