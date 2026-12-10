import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, PlusCircle, QrCode, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import { PageSkeleton } from "../components/Skeleton";
import type { PaymentRequest, TransactionRecord } from "../types";

type RequestStatusFilter = "ALL" | "SUCCEEDED" | "PENDING" | "FAILED" | "CANCELLED";

export function MerchantPage() {
  const { data, session, user, refresh } = useDemo();
  const merchantId = session?.role === "merchant" ? session.id : data?.merchant.id ?? "";
  const [amount, setAmount] = useState("150");
  const [description, setDescription] = useState("Lunch");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<RequestStatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const [reconcileBusyId, setReconcileBusyId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = async (id: string) => {
    try {
      setLoadError(null);
      const [r, t] = await Promise.all([api.merchantRequests(id), api.merchantTx(id)]);
      setRequests(r);
      setTxs(t);
      setSelectedId((prev) => (prev && r.some((x) => x.id === prev) ? prev : r[0]?.id ?? null));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load merchant records.");
    }
  };

  useEffect(() => {
    if (!merchantId || session?.role !== "merchant") return;
    void load(merchantId);
    const onFocus = () => {
      void load(merchantId).then(() => refresh());
    };
    window.addEventListener("focus", onFocus);
    const timer = setInterval(() => {
      void load(merchantId).then(() => refresh());
    }, 8000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, [merchantId, session?.role]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Always prefer live refreshed data.merchant / data.merchants so balance stays in sync
  const merchant = useMemo(
    () =>
      data?.merchant.id === merchantId
        ? data.merchant
        : data?.merchants.find((m) => m.id === merchantId) ?? data?.merchant,
    [data, merchantId],
  );

  const activeRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? null,
    [requests, selectedId],
  );

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter === "PENDING") {
        if (["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"].includes(r.status)) return false;
      } else if (statusFilter !== "ALL" && r.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.id} ${r.description} ${r.merchantReference}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, statusFilter, search]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);
    const amountEtb = Number(amount);
    if (!Number.isFinite(amountEtb) || amountEtb < 0.01 || amountEtb > 1000000) {
      setError("Amount must be between 0.01 and 1,000,000 ETB.");
      return;
    }
    if (!description.trim()) {
      setError("Description is required.");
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
    try {
      await navigator.clipboard.writeText(activeRequest.paymentLink);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setLoadError("Clipboard blocked by browser. Copy the link directly from Pay as Customer.");
    }
  };

  const toggleReconcile = async (tx: TransactionRecord) => {
    setReconcileBusyId(tx.id);
    try {
      const updated = await api.reconcileTx(tx.id, !tx.reconciled);
      setTxs((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not update reconciliation status.");
    } finally {
      setReconcileBusyId(null);
    }
  };

  if (!data) return <PageSkeleton rows={2} />;

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      {/* Clean Merchant Header Card */}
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
              SIMULATED MERCHANT BALANCE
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
              {etb(merchant?.simulatedBalanceEtb ?? 0)}
            </div>
            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <strong>{merchant?.name}</strong>
              <span className="mono small" style={{ color: "#CBD5E1" }}>
                {merchant?.paymentPointer}
              </span>
              {user?.verificationStatus === "PENDING_REVIEW" ? (
                <span className="badge warn">Pending Verification</span>
              ) : (
                <span className="badge ok">Verified Demo</span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="chip"
                onClick={() => {
                  if (merchantId) {
                    void load(merchantId);
                    void refresh();
                  }
                }}
                aria-label="Refresh merchant data"
                style={{ background: "rgba(255,255,255,0.1)", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.2)" }}
              >
                <RefreshCw size={13} aria-hidden="true" /> Refresh
              </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column POS: Create Request + Live QR */}
      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <form className="card" onSubmit={onCreate} noValidate>
          <h3 style={{ marginBottom: 10 }}>Create Payment Request</h3>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
            {[
              ["Lunch · 150 ETB", "150", "Lunch"],
              ["Tea · 45 ETB", "45", "Tea & Snack"],
              ["Clinic Rx · 120 ETB", "120", "Clinic Prescription"],
            ].map(([label, pAmt, pDesc]) => (
              <button
                key={label}
                type="button"
                className="chip"
                onClick={() => {
                  setAmount(pAmt);
                  setDescription(pDesc);
                }}
              >
                {label}
              </button>
            ))}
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
            <label htmlFor="ref">Reference (optional)</label>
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
          <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
            <PlusCircle size={16} aria-hidden="true" /> Generate QR &amp; Link
          </button>
        </form>

        <div className="card">
          {activeRequest ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0 }}>Payment QR</h3>
                <StatusBadge status={activeRequest.status} />
              </div>
              <p style={{ margin: "6px 0 12px" }}>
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
                    Paid via <strong>{activeRequest.sourceProvider?.shortName ?? "provider"}</strong>
                  </span>
                </div>
              )}

              <div className="qr-box" aria-label="Payment request QR code">
                <QRCodeSVG value={activeRequest.paymentLink} size={172} />
              </div>

              <div className="actions" style={{ marginTop: 14 }}>
                <button className="btn" type="button" onClick={() => void copyLink()}>
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{copied ? "Copied" : "Copy Link"}</span>
                </button>
                <Link className="btn btn-navy" to={`/pay/${activeRequest.id}`}>
                  <ExternalLink size={15} aria-hidden="true" /> Pay as Customer
                </Link>
              </div>
            </>
          ) : (
            <div className="center" style={{ padding: "36px 16px" }}>
              <QrCode size={28} color="#64748B" aria-hidden="true" />
              <h3 style={{ marginTop: 10 }}>No Active Request</h3>
              <p className="muted small">Create a request on the left to display its QR code.</p>
            </div>
          )}
        </div>
      </div>

      {/* Received Payments & Requests */}
      <section className="card" style={{ marginTop: 18 }}>
        {loadError && (
          <div className="alert-box alert-error" role="alert" style={{ marginBottom: 12 }}>
            {loadError}
          </div>
        )}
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
          <h3 style={{ margin: 0 }}>Requests &amp; Received Payments</h3>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }} role="group" aria-label="Filter status">
            <input
              type="search"
              aria-label="Search payment requests"
              placeholder="Search item or ref…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                minHeight: 34,
                padding: "4px 10px",
                borderRadius: 999,
                border: "1px solid var(--color-border-strong)",
                fontSize: 13,
                width: 170,
              }}
            />
            {(["ALL", "SUCCEEDED", "PENDING", "FAILED", "CANCELLED"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={statusFilter === f}
                className="chip"
                style={
                  statusFilter === f
                    ? {
                        background: "var(--color-primary-soft)",
                        color: "var(--color-primary)",
                        borderColor: "var(--color-primary-ring)",
                      }
                    : undefined
                }
                onClick={() => setStatusFilter(f)}
              >
                {f === "ALL" ? "All" : f === "SUCCEEDED" ? "Paid" : f === "PENDING" ? "Pending" : f === "FAILED" ? "Failed" : "Cancelled"}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            No payment requests match this filter.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Provider</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>When</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((r) => {
                  const tx = txs.find((t) => t.paymentRequestId === r.id);
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.description}</strong>
                        <div className="mono small muted">{r.id}</div>
                      </td>
                      <td className="small muted">{tx?.sourceProviderName ?? "—"}</td>
                      <td className="num">{etb(r.amountEtb)}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="small muted">{when(r.updatedAt)}</td>
                      <td style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="chip"
                          onClick={() => {
                            setSelectedId(r.id);
                            setCopied(false);
                          }}
                        >
                          QR
                        </button>
                        {tx && tx.status === "SUCCEEDED" && (
                          <button
                            type="button"
                            className="chip"
                            disabled={reconcileBusyId === tx.id}
                            aria-pressed={tx.reconciled}
                            style={
                              tx.reconciled
                                ? {
                                    background: "var(--color-ok-bg)",
                                    color: "var(--color-ok-text)",
                                    borderColor: "var(--color-ok-border)",
                                  }
                                : undefined
                            }
                            onClick={() => void toggleReconcile(tx)}
                          >
                            {tx.reconciled ? "Reconciled" : "Reconcile"}
                          </button>
                        )}
                        {(r.status === "SUCCEEDED" || r.status === "FAILED" || r.status === "CANCELLED") && (
                          <Link className="chip" to={`/receipt/${r.id}`} style={{ textDecoration: "none" }}>
                            Receipt
                          </Link>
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
  );
}
