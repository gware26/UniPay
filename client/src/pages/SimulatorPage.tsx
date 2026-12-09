import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Settings2, ShieldAlert, Terminal } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { when } from "../format";
import { LOCALES, type Locale } from "../i18n";
import type { SimulatedEvent } from "../types";

export function SimulatorPage() {
  const { data, locale, setLocale, setConfig, reset } = useDemo();
  const [feeInput, setFeeInput] = useState("2");
  const [delayInput, setDelayInput] = useState("1400");
  const [events, setEvents] = useState<SimulatedEvent[]>([]);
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
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadEvents();
    const timer = setInterval(() => void loadEvents(), 2500);
    return () => clearInterval(timer);
  }, []);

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
      setSavedMsg("Simulator configuration updated.");
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update simulator settings");
    }
  };

  if (!data) {
    return (
      <div className="page center" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading simulator…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="kicker">Provider simulation environment</div>
      <h1>Simulated Open Payments &amp; FSP Sandbox</h1>
      <p className="lede">
        Configure illustrative fees, provider outcomes, and settlement latency for hackathon
        demonstrations. All providers below run through <code>{data.adapter.adapterName}</code>.
      </p>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <form className="card card-accent" onSubmit={applySettings} noValidate>
          <h3>
            <Settings2 size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Demo parameters
          </h3>
          <div className="field">
            <label>Default provider outcome</label>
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
              Configurable for demo quotes only. Does not reflect real CBE or Telebirr tariffs.
            </span>
          </div>

          <div className="field">
            <label htmlFor="sim-delay">Simulated settlement delay (ms)</label>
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
            <label htmlFor="sim-locale">Safe-Pay Shield language preview</label>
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
              Save simulator config
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                void reset().then(() => {
                  setSavedMsg("Demo data reset to initial state.");
                  void loadEvents();
                });
              }}
            >
              <RefreshCw size={15} aria-hidden="true" /> Reset demo data
            </button>
          </div>
        </form>

        <section className="card">
          <h3>Illustrative FSP adapters</h3>
          <p className="small muted">
            These represent participating providers in the prototype. None connect to live banking
            or wallet APIs.
          </p>
          <div className="grid" style={{ marginTop: 12 }}>
            {data.providers.map((p) => (
              <div
                key={p.id}
                style={{
                  border: "1px solid var(--color-border-subtle)",
                  borderRadius: 12,
                  padding: 12,
                  background: "var(--color-background)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>
                    {p.name} ({p.shortName})
                  </strong>
                  <span className="badge warn">SIMULATED</span>
                </div>
                <p className="small muted" style={{ margin: "6px 0 0" }}>
                  {p.description}
                </p>
              </div>
            ))}
          </div>

          <div className="actions">
            {data.sampleRequestId && (
              <Link className="btn btn-navy" to={`/pay/${data.sampleRequestId}`}>
                Test sample 150 ETB payment
              </Link>
            )}
            <Link className="btn" to="/merchant">
              Open merchant dashboard
            </Link>
          </div>
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>
          <ShieldAlert size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
          Judge test scenarios
        </h3>
        <div className="grid grid-2" style={{ marginTop: 10 }}>
          <div>
            <strong>Scenario A — Success</strong>
            <p className="small muted">
              Keep outcome on Success, open Merchant or the sample 150 ETB request, select CBE,
              review quote, approve, and watch status settle to Paid.
            </p>
          </div>
          <div>
            <strong>Scenario B — Provider failure</strong>
            <p className="small muted">
              Switch outcome to Failure above, approve a request, and verify the customer sees a
              clear decline while the merchant does not mark it Paid.
            </p>
          </div>
          <div>
            <strong>Scenario C — Customer cancellation</strong>
            <p className="small muted">
              Open any request and click Cancel before approval; the state transitions cleanly to
              Cancelled and appears in history.
            </p>
          </div>
          <div>
            <strong>Scenario D — Duplicate payment prevention</strong>
            <p className="small muted">
              After a payment succeeds, open its receipt or payment page and click Test duplicate
              protection to see the backend reject re-processing (409 Conflict).
            </p>
          </div>
        </div>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>
          <Terminal size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
          Simulated Open Payments / webhook event log
        </h3>
        {events.length === 0 ? (
          <p className="muted">No events recorded yet.</p>
        ) : (
          <div className="table-wrap">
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
