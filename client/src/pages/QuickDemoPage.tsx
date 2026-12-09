import { Link } from "react-router-dom";
import { useDemo } from "../DemoContext";

export function QuickDemoPage() {
  const { data, loading, error, reset } = useDemo();
  if (loading) return <div className="page center">Loading demo session…</div>;
  if (error || !data) return <div className="page error">{error ?? "Unavailable"}</div>;

  return (
    <div className="page">
      <div className="kicker">Two-minute judge path</div>
      <h1>Quick-start demonstration</h1>
      <p className="lede">
        No registration required. Test with the preconfigured Jimma University Cafeteria merchant,
        Abebe Kebede customer, and a seeded 150 ETB sample payment request.
      </p>
      <div className="grid grid-3" style={{ marginTop: 20 }}>
        <article className="card">
          <b>1. Merchant</b>
          <p className="muted small">
            Open the cafeteria dashboard, create a 150 ETB lunch request, show the QR code, or copy
            the payment link.
          </p>
          <Link className="btn btn-navy" to="/merchant">
            Open merchant
          </Link>
        </article>
        <article className="card">
          <b>2. Customer</b>
          <p className="muted small">
            Jump straight into the seeded 150 ETB lunch request, pick simulated CBE, review the
            quote, and approve without any PIN.
          </p>
          <div className="actions" style={{ marginTop: 12 }}>
            {data.sampleRequestId ? (
              <Link className="btn btn-primary" to={`/pay/${data.sampleRequestId}`}>
                Pay 150 ETB sample
              </Link>
            ) : (
              <Link className="btn btn-primary" to="/customer">
                Open customer
              </Link>
            )}
          </div>
        </article>
        <article className="card">
          <b>3. Simulator &amp; outcomes</b>
          <p className="muted small">
            Configure illustrative fees, toggle failure simulation, test duplicate protection, or
            reset demo data between judge runs.
          </p>
          <div className="actions" style={{ marginTop: 12 }}>
            <Link className="btn" to="/simulator">
              Open simulator
            </Link>
            <button type="button" className="btn" onClick={() => void reset()}>
              Reset data
            </button>
          </div>
        </article>
      </div>
      <div className="card" style={{ marginTop: 20 }}>
        <h3>Preconfigured demo identities</h3>
        <p>
          Customer: <strong>{data.customer.name}</strong>{" "}
          <span className="mono small">{data.customer.paymentPointer}</span>
        </p>
        <p>
          Merchant: <strong>{data.merchant.name}</strong>{" "}
          <span className="mono small">{data.merchant.paymentPointer}</span>
        </p>
        <p className="small muted">{data.disclaimer}</p>
      </div>
    </div>
  );
}
