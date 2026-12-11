import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import { ArrowRight, QrCode } from "lucide-react";
import { useDemo } from "../DemoContext";
import { extractRequestId } from "../format";
import { getCopy, t3 } from "../i18n";

export function ScanPage() {
  const { locale, data } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  const go = (text: string) => {
    const id = extractRequestId(text);
    if (!id) {
      setError(
        t3(
          locale,
          "That QR did not contain a UniPay payment request.",
          "ይህ QR ኮድ የዩኒፔይ የክፍያ ጥያቄ አልያዘም።",
          "Koodiin QR kun gaaffii kaffaltii UniPay hin qabu.",
        ),
      );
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
          setError(copy.scan.cameraUnsupported);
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
      setError(
        t3(
          locale,
          "Could not read a QR code from that image.",
          "ከዚህ ምስል QR ኮድ ማንበብ አልተቻለም።",
          "Suuraa kana irraa koodii QR dubbisuun hin danda'amne.",
        ),
      );
    }
  };

  const onManual = (e: FormEvent) => {
    e.preventDefault();
    setManualError(null);
    const id = extractRequestId(manual);
    if (!id) {
      setManualError(
        t3(
          locale,
          "Enter a valid UniPay payment link or request ID (pr_…).",
          "ትክክለኛ የክፍያ ሊንክ ወይም መለያ (pr_…) ያስገቡ።",
          "Liinkii kaffaltii sirrii ykn eenyummaa gaaffii (pr_…) galchi.",
        ),
      );
      return;
    }
    navigate(`/pay/${id}`);
  };

  return (
    <div className="page">
      <div className="kicker">{copy.nav.scan}</div>
      <h1>{copy.scan.title}</h1>
      <p className="muted">{copy.scan.subtitle}</p>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <div className="card">
          <h3>
            <QrCode
              size={18}
              aria-hidden="true"
              style={{ verticalAlign: "-3px", marginRight: 6, color: "#F59E0B" }}
            />
            {copy.scan.startCamera}
          </h3>
          <div id="qr-reader" style={{ marginTop: 12 }} />
          {error && (
            <p className="error" role="alert" style={{ marginTop: 12 }}>
              {error}
            </p>
          )}
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="qrfile">{copy.scan.uploadQr}</label>
            <input
              id="qrfile"
              type="file"
              accept="image/*"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </div>
        </div>

        <form className="card" onSubmit={onManual} noValidate>
          <h3>{copy.scan.manualLabel}</h3>
          <p className="small muted">
            {t3(
              locale,
              "Paste the payment URL from the merchant or enter a request ID such as ",
              "ከነጋዴው የተገኘውን ሊንክ ወይም የጥያቄ መለያ (ለምሳሌ pr_sample_lunch150) ያስገቡ።",
              "Liinkii daldalaa irraa argatte maxxansi ykn eenyummaa akka pr_sample_lunch150 galchi.",
            )}
            {locale === "en" && <code className="small">pr_sample_lunch150</code>}
          </p>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="scan-manual">{copy.scan.manualLabel}</label>
            <input
              id="scan-manual"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder={copy.scan.manualPlaceholder}
            />
          </div>
          {manualError && (
            <p className="error" role="alert">
              {manualError}
            </p>
          )}
          <div className="actions">
            <button className="btn btn-primary" type="submit">
              {copy.scan.resolveBtn} <ArrowRight size={15} aria-hidden="true" />
            </button>
            {data?.sampleRequestId && (
              <Link className="btn" to={`/pay/${data.sampleRequestId}`}>
                {copy.customer.openDemoRequest}
              </Link>
            )}
            <Link className="btn" to="/customer">
              {copy.pay.backDashboard}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
