import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Compass,
  HandHelping,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  QrCode,
  ShieldAlert,
  Sliders,
  Store,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useDemo } from "../DemoContext";
import { UniPayMark } from "./BrandMotif";

const PUBLIC_PATHS = new Set(["/", "/architecture", "/auth"]);

export function Layout() {
  const { data, session, logout } = useDemo();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const outcome = data?.demoConfig.defaultOutcome ?? "success";
  const fee = data?.demoConfig.feeEtb ?? 2;
  const isPublic = PUBLIC_PATHS.has(pathname);

  const activeName =
    session?.role === "merchant"
      ? data?.merchant.name
      : session?.role === "customer"
        ? data?.customer.name
        : null;

  const onLogout = () => {
    logout();
    setDrawerOpen(false);
    navigate("/auth");
  };

  const footer = (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <h3>About UniPay</h3>
          <p className="small">
            UniPay Ethiopia is a unified payment coordination and interoperability platform
            connecting customers, merchants, and participating providers. It is not a bank and
            does not hold customer deposits.
          </p>
        </div>
        <div>
          <h3>Simulation Notice</h3>
          <p className="small">
            Payment providers and transactions shown in this environment are simulated unless
            explicitly identified as real, approved integrations.
          </p>
        </div>
        <div>
          <h3>Architecture</h3>
          <p className="small">
            Open Payments abstractions, modular provider adapters (Demo Bank A, Demo Wallet B),
            and coexistence with EthSwitch / EIPS.
          </p>
        </div>
        <div>
          <h3>Team / Project</h3>
          <p className="small">
            Group 4 — Jimma University Campus Pilot. Built for customers, campus merchants, and
            integrating providers.
          </p>
        </div>
      </div>
    </footer>
  );

  const disclaimerBar = (
    <div className="proto-bar" role="region" aria-label="Prototype disclaimer">
      <span>
        <ShieldAlert size={13} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
        <strong>PROTOTYPE.</strong> UniPay Ethiopia is a prototype demonstration. Payment providers
        and transactions shown in this environment are simulated unless explicitly identified as real,
        approved integrations.
      </span>
      <Link to="/simulator" className="proto-pill">
        <Sliders size={12} aria-hidden="true" />
        <span>
          Providers ({outcome === "failure" ? "Decline" : "Ready"} · {fee.toFixed(2)} ETB)
        </span>
      </Link>
    </div>
  );

  if (isPublic) {
    return (
      <>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {disclaimerBar}
        <header className="pub-nav">
          <div className="pub-nav-inner">
            <Link to="/" className="brand">
              <UniPayMark size={34} />
              <span>
                UniPay Ethiopia
                <span className="brand-sub">Payment Coordination</span>
              </span>
            </Link>
            <nav className="nav-links pub-nav-links-desktop" aria-label="Public navigation">
              <NavLink to="/" end>
                Overview
              </NavLink>
              <NavLink to="/demo">Quick Start</NavLink>
              <NavLink to="/customer">Customer</NavLink>
              <NavLink to="/merchant">Merchant</NavLink>
              <NavLink to="/architecture">Architecture</NavLink>
            </nav>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {session && activeName ? (
                <>
                  <Link
                    to={session.role === "merchant" ? `/merchant?merchant=${session.id}` : "/customer"}
                    className="btn"
                    style={{ minHeight: 38, padding: "6px 12px", fontSize: 13.5 }}
                  >
                    <User size={14} aria-hidden="true" />
                    <span>{activeName}</span>
                  </Link>
                  <button
                    type="button"
                    className="chip"
                    onClick={onLogout}
                    aria-label="Log out"
                  >
                    <LogOut size={13} aria-hidden="true" />
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  className="btn btn-primary"
                  style={{ minHeight: 38, padding: "6px 14px", fontSize: 13.5 }}
                >
                  <LogIn size={14} aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
              )}
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
        {footer}
      </>
    );
  }

  const navItems = (
    <>
      <div className="sidebar-group" style={{ marginTop: 8 }}>
        <div className="sidebar-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <NavLink to="/demo" onClick={() => setDrawerOpen(false)}>
            <Compass size={17} aria-hidden="true" /> Quick Start
          </NavLink>
          <NavLink to="/customer" end onClick={() => setDrawerOpen(false)}>
            <Wallet size={17} aria-hidden="true" /> Customer
          </NavLink>
          <NavLink to="/customer/scan" onClick={() => setDrawerOpen(false)}>
            <QrCode size={17} aria-hidden="true" /> Scan &amp; Pay
          </NavLink>
          <NavLink to="/merchant" onClick={() => setDrawerOpen(false)}>
            <Store size={17} aria-hidden="true" /> Merchant
          </NavLink>
          <NavLink to="/assisted" onClick={() => setDrawerOpen(false)}>
            <HandHelping size={17} aria-hidden="true" /> Assisted Access
          </NavLink>
        </nav>
      </div>
      <div className="sidebar-group">
        <div className="sidebar-label">Platform</div>
        <nav className="sidebar-nav" aria-label="Platform navigation">
          <NavLink to="/simulator" onClick={() => setDrawerOpen(false)}>
            <Sliders size={17} aria-hidden="true" /> Provider Integration
          </NavLink>
          <NavLink to="/architecture" onClick={() => setDrawerOpen(false)}>
            <Layers size={17} aria-hidden="true" /> Architecture
          </NavLink>
          <NavLink to="/" end onClick={() => setDrawerOpen(false)}>
            <Home size={17} aria-hidden="true" /> Public Home
          </NavLink>
        </nav>
      </div>
    </>
  );

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {disclaimerBar}
      <div className="app-shell">
        <aside className="sidebar" aria-label="Sidebar">
          <div>
            <Link to="/" className="brand">
              <UniPayMark size={34} />
              <span>
                UniPay Ethiopia
                <span className="brand-sub">Campus MVP</span>
              </span>
            </Link>
            {navItems}
          </div>

          <div className="sidebar-account">
            {session && activeName ? (
              <>
                <Link
                  to="/auth"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    textDecoration: "none",
                    padding: "8px 10px",
                    borderRadius: 10,
                    background: "var(--color-surface-muted)",
                  }}
                >
                  <User size={16} color="#2563EB" aria-hidden="true" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--color-navy)" }}>
                      {activeName}
                    </div>
                    <div className="small muted" style={{ textTransform: "capitalize" }}>
                      {session.role} · Switch
                    </div>
                  </div>
                </Link>
                <button type="button" className="btn" style={{ width: "100%" }} onClick={onLogout}>
                  <LogOut size={15} aria-hidden="true" /> Log out
                </button>
              </>
            ) : (
              <Link to="/auth" className="btn btn-primary" style={{ width: "100%" }}>
                <LogIn size={15} aria-hidden="true" /> Sign in
              </Link>
            )}
          </div>
        </aside>

        <div className="app-main-col">
          <div className="mobile-topbar">
            <Link to="/" className="brand">
              <UniPayMark size={30} />
              <span>UniPay</span>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {session && activeName ? (
                <button type="button" className="chip" onClick={onLogout}>
                  <LogOut size={13} aria-hidden="true" />
                  <span>Log out</span>
                </button>
              ) : (
                <Link to="/auth" className="chip" style={{ textDecoration: "none" }}>
                  <LogIn size={13} aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
              )}
              <button
                type="button"
                className="chip"
                aria-expanded={drawerOpen}
                aria-label="Toggle navigation menu"
                onClick={() => setDrawerOpen((v) => !v)}
              >
                {drawerOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {drawerOpen && <div className="mobile-drawer">{navItems}</div>}

          <main id="main" tabIndex={-1} style={{ flex: 1 }}>
            <Outlet />
          </main>
          {footer}
        </div>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <NavLink to="/" end>
          <Home size={18} aria-hidden="true" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/customer" end>
          <Wallet size={18} aria-hidden="true" />
          <span>Customer</span>
        </NavLink>
        <NavLink to="/customer/scan">
          <QrCode size={18} aria-hidden="true" />
          <span>Scan</span>
        </NavLink>
        <NavLink to="/merchant">
          <Store size={18} aria-hidden="true" />
          <span>Merchant</span>
        </NavLink>
        <NavLink to="/simulator">
          <Sliders size={18} aria-hidden="true" />
          <span>Providers</span>
        </NavLink>
      </nav>
    </>
  );
}
