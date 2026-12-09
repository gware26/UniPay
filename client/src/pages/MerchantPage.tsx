import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { Merchant, PaymentRequest, TransactionRecord } from "../types";

export function MerchantPage() {
  const { data } = useDemo();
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

  return (
    <div className="page">
      <div className="kicker">Merchant workspace</div>
      <h1>{merchant?.name ?? "Merchant"}</h1>
      <p className="muted">
        Demo payment identity: <span className="mono">{merchant?.paymentPointer}</span>
      </p>
      <p className="small muted">{merchant?.location}</p>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <form className="card" onSubmit={onCreate}>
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
            <input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" type="submit">
            Create request
          </button>
        </form>

        <div className="card">
          {activeRequest ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0 }}>Payment request QR</h3>
                <StatusBadge status={activeRequest.status} />
              </div>
              <p style={{ marginTop: 8 }}>
                {activeRequest.description} · <strong>{etb(activeRequest.amountEtb)}</strong>
              </p>
              <div className="qr-box" aria-label="Payment request QR code">
                <QRCodeSVG value={activeRequest.paymentLink} size={188} />
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>
                QR identifies this payment request. It is not a payment network. Status updates only
                after simulated provider confirmation.
              </p>
              <p className="mono small" style={{ wordBreak: "break-all" }}>
                {activeRequest.paymentLink}
              </p>
              <div className="actions">
                <button className="btn" type="button" onClick={() => void copyLink()}>
                  {copied ? "Copied!" : "Copy payment link"}
                </button>
                <Link className="btn btn-navy" to={`/pay/${activeRequest.id}`}>
                  Open as customer
                </Link>
              </div>
            </>
          ) : (
            <>
              <h3>No request selected</h3>
              <p className="muted">
                Create a payment request to generate a QR and a copyable payment link.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card">
          <h3>Pending &amp; recent payment requests ({pendingRequests.length} pending)</h3>
          {requests.length === 0 ? (
            <p className="muted">No requests yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div>{r.description}</div>
                      <div className="mono small">{r.id}</div>
                    </td>
                    <td>{etb(r.amountEtb)}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="chip"
                        style={{ color: "var(--navy)", borderColor: "var(--line)" }}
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
          )}
        </section>

        <section className="card">
          <h3>
            Transaction monitor ({successfulTxs.length} paid · {failedOrCancelledTxs.length} failed/cancelled)
          </h3>
          {txs.length === 0 ? (
            <p className="muted">
              No transactions yet. Requests move here only after the simulated provider confirms
              success, failure, or cancellation.
            </p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Item &amp; route</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td>{when(t.createdAt)}</td>
                    <td>
                      <div>{t.description}</div>
                      <div className="small muted">
                        {t.sourceProviderName} → {t.destinationProviderName} ·{" "}
                        <Link to={`/receipt/${t.paymentRequestId}`}>Receipt</Link>
                      </div>
                    </td>
                    <td>{etb(t.receiveAmountEtb)}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
