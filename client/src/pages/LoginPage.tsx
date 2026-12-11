import { FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LogIn, ShieldCheck, Store, Wallet } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { getCopy, localizeError } from "../i18n";
import { AuthSplitLayout } from "../components/AuthSplitLayout";
import { UniPayMark } from "../components/BrandMotif";

export function LoginPage() {
  const { user, loginWithEmail, loginDemo, logout, locale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState<"form" | "customer" | "merchant" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sandbox Password Recovery State
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recEmail, setRecEmail] = useState("");
  const [recTokenIssued, setRecTokenIssued] = useState<string | null>(null);
  const [recTokenInput, setRecTokenInput] = useState("");
  const [recNewPassword, setRecNewPassword] = useState("");
  const [recBusy, setRecBusy] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recSuccess, setRecSuccess] = useState(false);

  const destinationFor = (role: "customer" | "merchant") => {
    if (nextPath && nextPath.startsWith("/")) {
      return nextPath;
    }
    return role === "merchant" ? "/merchant" : "/customer";
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError(localizeError("Please provide a valid email address and password.", locale));
      return;
    }
    setBusy("form");
    try {
      const res = await loginWithEmail({ email: email.trim(), password, rememberMe });
      navigate(destinationFor(res.role), { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
    } finally {
      setBusy(null);
    }
  };

  const handleDemoLogin = async (role: "customer" | "merchant") => {
    setError(null);
    setBusy(role);
    try {
      const res = await loginDemo(role);
      navigate(destinationFor(res.role), { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
    } finally {
      setBusy(null);
    }
  };

  const onRequestRecovery = async (e: FormEvent) => {
    e.preventDefault();
    setRecError(null);
    setRecSuccess(false);
    setRecTokenIssued(null);
    setRecBusy(true);
    try {
      const res = await api.authForgotPassword(recEmail.trim());
      setRecTokenIssued(res.sandboxResetToken);
      setRecTokenInput(res.sandboxResetToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setRecError(localizeError(msg, locale));
    } finally {
      setRecBusy(false);
    }
  };

  const onConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setRecError(null);
    if (recNewPassword.length < 6) {
      setRecError(copy.errors.shortPassword);
      return;
    }
    setRecBusy(true);
    try {
      await api.authResetPassword({
        email: recEmail.trim(),
        token: recTokenInput.trim(),
        newPassword: recNewPassword,
      });
      setRecSuccess(true);
      setEmail(recEmail.trim());
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setRecError(localizeError(msg, locale));
    } finally {
      setRecBusy(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="auth-mobile-brand">
        <UniPayMark size={30} />
        <strong>
          {copy.brand.name} {copy.brand.country}
        </strong>
      </div>

      {!recoveryOpen ? (
        <>
          <h1 style={{ fontSize: 28, marginBottom: 6 }}>{copy.auth.welcomeBack}</h1>
          <p className="muted" style={{ marginTop: 0, marginBottom: 20, fontSize: 15 }}>
            {copy.auth.signInLead}
          </p>

          {user && (
            <div
              className="notice"
              style={{
                marginBottom: 18,
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <span className="small">
                {copy.nav.signedInAs} <strong>{user.fullName}</strong> (
                {user.role === "merchant" ? copy.nav.demoRoleMerchant : copy.nav.demoRoleCustomer})
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <Link
                  className="chip"
                  to={user.role === "merchant" ? "/merchant" : "/customer"}
                  style={{ textDecoration: "none" }}
                >
                  {copy.nav.dashboard}
                </Link>
                <button type="button" className="chip" onClick={logout}>
                  {copy.nav.signOut}
                </button>
              </div>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label htmlFor="login-email">{copy.auth.emailLabel}</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="field">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <label htmlFor="login-password" style={{ marginBottom: 0 }}>
                  {copy.auth.passwordLabel}
                </label>
                <button
                  type="button"
                  className="small"
                  onClick={() => {
                    setRecoveryOpen(true);
                    setRecEmail(email);
                    setRecError(null);
                    setRecSuccess(false);
                  }}
                  style={{
                    background: "none",
                    border: 0,
                    padding: 0,
                    color: "var(--color-primary)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {copy.auth.forgotPassword}
                </button>
              </div>
              <div className="pw-wrap">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? copy.auth.hidePassword : copy.auth.showPassword}
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: 13.5,
                color: "var(--color-muted-foreground)",
                marginTop: 12,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: "var(--color-primary)" }}
              />
              {copy.auth.rememberMe}
            </label>

            {error && (
              <div className="notice bad" role="alert" style={{ marginTop: 14 }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy !== null}
              style={{ width: "100%", marginTop: 16 }}
            >
              <LogIn size={16} aria-hidden="true" />
              <span>{busy === "form" ? copy.auth.signingIn : copy.auth.signInBtn}</span>
            </button>
          </form>

          <p className="small muted" style={{ textAlign: "center", marginTop: 16 }}>
            {copy.auth.noAccount}{" "}
            <Link to="/register" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
              {copy.auth.createOne}
            </Link>
          </p>

          <hr className="receipt-divider" style={{ margin: "22px 0 18px" }} />

          <section aria-label={copy.auth.demoHeading} className="demo-box">
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 12 }}>
              <ShieldCheck size={16} color="#10B981" aria-hidden="true" />
              <strong style={{ fontSize: 14.5, color: "var(--color-foreground)" }}>
                {copy.auth.demoHeading}
              </strong>
            </div>

            <div className="grid" style={{ gap: 10 }}>
              <div className="demo-account-row">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <Wallet size={15} color="#F59E0B" aria-hidden="true" />
                    <strong style={{ fontSize: 14 }}>{copy.auth.demoCustomerTitle}</strong>
                  </div>
                  <div className="mono small" style={{ fontSize: 12 }}>
                    customer@unipay.demo · Demo@123
                  </div>
                  <div className="small muted" style={{ fontSize: 12 }}>
                    {copy.auth.demoCustomerDesc}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ minHeight: 38, padding: "6px 12px", fontSize: 13 }}
                  disabled={busy !== null}
                  onClick={() => void handleDemoLogin("customer")}
                >
                  {busy === "customer" ? copy.auth.signingIn : copy.auth.continueCustomer}
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>

              <div className="demo-account-row">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <Store size={15} color="#10B981" aria-hidden="true" />
                    <strong style={{ fontSize: 14 }}>{copy.auth.demoMerchantTitle}</strong>
                  </div>
                  <div className="mono small" style={{ fontSize: 12 }}>
                    merchant@unipay.demo · Demo@123
                  </div>
                  <div className="small muted" style={{ fontSize: 12 }}>
                    {copy.auth.demoMerchantDesc}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-navy"
                  style={{ minHeight: 38, padding: "6px 12px", fontSize: 13 }}
                  disabled={busy !== null}
                  onClick={() => void handleDemoLogin("merchant")}
                >
                  {busy === "merchant" ? copy.auth.signingIn : copy.auth.continueMerchant}
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </>
      ) : (
        <section aria-label={copy.auth.recoverTitle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <KeyRound size={20} color="#F59E0B" aria-hidden="true" />
            <h1 style={{ fontSize: 25, margin: 0 }}>{copy.auth.recoverTitle}</h1>
          </div>
          <p className="muted" style={{ marginTop: 4, marginBottom: 18, fontSize: 14.5 }}>
            {copy.auth.recoverLead}
          </p>

          <form onSubmit={onRequestRecovery}>
            <div className="field">
              <label htmlFor="rec-email">{copy.auth.emailLabel}</label>
              <input
                id="rec-email"
                type="email"
                value={recEmail}
                onChange={(e) => setRecEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            <button type="submit" className="btn" disabled={recBusy} style={{ marginTop: 10 }}>
              {copy.auth.recoverSendBtn}
            </button>
          </form>

          {recTokenIssued && (
            <div className="notice ok" style={{ marginTop: 14, display: "block" }}>
              <div className="small">{copy.auth.recoverTokenIssued}</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                {recTokenIssued}
              </div>
            </div>
          )}

          {(recTokenIssued || recTokenInput) && !recSuccess && (
            <form onSubmit={onConfirmReset} style={{ marginTop: 14 }}>
              <div className="field">
                <label htmlFor="rec-token">{copy.auth.recoverTokenLabel}</label>
                <input
                  id="rec-token"
                  type="text"
                  className="mono"
                  value={recTokenInput}
                  onChange={(e) => setRecTokenInput(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="rec-new-pw">{copy.auth.recoverNewPasswordLabel}</label>
                <input
                  id="rec-new-pw"
                  type="password"
                  value={recNewPassword}
                  onChange={(e) => setRecNewPassword(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={recBusy}
                style={{ width: "100%", marginTop: 14 }}
              >
                {copy.auth.recoverConfirmBtn}
              </button>
            </form>
          )}

          {recError && (
            <div className="notice bad" role="alert" style={{ marginTop: 14 }}>
              {recError}
            </div>
          )}

          {recSuccess && (
            <div className="notice ok" style={{ marginTop: 14 }}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{copy.auth.recoverSuccess}</span>
            </div>
          )}

          <button
            type="button"
            className="btn"
            style={{ width: "100%", marginTop: 16 }}
            onClick={() => setRecoveryOpen(false)}
          >
            {copy.auth.backToSignIn}
          </button>
        </section>
      )}
    </AuthSplitLayout>
  );
}
