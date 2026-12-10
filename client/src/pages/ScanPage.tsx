import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import { ArrowRight, QrCode } from "lucide-react";
import { extractRequestId } from "../format";

export function ScanPage() {
  const navigate = useNavigate();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  const go = (text: string) => {
    const id = extractRequestId(text);
    if (!id) {
      setError("That QR did not contain a UniPay payment request.");
      return;
    }
    navigate(`/pay/${id}`);
  };

  useEffect(() => {
    let cancelled = false;
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 8, qrbox: { width: 240, height: 240 } },
        (text) => {
          if (cancelled) return;
          void scanner.stop().catch(() => undefined).finally(() => go(text));
        },
        () => undefined,
      )
      .catch(() => {
        if (!cancelled) {
          setError("Camera not available. Upload a QR image or enter the payment link below.");
        }
      });

    return () => {
      cancelled = true;
      if (scanner.isScanning) {
        void scanner.stop().catch(() => undefined);
      }
    };
  }, []);

  const onFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const scanner = scannerRef.current ?? new Html5Qrcode("qr-reader");
      const text = await scanner.scanFile(file, true);
      go(text);
    } catch {
      setError("Could not read a QR code from that image.");
    }
  };

  const onManual = (e: FormEvent) => {
    e.preventDefault();
    setManualError(null);
    const id = extractRequestId(manual);
    if (!id) {
      setManualError("Enter a valid UniPay payment link or request id (pr_…).");
      return;
    }
    navigate(`/pay/${id}`);
  };

  return (
    <div className="page">
      <div className="kicker">QR &amp; Payment Link Scanner</div>
      <h1>Scan Payment QR</h1>
      <p className="muted">
        QR codes identify a UniPay payment request — they are not a payment network and contain no
        credentials or banking secrets.
      </p>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <div className="card">
          <h3>
            <QrCode size={18} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6, color: "#2563EB" }} />
            Camera or QR Image
          </h3>
          <div id="qr-reader" style={{ marginTop: 12 }} />
          {error && (
            <p className="error" role="alert" style={{ marginTop: 12 }}>
              {error}
            </p>
          )}
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="qrfile">Upload QR image</label>
            <input
              id="qrfile"
              type="file"
              accept="image/*"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </div>
        </div>

        <form className="card" onSubmit={onManual} noValidate>
          <h3>Enter payment link or reference</h3>
          <p className="small muted">
            Paste the payment URL copied from the merchant workspace or enter a request ID such as{" "}
            <code className="small">pr_sample_lunch150</code>.
          </p>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="scan-manual">Payment link or request ID</label>
            <input
              id="scan-manual"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="https://unipay-ethiopia.vercel.app/pay/pr_… or pr_…"
            />
          </div>
          {manualError && (
            <p className="error" role="alert">
              {manualError}
            </p>
          )}
          <div className="actions">
            <button className="btn btn-primary" type="submit">
              Resolve payment request <ArrowRight size={15} aria-hidden="true" />
            </button>
            <Link className="btn" to="/customer">
              Back to customer
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
