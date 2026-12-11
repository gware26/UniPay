import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Code2, Clock, ShieldAlert, XCircle } from "lucide-react";
import type { ProtocolTraceStep } from "../types";

export function ProtocolInspector({
  steps,
  defaultOpen = false,
  title = "Open Payments & GNAP Protocol Trace",
}: {
  steps?: ProtocolTraceStep[];
  defaultOpen?: boolean;
  title?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (!steps || steps.length === 0) return null;

  const badgeFor = (status: ProtocolTraceStep["status"]) => {
    switch (status) {
      case "completed":
        return (
          <span className="badge ok">
            <CheckCircle2 size={12} aria-hidden="true" /> Completed
          </span>
        );
      case "failed":
        return (
          <span className="badge bad">
            <XCircle size={12} aria-hidden="true" /> Declined
          </span>
        );
      case "cancelled":
        return (
          <span className="badge bad">
            <ShieldAlert size={12} aria-hidden="true" /> Cancelled
          </span>
        );
      case "active":
        return (
          <span className="badge warn">
            <Clock size={12} aria-hidden="true" /> Current Step
          </span>
        );
      default:
        return <span className="badge muted">Pending</span>;
    }
  };

  return (
    <section className="card" style={{ marginTop: 18 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Code2 size={18} color="#F59E0B" aria-hidden="true" />
          <h3 style={{ margin: 0 }}>{title}</h3>
          <span className="badge warn">SIMULATED PROTOCOL TRACE</span>
        </div>
        <button
          type="button"
          className="chip"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
          <span>{open ? "Hide JSON trace" : "Inspect GNAP / Open Payments flow"}</span>
        </button>
      </div>

      <p className="small muted" style={{ margin: "8px 0 0" }}>
        Maps this payment to the 5 Open Payments actors (Client App, Wallet Address Server, AS,
        IdP, RS) using integer <code>ETB</code> precision (<code>assetScale: 2</code>). Runs locally
        against simulated adapters without invoking external Rafiki nodes.
      </p>

      {open && (
        <div className="grid" style={{ gap: 12, marginTop: 16 }}>
          {steps.map((step) => (
            <div
              key={step.stepNumber}
              style={{
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-md)",
                padding: 14,
                background:
                  step.status === "active"
                    ? "var(--color-primary-soft)"
                    : "var(--color-background)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <strong style={{ fontSize: 14.5 }}>{step.title}</strong>
                  <div className="small muted" style={{ marginTop: 2 }}>
                    Actors: {step.actorFlow}
                  </div>
                  <div className="mono small" style={{ color: "var(--color-primary)", marginTop: 2 }}>
                    {step.endpoint}
                  </div>
                </div>
                {badgeFor(step.status)}
              </div>
              {step.payloadPreview && (
                <pre
                  className="mono"
                  style={{
                    margin: "10px 0 0",
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--color-panel-dark)",
                    color: "#F9FAFB",
                    border: "1px solid var(--color-border)",
                    fontSize: 12,
                    overflowX: "auto",
                  }}
                >
                  {JSON.stringify(step.payloadPreview, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
