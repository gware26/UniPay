import { Link, NavLink, Outlet } from "react-router-dom";
import { ShieldAlert, Sliders } from "lucide-react";
import { useDemo } from "../DemoContext";

export function Layout() {
  const { data } = useDemo();
  const outcome = data?.demoConfig.defaultOutcome ?? "success";
  const fee = data?.demoConfig.feeEtb ?? 2;

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="banner" role="region" aria-label="Demo simulation disclaimer">
        <span>
          <ShieldAlert size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
          <strong>DEMO / SIMULATED.</strong> No real money is transferred. CBE and Telebirr are
          illustrative examples, not live integrations.
        </span>
        <Link to="/simulator" className="chip" style={{ textDecoration: "none" }}>
          <Sliders size={13} aria-hidden="true" />
          <span>
            Simulator ({outcome === "failure" ? "Decline" : "Success"} · {fee.toFixed(2)} ETB)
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
          <NavLink to="/demo">Quick demo</NavLink>
          <NavLink to="/customer">Customer</NavLink>
          <NavLink to="/merchant">Merchant</NavLink>
          <NavLink to="/assisted">Assisted</NavLink>
          <NavLink to="/simulator">Simulator</NavLink>
          <NavLink to="/architecture">Architecture</NavLink>
          <NavLink to="/auth">Sign in</NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer-grid">
          <div>
            <h3>About UniPay</h3>
            <p className="small">
              UniPay Ethiopia is a hackathon prototype exploring a common payment experience across
              participating financial service providers. It is not a bank, wallet, or national switch.
            </p>
          </div>
          <div>
            <h3>Demo disclaimer</h3>
            <p className="small">
              All balances, quotes, authorizations, and settlements in this app are simulated. No
              PINs, OTPs, or real credentials are collected.
            </p>
          </div>
          <div>
            <h3>Technology</h3>
            <p className="small">
              Open Payments concepts, Interledger as a future value-transfer layer, and a local
              simulated provider adapter. See Architecture for what is implemented vs proposed.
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
