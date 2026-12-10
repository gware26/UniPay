import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogIn, LogOut, ShieldAlert, Sliders, User } from "lucide-react";
import { useDemo } from "../DemoContext";

export function Layout() {
  const { data, session, logout } = useDemo();
  const navigate = useNavigate();
  const outcome = data?.demoConfig.defaultOutcome ?? "success";
  const fee = data?.demoConfig.feeEtb ?? 2;

  const activeName =
    session?.role === "merchant"
      ? data?.merchant.name
      : session?.role === "customer"
        ? data?.customer.name
        : null;

  const onLogout = () => {
    logout();
    navigate("/auth");
  };

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="banner" role="region" aria-label="Prototype disclaimer">
        <span>
          <ShieldAlert size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
          <strong>PROTOTYPE ENVIRONMENT.</strong> UniPay Ethiopia is a prototype demonstration.
          Payment providers and transactions shown in this environment are simulated unless
          explicitly identified as real, approved integrations.
        </span>
        <Link to="/simulator" className="chip" style={{ textDecoration: "none" }}>
          <Sliders size={13} aria-hidden="true" />
          <span>
            Sandbox ({outcome === "failure" ? "Decline" : "Success"} · {fee.toFixed(2)} ETB)
          </span>
        </Link>
      </div>
      <header className="nav">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            U
          </span>
          <span>UniPay Ethiopia</span>
        </NavLink>
        <nav className="nav-links" aria-label="Primary">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/demo">Quick Start</NavLink>
          <NavLink to="/customer">Customer</NavLink>
          <NavLink to="/merchant">Merchant</NavLink>
          <NavLink to="/assisted">Assisted</NavLink>
          <NavLink to="/simulator">Simulator</NavLink>
          <NavLink to="/architecture">Architecture</NavLink>
        </nav>
        <div className="demo-controls">
          {session && activeName ? (
            <>
              <Link
                to={session.role === "merchant" ? `/merchant?merchant=${session.id}` : "/customer"}
                className="chip chip-light"
                style={{ textDecoration: "none" }}
                title="Active account"
              >
                <User size={13} aria-hidden="true" />
                <span>{activeName}</span>
              </Link>
              <button type="button" className="chip chip-light" onClick={onLogout}>
                <LogOut size={13} aria-hidden="true" />
                <span>Log out</span>
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn btn-primary" style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}>
              <LogIn size={14} aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer-grid">
          <div>
            <h3>About UniPay</h3>
            <p className="small">
              UniPay Ethiopia explores a common payment experience across participating financial
              service providers. It is not a bank, wallet, or national switch.
            </p>
          </div>
          <div>
            <h3>Simulation Notice</h3>
            <p className="small">
              All balances, quotes, authorizations, and settlements here are simulated. No PINs,
              OTPs, or real credentials are collected.
            </p>
          </div>
          <div>
            <h3>Technology</h3>
            <p className="small">
              Open Payments concepts, Interledger as a future value-transfer layer, and a local
              simulated provider adapter. See Architecture for details.
            </p>
          </div>
          <div>
            <h3>Team / Project</h3>
            <p className="small">
              Group 4 — Jimma University Open Payments &amp; ILP Campus Hackathon. Target pilot:
              campus cafeterias, bookstores, and nearby shops.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
