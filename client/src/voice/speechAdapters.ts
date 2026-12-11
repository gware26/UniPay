import type { Locale } from "../i18n";

export interface SpeechRecognitionResultEvent {
  transcript: string;
  confidence: number;
  isFinal: boolean;
}

export interface SpeechRecognitionAdapter {
  readonly isSupported: boolean;
  startListening(options: {
    locale: Locale;
    onResult: (result: SpeechRecognitionResultEvent) => void;
    onError: (code: "not-allowed" | "language-not-supported" | "no-speech" | "error", msg: string) => void;
    onEnd: () => void;
  }): void;
  stopListening(): void;
}

export interface SpeechSynthesisAdapter {
  readonly isSupported: boolean;
  hasNativeVoiceFor(locale: Locale): boolean;
  speak(options: {
    text: string;
    locale: Locale;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }): { usedNativeVoice: boolean };
  pause(): void;
  resume(): void;
  stop(): void;
}

const ASR_LOCALE_TAG: Record<Locale, string> = {
  en: "en-US",
  am: "am-ET",
  om: "om-ET",
};

interface BrowserRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

function getSpeechRecognitionCtor(): (new () => BrowserRecognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognition;
    webkitSpeechRecognition?: new () => BrowserRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class WebSpeechRecognitionAdapter implements SpeechRecognitionAdapter {
  private active: BrowserRecognition | null = null;

  get isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  startListening(options: {
    locale: Locale;
    onResult: (result: SpeechRecognitionResultEvent) => void;
    onError: (code: "not-allowed" | "language-not-supported" | "no-speech" | "error", msg: string) => void;
    onEnd: () => void;
  }): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      options.onError("error", "Web Speech recognition unavailable in this browser.");
      return;
    }

    this.stopListening();
    const rec = new Ctor();
    this.active = rec;
    rec.lang = ASR_LOCALE_TAG[options.locale];
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onresult = (ev) => {
      const lastIdx = ev.results.length - 1;
      if (lastIdx < 0) return;
      const item = ev.results[lastIdx];
      const alt = item[0];
      if (!alt) return;
      options.onResult({
        transcript: alt.transcript,
        confidence: alt.confidence ?? 0.8,
        isFinal: item.isFinal,
      });
    };

    rec.onerror = (ev) => {
      const errCode = ev.error ?? "error";
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        options.onError("not-allowed", "Microphone permission denied.");
      } else if (errCode === "language-not-supported") {
        options.onError("language-not-supported", "Browser ASR lacks native support for this language.");
      } else if (errCode === "no-speech") {
        options.onError("no-speech", "No speech detected.");
      } else {
        options.onError("error", ev.message || errCode);
      }
    };

    rec.onend = () => {
      if (this.active === rec) {
        this.active = null;
      }
      options.onEnd();
    };

    try {
      rec.start();
    } catch (err) {
      this.active = null;
      options.onError("error", err instanceof Error ? err.message : "Could not start microphone.");
    }
  }

  stopListening(): void {
    if (this.active) {
      try {
        this.active.stop();
      } catch {
        // ignore stop race
      }
      this.active = null;
    }
  }
}

export class BrowserSpeechSynthesisAdapter implements SpeechSynthesisAdapter {
  get isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  private matchingVoice(locale: Locale): SpeechSynthesisVoice | null {
    if (!this.isSupported) return null;
    const voices = window.speechSynthesis.getVoices();
    const prefix = locale === "am" ? "am" : locale === "om" ? "om" : "en";
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-et`)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ??
      null
    );
  }

  hasNativeVoiceFor(locale: Locale): boolean {
    return this.matchingVoice(locale) !== null;
  }

  speak(options: {
    text: string;
    locale: Locale;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }): { usedNativeVoice: boolean } {
    if (!this.isSupported) {
      options.onEnd?.();
      return { usedNativeVoice: false };
    }

    window.speechSynthesis.cancel();
    const voice = this.matchingVoice(options.locale);
    const usedNativeVoice = voice !== null;

    if (!usedNativeVoice && options.locale !== "en") {
      // Avoid mispronouncing Amharic/Afaan Oromo via English voice when OS lacks native voice pack
      options.onStart?.();
      window.setTimeout(() => options.onEnd?.(), 600);
      return { usedNativeVoice: false };
    }

    const utterance = new SpeechSynthesisUtterance(options.text);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = "en-US";
    }
    utterance.rate = options.rate ?? 1;

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onError?.();

    window.speechSynthesis.speak(utterance);
    return { usedNativeVoice: true };
  }

  pause(): void {
    if (this.isSupported) window.speechSynthesis.pause();
  }

  resume(): void {
    if (this.isSupported) window.speechSynthesis.resume();
  }

  stop(): void {
    if (this.isSupported) window.speechSynthesis.cancel();
  }
}
