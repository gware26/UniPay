import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, ExternalLink, Globe, KeyRound, Search, Send } from "lucide-react";
import { api } from "../api";

const SESSION_STORAGE_KEY = "unipay_op_testnet_session";

type StatusData = Awaited<ReturnType<typeof api.openPaymentsStatus>>;
type DiscoveryData = Awaited<ReturnType<typeof api.openPaymentsInspect>>;
type CompletedData = Awaited<ReturnType<typeof api.openPaymentsComplete>>;

export function OpenPaymentsTestnetPanel({ onCompleted }: { onCompleted?: () => void }) {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<StatusData | null>(null);

  // Live public Wallet Address Discovery (no private keys needed)
  const [inspectInput, setInspectInput] = useState("https://ilp.interledger-test.dev/");
  const [inspectResult, setInspectResult] = useState<DiscoveryData | null>(null);
  const [inspectBusy, setInspectBusy] = useState(false);
  const [inspectErr, setInspectErr] = useState<string | null>(null);

  // Authenticated Testnet Flow
  const [senderWallet, setSenderWallet] = useState("");
  const [receiverWallet, setReceiverWallet] = useState("");
  const [amount, setAmount] = useState("5");
  const [description, setDescription] = useState("JU Campus Cafeteria Testnet Payment");
  const [txBusy, setTxBusy] = useState(false);
  const [txErr, setTxErr] = useState<string | null>(null);
  const [completed, setCompleted] = useState<CompletedData | null>(null);

  useEffect(() => {
    void api.openPaymentsStatus().then((s) => {
      setStatus(s);
      if (s.defaultSenderWallet) setSenderWallet(s.defaultSenderWallet);
      if (s.defaultReceiverWallet) setReceiverWallet(s.defaultReceiverWallet);
    });
  }, []);

  // Automatically resume GNAP interactive continuation when returning from wallet.interledger-test.dev
  useEffect(() => {
    const interactRef = params.get("interact_ref");
    const opReturn = params.get("op_return");
    if (!interactRef || !opReturn) return;
    const savedToken = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!savedToken) {
      setTxErr("Missing pending Open Payments session token. Please start a new testnet request.");
      return;
    }

    setTxBusy(true);
    setTxErr(null);
    void api
      .openPaymentsComplete({ sessionToken: savedToken, interactRef })
      .then((res) => {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        setCompleted(res);
        setParams({}, { replace: true });
        onCompleted?.();
      })
      .catch((err: unknown) => {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        setTxErr(err instanceof Error ? err.message : "Could not finalize Open Payments grant");
      })
      .finally(() => setTxBusy(false));
  }, [params]);

  const onInspect = async (e: FormEvent) => {
    e.preventDefault();
    setInspectErr(null);
    setInspectResult(null);
    setInspectBusy(true);
    try {
      const res = await api.openPaymentsInspect(inspectInput);
      setInspectResult(res);
    } catch (err) {
      setInspectErr(err instanceof Error ? err.message : "Discovery failed");
    } finally {
      setInspectBusy(false);
    }
  };

  const onStartPayment = async (e: FormEvent) => {
    e.preventDefault();
    setTxErr(null);
    setCompleted(null);
    const num = Number(amount);
    if (!(num > 0)) {
      setTxErr("Enter an amount greater than zero.");
      return;
    }
    setTxBusy(true);
    try {
      const returnUrl = `${window.location.origin}/simulator?op_return=1`;
      const started = await api.openPaymentsStart({
        senderWalletAddress: senderWallet,
        receiverWalletAddress: receiverWallet,
        amount: num,
        description,
        returnUrl,
      });
      sessionStorage.setItem(SESSION_STORAGE_KEY, started.sessionToken);
      window.location.assign(started.redirectUrl);
    } catch (err) {
      setTxErr(err instanceof Error ? err.message : "Failed to initiate testnet flow");
      setTxBusy(false);
    }
  };

  return (
    <section className="card" style={{ marginTop: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Globe size={18} color="#2563EB" aria-hidden="true" />
          <h3 style={{ margin: 0 }}>Interledger Open Payments Testnet Bridge</h3>
        </div>
        {status?.configured ? (
          <span className="badge ok">
            <CheckCircle2 size={12} aria-hidden="true" /> Live SDK Configured
          </span>
        ) : (
          <span className="badge warn">Discovery Ready · Keys Optional</span>
        )}
      </div>

      <p className="small muted" style={{ marginTop: 8 }}>
        Powered by the official <code>@interledger/open-payments</code> SDK following{" "}
        <a
          href="https://openpayments.dev/overview/getting-started/"
          target="_blank"
          rel="noreferrer"
          style={{ color: "var(--color-primary)", fontWeight: 600 }}
        >
          openpayments.dev
        </a>
        . Query any public Wallet Address Server immediately, or connect test wallet keys from{" "}
        <code>wallet.interledger-test.dev</code> for live GNAP transfers.
      </p>

      <div className="grid grid-2" style={{ marginTop: 14 }}>
        {/* Left: Live Public Wallet Address Discovery (Always available, no secrets needed) */}
        <form className="card-subtle" onSubmit={onInspect} noValidate>
          <strong style={{ fontSize: 14.5 }}>1. Live Wallet Address Discovery (Public)</strong>
          <p className="small muted" style={{ margin: "4px 0 10px" }}>
            Fetches live asset scale, <code>authServer</code>, <code>resourceServer</code>, and JWKS
            key count from any real Open Payments endpoint (e.g.{" "}
            <code className="small">https://ilp.interledger-test.dev/your-handle</code>).
          </p>
          <div className="field">
            <label htmlFor="op-inspect-url">Wallet Address URL or $Pointer</label>
            <input
              id="op-inspect-url"
              value={inspectInput}
              onChange={(e) => setInspectInput(e.target.value)}
              placeholder="https://ilp.interledger-test.dev/alice"
              required
            />
          </div>
          {inspectErr && (
            <p className="error" role="alert">
              {inspectErr}
            </p>
          )}
          <button className="btn btn-navy" type="submit" disabled={inspectBusy}>
            <Search size={15} aria-hidden="true" />{" "}
            {inspectBusy ? "Querying Wallet Server…" : "Query Live Wallet Metadata"}
          </button>

          {inspectResult && (
            <pre
              className="mono"
              style={{
                margin: "12px 0 0",
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "var(--color-navy)",
                color: "#E2E8F0",
                fontSize: 12,
                overflowX: "auto",
              }}
            >
              {JSON.stringify(inspectResult, null, 2)}
            </pre>
          )}
        </form>

        {/* Right: Authenticated Interactive GNAP Flow */}
        <div className="card-subtle">
          <strong style={{ fontSize: 14.5 }}>
            2. Real Testnet Checkout (<code>wallet.interledger-test.dev</code>)
          </strong>

          {completed && (
            <div
              className="alert-box"
              style={{
                marginTop: 10,
                background: "var(--color-ok-bg)",
                border: "1px solid var(--color-ok-border)",
                color: "var(--color-ok-text)",
              }}
            >
              <CheckCircle2 size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ minWidth: 0 }}>
                <strong>Live Interledger Testnet Outgoing Payment Completed!</strong>
                <div className="mono small" style={{ marginTop: 4 }}>
                  {completed.outgoingPayment.id}
                </div>
                <div className="small" style={{ marginTop: 4 }}>
                  Sent: {completed.outgoingPayment.sentAmount.value}{" "}
                  {completed.outgoingPayment.sentAmount.assetCode} (scale{" "}
                  {completed.outgoingPayment.sentAmount.assetScale})
                </div>
              </div>
            </div>
          )}

          {!status?.configured ? (
            <div style={{ marginTop: 8 }}>
              <p className="small muted">
                To execute real play-money transfers with interactive GNAP wallet consent, create free
                test accounts on{" "}
                <a
                  href="https://wallet.interledger-test.dev"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--color-primary)", fontWeight: 600 }}
                >
                  wallet.interledger-test.dev <ExternalLink size={12} aria-hidden="true" />
                </a>{" "}
                and configure these environment variables on your server or Vercel project:
              </p>
              <pre
                className="mono"
                style={{
                  margin: "8px 0",
                  padding: "10px 12px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--color-navy)",
                  color: "#E2E8F0",
                  fontSize: 12,
                  overflowX: "auto",
                }}
              >
                {`OP_WALLET_ADDRESS=https://ilp.interledger-test.dev/...\nOP_KEY_ID=<key-uuid>\nOP_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----..."`}
              </pre>
              <span className="small muted" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <KeyRound size={13} aria-hidden="true" />
                Private keys stay strictly on the backend and are never exposed to the browser.
              </span>
            </div>
          ) : (
            <form onSubmit={onStartPayment} style={{ marginTop: 10 }} noValidate>
              <p className="small muted">
                Authenticated as <span className="mono">{status.clientWalletAddress}</span>. Submitting
                redirects you to Interledger Test Wallet for real GNAP consent.
              </p>
              <div className="field">
                <label htmlFor="op-sender">Sender Test Wallet URL</label>
                <input
                  id="op-sender"
                  value={senderWallet}
                  onChange={(e) => setSenderWallet(e.target.value)}
                  placeholder="https://ilp.interledger-test.dev/student"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="op-receiver">Receiver Test Wallet URL</label>
                <input
                  id="op-receiver"
                  value={receiverWallet}
                  onChange={(e) => setReceiverWallet(e.target.value)}
                  placeholder="https://ilp.interledger-test.dev/cafeteria"
                  required
                />
              </div>
              <div className="grid grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="op-amt">Amount (Wallet Asset)</label>
                  <input
                    id="op-amt"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="op-desc">Description</label>
                  <input
                    id="op-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                </div>
              </div>
              {txErr && (
                <p className="error" role="alert">
                  {txErr}
                </p>
              )}
              <button className="btn btn-primary" type="submit" disabled={txBusy}>
                <Send size={15} aria-hidden="true" />{" "}
                {txBusy ? "Contacting Testnet AS & RS…" : "Authorize on Interledger Test Wallet"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
