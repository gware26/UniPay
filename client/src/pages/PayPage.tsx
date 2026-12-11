import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Check, CheckCircle2, Lock, ShieldAlert, Volume2 } from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { etb, when } from "../format";
import { getCopy, localizeError } from "../i18n";
import { PageSkeleton } from "../components/Skeleton";
import { ProtocolInspector } from "../components/ProtocolInspector";
import { StatusBadge } from "../components/StatusBadge";
import { UniPayVoiceAssistant } from "../components/UniPayVoiceAssistant";
import type { PaymentRequest, Provider } from "../types";

type Step = "source" | "review" | "processing" | "result";

interface CompatInfo {
  compatible: boolean;
  code: "SAME_PROVIDER" | "INTEROPERABLE_SANDBOX" | "UNSUPPORTED_ROUTE";
  reason: string;
  supportedSourceIds: string[];
  supportedSourceNames: string[];
}

export function PayPage() {
  const { id = "" } = useParams();
  const { data, session, loginDemo, refresh, locale } = useDemo();
  const copy = getCopy(locale);
  const navigate = useNavigate();
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [compatMap, setCompatMap] = useState<Record<string, CompatInfo>>({});
  const [sourceId, setSourceId] = useState("");
  const [step, setStep] = useState<Step>("source");
  const [voiceOpen, setVoiceOpen] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [duplicateTestMsg, setDuplicateTestMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const approveBtnRef = useRef<HTMLButtonElement | null>(null);

  const stepList: { key: Step; label: string }[] = [
    { key: "source", label: copy.pay.stepProvider },
    { key: "review", label: copy.pay.stepQuote },
    { key: "processing", label: copy.pay.stepProcessing },
    { key: "result", label: copy.pay.stepResult },
  ];

  const currentStepIndex = stepList.findIndex((s) => s.key === step);
  const isCustomer = session?.role === "customer";

  useEffect(() => {
    void api.providers().then((list) => {
      setProviders(list);
      const preferred = data?.customer.defaultProviderId ?? list[0]?.id;
      if (preferred) setSourceId(preferred);
    });
  }, [data?.customer.defaultProviderId]);

  useEffect(() => {
    if (!id || !data || !isCustomer) return;
    setError(null);
    setDuplicateTestMsg(null);
    void (async () => {
      try {
        const resolved = await api.resolve(id, data.customer.id);
        setRequest(resolved);
        if (resolved.sourceProviderId) setSourceId(resolved.sourceProviderId);
        if (
          resolved.status === "SUCCEEDED" ||
          resolved.status === "FAILED" ||
          resolved.status === "CANCELLED" ||
          resolved.status === "EXPIRED"
        ) {
          setStep("result");
        } else if (resolved.status === "PROCESSING") {
          setStep("processing");
        } else if (resolved.status === "AWAITING_AUTHORIZATION" && resolved.quote) {
          setStep("review");
        } else {
          setStep("source");
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : copy.pay.notFoundTitle;
        setError(localizeError(msg, locale));
      }
    })();
  }, [id, data?.customer.id, isCustomer, locale]);

  // Query backend route compatibility matrix whenever providers + destination provider load
  useEffect(() => {
    const destId = request?.destinationProvider.id;
    if (!destId || providers.length === 0) return;
    let cancelled = false;
    void Promise.all(
      providers.map(async (p) => {
        const res = await api.providerCompatibility(p.id, destId);
        return [p.id, res] as const;
      }),
    )
      .then((entries) => {
        if (cancelled) return;
        const map: Record<string, CompatInfo> = {};
        for (const [pid, info] of entries) {
          map[pid] = info;
        }
        setCompatMap(map);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [request?.destinationProvider.id, providers]);

  useEffect(() => {
    if (step !== "processing" || !request || busy) return;
    const timer = setInterval(() => {
      void api
        .status(request.id)
        .then((latest) => {
          if (
            latest.status === "SUCCEEDED" ||
            latest.status === "FAILED" ||
            latest.status === "CANCELLED" ||
            latest.status === "EXPIRED"
          ) {
            setRequest(latest);
            setStep("result");
            void refresh();
          }
        })
        .catch(() => undefined);
    }, 600);
    return () => clearInterval(timer);
  }, [step, request?.id, busy]);

  const compatibleProviderIds = useMemo(
    () =>
      providers
        .filter((p) => compatMap[p.id]?.compatible !== false)
        .map((p) => p.id),
    [providers, compatMap],
  );

  const selectedCompat = sourceId ? compatMap[sourceId] : undefined;
  const isSelectedUnsupported = selectedCompat?.compatible === false;

  const quote = async (overrideProviderId?: string) => {
    if (!request || !data) return;
    const targetSource = overrideProviderId ?? sourceId;
    if (compatMap[targetSource]?.compatible === false) {
      setError(localizeError(compatMap[targetSource].reason, locale));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const quoted = await api.quote(request.id, data.customer.id, targetSource);
      setRequest(quoted);
      setStep("review");
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
    } finally {
      setBusy(false);
    }
  };

  const authorize = async (approved: boolean) => {
    if (!request || !data) return;
    setBusy(true);
    setError(null);
    try {
      if (!approved) {
        const cancelled = await api.authorize(request.id, {
          customerId: data.customer.id,
          approved: false,
        });
        setRequest(cancelled);
        setStep("result");
        await refresh();
        return;
      }

      const authorized = await api.authorize(request.id, {
        customerId: data.customer.id,
        approved: true,
        demoOutcome: data.demoConfig.defaultOutcome,
        autoProcess: false,
      });
      setRequest(authorized);
      setStep("processing");

      const result = await api.process(authorized.id);
      setRequest(result);
      setStep("result");
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.generic;
      setError(localizeError(msg, locale));
      setStep(request.quote ? "review" : "source");
    } finally {
      setBusy(false);
    }
  };

  const testDuplicate = async () => {
    if (!request || !data) return;
    setDuplicateTestMsg(null);
    try {
      await api.authorize(request.id, {
        customerId: data.customer.id,
        approved: true,
        demoOutcome: "success",
      });
      setDuplicateTestMsg("Unexpected: duplicate request was not blocked.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.pay.duplicateNotice;
      setDuplicateTestMsg(`${copy.pay.duplicateNotice} (${localizeError(msg, locale)})`);
    }
  };

  if (!isCustomer) {
    return (
      <div className="page card" style={{ maxWidth: 500 }}>
        <div className="kicker">{copy.nav.demoRoleCustomer}</div>
        <h1>
          {session?.role === "merchant"
            ? locale === "am"
              ? "ለመክፈል ወደ ደንበኛ መለያ ይቀይሩ"
              : locale === "om"
                ? "Kaffaluuf gara herrega Maamilaatti jijjiiri"
                : "Switch to Customer to Pay"
            : copy.auth.signInBtn}
        </h1>
        <p className="muted">
          {locale === "am"
            ? "ክፍያዎችን ለማጽደቅ የደንበኛ መለያ ያስፈልጋል። ይግቡ ወይም በደንበኛ ማሳያ ይቀጥሉ።"
            : locale === "om"
              ? "Kaffaltii mirkaneessuuf herregni Maamilaa barbaachisaadha. Seeni ykn agarsiisa maamilaan itti fufi."
              : "Authorizing payments requires a customer account. Sign in or continue with the customer demo account."}
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void loginDemo("customer").finally(() => setBusy(false));
            }}
          >
            {copy.auth.continueCustomer}
          </button>
          <Link className="btn" to={`/login?next=${encodeURIComponent(`/pay/${id}`)}`}>
            {copy.auth.signInBtn}
          </Link>
        </div>
      </div>
    );
  }

  if (error && !request) {
    return (
      <div className="page card" style={{ maxWidth: 540 }}>
        <h1>{copy.pay.notFoundTitle}</h1>
        <p className="error" role="alert">
          {error}
        </p>
        <p className="muted small">{copy.pay.notFoundBody}</p>
        <div className="actions">
          <Link className="btn" to="/customer">
            {copy.pay.backDashboard}
          </Link>
        </div>
      </div>
    );
  }
  if (!request) return <PageSkeleton rows={1} />;

  return (
    <div className="page" style={{ maxWidth: 660 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <nav className="stepper" aria-label="Payment progress" style={{ margin: 0 }}>
          {stepList.map((item, idx) => {
            const stateClass =
              idx < currentStepIndex ? "done" : idx === currentStepIndex ? "active" : "";
            return (
              <span
                key={item.key}
                className={`stepper-item ${stateClass}`}
                aria-current={idx === currentStepIndex ? "step" : undefined}
              >
                {idx < currentStepIndex && <Check size={12} aria-hidden="true" />}
                <span>{item.label}</span>
              </span>
            );
          })}
        </nav>

        <button
          type="button"
          className="chip"
          onClick={() => setVoiceOpen((v) => !v)}
          aria-expanded={voiceOpen}
          data-testid="toggle-voice-assistant"
          style={
            voiceOpen
              ? {
                  background: "var(--color-primary-soft)",
                  color: "var(--color-primary)",
                  borderColor: "var(--color-primary-ring)",
                }
              : undefined
          }
        >
          <Volume2 size={14} aria-hidden="true" />
          <span>{copy.voice.badge}</span>
        </button>
      </div>

      {voiceOpen && (
        <UniPayVoiceAssistant
          request={request}
          checkoutStep={step}
          selectedProviderId={sourceId}
          compatibleProviderIds={compatibleProviderIds}
          onSelectProvider={(pid) => {
            setSourceId(pid);
            setError(null);
            if (step !== "source") setStep("source");
          }}
          onRequestQuote={() => void quote()}
          onFocusConfirm={() => approveBtnRef.current?.focus()}
          onPromptCancel={() => void authorize(false)}
        />
      )}

      {step === "source" && (
        <div className="card">
          <div className="hero-preview-dark" style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  fontSize: 12,
                  color: "var(--color-primary)",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                }}
              >
                {copy.pay.requestTag}
              </span>
              <StatusBadge status={request.status} />
            </div>
            <div style={{ fontSize: 17, fontWeight: 700, marginTop: 6 }}>{request.merchant.name}</div>
            <div
              className="num"
              style={{ fontFamily: "var(--font-display)", fontSize: 36, fontWeight: 800, marginTop: 4 }}
            >
              {etb(request.amountEtb, locale)}
            </div>
            <div className="small muted" style={{ marginTop: 4 }}>
              {request.description} · {request.merchantReference} · {copy.pay.receivingVia}:{" "}
              <strong style={{ color: "var(--color-foreground)" }}>
                {request.destinationProvider.shortName}
              </strong>
            </div>
          </div>

          <h3 style={{ marginBottom: 10 }}>{copy.pay.chooseProvider}</h3>
          <div className="grid" style={{ gap: 10 }} role="radiogroup" aria-label={copy.pay.stepProvider}>
            {providers.map((p) => {
              const selected = sourceId === p.id;
              const compat = compatMap[p.id];
              const unsupported = compat?.compatible === false;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  key={p.id}
                  className={`provider ${selected ? "selected" : ""}`}
                  style={
                    unsupported
                      ? { opacity: selected ? 0.92 : 0.72, borderStyle: "dashed" }
                      : undefined
                  }
                  onClick={() => {
                    setSourceId(p.id);
                    setError(null);
                  }}
                >
                  <div>
                    <strong>{p.shortName}</strong>
                    <div className="small muted">
                      {locale === "am"
                        ? "የማስመሰያ አቅራቢ"
                        : locale === "om"
                          ? "Dhiyeessaa fakkeessaa"
                          : `Simulated ${p.kind.replace("_", " ")}`}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {unsupported ? (
                      <span className="badge bad">{copy.pay.routeUnsupported}</span>
                    ) : compat?.code === "SAME_PROVIDER" ? (
                      <span className="badge ok">{copy.pay.routeSameProvider}</span>
                    ) : (
                      <span className="badge ok">{copy.pay.routeCompatible}</span>
                    )}
                    {selected && !unsupported && (
                      <CheckCircle2 size={20} color="#F59E0B" aria-hidden="true" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {isSelectedUnsupported && selectedCompat && (
            <div className="notice bad" role="alert" style={{ marginTop: 12, display: "block" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{localizeError(selectedCompat.reason, locale)}</span>
              </div>
              {selectedCompat.supportedSourceIds.length > 0 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                  {selectedCompat.supportedSourceIds.map((altId) => {
                    const alt = providers.find((p) => p.id === altId);
                    if (!alt) return null;
                    return (
                      <button
                        key={alt.id}
                        type="button"
                        className="chip"
                        onClick={() => {
                          setSourceId(alt.id);
                          setError(null);
                        }}
                      >
                        {alt.shortName}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="error" role="alert" style={{ marginTop: 10 }}>
              {error}
            </p>
          )}

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!sourceId || isSelectedUnsupported || busy}
              onClick={() => void quote()}
              style={{ flex: 1, minHeight: 48 }}
            >
              {busy ? copy.pay.quoting : copy.pay.getQuoteBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              style={{ minHeight: 48 }}
              onClick={() => void authorize(false)}
            >
              {copy.pay.cancelBtn}
            </button>
          </div>
        </div>
      )}

      {step === "review" && request.quote && (
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h2 style={{ margin: 0 }}>{copy.pay.stepAuthorize}</h2>
            <StatusBadge status={request.status} />
          </div>

          <hr className="receipt-divider" />

          <div className="row">
            <span>{copy.pay.quoteMerchant}</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>{copy.pay.quoteSource}</span>
            <span>{request.sourceProvider?.name ?? sourceId}</span>
          </div>
          <div className="row">
            <span>{copy.pay.receivingVia}</span>
            <span>{request.destinationProvider.shortName}</span>
          </div>
          <div className="row">
            <span>{copy.pay.quoteDestination}</span>
            <span className="mono small">{request.merchant.paymentPointer}</span>
          </div>
          <div className="row">
            <span>{copy.pay.quoteRequested}</span>
            <span className="num">{etb(request.amountEtb, locale)}</span>
          </div>
          <div className="row">
            <span>{copy.pay.quoteFee}</span>
            <span className="num">{etb(Number(request.quote.feeAmount.value) / 100, locale)}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <strong>{copy.pay.quoteTotal}</strong>
            <strong className="num" style={{ fontSize: 22, color: "var(--color-primary)" }}>
              {etb(Number(request.quote.debitAmount.value) / 100, locale)}
            </strong>
          </div>

          <div className="notice" style={{ marginTop: 12 }}>
            <Lock size={15} color="#10B981" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span className="small muted">{copy.pay.authSafetyNotice}</span>
          </div>

          {error && (
            <p className="error" role="alert" style={{ marginTop: 10 }}>
              {error}
            </p>
          )}

          <div className="actions">
            <button
              ref={approveBtnRef}
              type="button"
              className="btn btn-primary"
              style={{ flex: 1, minHeight: 50 }}
              disabled={busy}
              onClick={() => void authorize(true)}
            >
              {busy ? copy.pay.authorizing : copy.pay.approvePayBtn}
            </button>
            <button
              type="button"
              className="btn"
              style={{ minHeight: 50 }}
              disabled={busy}
              onClick={() => setStep("source")}
            >
              {copy.receipt.back}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              style={{ minHeight: 50 }}
              disabled={busy}
              onClick={() => void authorize(false)}
            >
              {copy.pay.cancelBtn}
            </button>
          </div>
        </div>
      )}

      {step === "processing" && (
        <div className="card center" role="status" aria-live="polite" style={{ padding: "40px 24px" }}>
          <div className="spinner" aria-hidden="true" />
          <h3>{copy.pay.processingTitle}</h3>
          <p className="muted small" style={{ margin: 0 }}>
            {copy.pay.processingSub}
          </p>
        </div>
      )}

      {step === "result" && (
        <div className="card" role="status" aria-live="polite">
          <div className="center" style={{ padding: "8px 0 18px" }}>
            <StatusBadge status={request.status} />
            <h2 style={{ marginTop: 10, marginBottom: 4 }}>
              {request.status === "SUCCEEDED" && copy.pay.succeededTitle}
              {request.status === "FAILED" && copy.pay.failedTitle}
              {request.status === "CANCELLED" && copy.pay.cancelledTitle}
              {request.status === "EXPIRED" && copy.pay.expiredTitle}
            </h2>
            {request.failReason && (
              <div className="notice bad" role="alert" style={{ marginTop: 12, textAlign: "left" }}>
                <ShieldAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{localizeError(request.failReason, locale)}</span>
              </div>
            )}
          </div>

          <div className="row">
            <span>{copy.pay.quoteMerchant}</span>
            <strong>{request.merchant.name}</strong>
          </div>
          <div className="row">
            <span>{copy.pay.quoteRequested}</span>
            <strong className="num">{etb(request.amountEtb, locale)}</strong>
          </div>
          <div className="row">
            <span>{copy.pay.quoteSource}</span>
            <span>{request.sourceProvider?.shortName ?? "—"}</span>
          </div>
          <div className="row">
            <span>{copy.pay.receivingVia}</span>
            <span>{request.destinationProvider.shortName}</span>
          </div>
          <div className="row">
            <span>{copy.pay.txRef}</span>
            <span className="mono small">{request.settlementReference ?? request.id}</span>
          </div>
          <div className="row" style={{ borderBottom: 0 }}>
            <span>{copy.pay.timestamp}</span>
            <span className="small muted">{when(request.processedAt ?? request.updatedAt, locale)}</span>
          </div>

          {duplicateTestMsg && (
            <div className="notice ok" role="status" style={{ marginTop: 12 }}>
              <CheckCircle2 size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{duplicateTestMsg}</span>
            </div>
          )}

          <div className="actions">
            <Link className="btn btn-primary" style={{ minHeight: 48 }} to={`/receipt/${request.id}`}>
              {copy.pay.viewReceiptBtn}
            </Link>
            <Link className="btn" style={{ minHeight: 48 }} to="/customer">
              {copy.pay.backDashboard}
            </Link>
            <button
              type="button"
              className="btn"
              style={{ minHeight: 48 }}
              onClick={() => navigate("/merchant")}
            >
              {copy.nav.merchantPos}
            </button>
            {request.status === "SUCCEEDED" && (
              <button type="button" className="chip" onClick={() => void testDuplicate()}>
                {locale === "am"
                  ? "ተደጋጋሚ መከላከያ ሞክር"
                  : locale === "om"
                    ? "Dhorkii Irra-deebii Yaali"
                    : "Test Duplicate Block"}
              </button>
            )}
          </div>
        </div>
      )}

      <ProtocolInspector steps={request.protocolSteps} title={copy.nav.architecture} />
    </div>
  );
}
