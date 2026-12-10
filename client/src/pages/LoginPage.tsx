import { FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LogIn, Store, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { AuthSplitLayout } from "../components/AuthSplitLayout";
import { UniPayMark } from "../components/BrandMotif";

export function LoginPage() {
  const { loginWithEmail, loginDemo, session, user, logout } = useDemo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<"customer" | "merchant" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nextPath = params.get("next");

  const redirectForRole = (role: "customer" | "merchant") => {
    if (nextPath && nextPath.startsWith(role === "customer" ? "/customer" : "/merchant")) {
      navigate(nextPath, { replace: true });
      return;
    }
    navigate(role === "merchant" ? "/merchant" : "/customer", { replace: true });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setBusy(true);
    try {
      const res = await loginWithEmail({
        email: email.trim(),
        password,
        rememberMe,
      });
      redirectForRole(res.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed. Check your credentials.");
    } finally {
      setBusy(false);
    }
  };

  const onDemoLogin = async (role: "customer" | "merchant") => {
    setError(null);
    setDemoBusy(role);
    try {
      const res = await loginDemo(role);
      redirectForRole(res.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in to demo account.");
    } finally {
      setDemoBusy(null);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="auth-mobile-brand">
        <UniPayMark size={30} />
        <strong>UniPay Ethiopia</strong>
      </div>

      <h1 style={{ fontSize: 28, marginBottom: 6 }}>Welcome back</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 20, fontSize: 15 }}>
        Sign in to access your customer wallet or merchant dashboard.
      </p>

      {session && user && (
        <div
          className="alert-box alert-shield"
          style={{ marginBottom: 18, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}
        >
          <span className="small">
            Signed in as <strong>{user.fullName}</strong> ({user.role})
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <Link
              className="chip"
              to={user.role === "merchant" ? "/merchant" : "/customer"}
              style={{ textDecoration: "none" }}
            >
              Dashboard
            </Link>
            <button type="button" className="chip" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="login-email">Email address</label>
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
          <label htmlFor="login-password">Password</label>
          <div className="pw-wrap">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
            <button
              type="button"
              className="pw-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 16,
            fontSize: 13.5,
          }}
        >
          <label style={{ display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: "var(--color-primary)" }}
            />
            <span>Remember me</span>
          </label>
          <button
            type="button"
            onClick={() => setForgotOpen((v) => !v)}
            style={{
              border: 0,
              background: "none",
              padding: 0,
              color: "var(--color-primary)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Forgot password?
          </button>
        </div>

        {forgotOpen && (
          <div className="alert-box alert-shield" style={{ marginBottom: 14, fontSize: 13 }}>
            Password recovery emails are disabled in this sandbox. Register a new account or sign in
            with the demo accounts below.
          </div>
        )}

        {error && (
          <div className="alert-box alert-error" role="alert" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <button className="btn btn-primary" type="submit" disabled={busy || demoBusy !== null} style={{ width: "100%" }}>
          <LogIn size={16} aria-hidden="true" />
          <span>{busy ? "Signing in…" : "Sign In"}</span>
        </button>
      </form>

      <p className="small muted" style={{ textAlign: "center", marginTop: 14, marginBottom: 20 }}>
        Don&apos;t have an account?{" "}
        <Link to="/register" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
          Create Account
        </Link>
      </p>

      {/* Explore UniPay Demo Section */}
      <section className="demo-box" aria-label="Explore UniPay Demo">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <strong style={{ fontSize: 14.5, color: "var(--color-navy)" }}>Explore UniPay Demo</strong>
          <span className="badge muted">Evaluators</span>
        </div>

        <div className="grid" style={{ gap: 10 }}>
          <div className="demo-account-row">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Wallet size={15} color="#2563EB" aria-hidden="true" />
                <strong style={{ fontSize: 14 }}>Customer Demo</strong>
              </div>
              <div className="mono small muted" style={{ marginTop: 2 }}>
                customer@unipay.demo · Demo@123
              </div>
              <div className="small muted" style={{ fontSize: 12, marginTop: 2 }}>
                Access the customer payment experience.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={demoBusy !== null || busy}
              style={{ minHeight: 38, padding: "6px 12px", fontSize: 13 }}
              onClick={() => void onDemoLogin("customer")}
            >
              {demoBusy === "customer" ? "Entering…" : "Continue as Customer"}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="demo-account-row">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Store size={15} color="#101B35" aria-hidden="true" />
                <strong style={{ fontSize: 14 }}>Merchant Demo</strong>
              </div>
              <div className="mono small muted" style={{ marginTop: 2 }}>
                merchant@unipay.demo · Demo@123
              </div>
              <div className="small muted" style={{ fontSize: 12, marginTop: 2 }}>
                Access the merchant payment dashboard.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-navy"
              disabled={demoBusy !== null || busy}
              style={{ minHeight: 38, padding: "6px 12px", fontSize: 13 }}
              onClick={() => void onDemoLogin("merchant")}
            >
              {demoBusy === "merchant" ? "Entering…" : "Continue as Merchant"}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </AuthSplitLayout>
  );
}
