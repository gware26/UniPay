import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  LogIn,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
  Wallet,
} from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { EthiopianGeometricAccent } from "../components/BrandMotif";
import { PageSkeleton } from "../components/Skeleton";
import type { Customer, Merchant } from "../types";

type Tab = "signin" | "signup";
type Role = "customer" | "merchant";
type FilterRole = "all" | "customer" | "merchant";

type SelectedPreview =
  | { role: "customer"; profile: Customer }
  | { role: "merchant"; profile: Merchant };

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "UP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function toPointerSlug(value: string, fallback: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 24);
  return cleaned || fallback;
}

export function AuthPage() {
  const { data, session, loginAsCustomer, loginAsMerchant, logout, refresh } = useDemo();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>("signin");
  const [roleFilter, setRoleFilter] = useState<FilterRole>("all");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState<SelectedPreview | null>(null);

  // Create account state
  const [role, setRole] = useState<Role>("customer");
  const [studentName, setStudentName] = useState("");
  const [campus, setCampus] = useState("Jimma University");
  const [studentProviderId, setStudentProviderId] = useState("prv_bank_a");

  const [merchantName, setMerchantName] = useState("");
  const [merchantLocation, setMerchantLocation] = useState("Main campus, Jimma University");
  const [merchantProviderId, setMerchantProviderId] = useState("prv_wallet_b");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const customers = data?.customers ?? (data ? [data.customer] : []);
  const merchants = data?.merchants ?? (data ? [data.merchant] : []);

  useEffect(() => {
    if (!data || focused) return;
    if (session?.role === "merchant") {
      setFocused({ role: "merchant", profile: data.merchant });
    } else if (data.customers[0]) {
      setFocused({ role: "customer", profile: data.customer });
    }
  }, [data, session, focused]);

  const filteredCustomers = useMemo(() => {
    if (roleFilter === "merchant") return [];
    const q = query.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.campus.toLowerCase().includes(q) ||
        c.paymentPointer.toLowerCase().includes(q),
    );
  }, [customers, roleFilter, query]);

  const filteredMerchants = useMemo(() => {
    if (roleFilter === "customer") return [];
    const q = query.trim().toLowerCase();
    return merchants.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.paymentPointer.toLowerCase().includes(q),
    );
  }, [merchants, roleFilter, query]);

  if (!data) {
    return <PageSkeleton rows={2} />;
  }

  const providerName = (providerId: string) =>
    data.providers.find((p) => p.id === providerId)?.shortName ?? providerId;

  const enterWorkspace = (target: SelectedPreview) => {
    if (target.role === "customer") {
      loginAsCustomer(target.profile.id);
      navigate("/customer");
      return;
    }
    loginAsMerchant(target.profile.id);
    navigate(`/merchant?merchant=${encodeURIComponent(target.profile.id)}`);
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

  // Live Identity Card preview model
  const livePreview =
    tab === "signup"
      ? {
          kicker: "LIVE IDENTITY PREVIEW",
          name:
            role === "customer"
              ? studentName.trim() || "Your Customer Name"
              : merchantName.trim() || "Your Business Name",
          subtitle:
            role === "customer"
              ? campus.trim() || "Jimma University"
              : merchantLocation.trim() || "Main campus, Jimma University",
          pointer:
            role === "customer"
              ? `$unipay.sandbox/${toPointerSlug(studentName, "student")}`
              : `$unipay.sandbox/${toPointerSlug(merchantName, "merchant")}`,
          roleLabel: role === "customer" ? "Customer Wallet" : "Campus Merchant",
          providerLabel: providerName(
            role === "customer" ? studentProviderId : merchantProviderId,
          ),
          isMerchant: role === "merchant",
        }
      : focused
        ? {
            kicker: "SELECTED PROFILE",
            name: focused.profile.name,
            subtitle:
              focused.role === "customer"
                ? focused.profile.campus
                : focused.profile.location,
            pointer: focused.profile.paymentPointer,
            roleLabel: focused.role === "customer" ? "Customer Wallet" : "Campus Merchant",
            providerLabel: providerName(
              focused.role === "customer"
                ? focused.profile.defaultProviderId
                : focused.profile.destinationProviderId,
            ),
            isMerchant: focused.role === "merchant",
          }
        : {
            kicker: "IDENTITY PREVIEW",
            name: data.customer.name,
            subtitle: data.customer.campus,
            pointer: data.customer.paymentPointer,
            roleLabel: "Customer Wallet",
            providerLabel: providerName(data.customer.defaultProviderId),
            isMerchant: false,
          };

  return (
    <div className="pub-page">
      <div className="kicker">Workspace Access</div>
      <h1>Sign In or Create a Payment Identity</h1>
      <p className="lede">
        Choose an existing customer or merchant profile, or register a new reusable Payment Pointer.
        Passwordless sandbox sign-in — bank PINs, passwords, and OTPs are never collected.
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
              style={{ minHeight: 38, padding: "6px 14px" }}
              to={session.role === "merchant" ? "/merchant" : "/customer"}
            >
              Open Workspace
            </Link>
            <button
              type="button"
              className="btn"
              style={{ minHeight: 38, padding: "6px 14px" }}
              onClick={logout}
            >
              Log out
            </button>
          </div>
        </div>
      )}

      <div className="auth-shell">
        {/* Left Interactive Action Panel */}
        <section className="card">
          <div className="auth-segmented" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "signin"}
              className={`auth-seg-btn ${tab === "signin" ? "active" : ""}`}
              onClick={() => {
                setTab("signin");
                setError(null);
              }}
            >
              <LogIn size={15} aria-hidden="true" /> Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "signup"}
              className={`auth-seg-btn ${tab === "signup" ? "active" : ""}`}
              onClick={() => {
                setTab("signup");
                setError(null);
              }}
            >
              <UserPlus size={15} aria-hidden="true" /> Create Account
            </button>
          </div>

          {tab === "signin" ? (
            <div>
              <div className="auth-search-wrap">
                <Search size={16} className="auth-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="auth-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search profiles by name, campus, or Payment Pointer…"
                  aria-label="Search profiles"
                />
              </div>

              <div
                style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}
                role="group"
                aria-label="Filter by profile type"
              >
                {(
                  [
                    ["all", `All (${customers.length + merchants.length})`],
                    ["customer", `Customers (${customers.length})`],
                    ["merchant", `Merchants (${merchants.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={roleFilter === key}
                    className="chip"
                    style={
                      roleFilter === key
                        ? {
                            background: "var(--color-primary-soft)",
                            color: "var(--color-primary)",
                            borderColor: "var(--color-primary-ring)",
                          }
                        : undefined
                    }
                    onClick={() => setRoleFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid" style={{ gap: 10 }}>
                {filteredCustomers.map((c) => {
                  const isFocused =
                    focused?.role === "customer" && focused.profile.id === c.id;
                  const isCurrent = session?.role === "customer" && session.id === c.id;
                  return (
                    <div
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      className={`auth-profile-row ${isFocused ? "selected" : ""}`}
                      onClick={() => setFocused({ role: "customer", profile: c })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setFocused({ role: "customer", profile: c });
                        }
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                        <div className="auth-avatar">{initials(c.name)}</div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <strong style={{ fontSize: 15 }}>{c.name}</strong>
                            <span className="badge muted">Customer</span>
                            {isCurrent && <span className="badge ok">Active</span>}
                          </div>
                          <div className="small muted">{c.campus}</div>
                          <div className="mono small muted">{c.paymentPointer}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn ${isFocused ? "btn-primary" : ""}`}
                        style={{ minHeight: 38, padding: "6px 12px", fontSize: 13.5, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          enterWorkspace({ role: "customer", profile: c });
                        }}
                      >
                        Enter <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}

                {filteredMerchants.map((m) => {
                  const isFocused =
                    focused?.role === "merchant" && focused.profile.id === m.id;
                  const isCurrent = session?.role === "merchant" && session.id === m.id;
                  return (
                    <div
                      key={m.id}
                      role="button"
                      tabIndex={0}
                      className={`auth-profile-row ${isFocused ? "selected" : ""}`}
                      onClick={() => setFocused({ role: "merchant", profile: m })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setFocused({ role: "merchant", profile: m });
                        }
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                        <div className="auth-avatar merchant">{initials(m.name)}</div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <strong style={{ fontSize: 15 }}>{m.name}</strong>
                            <span className="badge ok">Merchant</span>
                            {isCurrent && <span className="badge ok">Active</span>}
                          </div>
                          <div className="small muted">{m.location}</div>
                          <div className="mono small muted">{m.paymentPointer}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn ${isFocused ? "btn-primary" : ""}`}
                        style={{ minHeight: 38, padding: "6px 12px", fontSize: 13.5, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          enterWorkspace({ role: "merchant", profile: m });
                        }}
                      >
                        Enter <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}

                {filteredCustomers.length === 0 && filteredMerchants.length === 0 && (
                  <div className="card-subtle" style={{ textAlign: "center" }}>
                    <p className="muted small" style={{ margin: 0 }}>
                      No profiles match &ldquo;{query}&rdquo;. Switch to Create Account to register
                      a new one.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={onSignUp} noValidate>
              <label
                style={{
                  display: "block",
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: "var(--color-navy)",
                  marginBottom: 8,
                }}
              >
                1. Choose account role
              </label>
              <div className="auth-role-grid" role="group" aria-label="Account role">
                <button
                  type="button"
                  aria-pressed={role === "customer"}
                  className={`auth-role-card ${role === "customer" ? "active" : ""}`}
                  onClick={() => {
                    setRole("customer");
                    setError(null);
                  }}
                >
                  <Wallet size={20} color={role === "customer" ? "#2563EB" : "#64748B"} aria-hidden="true" />
                  <div>
                    <strong style={{ display: "block", fontSize: 14 }}>Student / Customer</strong>
                    <span className="small muted">Scan QRs &amp; choose providers</span>
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={role === "merchant"}
                  className={`auth-role-card ${role === "merchant" ? "active" : ""}`}
                  onClick={() => {
                    setRole("merchant");
                    setError(null);
                  }}
                >
                  <Store size={20} color={role === "merchant" ? "#2563EB" : "#64748B"} aria-hidden="true" />
                  <div>
                    <strong style={{ display: "block", fontSize: 14 }}>Campus Merchant</strong>
                    <span className="small muted">Issue QRs &amp; reconcile</span>
                  </div>
                </button>
              </div>

              {role === "customer" ? (
                <>
                  <div className="field">
                    <label htmlFor="signup-student-name">2. Full name</label>
                    <input
                      id="signup-student-name"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g. Dawit Bekele"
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
                    <label>3. Preferred payment source (Simulated)</label>
                    <div className="grid" style={{ gap: 8 }} role="radiogroup" aria-label="Preferred payment source">
                      {data.providers.map((p) => {
                        const selected = studentProviderId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`provider ${selected ? "selected" : ""}`}
                            onClick={() => setStudentProviderId(p.id)}
                          >
                            <div>
                              <strong>{p.shortName}</strong>
                              <div className="small muted">{p.description}</div>
                            </div>
                            {selected && <CheckCircle2 size={18} color="#2563EB" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="signup-merchant-name">2. Business / shop name</label>
                    <input
                      id="signup-merchant-name"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      placeholder="e.g. Engineering Coffee Corner"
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
                    <label>3. Settlement provider rail (Simulated)</label>
                    <div className="grid" style={{ gap: 8 }} role="radiogroup" aria-label="Settlement provider rail">
                      {data.providers.map((p) => {
                        const selected = merchantProviderId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`provider ${selected ? "selected" : ""}`}
                            onClick={() => setMerchantProviderId(p.id)}
                          >
                            <div>
                              <strong>{p.shortName}</strong>
                              <div className="small muted">{p.description}</div>
                            </div>
                            {selected && <CheckCircle2 size={18} color="#2563EB" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div
                className="small muted"
                style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}
              >
                <Lock size={14} aria-hidden="true" />
                <span>Passwordless sandbox registration — real PINs or OTPs are never asked.</span>
              </div>

              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}

              <div className="actions">
                <button className="btn btn-primary" type="submit" disabled={busy}>
                  {busy
                    ? "Creating identity…"
                    : role === "customer"
                      ? "Create & enter Customer Workspace"
                      : "Create & enter Merchant Dashboard"}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Right Live Identity Preview Card */}
        <aside className="auth-preview-card" aria-label="Live payment identity preview">
          <div className="auth-identity-card">
            <EthiopianGeometricAccent className="hero-motif" />
            <div style={{ position: "relative", zIndex: 1 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "#93C5FD", letterSpacing: "0.08em" }}>
                  {livePreview.kicker}
                </span>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    padding: "3px 9px",
                    borderRadius: 999,
                    background: "rgba(37, 99, 235, 0.25)",
                    color: "#DBEAFE",
                  }}
                >
                  {livePreview.roleLabel}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  className={`auth-avatar ${livePreview.isMerchant ? "merchant" : ""}`}
                  style={{ border: "1px solid rgba(255,255,255,0.22)" }}
                >
                  {initials(livePreview.name)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 19, fontWeight: 700 }}>
                    {livePreview.name}
                  </div>
                  <div style={{ fontSize: 13, color: "#CBD5E1" }}>{livePreview.subtitle}</div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 18,
                  paddingTop: 14,
                  borderTop: "1px solid rgba(255,255,255,0.12)",
                  display: "grid",
                  gap: 8,
                  fontSize: 13,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ color: "#94A3B8" }}>Payment Identity</span>
                  <span className="mono" style={{ color: "#FFFFFF" }}>
                    {livePreview.pointer}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ color: "#94A3B8" }}>Connected Rail</span>
                  <span style={{ color: "#FFFFFF", fontWeight: 600 }}>{livePreview.providerLabel}</span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <ShieldCheck size={16} color="#2563EB" style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
              <span className="small muted">
                Reusable Open Payments style identity works across participating simulated providers.
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <Sparkles size={16} color="#2563EB" style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
              <span className="small muted">
                Profiles persist in the local sandbox backend so created accounts can immediately pay
                or accept QR requests.
              </span>
            </div>
          </div>

          {tab === "signin" && focused && (
            <div className="actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: "100%" }}
                onClick={() => enterWorkspace(focused)}
              >
                Continue as {focused.profile.name} <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
