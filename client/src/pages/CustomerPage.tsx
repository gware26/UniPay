import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, History, Play, QrCode, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, extractRequestId, when } from "../format";
import { getCopy, localizeError, t3 } from "../i18n";
import { PageSkeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import type { Provider, TransactionRecord } from "../types";

export function CustomerPage() {
  const { data, refresh, locale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [txError, setTxError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api.providers().then(setProviders).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!data) return;
    setTxError(null);
    void api
      .customerTx(data.customer.id)
      .then(setTxs)
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : copy.errors.generic;
        setTxError(localizeError(msg, locale));
      });
  }, [data, locale]);

  const openRequest = (e: FormEvent) => {
    e.preventDefault();
    const id = extractRequestId(manual);
    if (!id) {
      setError(
        t3(
          locale,
          "Enter a valid payment link or request ID (pr_…).",
          "ትክክለኛ የክፍያ ሊንክ ወይም መለያ (pr_…) ያስገቡ።",
          "Liinkii kaffaltii sirrii ykn eenyummaa gaaffii (pr_…) galchi.",
        ),
      );
      return;
    }
    navigate(`/pay/${id}`);
  };

  if (!data) return <PageSkeleton rows={2} />;

  return (
    <div className="page" style={{ maxWidth: 940 }}>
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
              {copy.customer.simulatedBalance.toUpperCase()}
            </div>
            <div
              className="num"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(30px, 4vw, 40px)",
                fontWeight: 800,
                marginTop: 4,
                color: "var(--color-foreground)",
              }}
            >
              {etb(data.customer.simulatedBalanceEtb, locale)}
            </div>
            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <strong>{data.customer.name}</strong>
              <span className="mono small muted">{data.customer.paymentPointer}</span>
            </div>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              {copy.customer.demoAccountNotice}
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="chip hero-ghost-btn"
              onClick={() => void refresh()}
              aria-label="Refresh balance"
            >
              <RefreshCw size={13} aria-hidden="true" />
            </button>
            <Link className="chip hero-ghost-btn" to="/profile">
              {copy.nav.profile}
            </Link>
          </div>
        </div>

        <div className="actions" style={{ marginTop: 22 }}>
          <Link className="btn btn-primary" to="/customer/scan">
            <QrCode size={16} aria-hidden="true" /> {copy.customer.scanQrPay}
          </Link>
          {data.sampleRequestId && (
            <Link className="btn hero-ghost-btn" to={`/pay/${data.sampleRequestId}`}>
              <Play size={15} aria-hidden="true" /> {copy.customer.openDemoRequest}
            </Link>
          )}
        </div>
      </section>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <form className="card" onSubmit={openRequest} noValidate>
          <h3 style={{ marginBottom: 10 }}>{copy.scan.manualLabel}</h3>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="manual"
              aria-label={copy.scan.manualLabel}
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder={copy.scan.manualPlaceholder}
              style={{
                flex: 1,
                minHeight: 44,
                border: "1px solid var(--color-border-strong)",
                borderRadius: "var(--radius-md)",
                padding: "9px 12px",
                background: "var(--color-surface-muted)",
                color: "var(--color-foreground)",
                fontSize: 14,
              }}
            />
            <button className="btn btn-primary" type="submit" style={{ flexShrink: 0 }}>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          {error && (
            <p className="error" role="alert" style={{ marginTop: 8 }}>
              {error}
            </p>
          )}
        </form>

        <section className="card">
          <h3 style={{ marginBottom: 4 }}>{copy.customer.providersTitle}</h3>
          <p className="small muted" style={{ margin: "0 0 12px" }}>
            {copy.customer.providersSub}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {providers.map((p) => (
              <span key={p.id} className="badge muted" style={{ padding: "6px 12px", fontSize: 13 }}>
                {p.shortName} ({t3(locale, "Simulated", "ማስመሰያ", "Fakkeessaa")})
              </span>
            ))}
          </div>
        </section>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0 }}>{copy.customer.recentTxTitle}</h3>
          <Link className="chip" to="/customer/history" style={{ textDecoration: "none" }}>
            <History size={14} aria-hidden="true" /> {copy.customer.viewAll}
          </Link>
        </div>
        {txError ? (
          <div className="notice bad" role="alert">
            {txError}
          </div>
        ) : txs.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {copy.customer.emptyTx}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{copy.customer.merchantCol}</th>
                  <th>{copy.customer.providerCol}</th>
                  <th>{copy.customer.amountCol}</th>
                  <th>{copy.customer.statusCol}</th>
                  <th>{copy.receipt.createdAt}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {txs.slice(0, 6).map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.merchantName}</strong>
                      <div className="small muted">{t.description}</div>
                    </td>
                    <td className="small">{t.sourceProviderName}</td>
                    <td className="num">{etb(t.debitAmountEtb, locale)}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="small muted">{when(t.createdAt, locale)}</td>
                    <td>
                      <Link to={`/receipt/${t.paymentRequestId}`}>{copy.customer.viewReceipt}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
