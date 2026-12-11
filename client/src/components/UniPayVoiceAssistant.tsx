import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  Volume2,
} from "lucide-react";
import { api } from "../api";
import { useDemo } from "../DemoContext";
import { getCopy, localeShortLabels, localizeError, type Locale } from "../i18n";
import type { PaymentRequest } from "../types";
import {
  AddisAiTtsAdapter,
  AudioRecorderAdapter,
  WebSpeechRecognitionAdapter,
} from "../voice/speechAdapters";

export type VoiceState =
  | "ready"
  | "listening"
  | "processing"
  | "speaking"
  | "waiting_confirmation"
  | "error";

interface UniPayVoiceAssistantProps {
  request: PaymentRequest;
  checkoutStep?: "source" | "review" | "processing" | "result";
  selectedProviderId?: string;
  compatibleProviderIds?: string[];
  onSelectProvider?: (providerId: string) => void;
  onRequestQuote?: () => void;
  onFocusConfirm?: () => void;
  onPromptCancel?: () => void;
}

export function UniPayVoiceAssistant({
  request,
  checkoutStep = "source",
  selectedProviderId,
  compatibleProviderIds,
  onSelectProvider,
  onRequestQuote,
  onFocusConfirm,
  onPromptCancel,
}: UniPayVoiceAssistantProps) {
  const { locale, setLocale } = useDemo();
  const copy = getCopy(locale);

  const asr = useMemo(() => new WebSpeechRecognitionAdapter(), []);
  const recorder = useMemo(() => new AudioRecorderAdapter(), []);
  const tts = useMemo(() => new AddisAiTtsAdapter(), []);

  const [voiceState, setVoiceState] = useState<VoiceState>("ready");
  const [paused, setPaused] = useState(false);
  const [slowRate, setSlowRate] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [textInput, setTextInput] = useState("");
  const [assistantMessage, setAssistantMessage] = useState<string>(() => copy.voice.welcomePrompt);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [noNativeVoiceHint, setNoNativeVoiceHint] = useState(false);
  const [addisAiAvailable, setAddisAiAvailable] = useState(false);
  const addisAiRef = useRef(false);
  const micModeRef = useRef<"addis_ai" | "browser" | null>(null);
  const lastSpokenRef = useRef<string>("");
  const prevStatusRef = useRef<string>(request.status);

  useEffect(() => {
    let cancelled = false;
    api
      .voiceCapabilities()
      .then((cap) => {
        if (cancelled) return;
        const enabled = Boolean(cap.addisAiConfigured ?? cap.externalCloudSpeechConfigured);
        addisAiRef.current = enabled;
        setAddisAiAvailable(enabled);
      })
      .catch(() => {
        // Ignore capability probe error; defaults cleanly to local fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      recorder.cancelRecording();
      asr.stopListening();
      tts.stop();
    };
  }, [asr, recorder, tts]);

  const buildExplanationText = (loc: Locale = locale): string => {
    const c = getCopy(loc);
    const feeEtb = request.quote ? Number(request.quote.feeAmount.value) / 100 : 2;
    const statusText = c.status[request.status] ?? request.status;
    return c.voice.explainTemplate
      .replace("{merchant}", request.merchant.name)
      .replace("{amount}", request.amountEtb.toFixed(2))
      .replace("{desc}", request.description)
      .replace("{dest}", request.destinationProvider.shortName)
      .replace("{status}", statusText)
      .replace("{fee}", feeEtb.toFixed(2));
  };

  const buildConfirmationText = (loc: Locale = locale): string => {
    const c = getCopy(loc);
    const feeEtb = request.quote ? Number(request.quote.feeAmount.value) / 100 : 2;
    const totalEtb = request.quote ? Number(request.quote.debitAmount.value) / 100 : request.amountEtb + feeEtb;
    const sourceName =
      request.sourceProvider?.shortName ??
      selectedProviderId ??
      "Simulated Provider";
    return c.voice.confirmPromptTemplate
      .replace("{merchant}", request.merchant.name)
      .replace("{source}", sourceName)
      .replace("{fee}", feeEtb.toFixed(2))
      .replace("{total}", totalEtb.toFixed(2));
  };

  const speakText = (text: string, targetLocale: Locale = locale, nextState: VoiceState = "ready") => {
    lastSpokenRef.current = text;
    setAssistantMessage(text);
    setPaused(false);
    setNoNativeVoiceHint(false);

    void tts.speak({
      text,
      locale: targetLocale,
      rate: slowRate ? 0.85 : 1.0,
      useAddisAi: addisAiRef.current,
      onStart: () => setVoiceState("speaking"),
      onEnd: () => {
        setPaused(false);
        setVoiceState(nextState);
      },
      onError: () => {
        setPaused(false);
        setVoiceState(nextState);
      },
      onEngineInfo: (_engine, usedNativeVoice) => {
        setNoNativeVoiceHint(!usedNativeVoice);
      },
    });
  };

  // Update assistant automatically when entering confirmation review or verified terminal status
  useEffect(() => {
    if (prevStatusRef.current !== request.status) {
      prevStatusRef.current = request.status;
      if (request.status === "SUCCEEDED") {
        const msg = copy.voice.resultSucceededTemplate
          .replace("{amount}", request.amountEtb.toFixed(2))
          .replace("{merchant}", request.merchant.name)
          .replace("{ref}", request.settlementReference ?? request.id);
        speakText(msg, locale, "ready");
        return;
      }
      if (request.status === "FAILED") {
        const msg = copy.voice.resultFailedTemplate.replace(
          "{reason}",
          localizeError(request.failReason ?? "Provider declined", locale),
        );
        speakText(msg, locale, "ready");
        return;
      }
      if (request.status === "CANCELLED") {
        speakText(copy.voice.resultCancelledTemplate, locale, "ready");
        return;
      }
      if (request.status === "EXPIRED") {
        speakText(copy.voice.resultExpiredTemplate, locale, "ready");
        return;
      }
    }

    if (checkoutStep === "review" && request.quote) {
      const msg = buildConfirmationText(locale);
      setAssistantMessage(msg);
      lastSpokenRef.current = msg;
      setVoiceState("waiting_confirmation");
    }
  }, [request.status, checkoutStep, locale]);

  const submitCommand = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    setTranscript(clean);
    setVoiceState("processing");
    setFallbackNotice(null);

    try {
      const res = await api.voiceInterpret({
        transcript: clean,
        locale,
        requestId: request.id,
        selectedProviderId: selectedProviderId ?? null,
        checkoutStep,
      });

      const activeLocale = res.targetLocale ?? res.locale ?? locale;
      if (res.suggestedAction.type === "set_locale") {
        setLocale(res.suggestedAction.locale);
      } else if (res.suggestedAction.type === "select_provider") {
        onSelectProvider?.(res.suggestedAction.providerId);
      } else if (res.suggestedAction.type === "review_quote") {
        onRequestQuote?.();
      } else if (res.suggestedAction.type === "focus_confirm") {
        onFocusConfirm?.();
      } else if (res.suggestedAction.type === "prompt_cancel") {
        onPromptCancel?.();
      }

      const nextState: VoiceState = res.requiresExplicitConfirm
        ? "waiting_confirmation"
        : res.securityBlocked
          ? "error"
          : "ready";
      speakText(res.spokenReply, activeLocale, nextState);
    } catch {
      // Offline / unstable network fallback without deadlocking customer
      const fallback = buildExplanationText(locale);
      setFallbackNotice(copy.errors.network);
      setAssistantMessage(fallback);
      setVoiceState("error");
    }
  };

  const toggleMic = () => {
    if (voiceState === "listening") {
      if (micModeRef.current === "addis_ai") {
        setVoiceState("processing");
        recorder.stopRecording();
      } else {
        asr.stopListening();
        setVoiceState("ready");
      }
      return;
    }

    const useAddisRecorder = addisAiRef.current && (locale === "am" || locale === "om") && recorder.isSupported;

    if (useAddisRecorder) {
      micModeRef.current = "addis_ai";
      setFallbackNotice(null);
      setTranscript("");
      setVoiceState("listening");
      tts.stop();

      void recorder.startRecording({
        maxDurationMs: 6000,
        onRecorded: async (audioDataUri, mimeType) => {
          setVoiceState("processing");
          try {
            const stt = await api.voiceStt({
              audioBase64: audioDataUri,
              mimeType,
              locale,
            });
            if (stt.transcript.trim()) {
              await submitCommand(stt.transcript.trim());
            } else {
              setFallbackNotice(copy.voice.micDeniedFallback);
              setVoiceState("error");
            }
          } catch (err) {
            setFallbackNotice(err instanceof Error ? err.message : copy.voice.micDeniedFallback);
            setVoiceState("error");
          }
        },
        onError: () => {
          setFallbackNotice(copy.voice.micDeniedFallback);
          setVoiceState("error");
        },
      });
      return;
    }

    if (!asr.isSupported) {
      setFallbackNotice(copy.voice.micDeniedFallback);
      setVoiceState("error");
      return;
    }

    micModeRef.current = "browser";
    setFallbackNotice(null);
    setTranscript("");
    setVoiceState("listening");
    tts.stop();

    let finalHeard = "";
    asr.startListening({
      locale,
      onResult: (res) => {
        setTranscript(res.transcript);
        if (res.isFinal) {
          finalHeard = res.transcript;
        }
      },
      onError: (code) => {
        if (code === "not-allowed" || code === "language-not-supported" || code === "error") {
          setFallbackNotice(copy.voice.micDeniedFallback);
          setVoiceState("error");
        } else if (code === "no-speech") {
          setVoiceState("ready");
        }
      },
      onEnd: () => {
        if (finalHeard.trim()) {
          void submitCommand(finalHeard);
        } else {
          setVoiceState((prev) => (prev === "listening" ? "ready" : prev));
        }
      },
    });
  };

  const onTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const cmd = textInput.trim();
    setTextInput("");
    void submitCommand(cmd);
  };

  const stateColor =
    voiceState === "listening"
      ? "warn"
      : voiceState === "speaking" || voiceState === "ready"
        ? "ok"
        : voiceState === "error"
          ? "bad"
          : "warn";

  return (
    <section
      className="card"
      aria-label={copy.voice.title}
      style={{
        marginBottom: 18,
        border:
          voiceState === "listening" || voiceState === "waiting_confirmation"
            ? "1px solid var(--color-primary)"
            : "1px solid var(--color-border)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Volume2 size={18} color="#F59E0B" aria-hidden="true" />
            <strong style={{ fontSize: 15.5 }}>{copy.voice.title}</strong>
            <span className={`badge ${stateColor}`} data-testid="voice-state-badge">
              {copy.voice.states[voiceState]}
            </span>
            <span
              className="badge"
              data-testid="voice-engine-badge"
              style={
                addisAiAvailable && locale !== "en"
                  ? { borderColor: "var(--color-primary)", color: "var(--color-primary)" }
                  : undefined
              }
            >
              {locale === "am" && addisAiAvailable
                ? "Addis AI · Hamen (AM)"
                : locale === "om" && addisAiAvailable
                  ? "Addis AI · Leensaa (OM)"
                  : locale === "en"
                    ? "Browser Speech (EN)"
                    : "Captions + Web Speech"}
            </span>
          </div>
          <p className="small muted" style={{ margin: "4px 0 0" }}>
            {copy.voice.subtitle}
          </p>
        </div>

        {/* Inline 3-language switcher preserving payment progress */}
        <div role="group" aria-label="Voice language" style={{ display: "flex", gap: 6 }}>
          {(["en", "am", "om"] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              className="chip"
              aria-pressed={locale === loc}
              data-testid={`voice-lang-${loc}`}
              style={
                locale === loc
                  ? {
                      background: "var(--color-primary)",
                      color: "var(--color-on-primary)",
                      borderColor: "var(--color-primary)",
                    }
                  : undefined
              }
              onClick={() => {
                setLocale(loc);
                const text =
                  checkoutStep === "review" && request.quote
                    ? buildConfirmationText(loc)
                    : buildExplanationText(loc);
                setAssistantMessage(text);
                lastSpokenRef.current = text;
              }}
            >
              {localeShortLabels[loc]}
            </button>
          ))}
        </div>
      </div>

      {/* Prominent Voice Controls */}
      <div className="actions" style={{ marginTop: 14, gap: 8 }}>
        <button
          type="button"
          className={`btn ${voiceState === "listening" ? "btn-danger" : "btn-primary"}`}
          onClick={toggleMic}
          style={{ minHeight: 48 }}
          data-testid="voice-mic-btn"
        >
          {voiceState === "listening" ? (
            <>
              <MicOff size={17} aria-hidden="true" /> {copy.voice.stopMic}
            </>
          ) : (
            <>
              <Mic size={17} aria-hidden="true" /> {copy.voice.startMic}
            </>
          )}
        </button>

        <button
          type="button"
          className="btn"
          style={{ minHeight: 48 }}
          onClick={() => speakText(buildExplanationText(locale), locale, "ready")}
          data-testid="voice-read-btn"
        >
          <Play size={16} aria-hidden="true" /> {copy.voice.playExplain}
        </button>

        {voiceState === "speaking" && (
          <button
            type="button"
            className="btn"
            style={{ minHeight: 48 }}
            onClick={() => {
              if (paused) {
                tts.resume();
                setPaused(false);
              } else {
                tts.pause();
                setPaused(true);
              }
            }}
          >
            <Pause size={15} aria-hidden="true" />{" "}
            {paused ? copy.voice.resumeSpeech : copy.voice.pauseSpeech}
          </button>
        )}

        <button
          type="button"
          className="btn"
          style={{ minHeight: 48 }}
          onClick={() => speakText(lastSpokenRef.current || buildExplanationText(locale), locale, "ready")}
        >
          <RotateCcw size={15} aria-hidden="true" /> {copy.voice.repeatSpeech}
        </button>

        <button
          type="button"
          className="btn"
          style={{ minHeight: 48 }}
          onClick={() => {
            tts.stop();
            setPaused(false);
            setVoiceState("ready");
          }}
        >
          <Square size={14} aria-hidden="true" /> {copy.voice.stopSpeech}
        </button>

        <button
          type="button"
          className="chip"
          style={{ minHeight: 44 }}
          onClick={() => setSlowRate((s) => !s)}
          aria-pressed={slowRate}
        >
          {slowRate ? copy.voice.slowSpeed : copy.voice.normalSpeed}
        </button>
      </div>

      {/* Live Spoken / Caption Output */}
      <div
        role="status"
        aria-live="polite"
        style={{
          marginTop: 14,
          padding: "12px 14px",
          borderRadius: 12,
          background: "var(--color-surface-muted)",
          border: "1px solid var(--color-border-strong)",
        }}
      >
        {transcript && (
          <div className="small muted" style={{ marginBottom: 4 }}>
            &ldquo;{transcript}&rdquo;
          </div>
        )}
        <div style={{ fontSize: 15, fontWeight: 500, color: "var(--color-foreground)" }}>
          {assistantMessage}
        </div>
        {noNativeVoiceHint && locale !== "en" && (
          <div className="small muted" style={{ marginTop: 6 }}>
            {copy.voice.ttsNoNativeVoice}
          </div>
        )}
      </div>

      {fallbackNotice && (
        <div className="notice" role="status" style={{ marginTop: 10 }}>
          <ShieldAlert size={15} color="#F59E0B" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span className="small">{fallbackNotice}</span>
        </div>
      )}

      {/* Accessible Text & Quick-Tap Command Fallback */}
      <div style={{ marginTop: 14 }}>
        <div className="small muted" style={{ marginBottom: 8 }}>
          {copy.voice.quickChipsLabel}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {[
            [copy.voice.quickHowMuch, "how much"],
            [copy.voice.quickWho, "who receives"],
            ...(compatibleProviderIds?.includes("prv_bank_a") ?? true
              ? [[copy.voice.quickBankA, "use bank a"]]
              : []),
            ...(compatibleProviderIds?.includes("prv_wallet_b") ?? true
              ? [[copy.voice.quickWalletB, "use wallet b"]]
              : []),
            [copy.voice.quickRepeat, "repeat"],
            [copy.voice.quickConfirmPrep, "confirm"],
            [copy.voice.quickCancel, "cancel"],
          ].map(([label, cmd]) => (
            <button
              key={cmd}
              type="button"
              className="chip"
              style={{ minHeight: 38 }}
              onClick={() => void submitCommand(cmd)}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onTextSubmit} style={{ display: "flex", gap: 8 }}>
          <label htmlFor="voice-text-cmd" className="skip">
            {copy.voice.inputPlaceholder}
          </label>
          <input
            id="voice-text-cmd"
            name="voice-text-cmd"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={copy.voice.inputPlaceholder}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 10,
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-surface-muted)",
              color: "var(--color-foreground)",
              padding: "8px 12px",
              fontSize: 14,
            }}
          />
          <button type="submit" className="btn" style={{ minHeight: 44 }}>
            <Send size={14} aria-hidden="true" /> {copy.voice.sendCommand}
          </button>
        </form>
      </div>

      <div
        className="small muted"
        style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}
      >
        <CheckCircle2 size={13} color="#10B981" aria-hidden="true" />
        <span>{copy.voice.safetyRule}</span>
      </div>
    </section>
  );
}
