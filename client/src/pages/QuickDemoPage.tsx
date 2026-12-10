import { Link } from "react-router-dom";
import { Play, RotateCcw, Sliders, Store } from "lucide-react";
import { PageSkeleton } from "../components/Skeleton";
import { useDemo } from "../DemoContext";

export function QuickDemoPage() {
  const { data, loading, error, reset } = useDemo();
  if (loading) return <PageSkeleton rows={3} />;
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
      <div className="kicker">Quick Start</div>
      <h1>Try UniPay in 3 Steps</h1>
      <p className="lede">No login setup needed — preloaded with Jimma University Cafeteria &amp; Abebe Kebede.</p>

      <div className="grid grid-3" style={{ marginTop: 20 }}>
        <article className="card">
          <div className="kicker">Step 1 · Merchant</div>
          <h3>Create QR Request</h3>
          <p className="muted small">Generate a 150 ETB cafeteria QR or payment link.</p>
          <div className="actions">
            <Link className="btn btn-navy" to="/merchant">
              <Store size={15} aria-hidden="true" /> Open Merchant
            </Link>
          </div>
        </article>

        <article className="card">
          <div className="kicker">Step 2 · Customer</div>
          <h3>Pay 150 ETB Sample</h3>
          <p className="muted small">Pick a provider, check the fee, and approve safely.</p>
          <div className="actions">
            <Link
              className="btn btn-primary"
              to={data.sampleRequestId ? `/pay/${data.sampleRequestId}` : "/customer"}
            >
              <Play size={15} aria-hidden="true" /> Pay 150 ETB
            </Link>
          </div>
        </article>

        <article className="card">
          <div className="kicker">Step 3 · Sandbox</div>
          <h3>Test Failure &amp; Reset</h3>
          <p className="muted small">Adjust fees, test declines, or inspect Open Payments.</p>
          <div className="actions">
            <Link className="btn" to="/simulator">
              <Sliders size={15} aria-hidden="true" /> Providers
            </Link>
            <button type="button" className="btn" onClick={() => void reset()}>
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
