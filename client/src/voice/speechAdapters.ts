import { api } from "../api";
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

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not encode recorded audio."));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export class AudioRecorderAdapter {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private timer: number | null = null;
  private cancelled = false;

  get isSupported(): boolean {
    return (
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia)
    );
  }

  private pickMimeType(): string {
    if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
      return "audio/webm";
    }
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    return candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? "audio/webm";
  }

  private cleanupStream(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.recorder = null;
  }

  async startRecording(options: {
    maxDurationMs?: number;
    onRecorded: (audioDataUri: string, mimeType: string) => void;
    onError: (code: "not-allowed" | "error", msg: string) => void;
    onEnd?: () => void;
  }): Promise<void> {
    if (!this.isSupported) {
      options.onError("error", "Audio recording is unavailable in this browser.");
      return;
    }

    this.cancelRecording();
    this.cancelled = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.cancelled) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      this.stream = stream;
      const mimeType = this.pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      this.recorder = recorder;
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onerror = () => {
        this.cleanupStream();
        options.onError("error", "Microphone recording failed.");
        options.onEnd?.();
      };

      recorder.onstop = async () => {
        const recordedMime = recorder.mimeType || mimeType || "audio/webm";
        const wasCancelled = this.cancelled;
        this.cleanupStream();
        if (wasCancelled) {
          options.onEnd?.();
          return;
        }
        try {
          const blob = new Blob(chunks, { type: recordedMime });
          if (blob.size < 128) {
            options.onError("error", "No audio was captured. Please hold or speak clearly.");
            options.onEnd?.();
            return;
          }
          const dataUri = await blobToDataUri(blob);
          options.onRecorded(dataUri, recordedMime.split(";")[0]);
        } catch (err) {
          options.onError("error", err instanceof Error ? err.message : "Could not process recorded audio.");
        } finally {
          options.onEnd?.();
        }
      };

      recorder.start();
      this.timer = window.setTimeout(() => {
        this.stopRecording();
      }, options.maxDurationMs ?? 6000);
    } catch (err) {
      this.cleanupStream();
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        options.onError("not-allowed", "Microphone permission denied.");
      } else {
        options.onError("error", err instanceof Error ? err.message : "Could not access microphone.");
      }
      options.onEnd?.();
    }
  }

  stopRecording(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.recorder && this.recorder.state !== "inactive") {
      try {
        this.recorder.stop();
      } catch {
        this.cleanupStream();
      }
    } else {
      this.cleanupStream();
    }
  }

  cancelRecording(): void {
    this.cancelled = true;
    this.stopRecording();
  }
}

export class AddisAiTtsAdapter {
  private readonly browser = new BrowserSpeechSynthesisAdapter();
  private audio: HTMLAudioElement | null = null;
  private generation = 0;

  async speak(options: {
    text: string;
    locale: Locale;
    rate?: number;
    useAddisAi: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
    onEngineInfo?: (engine: "addis_ai" | "browser", usedNativeVoice: boolean, voiceName?: string) => void;
  }): Promise<void> {
    const gen = ++this.generation;
    this.stopAudioOnly();
    this.browser.stop();

    if (options.useAddisAi && (options.locale === "am" || options.locale === "om")) {
      try {
        options.onStart?.();
        const res = await api.voiceTts({
          text: options.text,
          locale: options.locale,
        });
        if (gen !== this.generation) return;

        if (res.ok && res.audioDataUri) {
          const audio = new Audio(res.audioDataUri);
          this.audio = audio;
          audio.playbackRate = options.rate ?? 1;
          audio.onended = () => {
            if (gen === this.generation && this.audio === audio) {
              this.audio = null;
              options.onEnd?.();
            }
          };
          audio.onerror = () => {
            if (gen === this.generation && this.audio === audio) {
              this.audio = null;
              options.onError?.();
            }
          };
          options.onEngineInfo?.("addis_ai", true, res.voiceName);
          await audio.play();
          return;
        }
      } catch {
        this.stopAudioOnly();
        if (gen !== this.generation) return;
        // Fall back gracefully to browser/caption mode below
      }
    }

    if (gen !== this.generation) return;
    const { usedNativeVoice } = this.browser.speak({
      text: options.text,
      locale: options.locale,
      rate: options.rate,
      onStart: options.onStart,
      onEnd: options.onEnd,
      onError: options.onError,
    });
    options.onEngineInfo?.("browser", usedNativeVoice);
  }

  private stopAudioOnly(): void {
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // ignore audio teardown race
      }
      this.audio = null;
    }
  }

  pause(): void {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
      return;
    }
    this.browser.pause();
  }

  resume(): void {
    if (this.audio && this.audio.paused) {
      void this.audio.play();
      return;
    }
    this.browser.resume();
  }

  stop(): void {
    this.generation += 1;
    this.stopAudioOnly();
    this.browser.stop();
  }
}
