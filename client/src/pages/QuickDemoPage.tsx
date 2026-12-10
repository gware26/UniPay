import { Link } from "react-router-dom";
import { Play, RotateCcw, Sliders, Store } from "lucide-react";
import { useDemo } from "../DemoContext";

export function QuickDemoPage() {
  const { data, loading, error, reset } = useDemo();
  if (loading) {
    return (
      <div className="page center" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading demo session…</p>
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="page card">
        <p className="error" role="alert">
          {error ?? "Unavailable"}
        </p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="kicker">Two-minute walkthrough</div>
      <h1>Quick-Start Guide</h1>
      <p className="lede">
        Start immediately with Jimma University Cafeteria, Abebe Kebede, and the preloaded 150 ETB
        sample request — or switch accounts on the Sign In page.
      </p>
      <div className="grid grid-3" style={{ marginTop: 20 }}>
        <article className="card card-accent">
          <div className="kicker">Step 1 · Merchant</div>
          <h3>Create &amp; share QR</h3>
          <p className="muted small">
            Open the cafeteria dashboard, create a 150 ETB lunch request, show the QR code, or copy
            the payment link.
          </p>
          <div className="actions">
            <Link className="btn btn-navy" to="/merchant">
              <Store size={15} aria-hidden="true" /> Open merchant
            </Link>
          </div>
        </article>
        <article className="card card-accent">
          <div className="kicker">Step 2 · Customer</div>
          <h3>Quote &amp; Safe-Pay Shield</h3>
          <p className="muted small">
            Jump straight into the seeded 150 ETB lunch request, pick Demo Bank A or Demo Wallet B,
            review the quote, and approve without any PIN.
          </p>
          <div className="actions">
            {data.sampleRequestId ? (
              <Link className="btn btn-primary" to={`/pay/${data.sampleRequestId}`}>
                <Play size={15} aria-hidden="true" /> Pay 150 ETB sample
              </Link>
            ) : (
              <Link className="btn btn-primary" to="/customer">
                Open customer
              </Link>
            )}
          </div>
        </article>
        <article className="card card-accent">
          <div className="kicker">Step 3 · Sandbox</div>
          <h3>Outcomes &amp; reset</h3>
          <p className="muted small">
            Adjust illustrative fees, toggle provider decline, test duplicate protection, or reset
            sandbox data between runs.
          </p>
          <div className="actions">
            <Link className="btn" to="/assisted">
              Assisted access
            </Link>
            <Link className="btn" to="/simulator">
              <Sliders size={15} aria-hidden="true" /> Open simulator
            </Link>
            <button type="button" className="btn" onClick={() => void reset()}>
              <RotateCcw size={15} aria-hidden="true" /> Reset data
            </button>
          </div>
        </article>
      </div>
      <div className="card" style={{ marginTop: 20 }}>
        <h3>Preconfigured accounts</h3>
        <div className="row">
          <span>Customer</span>
          <span>
            <strong>{data.customer.name}</strong>{" "}
            <span className="mono small">{data.customer.paymentPointer}</span>
          </span>
        </div>
        <div className="row" style={{ borderBottom: 0 }}>
          <span>Merchant</span>
          <span>
            <strong>{data.merchant.name}</strong>{" "}
            <span className="mono small">{data.merchant.paymentPointer}</span>
          </span>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          {data.disclaimer}
        </p>
      </div>
    </div>
  );
}
