import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, PlusCircle, QrCode, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { getCopy, localizeError, t3 } from "../i18n";
import { StatusBadge } from "../components/StatusBadge";
import { PageSkeleton } from "../components/Skeleton";
import type { PaymentRequest, TransactionRecord } from "../types";

type RequestStatusFilter = "ALL" | "SUCCEEDED" | "PENDING" | "FAILED" | "CANCELLED" | "EXPIRED";

export function MerchantPage() {
  const { data, session, user, refresh, locale } = useDemo();
  const copy = getCopy(locale);
  const merchantId = session?.role === "merchant" ? session.id : data?.merchant.id ?? "";
  const [amount, setAmount] = useState("150");
  const [description, setDescription] = useState("Lunch");
  const [reference, setReference] = useState("");
  const [receivingProviderId, setReceivingProviderId] = useState("");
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
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setLoadError(localizeError(msg, locale));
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

  const merchant = useMemo(
    () =>
      data?.merchant.id === merchantId
        ? data.merchant
        : data?.merchants.find((m) => m.id === merchantId) ?? data?.merchant,
    [data, merchantId],
  );

  useEffect(() => {
    if (merchant?.destinationProviderId && !receivingProviderId) {
      setReceivingProviderId(merchant.destinationProviderId);
    }
  }, [merchant?.destinationProviderId, receivingProviderId]);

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
      setError(copy.errors.amountInvalid);
      return;
    }
    if (!description.trim()) {
      setError(copy.errors.descriptionRequired);
      return;
    }
    try {
      const req = await api.createRequest({
        merchantId,
        amountEtb,
        description: description.trim(),
        merchantReference: reference.trim() || undefined,
        destinationProviderId: receivingProviderId || undefined,
      });
      setSelectedId(req.id);
      await load(merchantId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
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
      setError(
        t3(
          locale,
          "Copy the link directly below.",
          "ሊንኩን ከገጹ መቅዳት አልተቻለም።",
          "Liinkicha kallattiin gadii garagalchi.",
        ),
      );
    }
  };

  const toggleReconcile = async (tx: TransactionRecord) => {
    setReconcileBusyId(tx.id);
    try {
      const updated = await api.reconcileTx(tx.id, !tx.reconciled);
      setTxs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } finally {
      setReconcileBusyId(null);
    }
  };

  if (!data) return <PageSkeleton rows={2} />;

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <section className="card hero-wallet-card">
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
            <div
              style={{
                fontSize: 12,
                color: "var(--color-primary)",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              {copy.merchant.totalSettled.toUpperCase()}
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
              {etb(merchant?.simulatedBalanceEtb ?? 0, locale)}
            </div>
            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <strong>{merchant?.name}</strong>
              <span className="mono small muted">{merchant?.paymentPointer}</span>
              {user?.verificationStatus === "PENDING_REVIEW" ? (
                <span className="badge warn">{copy.merchant.verificationPending}</span>
              ) : (
                <span className="badge ok">{copy.merchant.verificationApproved}</span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="chip hero-ghost-btn"
              onClick={() => {
                if (merchantId) {
                  void load(merchantId);
                  void refresh();
                }
              }}
              aria-label="Refresh merchant data"
            >
              <RefreshCw size={13} aria-hidden="true" />
            </button>
            <Link className="chip hero-ghost-btn" to="/profile">
              {copy.nav.profile}
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <form className="card" onSubmit={onCreate} noValidate>
          <h3 style={{ marginBottom: 10 }}>{copy.merchant.createTitle}</h3>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
            {[
              [t3(locale, "Lunch · 150 ETB", "ምሳ · 150 ብር", "Laaqana · Birrii 150"), "150", "Lunch"],
              [t3(locale, "Tea · 45 ETB", "ሻይ · 45 ብር", "Shaayii · Birrii 45"), "45", "Tea & Snack"],
              [t3(locale, "Clinic Rx · 120 ETB", "ክሊኒክ · 120 ብር", "Kilinikii · Birrii 120"), "120", "Clinic Prescription"],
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
            <label htmlFor="amount">{copy.merchant.amountLabel}</label>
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
            <label htmlFor="desc">{copy.merchant.descLabel}</label>
            <input
              id="desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={copy.merchant.descPlaceholder}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ref">{copy.merchant.extRefLabel}</label>
            <input
              id="ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={copy.merchant.extRefPlaceholder}
            />
          </div>
          <div className="field">
            <label htmlFor="recv-prov">{copy.merchant.receivingProviderLabel}</label>
            <select
              id="recv-prov"
              value={receivingProviderId || merchant?.destinationProviderId || "prv_wallet_b"}
              onChange={(e) => setReceivingProviderId(e.target.value)}
            >
              {data.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName}
                </option>
              ))}
            </select>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary" type="submit" style={{ width: "100%", marginTop: 14 }}>
            <PlusCircle size={16} aria-hidden="true" /> {copy.merchant.createBtn}
          </button>
        </form>

        <div className="card">
          {activeRequest ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0 }}>{copy.merchant.activeQrTitle}</h3>
                <StatusBadge status={activeRequest.status} />
              </div>

              <div style={{ textAlign: "center", marginTop: 14 }}>
                <div className="num" style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800 }}>
                  {etb(activeRequest.amountEtb, locale)}
                </div>
                <div className="small muted">{activeRequest.description}</div>
              </div>

              <div className="qr-box" style={{ marginTop: 14 }}>
                <QRCodeSVG
                  value={activeRequest.paymentLink}
                  size={184}
                  level="M"
                  fgColor="#121110"
                  bgColor="#FFFFFF"
                />
              </div>

              <div
                className="mono small muted"
                style={{
                  marginTop: 12,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "var(--color-surface-muted)",
                  border: "1px solid var(--color-border)",
                  wordBreak: "break-all",
                }}
              >
                {activeRequest.paymentLink}
              </div>

              <div className="actions" style={{ marginTop: 12 }}>
                <button type="button" className="btn" onClick={() => void copyLink()}>
                  {copied ? (
                    <>
                      <Check size={14} color="#10B981" aria-hidden="true" /> {copy.merchant.copied}
                    </>
                  ) : (
                    <>
                      <Copy size={14} aria-hidden="true" /> {copy.merchant.copyLink}
                    </>
                  )}
                </button>
                <Link className="btn btn-primary" to={`/pay/${activeRequest.id}`}>
                  <ExternalLink size={14} aria-hidden="true" /> {copy.merchant.openAsCustomer}
                </Link>
              </div>
            </>
          ) : (
            <div className="center" style={{ padding: "48px 16px" }}>
              <QrCode size={32} color="#A8A29E" aria-hidden="true" />
              <strong style={{ marginTop: 6 }}>{copy.merchant.noQrTitle}</strong>
              <p className="muted small" style={{ margin: 0 }}>
                {copy.merchant.noQrBody}
              </p>
            </div>
          )}
        </div>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        {loadError && (
          <div className="notice bad" role="alert" style={{ marginBottom: 14 }}>
            {loadError}
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
          <h3 style={{ margin: 0 }}>{copy.merchant.txTab}</h3>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }} role="group" aria-label="Filter status">
            <input
              id="merchant-tx-search"
              name="merchant-tx-search"
              type="search"
              aria-label={copy.merchant.filterSearch}
              placeholder={copy.merchant.filterSearch}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                minHeight: 34,
                padding: "4px 12px",
                borderRadius: 999,
                border: "1px solid var(--color-border-strong)",
                background: "var(--color-surface-muted)",
                color: "var(--color-foreground)",
                fontSize: 13,
                width: 190,
              }}
            />
            {(["ALL", "SUCCEEDED", "PENDING", "FAILED", "CANCELLED", "EXPIRED"] as const).map((f) => (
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
                {f === "ALL"
                  ? copy.merchant.filterStatus
                  : f === "PENDING"
                    ? copy.status.CREATED
                    : copy.status[f]}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {copy.history.empty}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{copy.merchant.descLabel}</th>
                  <th>{copy.customer.providerCol}</th>
                  <th>{copy.customer.amountCol}</th>
                  <th>{copy.customer.statusCol}</th>
                  <th>{copy.receipt.createdAt}</th>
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
                      <td className="num">{etb(r.amountEtb, locale)}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="small muted">{when(r.updatedAt, locale)}</td>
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
                            {tx.reconciled ? copy.merchant.reconciledBadge : copy.merchant.reconcileBtn}
                          </button>
                        )}
                        {(r.status === "SUCCEEDED" ||
                          r.status === "FAILED" ||
                          r.status === "CANCELLED" ||
                          r.status === "EXPIRED") && (
                          <Link className="chip" to={`/receipt/${r.id}`} style={{ textDecoration: "none" }}>
                            {copy.customer.viewReceipt}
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
