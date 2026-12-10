import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, PlusCircle, QrCode, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import { PageSkeleton } from "../components/Skeleton";
import type { Merchant, PaymentRequest, TransactionRecord } from "../types";

export function MerchantPage() {
  const { data, session, loginAsMerchant, refresh } = useDemo();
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
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SUCCEEDED" | "PENDING" | "FAILED">("ALL");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void api.merchants().then(setMerchants);
  }, []);

  useEffect(() => {
    if (session?.role === "merchant" && session.id !== merchantId) {
      setMerchantId(session.id);
    } else if (!merchantId && data?.merchant.id) {
      setMerchantId(data.merchant.id);
    }
  }, [data, session, merchantId]);

  const load = async (id: string) => {
    const [r, t] = await Promise.all([api.merchantRequests(id), api.merchantTx(id)]);
    setRequests(r);
    setTxs(t);
    setSelectedId((prev) => prev ?? r[0]?.id ?? null);
  };

  useEffect(() => {
    if (!merchantId) return;
    void load(merchantId);
    const timer = setInterval(() => {
      void load(merchantId);
      void refresh();
    }, 2500);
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

  const filteredRequests = useMemo(() => {
    if (statusFilter === "ALL") return requests;
    if (statusFilter === "PENDING") {
      return requests.filter((r) => !["SUCCEEDED", "FAILED", "CANCELLED"].includes(r.status));
    }
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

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
    await navigator.clipboard.writeText(activeRequest.paymentLink);
    setCopied(true);
  };

  if (!data) return <PageSkeleton rows={2} />;

  if (!session) {
    return (
      <div className="page card" style={{ maxWidth: 480 }}>
        <div className="kicker">Merchant POS</div>
        <h1>Sign in</h1>
        <p className="muted">Enter a merchant account to create payment requests and view received funds.</p>
        <div className="actions">
          <Link className="btn btn-primary" to="/auth">
            Sign in / Create account
          </Link>
          <button
            type="button"
            className="btn"
            onClick={() => loginAsMerchant(data.merchant.id)}
          >
            Enter as {data.merchant.name}
          </button>
        </div>
      </div>
    );
  }

  if (session.role !== "merchant") {
    return (
      <div className="page card" style={{ maxWidth: 500 }}>
        <div className="kicker">Role Switch</div>
        <h1>Signed in as Customer</h1>
        <p className="muted">
          Switch into Merchant POS mode to create payment QR codes and track received payments.
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn btn-navy"
            onClick={() => loginAsMerchant(data.merchant.id)}
          >
            Switch to {data.merchant.name}
          </button>
          <Link className="btn" to="/customer">
            Back to Customer Wallet
          </Link>
        </div>
      </div>
    );
  }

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
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <select
              aria-label="Select merchant profile"
              value={merchantId}
              onChange={(e) => {
                const nextId = e.target.value;
                loginAsMerchant(nextId);
                setMerchantId(nextId);
                setParams({ merchant: nextId });
                setSelectedId(null);
              }}
              style={{
                minHeight: 38,
                borderRadius: 10,
                padding: "6px 12px",
                border: "1px solid rgba(255,255,255,0.22)",
                background: "rgba(255,255,255,0.1)",
                color: "#FFFFFF",
                fontSize: 13.5,
              }}
            >
              {merchants.map((m) => (
                <option key={m.id} value={m.id} style={{ color: "#101B35" }}>
                  {m.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="chip"
              onClick={() => merchantId && void load(merchantId)}
              aria-label="Refresh merchant data"
              style={{ background: "rgba(255,255,255,0.1)", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.2)" }}
            >
              <RefreshCw size={13} aria-hidden="true" />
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
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Filter status">
            {(["ALL", "SUCCEEDED", "PENDING", "FAILED"] as const).map((f) => (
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
                {f === "ALL" ? "All" : f === "SUCCEEDED" ? "Paid" : f === "PENDING" ? "Pending" : "Failed"}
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
                      <td style={{ display: "flex", gap: 8 }}>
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
                        {r.status === "SUCCEEDED" && (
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
