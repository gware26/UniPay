import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, Store, UserCheck, UserPlus } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";

type Tab = "signin" | "signup";
type Role = "customer" | "merchant";

export function AuthPage() {
  const { data, setActiveCustomerId, refresh } = useDemo();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>("signin");
  const [role, setRole] = useState<Role>("customer");

  const [studentName, setStudentName] = useState("");
  const [campus, setCampus] = useState("Jimma University");
  const [studentProviderId, setStudentProviderId] = useState("prv_cbe");

  const [merchantName, setMerchantName] = useState("");
  const [merchantLocation, setMerchantLocation] = useState("Main campus, Jimma University");
  const [merchantProviderId, setMerchantProviderId] = useState("prv_telebirr");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) {
    return (
      <div className="page center" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading demo accounts…</p>
      </div>
    );
  }

  const signInCustomer = (customerId: string) => {
    setActiveCustomerId(customerId);
    navigate("/customer");
  };

  const signInMerchant = (merchantId: string) => {
    navigate(`/merchant?merchant=${encodeURIComponent(merchantId)}`);
  };

  const onSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (role === "customer") {
      if (studentName.trim().length < 2) {
        setError("Enter a display name (at least 2 characters).");
        return;
      }
      setBusy(true);
      try {
        const created = await api.createCustomer({
          name: studentName.trim(),
          campus: campus.trim() || "Jimma University",
          defaultProviderId: studentProviderId,
        });
        await refresh();
        setActiveCustomerId(created.id);
        navigate("/customer");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create demo customer");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (merchantName.trim().length < 2) {
      setError("Enter a merchant name (at least 2 characters).");
      return;
    }
    setBusy(true);
    try {
      const created = await api.createMerchant({
        name: merchantName.trim(),
        location: merchantLocation.trim() || "Jimma University",
        destinationProviderId: merchantProviderId,
      });
      await refresh();
      navigate(`/merchant?merchant=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create demo merchant");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="kicker">Passwordless Demo Access</div>
      <h1>Demo Sign-In &amp; Onboarding</h1>
      <p className="lede">
        Switch between preconfigured Jimma University demo accounts or create a sample student or
        merchant profile — with zero passwords, PINs, or OTPs.
      </p>

      <div className="alert-box alert-shield" style={{ marginTop: 18 }}>
        <Lock size={17} color="#0f766e" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <div>
          <strong>Demo notice:</strong> No real registration or authentication is required to test
          UniPay. Real bank/wallet login happens at the licensed provider&apos;s own IdP in
          production, never inside UniPay.
        </div>
      </div>

      <div className="actions" role="tablist" aria-label="Demo access mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signin"}
          className={`btn ${tab === "signin" ? "btn-primary" : ""}`}
          onClick={() => {
            setTab("signin");
            setError(null);
          }}
        >
          <UserCheck size={16} aria-hidden="true" /> Demo Sign-In (1-Click)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signup"}
          className={`btn ${tab === "signup" ? "btn-primary" : ""}`}
          onClick={() => {
            setTab("signup");
            setError(null);
          }}
        >
          <UserPlus size={16} aria-hidden="true" /> Demo Sign-Up (Create Sample Profile)
        </button>
      </div>

      {tab === "signin" ? (
        <div className="grid grid-2" style={{ marginTop: 20 }}>
          <section className="card card-accent">
            <h3>Customer demo accounts</h3>
            <p className="small muted">
              Select a fictional student/staff profile to test QR scanning, quotes, and payment
              consent.
            </p>
            <div className="grid" style={{ marginTop: 12 }}>
              {(data.customers ?? [data.customer]).map((c) => {
                const isCurrent = data.customer.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`provider ${isCurrent ? "selected" : ""}`}
                    onClick={() => signInCustomer(c.id)}
                  >
                    <div>
                      <strong>{c.name}</strong>
                      <div className="small muted">{c.campus}</div>
                      <div className="mono small muted">{c.paymentPointer}</div>
                    </div>
                    {isCurrent ? (
                      <CheckCircle2 size={18} color="#0f766e" aria-hidden="true" />
                    ) : (
                      <ArrowRight size={16} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card card-accent">
            <h3>Merchant demo accounts</h3>
            <p className="small muted">
              Select a Jimma University campus vendor to create payment requests and monitor status.
            </p>
            <div className="grid" style={{ marginTop: 12 }}>
              {(data.merchants ?? [data.merchant]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="provider"
                  onClick={() => signInMerchant(m.id)}
                >
                  <div>
                    <strong>{m.name}</strong>
                    <div className="small muted">{m.location}</div>
                    <div className="mono small muted">{m.paymentPointer}</div>
                  </div>
                  <Store size={18} color="#0f172a" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <form className="card card-accent" style={{ marginTop: 20, maxWidth: 620 }} onSubmit={onSignUp} noValidate>
          <h3>Create a temporary demo profile</h3>
          <p className="small muted">
            Generates a reusable demo Payment Pointer (e.g. <code>$unipay.demo/name</code>) in the
            sandbox. Do not enter real financial details.
          </p>

          <div className="actions" style={{ marginTop: 10, marginBottom: 16 }} role="group" aria-label="Account role">
            <button
              type="button"
              aria-pressed={role === "customer"}
              className={`btn ${role === "customer" ? "btn-navy" : ""}`}
              onClick={() => {
                setRole("customer");
                setError(null);
              }}
            >
              Student / Customer
            </button>
            <button
              type="button"
              aria-pressed={role === "merchant"}
              className={`btn ${role === "merchant" ? "btn-navy" : ""}`}
              onClick={() => {
                setRole("merchant");
                setError(null);
              }}
            >
              Campus Merchant
            </button>
          </div>

          {role === "customer" ? (
            <>
              <div className="field">
                <label htmlFor="signup-student-name">Display name (fictional or first name)</label>
                <input
                  id="signup-student-name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Hanna Tadesse"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-campus">Campus / department</label>
                <input
                  id="signup-campus"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-student-provider">Default simulated funding provider</label>
                <select
                  id="signup-student-provider"
                  value={studentProviderId}
                  onChange={(e) => setStudentProviderId(e.target.value)}
                >
                  {data.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} — {p.name} (Simulated)
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="field">
                <label htmlFor="signup-merchant-name">Merchant / shop name</label>
                <input
                  id="signup-merchant-name"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="e.g. Campus Copy Center"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-merchant-loc">Campus location</label>
                <input
                  id="signup-merchant-loc"
                  value={merchantLocation}
                  onChange={(e) => setMerchantLocation(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-merchant-provider">Simulated receiving provider</label>
                <select
                  id="signup-merchant-provider"
                  value={merchantProviderId}
                  onChange={(e) => setMerchantProviderId(e.target.value)}
                >
                  {data.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} — {p.name} (Simulated)
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy
                ? "Creating profile…"
                : role === "customer"
                  ? "Continue as demo customer"
                  : "Open new merchant dashboard"}
            </button>
            <Link className="btn" to="/demo">
              Skip to Quick demo
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
