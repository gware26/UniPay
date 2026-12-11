import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ShieldAlert, Store, UserPlus, Wallet } from "lucide-react";
import { useDemo } from "../DemoContext";
import { isValidEthiopianPhone } from "../format";
import { getCopy, localizeError, t3 } from "../i18n";
import { AuthSplitLayout } from "../components/AuthSplitLayout";
import { UniPayMark } from "../components/BrandMotif";
import type { UserRole } from "../types";

export function RegisterPage() {
  const { data, registerAccount, locale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();

  const [accountType, setAccountType] = useState<UserRole>("customer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+251 ");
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
      setError(localizeError("Full name is required (at least 2 characters)", locale));
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError(localizeError("Enter a valid email address.", locale));
      return;
    }
    const cleanPhone = phone.trim() === "+251" ? "" : phone.trim();
    if (accountType === "merchant" && !cleanPhone) {
      setError(copy.errors.invalidPhone);
      return;
    }
    if (cleanPhone && !isValidEthiopianPhone(cleanPhone)) {
      setError(copy.errors.invalidPhone);
      return;
    }
    if (password.length < 6) {
      setError(copy.errors.shortPassword);
      return;
    }
    if (password !== confirmPassword) {
      setError(copy.errors.passwordMismatch);
      return;
    }
    if (accountType === "merchant") {
      if (businessName.trim().length < 2) {
        setError(t3(locale, "Enter your business name.", "የንግድ ስም ያስገቡ።", "Maqaa daldalaa galchi."));
        return;
      }
      if (businessLocation.trim().length < 2) {
        setError(t3(locale, "Enter your business location.", "የንግድ አድራሻ ያስገቡ።", "Teessoo daldalaa galchi."));
        return;
      }
    }

    setBusy(true);
    try {
      const res = await registerAccount({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: cleanPhone || undefined,
        password,
        accountType,
        businessName: accountType === "merchant" ? businessName.trim() : undefined,
        businessCategory: accountType === "merchant" ? businessCategory : undefined,
        businessLocation: accountType === "merchant" ? businessLocation.trim() : undefined,
        settlementProviderId: accountType === "merchant" ? settlementProviderId : "prv_bank_a",
      });
      navigate(res.role === "merchant" ? "/merchant" : "/customer", { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
    } finally {
      setBusy(false);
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

      <h1 style={{ fontSize: 28, marginBottom: 6 }}>{copy.auth.registerTitle}</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18, fontSize: 15 }}>
        {copy.auth.registerLead}
      </p>

      <form onSubmit={onSubmit} noValidate>
        <div className="auth-role-grid" role="group" aria-label={copy.auth.accountTypeLabel}>
          <button
            type="button"
            className={`auth-role-card ${accountType === "customer" ? "active" : ""}`}
            onClick={() => setAccountType("customer")}
          >
            <Wallet
              size={18}
              color={accountType === "customer" ? "#F59E0B" : "#A8A29E"}
              aria-hidden="true"
            />
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>{copy.auth.customerType}</strong>
              <span className="small muted">{copy.auth.customerTypeSub}</span>
            </div>
          </button>

          <button
            type="button"
            className={`auth-role-card ${accountType === "merchant" ? "active" : ""}`}
            onClick={() => setAccountType("merchant")}
          >
            <Store
              size={18}
              color={accountType === "merchant" ? "#F59E0B" : "#A8A29E"}
              aria-hidden="true"
            />
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>{copy.auth.merchantType}</strong>
              <span className="small muted">{copy.auth.merchantTypeSub}</span>
            </div>
          </button>
        </div>

        <div className="field">
          <label htmlFor="reg-name">{copy.auth.fullNameLabel}</label>
          <input
            id="reg-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={accountType === "customer" ? "Selamawit Bekele" : "Tadesse Kebede"}
            required
          />
        </div>

        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="reg-email">{copy.auth.emailLabel}</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@campus.et"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="reg-phone">{copy.auth.phoneLabel}</label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+251 911 234 567"
            />
            <span className="hint">{copy.auth.phoneHint}</span>
          </div>
        </div>

        {accountType === "merchant" && (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 12,
              background: "var(--color-surface-muted)",
              border: "1px solid var(--color-border)",
            }}
          >
            <div className="field" style={{ marginTop: 0 }}>
              <label htmlFor="reg-bname">{copy.auth.businessNameLabel}</label>
              <input
                id="reg-bname"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. JU Engineering Copy Center"
                required
              />
            </div>

            <div className="grid grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="reg-cat">{copy.auth.categoryLabel}</label>
                <select
                  id="reg-cat"
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                >
                  <option value="Campus Dining">Campus Dining</option>
                  <option value="Bookstore & Stationery">Bookstore &amp; Stationery</option>
                  <option value="Cafe & Tea House">Cafe &amp; Tea House</option>
                  <option value="Student Services">Student Services</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="reg-loc">{copy.auth.campusOrAddressLabel}</label>
                <input
                  id="reg-loc"
                  type="text"
                  value={businessLocation}
                  onChange={(e) => setBusinessLocation(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="reg-prov">{copy.auth.settlementProviderLabel}</label>
              <select
                id="reg-prov"
                value={settlementProviderId}
                onChange={(e) => setSettlementProviderId(e.target.value)}
              >
                {(data?.providers ?? [
                  { id: "prv_bank_a", name: "Demo Bank A" },
                  { id: "prv_wallet_b", name: "Demo Wallet B" },
                ]).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({t3(locale, "Simulated", "ማስመሰያ", "Fakkeessaa")})
                  </option>
                ))}
              </select>
            </div>

            <div className="notice" style={{ marginTop: 10 }}>
              <ShieldAlert size={15} color="#F59E0B" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span className="small">
                {t3(
                  locale,
                  "New merchant accounts enter verification review (PENDING_REVIEW) rather than auto-verified status.",
                  "አዲስ የነጋዴ መለያዎች በማረጋገጫ ሂደት (PENDING_REVIEW) ይጀምራሉ።",
                  "Herregni daldalaa haaraan mirkaneessa eeggachaa (PENDING_REVIEW) eegala.",
                )}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="reg-pw">{copy.auth.passwordLabel}</label>
            <div className="pw-wrap">
              <input
                id="reg-pw"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? copy.auth.hidePassword : copy.auth.showPassword}
              >
                {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="reg-pw2">{copy.auth.confirmPasswordLabel}</label>
            <input
              id="reg-pw2"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              required
            />
          </div>
        </div>

        {error && (
          <div className="notice bad" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={busy}
          style={{ width: "100%", marginTop: 16 }}
        >
          <UserPlus size={16} aria-hidden="true" />
          <span>{busy ? copy.auth.creatingAccount : copy.auth.createAccountBtn}</span>
        </button>
      </form>

      <p className="small muted" style={{ textAlign: "center", marginTop: 16 }}>
        {copy.auth.alreadyHaveAccount}{" "}
        <Link to="/login" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
          {copy.auth.signInBtn}
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
