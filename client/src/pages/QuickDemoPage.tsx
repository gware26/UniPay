import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, RotateCcw, Sliders, Store, Wallet } from "lucide-react";
import { PageSkeleton } from "../components/Skeleton";
import { useDemo } from "../DemoContext";

export function QuickDemoPage() {
  const { data, loading, error, loginDemo, reset } = useDemo();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"customer" | "merchant" | "reset" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <PageSkeleton rows={2} />;
  if (error || !data) {
    return (
      <div className="page card">
        <p className="error" role="alert">
          {error ?? "Unavailable"}
        </p>
      </div>
    );
  }

  const enter = async (role: "customer" | "merchant") => {
    setBusy(role);
    setActionError(null);
    try {
      await loginDemo(role);
      navigate(role === "merchant" ? "/merchant" : "/customer");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not sign in to demo account.");
    } finally {
      setBusy(null);
    }
  };

  const handleReset = async () => {
    setBusy("reset");
    setActionError(null);
    try {
      await reset();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not reset demo data.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <div className="kicker">Evaluator Access</div>
      <h1>Explore UniPay Demo</h1>
      <p className="lede">Launch either seeded role immediately or reset sandbox balances between runs.</p>

      {actionError && (
        <div className="alert-box alert-error" role="alert" style={{ marginTop: 14 }}>
          {actionError}
        </div>
      )}

      <div className="grid grid-2" style={{ marginTop: 22 }}>
        <article className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Wallet size={20} color="#2563EB" aria-hidden="true" />
            <h3 style={{ margin: 0 }}>Customer Demo</h3>
          </div>
          <div className="mono small muted">customer@unipay.demo · Demo@123</div>
          <p className="small muted" style={{ marginTop: 8 }}>
            Access the customer payment experience.
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy !== null}
              onClick={() => void enter("customer")}
            >
              {busy === "customer" ? "Signing in…" : "Continue as Customer"}{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Store size={20} color="#101B35" aria-hidden="true" />
            <h3 style={{ margin: 0 }}>Merchant Demo</h3>
          </div>
          <div className="mono small muted">merchant@unipay.demo · Demo@123</div>
          <p className="small muted" style={{ marginTop: 8 }}>
            Access the merchant payment dashboard.
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn btn-navy"
              disabled={busy !== null}
              onClick={() => void enter("merchant")}
            >
              {busy === "merchant" ? "Signing in…" : "Continue as Merchant"}{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>

      <div className="card-subtle" style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <span className="small muted">Need to restart the 150 ETB test or simulate declined payments?</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="btn" to="/simulator">
            <Sliders size={15} aria-hidden="true" /> Sandbox Controls
          </Link>
          <button type="button" className="btn" disabled={busy !== null} onClick={() => void handleReset()}>
            <RotateCcw size={15} aria-hidden="true" /> Reset All Data
          </button>
        </div>
      </div>
    </div>
  );
}
