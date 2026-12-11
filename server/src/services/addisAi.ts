import crypto from "node:crypto";
import type { VoiceInterpretContext, VoiceInterpretResult, VoiceIntentType, VoiceLocale } from "./voice.js";

const ADDIS_BASE_URL = "https://api.addisassistant.com";
const DEFAULT_VOICE_ID: Record<"am" | "om", string> = {
  am: "am-hamen",
  om: "om-leensaa",
};

interface CachedTtsClip {
  audioDataUri: string;
  mimeType: string;
  voiceId: string;
  voiceName: string;
  durationSeconds: number | null;
}

const ttsCache = new Map<string, CachedTtsClip>();
const MAX_TTS_CACHE = 64;

function apiKey(): string | null {
  const raw = process.env.ADDIS_AI_API_KEY?.trim();
  return raw ? raw : null;
}

export function isAddisAiConfigured(): boolean {
  return apiKey() !== null;
}

export async function synthesizeWithAddisAi(input: {
  text: string;
  locale: VoiceLocale;
}): Promise<(CachedTtsClip & { cached: boolean }) | null> {
  const key = apiKey();
  if (!key || input.locale === "en") return null;

  const cleanText = input.text.trim().slice(0, 600);
  if (!cleanText) return null;

  const lang = input.locale;
  const voiceId = DEFAULT_VOICE_ID[lang];
  const cacheKey = `${lang}:${voiceId}:${cleanText}`;
  const existing = ttsCache.get(cacheKey);
  if (existing) {
    return { ...existing, cached: true };
  }

  const clientRequestId = crypto.createHash("sha256").update(cacheKey).digest("hex").slice(0, 32);

  const res = await fetch(`${ADDIS_BASE_URL}/api/v1/voice/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
    },
    body: JSON.stringify({
      text: cleanText,
      voice_id: voiceId,
      language: lang,
      client_request_id: clientRequestId,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Addis AI TTS failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const payload = (await res.json()) as {
    data?: {
      audio?: string;
      mime_type?: string;
      voice_id?: string;
      voice_name?: string;
      duration_seconds?: number | null;
    };
  };

  const audio = payload.data?.audio;
  if (!audio) {
    throw new Error("Addis AI TTS returned empty audio payload.");
  }

  const clip: CachedTtsClip = {
    audioDataUri: audio,
    mimeType: payload.data?.mime_type || "audio/mpeg",
    voiceId: payload.data?.voice_id || voiceId,
    voiceName: payload.data?.voice_name || voiceId,
    durationSeconds: payload.data?.duration_seconds ?? null,
  };

  if (ttsCache.size >= MAX_TTS_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, clip);

  return { ...clip, cached: false };
}

export async function transcribeWithAddisAi(input: {
  audioBuffer: Buffer;
  mimeType: string;
  locale: VoiceLocale;
}): Promise<{
  transcript: string;
  model: string;
  computeMs: number | null;
  language: string;
}> {
  const key = apiKey();
  if (!key) {
    throw new Error("Addis AI STT is not configured.");
  }

  const lang = input.locale === "om" ? "om" : "am";
  const requestId = crypto.randomUUID();
  const ext = input.mimeType.includes("mp4") || input.mimeType.includes("m4a")
    ? "m4a"
    : input.mimeType.includes("mpeg") || input.mimeType.includes("mp3")
      ? "mp3"
      : input.mimeType.includes("wav")
        ? "wav"
        : "webm";

  const form = new FormData();
  const blob = new Blob([new Uint8Array(input.audioBuffer)], {
    type: input.mimeType || "audio/webm",
  });
  form.append("audio", blob, `voice-command.${ext}`);

  const url = `${ADDIS_BASE_URL}/api/v1/scribe/transcribe?backend=turbo&request_id=${encodeURIComponent(requestId)}&language=${lang}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "x-api-key": key,
    },
    body: form,
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Addis AI Scribe failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const payload = (await res.json()) as {
    data?: {
      text?: string;
      model?: string;
      compute_ms?: number | null;
      language?: string;
    };
  };

  return {
    transcript: (payload.data?.text ?? "").trim(),
    model: payload.data?.model ?? "addis-scribe",
    computeMs: payload.data?.compute_ms ?? null,
    language: payload.data?.language ?? lang,
  };
}

const ALLOWED_INTENTS = new Set<VoiceIntentType>([
  "START_PAYMENT",
  "CHANGE_LANGUAGE",
  "REPEAT_EXPLANATION",
  "EXPLAIN_AMOUNT",
  "EXPLAIN_MERCHANT",
  "SELECT_PROVIDER",
  "CHECK_COMPATIBILITY",
  "PREPARE_CONFIRMATION",
  "CANCEL_PAYMENT",
  "CHECK_STATUS",
  "HELP",
  "UNKNOWN",
]);

