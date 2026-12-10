import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Settings2 } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { OpenPaymentsTestnetPanel } from "../components/OpenPaymentsTestnetPanel";
import { ProtocolInspector } from "../components/ProtocolInspector";
import { PageSkeleton } from "../components/Skeleton";
import type { PaymentRequest, SimulatedEvent } from "../types";

export function SimulatorPage() {
  const { data, setConfig, reset } = useDemo();
  const [feeInput, setFeeInput] = useState("2");
  const [delayInput, setDelayInput] = useState("1400");
  const [events, setEvents] = useState<SimulatedEvent[]>([]);
  const [traceRequest, setTraceRequest] = useState<PaymentRequest | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data) {
      setFeeInput(String(data.demoConfig.feeEtb));
      setDelayInput(String(data.demoConfig.processDelayMs));
    }
  }, [data]);

  const loadEvents = async () => {
    try {
      const list = await api.events();
      setEvents(list);
      if (data?.sampleRequestId) {
        const req = await api.getRequest(data.sampleRequestId).catch(() => null);
        if (req) setTraceRequest(req);
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadEvents();
  }, [data?.sampleRequestId]);

  const applySettings = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    const feeEtb = Number(feeInput);
    const processDelayMs = Number(delayInput);
    if (!Number.isFinite(feeEtb) || feeEtb < 0 || feeEtb > 500) {
      setError("Fee must be between 0 and 500 ETB.");
      return;
    }
    if (!Number.isFinite(processDelayMs) || processDelayMs < 0 || processDelayMs > 5000) {
      setError("Delay must be between 0 and 5000 ms.");
      return;
    }
    try {
      await setConfig({ feeEtb, processDelayMs });
      setSavedMsg("Sandbox settings saved.");
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update settings");
    }
  };

  if (!data) return <PageSkeleton rows={2} />;

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <div className="kicker">Sandbox Controls</div>
      <h1>Provider Simulation</h1>
      <p className="lede">
        Switch between simulated success or failure, adjust fee, or reset balances.
      </p>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        {/* Left: Outcome & Fee Controls */}
        <form className="card" onSubmit={applySettings} noValidate>
          <h3>
            <Settings2 size={17} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Simulation Settings
          </h3>

          <div className="field" style={{ marginTop: 12 }}>
            <label>Payment Outcome Mode</label>
            <div className="actions" style={{ marginTop: 4 }} role="group" aria-label="Payment outcome mode">
              <button
                type="button"
                aria-pressed={data.demoConfig.defaultOutcome === "success"}
                className={`btn ${data.demoConfig.defaultOutcome === "success" ? "btn-primary" : ""}`}
                onClick={() => void setConfig({ defaultOutcome: "success" })}
              >
                Success (Approve)
              </button>
              <button
                type="button"
                aria-pressed={data.demoConfig.defaultOutcome === "failure"}
                className={`btn ${data.demoConfig.defaultOutcome === "failure" ? "btn-danger" : ""}`}
                onClick={() => void setConfig({ defaultOutcome: "failure" })}
              >
                Failure (Decline)
              </button>
            </div>
          </div>

          <div className="grid grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="sim-fee">Service Fee (ETB)</label>
              <input
                id="sim-fee"
                type="number"
                min="0"
                max="500"
                step="0.5"
                value={feeInput}
                onChange={(e) => setFeeInput(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="sim-delay">Delay (ms)</label>
              <input
                id="sim-delay"
                type="number"
                min="0"
                max="5000"
                step="100"
                value={delayInput}
                onChange={(e) => setDelayInput(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {savedMsg && (
            <p className="oktext small" role="status">
              {savedMsg}
            </p>
          )}

          <div className="actions">
            <button className="btn btn-primary" type="submit">
              Save
            </button>
            <button
              className="btn"
              type="button"
              onClick={() =>
                void reset().then(() => {
                  setSavedMsg("Balances and transactions reset.");
                  void loadEvents();
                })
              }
            >
              <RefreshCw size={15} aria-hidden="true" /> Reset All Data
            </button>
          </div>
        </form>

        {/* Right: Providers List */}
        <section className="card">
          <h3>Simulated Providers</h3>
          <div className="grid" style={{ gap: 10, marginTop: 12 }}>
            {data.providers.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div>
                  <strong>{p.shortName}</strong>
                  <div className="mono small muted">{p.adapterName}</div>
                </div>
                <span className="badge warn">SIMULATED</span>
              </div>
            ))}
          </div>
          <div className="actions">
            {data.sampleRequestId && (
              <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
                Try 150 ETB Checkout
              </Link>
            )}
          </div>
        </section>
      </div>

      {/* Collapsible Open Payments Technical Details */}
      <OpenPaymentsTestnetPanel onCompleted={() => void loadEvents()} />
      <ProtocolInspector
        steps={traceRequest?.protocolSteps}
        title="Protocol & GNAP Trace (150 ETB Sample)"
        defaultOpen={false}
      />

      {events.length > 0 && (
        <section className="card" style={{ marginTop: 20 }}>
          <h3>Recent Events</h3>
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {events.slice(0, 8).map((evt) => (
                  <tr key={evt.id}>
                    <td className="mono small">{evt.type}</td>
                    <td className="small">{evt.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
