import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Globe, Phone, Save, ShieldCheck, User } from "lucide-react";
import { useDemo } from "../DemoContext";
import { formatEthiopianPhone, isValidEthiopianPhone } from "../format";
import { getCopy, localizeError, localeLabels, t3, type Locale } from "../i18n";
import { PageSkeleton } from "../components/Skeleton";

export function ProfilePage() {
  const { data, loading, session, user, locale, setLocale, updateProfile } = useDemo();
  const copy = getCopy(locale);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [providerId, setProviderId] = useState("prv_bank_a");
  const [selectedLocale, setSelectedLocale] = useState<Locale>(locale);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user || !data) return;
    setFullName(user.fullName);
    setPhone(formatEthiopianPhone(user.phone) || "");
    if (user.role === "customer") {
      setLocation(data.customer.campus);
      setProviderId(data.customer.defaultProviderId);
    } else {
      setLocation(data.merchant.location);
      setBusinessName(data.merchant.name);
      setBusinessCategory(data.merchant.category);
      setProviderId(data.merchant.destinationProviderId);
    }
  }, [user, data]);

  useEffect(() => {
    setSelectedLocale(locale);
  }, [locale]);

  if (loading || !data || !session || !user) return <PageSkeleton rows={2} />;

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (fullName.trim().length < 2) {
      setError(
        t3(
          locale,
          "Full name must be at least 2 characters.",
          "ሙሉ ስም ቢያንስ 2 ፊደላት መሆን አለበት።",
          "Maqaan guutuun yoo xiqqaate qubee 2 ta'uu qaba.",
        ),
      );
      return;
    }

    if (phone.trim() && !isValidEthiopianPhone(phone.trim())) {
      setError(copy.errors.invalidPhone);
      return;
    }

    if (user.role === "merchant" && businessName.trim().length < 2) {
      setError(
        t3(
          locale,
          "Business name is required.",
          "የንግድ ስም ማስገባት ያስፈልጋል።",
          "Maqaan daldalaa barbaachisaadha.",
        ),
      );
      return;
    }

    setBusy(true);
    try {
      setLocale(selectedLocale);
      await updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        location: location.trim(),
        businessName: user.role === "merchant" ? businessName.trim() : undefined,
        businessCategory: user.role === "merchant" ? businessCategory.trim() : undefined,
        providerId,
      });
      setSaved(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, selectedLocale));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="kicker">{copy.nav.accountSection}</span>
          <h1>{copy.profile.title}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {copy.profile.subtitle}
          </p>
        </div>
        <span className="badge ok">
          <ShieldCheck size={12} aria-hidden="true" />
          {session.role === "merchant" ? copy.nav.demoRoleMerchant : copy.nav.demoRoleCustomer}
        </span>
      </div>

      {user.isDemo && (
        <div className="notice" style={{ marginBottom: 18 }}>
          <ShieldCheck size={16} color="#F59E0B" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span className="small">{copy.profile.demoAccountHint}</span>
        </div>
      )}

      <form onSubmit={onSave} className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <User size={18} color="#F59E0B" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>{copy.profile.identitySection}</h2>
          </div>

          <div className="field">
            <label htmlFor="prof-email">{copy.profile.emailReadonly}</label>
            <input id="prof-email" type="email" value={user.email} disabled className="mono" />
          </div>

          <div className="field">
            <label htmlFor="prof-name">{copy.profile.fullNameLabel}</label>
            <input
              id="prof-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="prof-phone">
              <Phone size={13} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
              {copy.profile.phoneLabel}
            </label>
            <input
              id="prof-phone"
              type="tel"
              placeholder="+251 911 000 101"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <span className="hint">{copy.auth.phoneHint}</span>
          </div>

          <div className="field">
            <label htmlFor="prof-loc">{copy.profile.locationLabel}</label>
            <input
              id="prof-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          {user.role === "merchant" && (
            <>
              <div className="field">
                <label htmlFor="prof-bname">{copy.profile.businessNameLabel}</label>
                <input
                  id="prof-bname"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="prof-bcat">{copy.profile.businessCatLabel}</label>
                <input
                  id="prof-bcat"
                  type="text"
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                />
              </div>
            </>
          )}
        </section>

        <section className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <Globe size={18} color="#10B981" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>{copy.profile.preferencesSection}</h2>
          </div>

          <div className="field">
            <label htmlFor="prof-provider">{copy.profile.providerLabel}</label>
            <select
              id="prof-provider"
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
            >
              {data.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {t3(locale, "Simulated", "ማስመሰያ", "Fakkeessaa")}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="prof-locale">{copy.profile.languageLabel}</label>
            <div className="grid grid-3" style={{ gap: 8, marginBottom: 0 }}>
              {(["en", "am", "om"] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`auth-role-card ${selectedLocale === loc ? "active" : ""}`}
                  onClick={() => {
                    setSelectedLocale(loc);
                    setLocale(loc);
                  }}
                >
                  <div>
                    <strong style={{ display: "block", fontSize: 14 }}>{localeLabels[loc]}</strong>
                    <span className="small muted">
                      {loc === "en" ? "International UI" : loc === "am" ? "የኢትዮጵያ በይነገጽ" : "Afaan Oromoo"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="notice bad" style={{ marginTop: 14 }}>
              <span>{error}</span>
            </div>
          )}

          {saved && (
            <div className="notice ok" style={{ marginTop: 14 }}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{copy.profile.savedMsg}</span>
            </div>
          )}

          <div className="actions" style={{ marginTop: 18 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Save size={15} aria-hidden="true" />
              <span>{busy ? copy.profile.saving : copy.profile.saveBtn}</span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
