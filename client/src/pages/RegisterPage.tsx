import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ShieldAlert, Store, UserPlus, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { AuthSplitLayout } from "../components/AuthSplitLayout";
import { UniPayMark } from "../components/BrandMotif";
import type { UserRole } from "../types";

export function RegisterPage() {
  const { data, registerAccount } = useDemo();
  const navigate = useNavigate();

  const [accountType, setAccountType] = useState<UserRole>("customer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Merchant-only fields
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("Campus Dining");
  const [businessLocation, setBusinessLocation] = useState("Jimma University");
  const [settlementProviderId, setSettlementProviderId] = useState("prv_wallet_b");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (accountType === "merchant" && !phone.trim()) {
      setError("Phone number is required for merchant registration.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (accountType === "merchant") {
      if (businessName.trim().length < 2) {
        setError("Enter your business name.");
        return;
      }
      if (businessLocation.trim().length < 2) {
        setError("Enter your business location.");
        return;
      }
    }

    setBusy(true);
    try {
      const res = await registerAccount({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        accountType,
        businessName: accountType === "merchant" ? businessName.trim() : undefined,
        businessCategory: accountType === "merchant" ? businessCategory : undefined,
        businessLocation: accountType === "merchant" ? businessLocation.trim() : undefined,
        settlementProviderId: accountType === "merchant" ? settlementProviderId : "prv_bank_a",
      });
      navigate(res.role === "merchant" ? "/merchant" : "/customer", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete registration.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="auth-mobile-brand">
        <UniPayMark size={30} />
        <strong>UniPay Ethiopia</strong>
      </div>

      <h1 style={{ fontSize: 28, marginBottom: 6 }}>Create account</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18, fontSize: 15 }}>
        Register as a customer or business on UniPay Ethiopia.
      </p>

      <form onSubmit={onSubmit} noValidate>
        <div className="auth-role-grid" role="group" aria-label="Account type">
          <button
            type="button"
            aria-pressed={accountType === "customer"}
            className={`auth-role-card ${accountType === "customer" ? "active" : ""}`}
            onClick={() => {
              setAccountType("customer");
              setError(null);
            }}
          >
            <Wallet size={18} color={accountType === "customer" ? "#2563EB" : "#64748B"} aria-hidden="true" />
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>Customer</strong>
              <span className="small muted">Pay merchants</span>
            </div>
          </button>
          <button
            type="button"
            aria-pressed={accountType === "merchant"}
            className={`auth-role-card ${accountType === "merchant" ? "active" : ""}`}
            onClick={() => {
              setAccountType("merchant");
              setError(null);
            }}
          >
            <Store size={18} color={accountType === "merchant" ? "#2563EB" : "#64748B"} aria-hidden="true" />
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>Merchant</strong>
              <span className="small muted">Accept payments</span>
            </div>
          </button>
        </div>

        <div className="field">
          <label htmlFor="reg-name">Full name</label>
          <input
            id="reg-name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Hanna Tadesse"
            required
          />
        </div>

        <div className="grid grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label htmlFor="reg-email">Email address</label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hanna@example.com"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="reg-phone">
              Phone {accountType === "merchant" ? "(required)" : "(optional)"}
            </label>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+251 9..."
              required={accountType === "merchant"}
            />
          </div>
        </div>

        {accountType === "merchant" && (
          <div className="card-subtle" style={{ marginBottom: 14, padding: 14 }}>
            <strong style={{ fontSize: 13.5, display: "block", marginBottom: 10 }}>
              Business Information
            </strong>
            <div className="field">
              <label htmlFor="reg-biz-name">Business name</label>
              <input
                id="reg-biz-name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Campus Copy Center"
                required
              />
            </div>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="reg-biz-cat">Category</label>
                <select
                  id="reg-biz-cat"
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                >
                  <option value="Campus Dining">Campus Dining</option>
                  <option value="Retail & Bookstore">Retail &amp; Bookstore</option>
                  <option value="Campus Health">Campus Health</option>
                  <option value="Student Services">Student Services</option>
                </select>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="reg-biz-prov">Settlement rail</label>
                <select
                  id="reg-biz-prov"
                  value={settlementProviderId}
                  onChange={(e) => setSettlementProviderId(e.target.value)}
                >
                  {(data?.providers ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field" style={{ marginTop: 10, marginBottom: 6 }}>
              <label htmlFor="reg-biz-loc">Business location</label>
              <input
                id="reg-biz-loc"
                value={businessLocation}
                onChange={(e) => setBusinessLocation(e.target.value)}
                placeholder="e.g. Main campus, Jimma University"
                required
              />
            </div>
            <div
              className="small muted"
              style={{ display: "flex", alignItems: "flex-start", gap: 6, marginTop: 6 }}
            >
              <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>
                Merchant accounts start as <strong>Pending Verification</strong> and do not receive
                verified merchant status automatically.
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label htmlFor="reg-pw">Password</label>
            <div className="pw-wrap">
              <input
                id="reg-pw"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 chars"
                required
              />
              <button
                type="button"
                className="pw-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="reg-pw2">Confirm password</label>
            <input
              id="reg-pw2"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              required
            />
          </div>
        </div>

        {error && (
          <div className="alert-box alert-error" role="alert" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: "100%" }}>
          <UserPlus size={16} aria-hidden="true" />
          <span>{busy ? "Creating account…" : "Create Account"}</span>
        </button>
      </form>

      <p className="small muted" style={{ textAlign: "center", marginTop: 14, marginBottom: 0 }}>
        Already have an account?{" "}
        <Link to="/login" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
          Sign In
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
