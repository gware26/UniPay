import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { api } from "../api";
import { etb, when } from "../format";
import { StatusBadge } from "../components/StatusBadge";
import type { PaymentRequest } from "../types";

export function ReceiptPage() {
  const { id = "" } = useParams();
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api
      .receipt(id)
      .then(setRequest)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Not found"));
  }, [id]);

  if (error) {
    return (
      <div className="page card">
        <p className="error" role="alert">
          {error}
        </p>
        <Link className="btn" to="/customer/history">
          Back to history
        </Link>
      </div>
    );
  }
  if (!request) {
    return (
      <div className="page center" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading receipt…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card card-accent" style={{ maxWidth: 620, margin: "0 auto" }}>
        <div className="kicker">Transaction Receipt</div>
        <h1>Payment {request.status.toLowerCase()}</h1>
        <StatusBadge status={request.status} />

        <div className="row" style={{ marginTop: 14 }}>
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
        <div className="row">
          <span>Merchant</span>
          <strong>{request.merchant.name}</strong>
        </div>
        {request.customer && (
          <div className="row">
            <span>Customer</span>
            <span>{request.customer.name}</span>
          </div>
        )}
        <div className="row">
          <span>Description</span>
          <span>{request.description}</span>
        </div>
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
              <strong className="num">{etb(Number(request.quote.debitAmount.value) / 100)}</strong>
            </div>
          </>
        )}
        <div className="row">
          <span>Source provider</span>
          <span>{request.sourceProvider?.name ?? "Not selected"} (simulated)</span>
        </div>
        <div className="row">
          <span>Destination provider</span>
          <span>{request.destinationProvider.name} (simulated)</span>
        </div>
        <div className="row">
          <span>Date &amp; time</span>
          <span>{when(request.processedAt ?? request.updatedAt)}</span>
        </div>
        {request.providerTrace && (
          <div className="row">
            <span>Provider adapter</span>
            <span className="mono small">{request.providerTrace.adapter}</span>
          </div>
        )}
        {request.incomingPayment && (
          <div className="row">
            <span>Simulated incoming payment</span>
            <span className="mono small">{request.incomingPayment.id}</span>
          </div>
        )}
        {request.outgoingPayment && (
          <div className="row" style={{ borderBottom: 0 }}>
            <span>Simulated outgoing payment</span>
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
          <Link className="btn btn-primary" to="/customer">
            Customer dashboard
          </Link>
          <Link className="btn" to="/customer/history">
            Transaction history
          </Link>
        </div>
      </div>
    </div>
  );
}
