import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Globe,
  HandHelping,
  History,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  QrCode,
  Settings,
  ShieldAlert,
  Sliders,
  Store,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useDemo } from "../DemoContext";
import { getCopy, localeLabels, localeShortLabels, type Locale } from "../i18n";
import { UniPayMark } from "./BrandMotif";

const PUBLIC_PATHS = new Set(["/", "/architecture", "/login", "/register", "/auth"]);

export function Layout() {
  const { data, session, logout, locale, setLocale } = useDemo();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const copy = getCopy(locale);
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

  const languageToggle = (
    <div
      role="group"
      aria-label="Language switcher"
      data-testid="locale-toggle"
      style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
    >
      <Globe size={12} color="#F59E0B" aria-hidden="true" style={{ marginRight: 2 }} />
      {(["en", "am", "om"] as const).map((loc: Locale) => (
        <button
          key={loc}
          type="button"
          className="proto-pill"
          onClick={() => setLocale(loc)}
          aria-pressed={locale === loc}
          aria-label={`Switch language to ${localeLabels[loc]}`}
          data-testid={`locale-${loc}`}
          style={{
            padding: "3px 8px",
            background: locale === loc ? "var(--color-primary)" : undefined,
            color: locale === loc ? "var(--color-on-primary)" : undefined,
            borderColor: locale === loc ? "var(--color-primary)" : undefined,
          }}
        >
          <span>{localeShortLabels[loc]}</span>
        </button>
      ))}
    </div>
  );

  const sandboxBar = (
    <div className="proto-bar" role="region" aria-label="Simulation notice">
      <span>
        <ShieldAlert size={13} color="#F59E0B" aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
        <strong>{copy.banner.badge}.</strong> {copy.banner.notice}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {languageToggle}
        <Link to="/simulator" className="proto-pill">
          <Sliders size={12} aria-hidden="true" />
          <span>
            {outcome === "failure"
              ? locale === "am"
                ? "ሁነታ፡ ውድቅ"
                : locale === "om"
                  ? "Haala: Diddaa"
                  : "Mode: Decline"
              : locale === "am"
                ? "ሁነታ፡ ይሳካ"
                : locale === "om"
                  ? "Haala: Milkaa'ina"
                  : "Mode: Approve"}
          </span>
        </Link>
      </div>
    </div>
  );

  const simpleFooter = (
    <footer className="footer" style={{ padding: "18px 0 32px" }}>
      <div
        className="footer-grid"
        style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}
      >
        <span className="small muted">{copy.banner.notice}</span>
        <div style={{ display: "flex", gap: 16 }}>
          <Link className="small" to="/simulator" style={{ color: "var(--color-muted-foreground)" }}>
            {copy.nav.simulator}
          </Link>
          <Link className="small" to="/assisted" style={{ color: "var(--color-muted-foreground)" }}>
            {copy.nav.assisted}
          </Link>
          <Link className="small" to="/architecture" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
            {copy.nav.architecture}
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
              <span>{copy.brand.name}</span>
            </Link>
            <nav className="nav-links pub-nav-links-desktop" aria-label="Main navigation">
              <NavLink to="/" end>
                {copy.nav.home}
              </NavLink>
              <NavLink to="/customer">{copy.nav.demoRoleCustomer}</NavLink>
              <NavLink to="/merchant">{copy.nav.demoRoleMerchant}</NavLink>
              <NavLink to="/architecture">{copy.nav.architecture}</NavLink>
            </nav>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {session && activeName ? (
                <>
                  <Link
                    to={session.role === "merchant" ? `/merchant?merchant=${session.id}` : "/customer"}
                    className="btn"
                    style={{ minHeight: 38, padding: "6px 12px", fontSize: 13.5 }}
                  >
                    <User size={14} color="#F59E0B" aria-hidden="true" />
                    <span>{activeName}</span>
                  </Link>
                  <button
                    type="button"
                    className="chip"
                    onClick={onLogout}
                    aria-label={copy.nav.signOut}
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
                    <span>{copy.nav.signIn}</span>
                  </Link>
                  <Link
                    to="/register"
                    className="btn btn-primary"
                    style={{ minHeight: 38, padding: "6px 14px", fontSize: 13.5 }}
                  >
                    <span>{copy.nav.createAccount}</span>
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
      <div className="sidebar-group">
        <div className="sidebar-label">{copy.nav.workspaceSection}</div>
        <nav className="sidebar-nav" aria-label="Primary workspace navigation">
          {session?.role !== "merchant" && (
            <>
              <NavLink to="/customer" end onClick={() => setDrawerOpen(false)}>
                <Wallet size={17} aria-hidden="true" /> {copy.nav.dashboard}
              </NavLink>
              <NavLink to="/customer/scan" onClick={() => setDrawerOpen(false)}>
                <QrCode size={17} aria-hidden="true" /> {copy.nav.scan}
              </NavLink>
              <NavLink to="/customer/history" onClick={() => setDrawerOpen(false)}>
                <History size={17} aria-hidden="true" /> {copy.nav.history}
              </NavLink>
            </>
          )}
          {session?.role !== "customer" && (
            <NavLink to="/merchant" onClick={() => setDrawerOpen(false)}>
              <Store size={17} aria-hidden="true" /> {copy.nav.merchantPos}
            </NavLink>
          )}
          {session && (
            <NavLink to="/profile" onClick={() => setDrawerOpen(false)}>
              <Settings size={17} aria-hidden="true" /> {copy.nav.profile}
            </NavLink>
          )}
        </nav>
      </div>
      <div className="sidebar-group">
        <div className="sidebar-label">{copy.nav.accountSection}</div>
        <nav className="sidebar-nav" aria-label="Secondary navigation">
          <NavLink to="/simulator" onClick={() => setDrawerOpen(false)}>
            <Sliders size={17} aria-hidden="true" /> {copy.nav.simulator}
          </NavLink>
          <NavLink to="/assisted" onClick={() => setDrawerOpen(false)}>
            <HandHelping size={17} aria-hidden="true" /> {copy.nav.assisted}
          </NavLink>
          <NavLink to="/architecture" onClick={() => setDrawerOpen(false)}>
            <Layers size={17} aria-hidden="true" /> {copy.nav.architecture}
          </NavLink>
          <NavLink to="/" end onClick={() => setDrawerOpen(false)}>
            <Home size={17} aria-hidden="true" /> {copy.nav.home}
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
              <span>{copy.brand.name}</span>
            </Link>
            {navItems}
          </div>

          <div className="sidebar-account">
            {session && activeName ? (
              <>
                <Link
                  to="/profile"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    textDecoration: "none",
                    padding: "8px 10px",
                    borderRadius: 10,
                    background: "var(--color-surface-muted)",
                    border: "1px solid var(--color-border)",
                  }}
                >
                  <User size={16} color="#F59E0B" aria-hidden="true" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--color-foreground)" }}>
                      {activeName}
                    </div>
                    <div className="small muted">
                      {session.role === "merchant"
                        ? copy.nav.demoRoleMerchant
                        : copy.nav.demoRoleCustomer}{" "}
                      · {copy.nav.profile}
                    </div>
                  </div>
                </Link>
                <button type="button" className="btn" style={{ width: "100%" }} onClick={onLogout}>
                  <LogOut size={15} aria-hidden="true" /> {copy.nav.signOut}
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-primary" style={{ width: "100%" }}>
                <LogIn size={15} aria-hidden="true" /> {copy.nav.signIn}
              </Link>
            )}
          </div>
        </aside>

        <div className="app-main-col">
          <div className="mobile-topbar">
            <Link to="/" className="brand">
              <UniPayMark size={28} />
              <span>{copy.brand.name}</span>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {session && activeName ? (
                <button type="button" className="chip" onClick={onLogout}>
                  <LogOut size={13} aria-hidden="true" />
                  <span>{copy.nav.signOut}</span>
                </button>
              ) : (
                <Link to="/login" className="chip" style={{ textDecoration: "none" }}>
                  <LogIn size={13} aria-hidden="true" />
                  <span>{copy.nav.signIn}</span>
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
          <span>{copy.nav.home}</span>
        </NavLink>
        <NavLink to={session?.role === "merchant" ? "/merchant" : "/customer"} end>
          {session?.role === "merchant" ? (
            <Store size={18} aria-hidden="true" />
          ) : (
            <Wallet size={18} aria-hidden="true" />
          )}
          <span>{session?.role === "merchant" ? copy.nav.demoRoleMerchant : copy.nav.dashboard}</span>
        </NavLink>
        <NavLink to="/customer/scan">
          <QrCode size={18} aria-hidden="true" />
          <span>{copy.nav.scan.split(" ")[0]}</span>
        </NavLink>
        <NavLink to="/profile">
          <Settings size={18} aria-hidden="true" />
          <span>{locale === "am" ? "መገለጫ" : "Profile"}</span>
        </NavLink>
        <NavLink to="/simulator">
          <Sliders size={18} aria-hidden="true" />
          <span>{locale === "am" ? "ማስመሰያ" : "Sandbox"}</span>
        </NavLink>
      </nav>
    </>
  );
}
