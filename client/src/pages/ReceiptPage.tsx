import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { getCopy, localizeError } from "../i18n";
import { PageSkeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest } from "../types";

export function ReceiptPage() {
  const { id = "" } = useParams();
  const { session, locale } = useDemo();
  const copy = getCopy(locale);
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api
      .receipt(id)
      .then(setRequest)
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : copy.pay.notFoundTitle;
        setError(localizeError(msg, locale));
      });
  }, [id, locale]);

  const homePath = session?.role === "merchant" ? "/merchant" : "/customer";
  const homeLabel = session?.role === "merchant" ? copy.nav.merchantPos : copy.nav.dashboard;

  if (error) {
    return (
      <div className="page card" style={{ maxWidth: 600 }}>
        <p className="error" role="alert">
          {error}
        </p>
        <Link className="btn" to={session?.role === "merchant" ? "/merchant" : "/customer/history"}>
          {copy.receipt.back}
        </Link>
      </div>
    );
  }
  if (!request) return <PageSkeleton rows={1} />;

  return (
    <div className="page">
      <div className="card" style={{ maxWidth: 600, margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div className="kicker">{copy.receipt.title}</div>
            <h1 style={{ fontSize: 28, marginBottom: 4 }}>{request.merchant.name}</h1>
            <p className="small muted" style={{ margin: 0 }}>
              {request.description}
            </p>
          </div>
          <StatusBadge status={request.status} />
        </div>

        <hr className="receipt-divider" />

        <div className="row">
          <span>{copy.receipt.subtotal}</span>
          <span className="num">{etb(request.amountEtb, locale)}</span>
        </div>
        {request.quote && (
          <>
            <div className="row">
              <span>{copy.receipt.fee}</span>
              <span className="num">{etb(Number(request.quote.feeAmount.value) / 100, locale)}</span>
            </div>
            <div className="row">
              <span>{copy.receipt.total}</span>
              <strong className="num" style={{ fontSize: 18, color: "var(--color-primary)" }}>
                {etb(Number(request.quote.debitAmount.value) / 100, locale)}
              </strong>
            </div>
          </>
        )}

        <hr className="receipt-divider" />

        <div className="row">
          <span>{copy.receipt.requestId}</span>
          <span className="mono small">{request.id}</span>
        </div>
        {request.settlementReference && (
          <div className="row">
            <span>{copy.pay.txRef}</span>
            <span className="mono small">{request.settlementReference}</span>
          </div>
        )}
        <div className="row">
          <span>{locale === "am" ? "የነጋዴ ማጣቀሻ" : "Merchant reference"}</span>
          <span className="mono small">{request.merchantReference}</span>
        </div>
        {request.customer && (
          <div className="row">
            <span>{copy.receipt.customer}</span>
            <span>{request.customer.name}</span>
          </div>
        )}
        <div className="row">
          <span>{copy.receipt.sourceProvider}</span>
          <span>{request.sourceProvider?.name ?? "—"}</span>
        </div>
        <div className="row">
          <span>{copy.receipt.destProvider}</span>
          <span>{request.destinationProvider.name}</span>
        </div>
        {request.providerTrace && (
          <div className="row">
            <span>Adapter</span>
            <span className="mono small">{request.providerTrace.adapter}</span>
          </div>
        )}
        <div className="row">
          <span>{copy.receipt.createdAt}</span>
          <span>{when(request.processedAt ?? request.updatedAt, locale)}</span>
        </div>
        {request.incomingPayment && (
          <div className="row">
            <span>Incoming Payment</span>
            <span className="mono small">{request.incomingPayment.id}</span>
          </div>
        )}
        {request.outgoingPayment && (
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Outgoing Payment</span>
            <span className="mono small">{request.outgoingPayment.id}</span>
          </div>
        )}

        <p className="small muted" style={{ marginTop: 14 }}>
          {copy.receipt.disclaimer}
        </p>

        <div className="actions">
          <button className="btn" type="button" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" /> {copy.receipt.print}
          </button>
          <Link className="btn btn-primary" to={homePath}>
            {homeLabel}
          </Link>
          {session?.role !== "merchant" && (
            <Link className="btn" to="/customer/history">
              {copy.customer.paymentHistory}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
