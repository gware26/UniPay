import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, LogIn, Store, UserPlus } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { PageSkeleton } from "../components/Skeleton";

type Tab = "signin" | "signup";
type Role = "customer" | "merchant";

export function AuthPage() {
  const { data, session, loginAsCustomer, loginAsMerchant, logout, refresh } = useDemo();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>("signin");
  const [role, setRole] = useState<Role>("customer");

  const [studentName, setStudentName] = useState("");
  const [campus, setCampus] = useState("Jimma University");
  const [studentProviderId, setStudentProviderId] = useState("prv_bank_a");

  const [merchantName, setMerchantName] = useState("");
  const [merchantLocation, setMerchantLocation] = useState("Main campus, Jimma University");
  const [merchantProviderId, setMerchantProviderId] = useState("prv_wallet_b");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) {
    return <PageSkeleton rows={2} />;
  }

  const handleCustomerLogin = (customerId: string) => {
    loginAsCustomer(customerId);
    navigate("/customer");
  };

  const handleMerchantLogin = (merchantId: string) => {
    loginAsMerchant(merchantId);
    navigate(`/merchant?merchant=${encodeURIComponent(merchantId)}`);
  };

  const onSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (role === "customer") {
      if (studentName.trim().length < 2) {
        setError("Enter a full name (at least 2 characters).");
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
        loginAsCustomer(created.id);
        navigate("/customer");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create customer account");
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
      loginAsMerchant(created.id);
      navigate(`/merchant?merchant=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create merchant account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pub-page">
      <div className="kicker">Workspace Access</div>
      <h1>Sign in or Create Profile</h1>
      <p className="lede">
        Select a campus customer or merchant profile, or register a new reusable Payment Pointer.
        Passwordless prototype access — real banking credentials, PINs, and OTPs are never requested.
      </p>

      {session && (
        <div
          className="alert-box alert-shield"
          style={{
            marginTop: 20,
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <CheckCircle2 size={18} color="#2563EB" aria-hidden="true" />
            <span>
              Active session:{" "}
              <strong>
                {session.role === "merchant" ? data.merchant.name : data.customer.name}
              </strong>{" "}
              ({session.role}).
            </span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Link
              className="btn btn-primary"
              style={{ minHeight: 36, padding: "6px 12px" }}
              to={session.role === "merchant" ? "/merchant" : "/customer"}
            >
              Open Workspace
            </Link>
            <button
              type="button"
              className="btn"
              style={{ minHeight: 36, padding: "6px 12px" }}
              onClick={logout}
            >
              Log out
            </button>
          </div>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signin"}
          className={`tab-btn ${tab === "signin" ? "active" : ""}`}
          onClick={() => {
            setTab("signin");
            setError(null);
          }}
        >
          <LogIn size={16} aria-hidden="true" /> Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signup"}
          className={`tab-btn ${tab === "signup" ? "active" : ""}`}
          onClick={() => {
            setTab("signup");
            setError(null);
          }}
        >
          <UserPlus size={16} aria-hidden="true" /> Create Account
        </button>
      </div>

      {tab === "signin" ? (
        <div className="grid grid-2">
          <section className="card">
            <h3>Customer accounts</h3>
            <p className="small muted">
              Enter the customer workspace to scan payment requests, choose a simulated provider,
              and authorize payments.
            </p>
            <div className="grid" style={{ marginTop: 14 }}>
              {(data.customers ?? [data.customer]).map((c) => {
                const isCurrent = session?.role === "customer" && session.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`provider ${isCurrent ? "selected" : ""}`}
                    onClick={() => handleCustomerLogin(c.id)}
                  >
                    <div>
                      <strong>{c.name}</strong>
                      <div className="small muted">{c.campus}</div>
                      <div className="mono small muted">{c.paymentPointer}</div>
                    </div>
                    {isCurrent ? (
                      <CheckCircle2 size={18} color="#2563EB" aria-hidden="true" />
                    ) : (
                      <ArrowRight size={16} color="#64748B" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card">
            <h3>Merchant accounts</h3>
            <p className="small muted">
              Enter the merchant dashboard to generate QR payment requests, monitor settlements,
              and reconcile channels.
            </p>
            <div className="grid" style={{ marginTop: 14 }}>
              {(data.merchants ?? [data.merchant]).map((m) => {
                const isCurrent = session?.role === "merchant" && session.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`provider ${isCurrent ? "selected" : ""}`}
                    onClick={() => handleMerchantLogin(m.id)}
                  >
                    <div>
                      <strong>{m.name}</strong>
                      <div className="small muted">{m.location}</div>
                      <div className="mono small muted">{m.paymentPointer}</div>
                    </div>
                    {isCurrent ? (
                      <CheckCircle2 size={18} color="#2563EB" aria-hidden="true" />
                    ) : (
                      <Store size={18} color="#101B35" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <form className="card" style={{ maxWidth: 620 }} onSubmit={onSignUp} noValidate>
          <h3>Create an account</h3>
          <p className="small muted">
            Issues a reusable sandbox Payment Pointer (<code>$unipay.demo/…</code>). Real banking
            credentials are never asked here.
          </p>

          <div className="actions" style={{ marginTop: 12, marginBottom: 18 }} role="group" aria-label="Account type">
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
                <label htmlFor="signup-student-name">Full name</label>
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
                <label htmlFor="signup-student-provider">Preferred payment provider</label>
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
                <label htmlFor="signup-merchant-name">Business / shop name</label>
                <input
                  id="signup-merchant-name"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="e.g. Campus Copy Center"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-merchant-loc">Location</label>
                <input
                  id="signup-merchant-loc"
                  value={merchantLocation}
                  onChange={(e) => setMerchantLocation(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="signup-merchant-provider">Settlement provider</label>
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

          <div
            className="small muted"
            style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}
          >
            <Lock size={14} aria-hidden="true" />
            <span>Passwordless prototype login — no PINs or passwords required.</span>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy
                ? "Creating account…"
                : role === "customer"
                  ? "Create & sign in as customer"
                  : "Create & sign in as merchant"}
            </button>
            <Link className="btn" to="/demo">
              Quick Start
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
