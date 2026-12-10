import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { PageSkeleton } from "../components/Skeleton";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest } from "../types";

export function ReceiptPage() {
  const { id = "" } = useParams();
  const { session } = useDemo();
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api
      .receipt(id)
      .then(setRequest)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Not found"));
  }, [id]);

  const homePath = session?.role === "merchant" ? "/merchant" : "/customer";
  const homeLabel = session?.role === "merchant" ? "Merchant POS" : "Customer dashboard";

  if (error) {
    return (
      <div className="page card" style={{ maxWidth: 600 }}>
        <p className="error" role="alert">
          {error}
        </p>
        <Link className="btn" to={session?.role === "merchant" ? "/merchant" : "/customer/history"}>
          {session?.role === "merchant" ? "Back to Merchant POS" : "Back to history"}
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
            <div className="kicker">Digital Receipt</div>
            <h1 style={{ fontSize: 28, marginBottom: 4 }}>{request.merchant.name}</h1>
            <p className="small muted" style={{ margin: 0 }}>
              {request.description}
            </p>
          </div>
          <StatusBadge status={request.status} />
        </div>

        <hr className="receipt-divider" />

        <div className="row">
          <span>Requested amount</span>
          <span className="num">{etb(request.amountEtb)}</span>
        </div>
        {request.quote && (
          <>
            <div className="row">
              <span>Illustrative fee</span>
              <span className="num">{etb(Number(request.quote.feeAmount.value) / 100)}</span>
            </div>
            <div className="row">
              <span>Total debit</span>
              <strong className="num" style={{ fontSize: 18, color: "var(--color-primary)" }}>
                {etb(Number(request.quote.debitAmount.value) / 100)}
              </strong>
            </div>
          </>
        )}

        <hr className="receipt-divider" />

        <div className="row">
          <span>Request ID</span>
          <span className="mono small">{request.id}</span>
        </div>
        {request.settlementReference && (
          <div className="row">
            <span>Settlement reference</span>
            <span className="mono small">{request.settlementReference}</span>
          </div>
        )}
        <div className="row">
          <span>Merchant reference</span>
          <span className="mono small">{request.merchantReference}</span>
        </div>
        {request.customer && (
          <div className="row">
            <span>Customer</span>
            <span>{request.customer.name}</span>
          </div>
        )}
        <div className="row">
          <span>Source provider</span>
          <span>{request.sourceProvider?.name ?? "Not selected"} (Simulated)</span>
        </div>
        <div className="row">
          <span>Destination provider</span>
          <span>{request.destinationProvider.name} (Simulated)</span>
        </div>
        {request.providerTrace && (
          <div className="row">
            <span>Provider adapter</span>
            <span className="mono small">{request.providerTrace.adapter}</span>
          </div>
        )}
        <div className="row">
          <span>Date &amp; time</span>
          <span>{when(request.processedAt ?? request.updatedAt)}</span>
        </div>
        {request.incomingPayment && (
          <div className="row">
            <span>Incoming payment resource</span>
            <span className="mono small">{request.incomingPayment.id}</span>
          </div>
        )}
        {request.outgoingPayment && (
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Outgoing payment resource</span>
            <span className="mono small">{request.outgoingPayment.id}</span>
          </div>
        )}

        <p className="small muted" style={{ marginTop: 14 }}>
          {request.disclaimer}
        </p>

        <div className="actions">
          <button className="btn" type="button" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" /> Print receipt
          </button>
          <Link className="btn btn-primary" to={homePath}>
            {homeLabel}
          </Link>
          {session?.role !== "merchant" && (
            <Link className="btn" to="/customer/history">
              Transaction history
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
