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

  const publicFooter = (
    <footer className="footer">
      <div className="footer-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div>
          <h3>UniPay Ethiopia</h3>
          <p className="small">
            Unified campus payment coordination layer built on Open Payments concepts. Not a bank.
          </p>
        </div>
        <div>
          <h3>Simulated Environment</h3>
          <p className="small">
            Providers and payments are simulated unless connected with approved credentials.
          </p>
        </div>
        <div>
          <h3>Jimma University</h3>
          <p className="small">
            Group 4 Campus Pilot · Complements EthSwitch / EIPS rails.
          </p>
        </div>
      </div>
    </footer>
  );

  const workspaceFooter = (
    <footer className="footer" style={{ padding: "18px 0 32px" }}>
      <div
        className="footer-grid"
        style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}
      >
        <span className="small muted">
          UniPay Ethiopia · Simulated Sandbox (no real ETB transferred)
        </span>
        <Link className="small" to="/architecture" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
          Architecture &amp; Scope
        </Link>
      </div>
    </footer>
  );

  const disclaimerBar = (
    <div className="proto-bar" role="region" aria-label="Simulation notice">
      <span>
        <ShieldAlert size={13} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
        <strong>SANDBOX.</strong> Simulated providers only — no real money transferred.
      </span>
      <Link to="/simulator" className="proto-pill">
        <Sliders size={12} aria-hidden="true" />
        <span>
          {outcome === "failure" ? "Decline" : "Ready"} · {fee.toFixed(2)} ETB fee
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
                <span className="brand-sub">Unified Payments</span>
              </span>
            </Link>
            <nav className="nav-links pub-nav-links-desktop" aria-label="Public navigation">
              <NavLink to="/" end>
                Home
              </NavLink>
              <NavLink to="/customer">Customer</NavLink>
              <NavLink to="/merchant">Merchant</NavLink>
              <NavLink to="/architecture">How It Works</NavLink>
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
        {publicFooter}
      </>
    );
  }

  const navItems = (
    <>
      <div className="sidebar-group" style={{ marginTop: 8 }}>
        <div className="sidebar-label">Wallet &amp; POS</div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <NavLink to="/demo" onClick={() => setDrawerOpen(false)}>
            <Compass size={17} aria-hidden="true" /> Quick Start
          </NavLink>
          <NavLink to="/customer" end onClick={() => setDrawerOpen(false)}>
            <Wallet size={17} aria-hidden="true" /> Customer
          </NavLink>
          <NavLink to="/customer/scan" onClick={() => setDrawerOpen(false)}>
            <QrCode size={17} aria-hidden="true" /> Scan QR
          </NavLink>
          <NavLink to="/merchant" onClick={() => setDrawerOpen(false)}>
            <Store size={17} aria-hidden="true" /> Merchant
          </NavLink>
          <NavLink to="/assisted" onClick={() => setDrawerOpen(false)}>
            <HandHelping size={17} aria-hidden="true" /> Assisted Pay
          </NavLink>
        </nav>
      </div>
      <div className="sidebar-group">
        <div className="sidebar-label">System</div>
        <nav className="sidebar-nav" aria-label="Platform navigation">
          <NavLink to="/simulator" onClick={() => setDrawerOpen(false)}>
            <Sliders size={17} aria-hidden="true" /> Providers
          </NavLink>
          <NavLink to="/architecture" onClick={() => setDrawerOpen(false)}>
            <Layers size={17} aria-hidden="true" /> Architecture
          </NavLink>
          <NavLink to="/" end onClick={() => setDrawerOpen(false)}>
            <Home size={17} aria-hidden="true" /> Home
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
                UniPay
                <span className="brand-sub">Ethiopia</span>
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
          {workspaceFooter}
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
