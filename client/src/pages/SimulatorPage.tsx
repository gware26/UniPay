import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Settings2 } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { when } from "../format";
import { getCopy, localizeError, t3 } from "../i18n";
import { OpenPaymentsTestnetPanel } from "../components/OpenPaymentsTestnetPanel";
import { ProtocolInspector } from "../components/ProtocolInspector";
import { PageSkeleton } from "../components/Skeleton";
import type { PaymentRequest, SimulatedEvent } from "../types";

export function SimulatorPage() {
  const { data, setConfig, reset, locale } = useDemo();
  const copy = getCopy(locale);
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
      setError(
        t3(
          locale,
          "Fee must be between 0 and 500 ETB.",
          "ክፍያው ከ0 እስከ 500 ብር መሆን አለበት።",
          "Kaffaltiin tajaajilaa Birrii 0 hanga 500 gidduu ta'uu qaba.",
        ),
      );
      return;
    }
    if (!Number.isFinite(processDelayMs) || processDelayMs < 0 || processDelayMs > 5000) {
      setError(
        t3(
          locale,
          "Delay must be between 0 and 5000 ms.",
          "መዘግየቱ ከ0 እስከ 5000 ms መሆን አለበት።",
          "Turmaanni 0 hanga 5000 ms gidduu ta'uu qaba.",
        ),
      );
      return;
    }
    try {
      await setConfig({ feeEtb, processDelayMs });
      setSavedMsg(copy.profile.savedMsg);
      await loadEvents();
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
    }
  };

  if (!data) return <PageSkeleton rows={2} />;

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <div className="kicker">{copy.nav.simulator}</div>
      <h1>{copy.simulator.title}</h1>
      <p className="lede">{copy.simulator.subtitle}</p>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <form className="card" onSubmit={applySettings} noValidate>
          <h3>
            <Settings2 size={17} color="#F59E0B" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            {copy.simulator.outcomeTitle}
          </h3>
          <p className="small muted">{copy.simulator.outcomeDesc}</p>

          <div className="actions" style={{ marginTop: 10 }} role="group" aria-label={copy.simulator.outcomeTitle}>
            <button
              type="button"
              aria-pressed={data.demoConfig.defaultOutcome === "success"}
              className={`btn ${data.demoConfig.defaultOutcome === "success" ? "btn-primary" : ""}`}
              onClick={() => void setConfig({ defaultOutcome: "success" })}
            >
              {copy.simulator.modeSuccess}
            </button>
            <button
              type="button"
              aria-pressed={data.demoConfig.defaultOutcome === "failure"}
              className={`btn ${data.demoConfig.defaultOutcome === "failure" ? "btn-danger" : ""}`}
              onClick={() => void setConfig({ defaultOutcome: "failure" })}
            >
              {copy.simulator.modeFail}
            </button>
          </div>

          <div className="grid grid-2" style={{ gap: 12, marginTop: 10 }}>
            <div className="field">
              <label htmlFor="sim-fee">{copy.simulator.feeLabel}</label>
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
            <p className="error" role="alert" style={{ marginTop: 10 }}>
              {error}
            </p>
          )}
          {savedMsg && (
            <div className="notice ok" style={{ marginTop: 10 }}>
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="actions">
            <button type="submit" className="btn btn-primary">
              {copy.simulator.applyBtn}
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await reset();
                setSavedMsg(copy.simulator.resetDone);
                await loadEvents();
              }}
            >
              <RefreshCw size={14} aria-hidden="true" /> {copy.simulator.resetBtn}
            </button>
          </div>
        </form>

        <section className="card">
          <h3>{copy.simulator.activityTitle}</h3>
          {events.length === 0 ? (
            <p className="muted small">{copy.history.empty}</p>
          ) : (
            <div style={{ display: "grid", gap: 8, maxHeight: 310, overflowY: "auto" }}>
              {events.slice(0, 12).map((ev) => (
                <div
                  key={ev.id}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 10,
                    background: "var(--color-surface-muted)",
                    border: "1px solid var(--color-border)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span className="mono small" style={{ color: "var(--color-primary)" }}>
                      {ev.type}
                    </span>
                    <span className="small muted">{when(ev.createdAt, locale)}</span>
                  </div>
                  <div className="small" style={{ marginTop: 2 }}>
                    {ev.summary}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="actions" style={{ marginTop: 12 }}>
            <Link className="btn" to="/customer">
              {copy.nav.dashboard}
            </Link>
            <Link className="btn" to="/merchant">
              {copy.nav.merchantPos}
            </Link>
          </div>
        </section>
      </div>

      {traceRequest && <ProtocolInspector steps={traceRequest.protocolSteps} />}
      <OpenPaymentsTestnetPanel onCompleted={() => void loadEvents()} />
    </div>
  );
}
