import type { ReactNode } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { useDemo } from "../DemoContext";
import { getCopy } from "../i18n";
import { EthiopianGeometricAccent, UniPayMark } from "./BrandMotif";

export function AuthSplitLayout({ children }: { children: ReactNode }) {
  const { locale } = useDemo();
  const copy = getCopy(locale);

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
                color: "var(--color-foreground)",
              }}
            >
              {copy.brand.name} {copy.brand.country}
            </span>
          </div>

          <h2
            style={{
              color: "var(--color-foreground)",
              fontSize: "clamp(26px, 2.8vw, 34px)",
              lineHeight: 1.18,
              marginBottom: 12,
            }}
          >
            {copy.brand.tagline}
          </h2>
          <p style={{ color: "var(--color-muted-foreground)", fontSize: 15.5, margin: 0 }}>
            {copy.brand.subtitle}
          </p>

          <div
            className="hero-preview-dark"
            style={{
              marginTop: 32,
              marginBottom: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 12,
                color: "var(--color-primary)",
                fontWeight: 700,
              }}
            >
              <span>{copy.landing.samplePreviewTag}</span>
              <span style={{ color: "var(--color-ok-text)" }}>{copy.landing.sampleSuccess}</span>
            </div>
            <div style={{ marginTop: 8, fontSize: 15, fontWeight: 700, color: "var(--color-foreground)" }}>
              {copy.landing.sampleMerchant}
            </div>
            <div
              className="num"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 26,
                fontWeight: 800,
                color: "var(--color-foreground)",
                marginTop: 4,
              }}
            >
              {copy.landing.sampleAmount}
            </div>
            <div className="small" style={{ color: "var(--color-muted-foreground)", marginTop: 6 }}>
              {copy.landing.sampleRoute}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 16,
              flexWrap: "wrap",
              marginTop: 28,
              fontSize: 12.5,
              color: "var(--color-muted-foreground)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Lock size={13} color="#F59E0B" aria-hidden="true" /> {copy.auth.splitFeature1}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={13} color="#10B981" aria-hidden="true" /> {copy.auth.splitFeature2}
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
