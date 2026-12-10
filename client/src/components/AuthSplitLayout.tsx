import type { ReactNode } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { EthiopianGeometricAccent, UniPayMark } from "./BrandMotif";

export function AuthSplitLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-viewport">
      <aside className="auth-brand-pane" aria-label="UniPay platform summary">
        <EthiopianGeometricAccent className="hero-motif" />
        <div style={{ position: "relative", zIndex: 1, maxWidth: 420 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
            <UniPayMark size={36} />
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 20,
                fontWeight: 800,
                color: "#FFFFFF",
              }}
            >
              UniPay Ethiopia
            </span>
          </div>

          <h2
            style={{
              color: "#FFFFFF",
              fontSize: "clamp(26px, 2.8vw, 34px)",
              lineHeight: 1.18,
              marginBottom: 12,
            }}
          >
            Different Providers. One Payment Experience.
          </h2>
          <p style={{ color: "#CBD5E1", fontSize: 15.5, margin: 0 }}>
            Pay and receive payments through one connected platform.
          </p>

          <div
            style={{
              marginTop: 32,
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              borderRadius: 16,
              padding: 18,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#93C5FD" }}>
              <span>SAMPLE CAMPUS PAYMENT</span>
              <span>SUCCEEDED</span>
            </div>
            <div style={{ marginTop: 8, fontSize: 15, fontWeight: 700, color: "#FFFFFF" }}>
              Jimma University Cafeteria
            </div>
            <div
              className="num"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 26,
                fontWeight: 800,
                color: "#FFFFFF",
                marginTop: 4,
              }}
            >
              150.00 ETB
            </div>
            <div className="small" style={{ color: "#94A3B8", marginTop: 6 }}>
              Bank A (Simulated) → Wallet B (Simulated)
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 16,
              flexWrap: "wrap",
              marginTop: 28,
              fontSize: 12.5,
              color: "#94A3B8",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Lock size={13} color="#60A5FA" aria-hidden="true" /> Role-protected dashboards
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={13} color="#60A5FA" aria-hidden="true" /> Sandbox simulation mode
            </span>
          </div>
        </div>
      </aside>

      <div className="auth-form-pane">
        <div className="auth-card">{children}</div>
      </div>
    </div>
  );
}
