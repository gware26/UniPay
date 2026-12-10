import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  History,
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

const PUBLIC_PATHS = new Set(["/", "/architecture", "/login", "/register", "/auth"]);

export function Layout() {
  const { data, session, logout } = useDemo();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const outcome = data?.demoConfig.defaultOutcome ?? "success";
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
    navigate("/login");
  };

  const sandboxBar = (
    <div className="proto-bar" role="region" aria-label="Simulation notice">
      <span>
        <ShieldAlert size={13} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
        <strong>SIMULATED ENVIRONMENT.</strong> Providers &amp; balances are simulated — no real
        money transferred.
      </span>
      <Link to="/simulator" className="proto-pill">
        <Sliders size={12} aria-hidden="true" />
        <span>Mode: {outcome === "failure" ? "Decline" : "Approve"}</span>
      </Link>
    </div>
  );

  const simpleFooter = (
    <footer className="footer" style={{ padding: "18px 0 32px" }}>
      <div
        className="footer-grid"
        style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}
      >
        <span className="small muted">
          UniPay Ethiopia · Simulated providers only (Bank A, Wallet B). Not a live bank.
        </span>
        <div style={{ display: "flex", gap: 16 }}>
          <Link className="small" to="/simulator" style={{ color: "var(--color-muted-foreground)" }}>
            Sandbox
          </Link>
          <Link className="small" to="/architecture" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
            How it works
          </Link>
        </div>
      </div>
    </footer>
  );

  if (isPublic) {
    return (
      <>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {sandboxBar}
        <header className="pub-nav">
          <div className="pub-nav-inner">
            <Link to="/" className="brand">
              <UniPayMark size={32} />
              <span>UniPay</span>
            </Link>
            <nav className="nav-links pub-nav-links-desktop" aria-label="Main navigation">
              <NavLink to="/" end>
                Home
              </NavLink>
              <NavLink to="/customer">Customer</NavLink>
              <NavLink to="/merchant">Merchant</NavLink>
              <NavLink to="/architecture">About</NavLink>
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
                <>
                  <Link
                    to="/login"
                    className="btn"
                    style={{ minHeight: 38, padding: "6px 12px", fontSize: 13.5 }}
                  >
                    <LogIn size={14} aria-hidden="true" />
                    <span>Sign in</span>
                  </Link>
                  <Link
                    to="/register"
                    className="btn btn-primary"
                    style={{ minHeight: 38, padding: "6px 14px", fontSize: 13.5 }}
                  >
                    <span>Create account</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
        {simpleFooter}
      </>
    );
  }

  const navItems = (
    <>
      <div className="sidebar-group" style={{ marginTop: 8 }}>
        <div className="sidebar-label">Pay &amp; Receive</div>
        <nav className="sidebar-nav" aria-label="Primary navigation">
          <NavLink to="/customer" end onClick={() => setDrawerOpen(false)}>
            <Wallet size={17} aria-hidden="true" /> Customer Wallet
          </NavLink>
          <NavLink to="/customer/scan" onClick={() => setDrawerOpen(false)}>
            <QrCode size={17} aria-hidden="true" /> Scan &amp; Pay
          </NavLink>
          <NavLink to="/customer/history" onClick={() => setDrawerOpen(false)}>
            <History size={17} aria-hidden="true" /> History
          </NavLink>
          <NavLink to="/merchant" onClick={() => setDrawerOpen(false)}>
            <Store size={17} aria-hidden="true" /> Merchant POS
          </NavLink>
        </nav>
      </div>
      <div className="sidebar-group">
        <div className="sidebar-label">Controls</div>
        <nav className="sidebar-nav" aria-label="Secondary navigation">
          <NavLink to="/simulator" onClick={() => setDrawerOpen(false)}>
            <Sliders size={17} aria-hidden="true" /> Sandbox Controls
          </NavLink>
          <NavLink to="/architecture" onClick={() => setDrawerOpen(false)}>
            <Layers size={17} aria-hidden="true" /> Technical Info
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
      {sandboxBar}
      <div className="app-shell">
        <aside className="sidebar" aria-label="Sidebar">
          <div>
            <Link to="/" className="brand">
              <UniPayMark size={32} />
              <span>UniPay</span>
            </Link>
            {navItems}
          </div>

          <div className="sidebar-account">
            {session && activeName ? (
              <>
                <Link
                  to="/login"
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
                      {session.role} · Account
                    </div>
                  </div>
                </Link>
                <button type="button" className="btn" style={{ width: "100%" }} onClick={onLogout}>
                  <LogOut size={15} aria-hidden="true" /> Log out
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-primary" style={{ width: "100%" }}>
                <LogIn size={15} aria-hidden="true" /> Sign in
              </Link>
            )}
          </div>
        </aside>

        <div className="app-main-col">
          <div className="mobile-topbar">
            <Link to="/" className="brand">
              <UniPayMark size={28} />
              <span>UniPay</span>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {session && activeName ? (
                <button type="button" className="chip" onClick={onLogout}>
                  <LogOut size={13} aria-hidden="true" />
                  <span>Log out</span>
                </button>
              ) : (
                <Link to="/login" className="chip" style={{ textDecoration: "none" }}>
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
          {simpleFooter}
        </div>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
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
          <span>Sandbox</span>
        </NavLink>
      </nav>
    </>
  );
}
