import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Cpu, RefreshCw, Settings2, ShieldAlert, Terminal } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { when } from "../format";
import { LOCALES, type Locale } from "../i18n";
import { PageSkeleton } from "../components/Skeleton";
import { OpenPaymentsTestnetPanel } from "../components/OpenPaymentsTestnetPanel";
import { ProtocolInspector } from "../components/ProtocolInspector";
import type { PaymentRequest, SimulatedEvent } from "../types";

export function SimulatorPage() {
  const { data, locale, setLocale, setConfig, reset } = useDemo();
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
    const timer = setInterval(() => void loadEvents(), 2500);
    return () => clearInterval(timer);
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
      setError("Settlement delay must be between 0 and 5000 ms.");
      return;
    }
    try {
      await setConfig({ feeEtb, processDelayMs });
      setSavedMsg("Provider sandbox configuration updated.");
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update simulator settings");
    }
  };

  if (!data) {
    return <PageSkeleton rows={2} />;
  }

  return (
    <div className="page">
      <div className="kicker">Provider Integration &amp; Sandbox Console</div>
      <h1>Participating Provider Adapters</h1>
      <p className="lede">
        Inspect participating simulated adapters, capabilities, error states, and sandbox fee or
        settlement latency controls. Active registry: <code>{data.adapter.adapterName}</code>.
      </p>

      <div className="kpi-grid">
        <div className="kpi">
          <div className="kpi-label">Simulated providers online</div>
          <div className="kpi-value">{data.providers.length}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Default settlement outcome</div>
          <div className="kpi-value" style={{ textTransform: "capitalize" }}>
            {data.demoConfig.defaultOutcome}
          </div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Webhook / event trace entries</div>
          <div className="kpi-value">{events.length}</div>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 22 }}>
        <section className="card">
          <h3>
            <Cpu size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Participating Providers (Simulated)
          </h3>
          <p className="small muted">
            Each provider implements the common <code>PaymentProviderAdapter</code> interface
            (Quote, Authorize, Process, Status). None connect to live bank or wallet APIs.
          </p>
          <div className="grid" style={{ gap: 12, marginTop: 14 }}>
            {data.providers.map((p) => (
              <div
                key={p.id}
                style={{
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-md)",
                  padding: 14,
                  background: "var(--color-surface)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>
                    {p.name} ({p.shortName})
                  </strong>
                  <span className="badge warn">SIMULATED</span>
                </div>
                <p className="small muted" style={{ margin: "6px 0 10px" }}>
                  {p.description}
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <span className="mono small muted">{p.adapterName}</span>
                  <span className="badge ok">
                    <CheckCircle2 size={12} aria-hidden="true" /> {p.status}
                  </span>
                </div>
              </div>
            ))}

            <div className="card-subtle" style={{ borderStyle: "dashed" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <strong>External Ethiopian Rails (EthSwitch / Banks / Wallets)</strong>
                <span className="badge muted">Not Connected</span>
              </div>
              <p className="small muted" style={{ margin: "6px 0 0" }}>
                Requires formal licensing, institutional agreements, and certified sandbox credentials
                before production adapters can be enabled.
              </p>
            </div>
          </div>

          <div className="actions">
            {data.sampleRequestId && (
              <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
                Test 150 ETB sample checkout
              </Link>
            )}
            <Link className="btn" to="/merchant">
              Open Merchant Workspace
            </Link>
          </div>
        </section>

        <form className="card" onSubmit={applySettings} noValidate>
          <h3>
            <Settings2 size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Sandbox Simulation Controls
          </h3>
          <div className="field" style={{ marginTop: 12 }}>
            <label>Provider settlement response mode</label>
            <div className="actions" style={{ marginTop: 4 }} role="group" aria-label="Default provider outcome">
              <button
                type="button"
                aria-pressed={data.demoConfig.defaultOutcome === "success"}
                className={`btn ${data.demoConfig.defaultOutcome === "success" ? "btn-primary" : ""}`}
                onClick={() => void setConfig({ defaultOutcome: "success" })}
              >
                Success (Approve settlement)
              </button>
              <button
                type="button"
                aria-pressed={data.demoConfig.defaultOutcome === "failure"}
                className={`btn ${data.demoConfig.defaultOutcome === "failure" ? "btn-danger" : ""}`}
                onClick={() => void setConfig({ defaultOutcome: "failure" })}
              >
                Failure (Provider decline)
              </button>
            </div>
          </div>

          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="sim-fee">Illustrative service fee (ETB)</label>
            <input
              id="sim-fee"
              type="number"
              min="0"
              max="500"
              step="0.5"
              value={feeInput}
              onChange={(e) => setFeeInput(e.target.value)}
            />
            <span className="small muted">
              Configurable for sandbox quotes only. Does not reflect real provider pricing.
            </span>
          </div>

          <div className="field">
            <label htmlFor="sim-delay">Simulated settlement latency (ms)</label>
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

          <div className="field">
            <label htmlFor="sim-locale">Safe-Pay Shield copy slot (i18n architecture)</label>
            <select
              id="sim-locale"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
            >
              {(Object.keys(LOCALES) as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALES[code].localeName}
                </option>
              ))}
            </select>
            <span className="small muted">{LOCALES[locale].translationNote}</span>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {savedMsg && (
            <p className="oktext small" role="status" aria-live="polite">
              {savedMsg}
            </p>
          )}

          <div className="actions">
            <button className="btn btn-primary" type="submit">
              Save configuration
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                void reset().then(() => {
                  setSavedMsg("Sandbox data reset to initial state.");
                  void loadEvents();
                });
              }}
            >
              <RefreshCw size={15} aria-hidden="true" /> Reset sandbox data
            </button>
          </div>
        </form>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>
          <ShieldAlert size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
          Validation &amp; Error Scenarios
        </h3>
        <div className="grid grid-2" style={{ marginTop: 12 }}>
          <div>
            <strong>Scenario A — Multi-Provider Success</strong>
            <p className="small muted">
              Leave outcome on Success, settle one request via Simulated Bank A and another via
              Simulated Wallet B, then inspect the unified Merchant ledger.
            </p>
          </div>
          <div>
            <strong>Scenario B — Provider Failure &amp; Decline</strong>
            <p className="small muted">
              Switch outcome to Failure above, approve a request, and verify the customer sees the
              decline reason while the merchant never marks the request Paid.
            </p>
          </div>
          <div>
            <strong>Scenario C — Customer Cancellation</strong>
            <p className="small muted">
              Open any request and select Cancel before authorization; the state transitions cleanly
              to Cancelled and is recorded in history.
            </p>
          </div>
          <div>
            <strong>Scenario D — Duplicate Idempotency Guard</strong>
            <p className="small muted">
              Re-open a completed request and click Test duplicate protection to confirm the backend
              rejects re-processing with 409 Conflict.
            </p>
          </div>
        </div>
      </section>

      <ProtocolInspector
        steps={traceRequest?.protocolSteps}
        title="Live Protocol & GNAP Sequence Inspector (150 ETB Sample)"
        defaultOpen
      />

      <OpenPaymentsTestnetPanel onCompleted={() => void loadEvents()} />

      <section className="card" style={{ marginTop: 20 }}>
        <h3>
          <Terminal size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
          Simulated Open Payments &amp; Adapter Event Log
        </h3>
        {events.length === 0 ? (
          <p className="muted small">No events recorded yet.</p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Event type</th>
                  <th>Request</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {events.map((evt) => (
                  <tr key={evt.id}>
                    <td>{when(evt.createdAt)}</td>
                    <td className="mono small">{evt.type}</td>
                    <td className="mono small">{evt.paymentRequestId}</td>
                    <td>{evt.summary}</td>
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