export async function interpretWithAddisAiChat(input: {
  transcript: string;
  locale: VoiceLocale;
  context: VoiceInterpretContext;
}): Promise<VoiceInterpretResult | null> {
  const key = apiKey();
  if (!key) return null;

  const ctx = input.context;
  const available = (ctx.availableProviders ?? [])
    .map((p) => `${p.id}:${p.shortName}`)
    .join(", ");
  const compatible = (ctx.compatibleProviderIds ?? []).join(", ");

  // Strict non-PII prompt: shares only public request details & enum intents, never credentials
  const prompt = [
    "You are UniPay Ethiopia's controlled payment accessibility intent parser.",
    `User language: ${input.locale} (am=Amharic, om=Afaan Oromo, en=English).`,
    `Payment context: merchant="${ctx.merchantName ?? "Merchant"}", amount=${ctx.amountEtb ?? 0} ETB, fee=${ctx.feeEtb ?? 2} ETB, total=${ctx.totalEtb ?? 0} ETB, status=${ctx.status ?? "PENDING"}, receivingProvider="${ctx.destinationProviderName ?? "Provider"}", availableProviders=[${available}], compatibleIds=[${compatible}].`,
    `Allowed intents ONLY: START_PAYMENT, CHANGE_LANGUAGE, REPEAT_EXPLANATION, EXPLAIN_AMOUNT, EXPLAIN_MERCHANT, SELECT_PROVIDER, CHECK_COMPATIBILITY, PREPARE_CONFIRMATION, CANCEL_PAYMENT, CHECK_STATUS, HELP, UNKNOWN.`,
    "NEVER authorize or confirm funds on your own, NEVER request PINs/OTPs, and NEVER invent providers outside availableProviders.",
    `Respond with ONLY raw compact JSON (no markdown) matching: {"intent":"...","providerId":null,"targetLocale":null,"spokenReply":"concise helpful reply in ${input.locale}"}`,
    `User utterance: "${input.transcript.replace(/"/g, "'")}"`,
  ].join("\n");

  const res = await fetch(`${ADDIS_BASE_URL}/api/v1/chat_generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
    },
    body: JSON.stringify({
      prompt,
      target_language: input.locale === "en" ? "am" : input.locale,
      generation_config: {
        temperature: 0.1,
        maxOutputTokens: 180,
      },
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) return null;

  const payload = (await res.json()) as {
    status?: string;
    data?: { response_text?: string };
  };
  const rawText = payload.data?.response_text?.trim();
  if (!rawText) return null;

  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      intent?: string;
      providerId?: string | null;
      targetLocale?: string | null;
      spokenReply?: string;
    };

    const intent = ALLOWED_INTENTS.has(parsed.intent as VoiceIntentType)
      ? (parsed.intent as VoiceIntentType)
      : "UNKNOWN";

    if (intent === "UNKNOWN" || !parsed.spokenReply?.trim()) {
      return null;
    }

    const validProviderId =
      parsed.providerId && ctx.availableProviders?.some((p) => p.id === parsed.providerId)
        ? parsed.providerId
        : undefined;
    const validLocale =
      parsed.targetLocale === "en" || parsed.targetLocale === "am" || parsed.targetLocale === "om"
        ? parsed.targetLocale
        : undefined;

    let suggestedAction: VoiceInterpretResult["suggestedAction"] = { type: "none" };
    if (intent === "CHANGE_LANGUAGE" && validLocale) {
      suggestedAction = { type: "set_locale", locale: validLocale };
    } else if (intent === "SELECT_PROVIDER" && validProviderId) {
      suggestedAction = { type: "select_provider", providerId: validProviderId };
    } else if (intent === "PREPARE_CONFIRMATION") {
      suggestedAction =
        ctx.checkoutStep === "source" ? { type: "review_quote" } : { type: "focus_confirm" };
    } else if (intent === "CANCEL_PAYMENT") {
      suggestedAction = { type: "prompt_cancel" };
    } else if (intent === "REPEAT_EXPLANATION" || intent === "START_PAYMENT") {
      suggestedAction = { type: "repeat_summary" };
    } else if (intent === "CHECK_STATUS") {
      suggestedAction = { type: "announce_status" };
    } else if (intent === "HELP") {
      suggestedAction = { type: "show_help" };
    }

    return {
      ok: true,
      intent,
      confidence: 0.85,
      locale: validLocale ?? input.locale,
      targetLocale: validLocale,
      providerId: validProviderId,
      requiresExplicitConfirm: intent === "PREPARE_CONFIRMATION" ? true : undefined,
      spokenReply: parsed.spokenReply.trim(),
      suggestedAction,
    };
  } catch {
    return null;
  }
}
