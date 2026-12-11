import type { PaymentState } from "../types.js";
import { interpretWithAddisAiChat, isAddisAiConfigured } from "./addisAi.js";

export type VoiceLocale = "en" | "am" | "om";

export type VoiceIntentType =
  | "START_PAYMENT"
  | "CHANGE_LANGUAGE"
  | "REPEAT_EXPLANATION"
  | "EXPLAIN_AMOUNT"
  | "EXPLAIN_MERCHANT"
  | "SELECT_PROVIDER"
  | "CHECK_COMPATIBILITY"
  | "PREPARE_CONFIRMATION"
  | "CANCEL_PAYMENT"
  | "CHECK_STATUS"
  | "HELP"
  | "SECURITY_BLOCK"
  | "UNKNOWN";

export interface VoiceInterpretContext {
  requestId?: string;
  merchantName?: string;
  amountEtb?: number;
  feeEtb?: number;
  totalEtb?: number;
  status?: PaymentState;
  destinationProviderId?: string;
  destinationProviderName?: string;
  selectedProviderId?: string | null;
  availableProviders?: Array<{ id: string; shortName: string }>;
  compatibleProviderIds?: string[];
  checkoutStep?: "source" | "review" | "processing" | "result";
}

export interface VoiceInterpretResult {
  ok: true;
  intent: VoiceIntentType;
  confidence: number;
  engine?: "structured_rules" | "addis_ai";
  locale: VoiceLocale;
  targetLocale?: VoiceLocale;
  providerId?: string;
  disambiguationRequired?: boolean;
  disambiguationReason?: string;
  securityBlocked?: boolean;
  requiresExplicitConfirm?: boolean;
  spokenReply: string;
  suggestedAction:
    | { type: "none" }
    | { type: "set_locale"; locale: VoiceLocale }
    | { type: "select_provider"; providerId: string }
    | { type: "review_quote" }
    | { type: "focus_confirm" }
    | { type: "prompt_cancel" }
    | { type: "repeat_summary" }
    | { type: "announce_status" }
    | { type: "show_help" };
}

export function getVoiceCapabilities() {
  const addisAiConfigured = isAddisAiConfigured();
  const externalCloudConfigured = Boolean(
    addisAiConfigured || process.env.GOOGLE_SPEECH_API_KEY || process.env.OPENAI_API_KEY,
  );
  return {
    addisAiConfigured,
    externalCloudSpeechConfigured: externalCloudConfigured,
    intentEngine: addisAiConfigured
      ? "Addis AI (Addis-፩-አሌፍ) + UniPay Structured Safety Classifier"
      : "UniPay Structured Intent Classifier (Rule + Multilingual Lexicon)",
    supportedLocales: [
      {
        code: "en" as const,
        name: "English",
        speechRecognitionMode: "browser_web_speech_with_text_fallback",
        textToSpeechMode: "browser_speech_synthesis_with_captions",
      },
      {
        code: "am" as const,
        name: "አማርኛ (Amharic)",
        speechRecognitionMode: addisAiConfigured
          ? "addis_ai_scribe_stt_with_browser_fallback"
          : "browser_web_speech_if_supported_with_text_fallback",
        textToSpeechMode: addisAiConfigured
          ? "addis_ai_voices_am_hamen"
          : "browser_speech_synthesis_or_visual_captions",
      },
      {
        code: "om" as const,
        name: "Afaan Oromoo",
        speechRecognitionMode: addisAiConfigured
          ? "addis_ai_scribe_stt_oromo_with_text_fallback"
          : "hybrid_text_and_browser_fallback",
        textToSpeechMode: addisAiConfigured
          ? "addis_ai_voices_om_leensaa"
          : "browser_speech_synthesis_or_visual_captions",
      },
    ],
    safetyNotice:
      "Voice commands guide navigation, selection, and summaries only. Payment authorization always requires explicit customer confirmation; PINs and OTPs are never collected.",
  };
}

function normalizeText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/[.,!?;:]+/g, " ")
    .replace(/\s+/g, " ");
}

function localizedText(
  locale: VoiceLocale,
  en: string,
  am: string,
  om: string,
): string {
  if (locale === "am") return am;
  if (locale === "om") return om;
  return en;
}

function containsAny(norm: string, substrings: string[]): boolean {
  return substrings.some((s) => norm.includes(s));
}

function containsPinOrCredential(raw: string): boolean {
  const norm = normalizeText(raw);
  return (
    /\b(pin|otp|password|passcode|cvv|secret code)\b/i.test(norm) ||
    containsAny(norm, ["የይለፍ", "ፒን", "ሚስጥር"])
  );
}

function detectTargetLocale(norm: string): VoiceLocale | null {
  if (
    /\b(afaan oromo|afaan oromoo|oromo|oromiffa|afaan)\b/.test(norm) ||
    containsAny(norm, ["ኦሮም", "afaan orom"])
  ) {
    return "om";
  }
  if (/\b(amharic|amarigna|amharigna)\b/.test(norm) || containsAny(norm, ["አማር"])) {
    return "am";
  }
  if (/\b(english|ingiliffa|inglizigna)\b/.test(norm) || containsAny(norm, ["እንግሊ"])) {
    return "en";
  }
  return null;
}

function detectProviderMention(norm: string): {
  providerId?: string;
  unavailableName?: string;
} {
  if (
    /\b(bank a|demo bank|baankii a|baankii|baanki)\b/.test(norm) ||
    containsAny(norm, ["ባንክ a", "ባንክ ኤ", "ባንክ"])
  ) {
    return { providerId: "prv_bank_a" };
  }
  if (
    /\b(wallet b|demo wallet|waaleetii b|waaleetii|waletii)\b/.test(norm) ||
    containsAny(norm, ["ዋሌት b", "ዋሌት ቢ", "ዋሌት"])
  ) {
    return { providerId: "prv_wallet_b" };
  }
  if (/\b(sandbox wallet|sandbox|test wallet|saandboox)\b/.test(norm) || containsAny(norm, ["ሳንድቦክስ"])) {
    return { providerId: "prv_test" };
  }
  if (/\b(cbe|commercial bank|telebirr|chapa|awash|dashen|abyssinia|mpesa)\b/.test(norm)) {
    const match = norm.match(/\b(cbe|commercial bank|telebirr|chapa|awash|dashen|abyssinia|mpesa)\b/);
    return { unavailableName: match ? match[0].toUpperCase() : "External Provider" };
  }
  return {};
}

export async function interpretVoiceCommand(input: {
  transcript: string;
  locale: VoiceLocale;
  context?: VoiceInterpretContext;
}): Promise<VoiceInterpretResult> {
  const clean = normalizeText(input.transcript);
  const locale = input.locale;
  const ctx = input.context ?? {};

  const amount = ctx.amountEtb ?? 0;
  const fee = ctx.feeEtb ?? 2;
  const total = ctx.totalEtb ?? amount + fee;
  const merchant = ctx.merchantName ?? "Merchant";
  const destName = ctx.destinationProviderName ?? "Simulated Provider";
  const availableList = ctx.availableProviders ?? [
    { id: "prv_bank_a", shortName: "Simulated Bank A" },
    { id: "prv_wallet_b", shortName: "Simulated Wallet B" },
  ];
  const compatibleIds = ctx.compatibleProviderIds ?? availableList.map((p) => p.id);

  if (!clean || clean.length < 2) {
    return {
      ok: true,
      intent: "UNKNOWN",
      confidence: 0,
      locale,
      disambiguationRequired: true,
      spokenReply: localizedText(
        locale,
        "I did not hear a clear command. Please repeat, or tap one of the buttons below.",
        "ትዕዛዝዎ በግልጽ አልተሰማም። እባክዎ እንደገና ይናገሩ ወይም ከታች ያሉትን ቁልፎች ይጠቀሙ።",
        "Ajaja sirriitti hin dhageenye. Maaloo irra deebi'ii dubbadhu yookiin furtuuwwan gadii tuqi.",
      ),
      suggestedAction: { type: "none" },
    };
  }

  // 1. Refuse PIN / password / OTP exposure cleanly
  if (containsPinOrCredential(clean)) {
    return {
      ok: true,
      intent: "SECURITY_BLOCK",
      confidence: 0.99,
      locale,
      securityBlocked: true,
      spokenReply: localizedText(
        locale,
        "For your safety, UniPay never collects bank PINs, passwords, or OTP codes by voice or screen.",
        "ለደህንነትዎ ሲባል ዩኒፔይ የባንክ ፒን፣ የይለፍ ቃል ወይም OTP በድምጽም ሆነ በገጽ በፍጹም አይቀበልም።",
        "Nageenya keetiif UniPay lakkoofsa iccitii (PIN), jecha darbii yookiin OTP sagaleedhaanis ta'e fuula irratti hin fudhatu.",
      ),
      suggestedAction: { type: "none" },
    };
  }

  // 2. Language change intent
  const requestedLocale = detectTargetLocale(clean);
  if (
    requestedLocale &&
    (/\b(change|switch|language|speak|use|jijjiiri|dubbadhu|afaan|oromo|amharic|english)\b/.test(clean) ||
      containsAny(clean, ["ቀይር", "ተናገር", "አማር", "እንግሊ", "ኦሮም"]))
  ) {
    const names = { en: "English", am: "አማርኛ", om: "Afaan Oromoo" };
    return {
      ok: true,
      intent: "CHANGE_LANGUAGE",
      confidence: 0.95,
      locale: requestedLocale,
      targetLocale: requestedLocale,
      spokenReply: localizedText(
        requestedLocale,
        `Language switched to ${names[requestedLocale]}. You are paying ${amount} ETB to ${merchant}.`,
        `ቋንቋ ወደ ${names[requestedLocale]} ተቀይሯል። ለ ${merchant} ${amount} ብር ለመክፈል ዝግጁ ነዎት።`,
        `Afaan gara ${names[requestedLocale]}tti jijjiirameera. ${merchant}f Birrii ${amount} kaffaluuf qophoofteetta.`,
      ),
      suggestedAction: { type: "set_locale", locale: requestedLocale },
    };
  }

  // 3. Amount mismatch guard (never guess unclear amounts)
  const spokenNumberMatch = clean.match(/\b(\d+(?:\.\d+)?)\b/);
  if (spokenNumberMatch && ctx.amountEtb !== undefined) {
    const spokenVal = Number(spokenNumberMatch[1]);
    if (Number.isFinite(spokenVal) && Math.abs(spokenVal - ctx.amountEtb) > 0.01) {
      return {
        ok: true,
        intent: "EXPLAIN_AMOUNT",
        confidence: 0.8,
        locale,
        disambiguationRequired: true,
        disambiguationReason: `Spoken ${spokenVal} ETB differs from requested ${ctx.amountEtb} ETB`,
        spokenReply: localizedText(
          locale,
          `Wait — I heard ${spokenVal} Birr, but ${merchant} requested ${amount} Ethiopian Birr. Please confirm if you want to continue with ${amount} ETB.`,
          `ቆይ — ${spokenVal} ብር ሰምቻለሁ፣ ነገር ግን ${merchant} የጠየቀው ${amount} ብር ነው። በ${amount} ብር መቀጠልዎን ያረጋግጡ።`,
          `Eegi — Birrii ${spokenVal} dhagaheera, garuu ${merchant} kan gaafate Birrii ${amount} dha. Birrii ${amount}n itti fufuu kee mirkaneessi.`,
        ),
        suggestedAction: { type: "repeat_summary" },
      };
    }
  }

  // 4. Cancel payment
  if (
    /\b(cancel|stop payment|abort|back out|dhiisi|haqi)\b/.test(clean) ||
    containsAny(clean, ["ሰርዝ", "አቁም", "ተወው"])
  ) {
    return {
      ok: true,
      intent: "CANCEL_PAYMENT",
      confidence: 0.94,
      locale,
      spokenReply: localizedText(
        locale,
        "No problem. Tap Cancel Payment below to safely cancel this request without charging your account.",
        "ችግር የለውም። ምንም ገንዘብ ሳይቆረጥ ጥያቄውን ለመሰረዝ ከታች ያለውን 'ክፍያ ሰርዝ' ይጫኑ።",
        "Rakkoon hin jiru. Qarshiin osoo hin citin gaafficha haquuf gadiitti 'Kaffaltii Haqi' tuqi.",
      ),
      suggestedAction: { type: "prompt_cancel" },
    };
  }

  // 5. Repeat explanation
  if (
    /\b(repeat|again|say again|pardon|irra deebi'i|deebisi|deebi'i)\b/.test(clean) ||
    containsAny(clean, ["ድገም", "እንደገና"])
  ) {
    return {
      ok: true,
      intent: "REPEAT_EXPLANATION",
      confidence: 0.94,
      locale,
      spokenReply: localizedText(
        locale,
        `Repeating details: ${merchant} requested ${amount} Ethiopian Birr (${destName}). Simulated service fee is ${fee} Birr, total ${total} Birr.`,
        `ዝርዝሩን እደግማለሁ፦ ${merchant} ${amount} ብር (${destName}) ጠይቋል። የአገልግሎት ክፍያ ${fee} ብር፣ ጠቅላላ ${total} ብር ነው።`,
        `Irra deebi'aan jira: ${merchant} Birrii ${amount} (${destName}) gaafateera. Kaffaltiin tajaajilaa Birrii ${fee}, waliigala Birrii ${total} dha.`,
      ),
      suggestedAction: { type: "repeat_summary" },
    };
  }

  // 6. Provider selection (validated strictly against real system providers & compatibility)
  const mentioned = detectProviderMention(clean);
  if (mentioned.unavailableName) {
    const names = compatibleIds
      .map((id) => availableList.find((p) => p.id === id)?.shortName ?? id)
      .join(", ");
    return {
      ok: true,
      intent: "SELECT_PROVIDER",
      confidence: 0.85,
      locale,
      disambiguationRequired: true,
      disambiguationReason: `${mentioned.unavailableName} is not connected live`,
      spokenReply: localizedText(
        locale,
        `${mentioned.unavailableName} is not connected in this sandbox. Currently available supported providers are: ${names}.`,
        `${mentioned.unavailableName} በዚህ ማስመሰያ አልተገናኘም። አሁን የሚገኙት አቅራቢዎች፦ ${names} ናቸው።`,
        `${mentioned.unavailableName} haala kana keessatti walitti hin hidhamne. Dhiyeessitoonni deeggaraman ammaa: ${names}.`,
      ),
      suggestedAction: { type: "none" },
    };
  }
  if (mentioned.providerId) {
    const matched = availableList.find((p) => p.id === mentioned.providerId);
    const isCompat = compatibleIds.includes(mentioned.providerId);
    if (!matched) {
      return {
        ok: true,
        intent: "SELECT_PROVIDER",
        confidence: 0.78,
        locale,
        disambiguationRequired: true,
        spokenReply: localizedText(
          locale,
          "That provider is not available for this payment. Please pick one of the visible provider buttons.",
          "ይህ አቅራቢ ለዚህ ክፍያ አይገኝም። እባክዎ ከሚታዩት አቅራቢዎች አንዱን ይምረጡ።",
          "Dhiyeessaan kun kaffaltii kanaaf hin argamu. Maaloo dhiyeessitoota mul'atan keessaa tokko filadhu.",
        ),
        suggestedAction: { type: "none" },
      };
    }
    if (!isCompat) {
      const names = compatibleIds
        .map((id) => availableList.find((p) => p.id === id)?.shortName ?? id)
        .join(", ");
      return {
        ok: true,
        intent: "CHECK_COMPATIBILITY",
        confidence: 0.92,
        locale,
        providerId: matched.id,
        disambiguationRequired: true,
        spokenReply: localizedText(
          locale,
          `${matched.shortName} cannot settle directly to ${destName}. Please choose a supported provider instead: ${names}.`,
          `${matched.shortName} ወደ ${destName} በቀጥታ መክፈል አይችልም። እባክዎ ከሚደገፉት አንዱን ይምረጡ፦ ${names}።`,
          `${matched.shortName} kallattiin gara ${destName}tti kaffaluu hin danda'u. Maaloo isa deeggaramu filadhu: ${names}.`,
        ),
        suggestedAction: { type: "select_provider", providerId: matched.id },
      };
    }
    return {
      ok: true,
      intent: "SELECT_PROVIDER",
      confidence: 0.94,
      locale,
      providerId: matched.id,
      spokenReply: localizedText(
        locale,
        `Selected ${matched.shortName}, which is compatible with ${destName}. Tap Review Quote to check your ${total} Birr total.`,
        `${matched.shortName} ተመርጧል፤ ከ${destName} ጋር ይሠራል። ${total} ብር ጠቅላላ ክፍያውን ለማየት 'ዝርዝር ተመልከት' ይጫኑ።`,
        `${matched.shortName} filatameera; ${destName} waliin ni hojjeta. Waliigala Birrii ${total} ilaaluuf 'Tilmaama Ilaali' tuqi.`,
      ),
      suggestedAction: { type: "select_provider", providerId: matched.id },
    };
  }

  // 7. Ask for amount / fees
  if (
    /\b(how much|amount|price|fee|cost|birr|meeqa|qarshii)\b/.test(clean) ||
    containsAny(clean, ["ስንት", "ዋጋ", "ብር", "መጠን"])
  ) {
    return {
      ok: true,
      intent: "EXPLAIN_AMOUNT",
      confidence: 0.93,
      locale,
      spokenReply: localizedText(
        locale,
        `The requested amount is ${amount} Ethiopian Birr, plus a ${fee} Birr simulated fee, making ${total} Birr total.`,
        `የተጠየቀው መጠን ${amount} ብር፣ የማስመሰያ አገልግሎት ክፍያ ${fee} ብር፣ ጠቅላላ ${total} ብር ነው።`,
        `Hamma gaafatame Birrii ${amount}, kaffaltiin tajaajilaa Birrii ${fee}, waliigala Birrii ${total} dha.`,
      ),
      suggestedAction: { type: "none" },
    };
  }

  // 8. Ask who receives the payment
  if (
    /\b(who|merchant|recipient|pay to|receiver|cafeteria|eenyu|eenyuuf|eessa)\b/.test(clean) ||
    containsAny(clean, ["ለማን", "ነጋዴ", "ተቀባይ"])
  ) {
    return {
      ok: true,
      intent: "EXPLAIN_MERCHANT",
      confidence: 0.93,
      locale,
      spokenReply: localizedText(
        locale,
        `The recipient is ${merchant}, receiving via ${destName}.`,
        `ተቀባዩ ${merchant} ሲሆን የሚቀበለው በ${destName} በኩል ነው።`,
        `Fudhataan ${merchant} yoo ta'u, karaa ${destName}tiin fudhata.`,
      ),
      suggestedAction: { type: "none" },
    };
  }

  // 9. Check payment status
  if (
    /\b(status|result|receipt|succeeded|paid|failed|haala|milkaa)\b/.test(clean) ||
    containsAny(clean, ["ሁኔታ", "ውጤት", "ደረሰኝ"])
  ) {
    const statusText = ctx.status ?? "PENDING";
    return {
      ok: true,
      intent: "CHECK_STATUS",
      confidence: 0.9,
      locale,
      spokenReply: localizedText(
        locale,
        `Current payment status for ${merchant} is ${statusText}.`,
        `የ${merchant} ክፍያ አሁን ያለበት ሁኔታ፦ ${statusText}።`,
        `Haalli kaffaltii ${merchant} yeroo ammaa: ${statusText}.`,
      ),
      suggestedAction: { type: "announce_status" },
    };
  }

  // 10. Prepare confirmation / Proceed (NEVER auto-executes debit — requires explicit tap!)
  if (
    /\b(confirm|approve|continue|yes|proceed|review|next|kaffali|mirkaneessi|mirkaneesse|eeyyee)\b/.test(
      clean,
    ) ||
    containsAny(clean, ["ቀጥል", "አጽድቅ", "አዎ", "ክፈል"])
  ) {
    if (ctx.checkoutStep === "source") {
      return {
        ok: true,
        intent: "PREPARE_CONFIRMATION",
        confidence: 0.89,
        locale,
        requiresExplicitConfirm: true,
        spokenReply: localizedText(
          locale,
          `Opening quote review: ${amount} Birr to ${merchant}, fee ${fee} Birr, total ${total} Birr. Please review and explicitly tap Approve & Pay to confirm.`,
          `የክፍያ ማረጋገጫውን እየከፈትኩ ነው፦ ለ ${merchant} ${amount} ብር እና ${fee} ብር ክፍያ፣ ጠቅላላ ${total} ብር። ለማረጋገጥ 'አጽድቅና ክፈል' የሚለውን ይጫኑ።`,
          `Tilmaama banaa jira: ${merchant}f Birrii ${amount} fi tajaajila Birrii ${fee}, waliigala Birrii ${total}. Mirkaneessuuf 'Mirkaneessi fi Kaffali' tuqi.`,
        ),
        suggestedAction: { type: "review_quote" },
      };
    }
    return {
      ok: true,
      intent: "PREPARE_CONFIRMATION",
      confidence: 0.9,
      locale,
      requiresExplicitConfirm: true,
      spokenReply: localizedText(
        locale,
        `Confirmation summary: You are paying ${total} Ethiopian Birr to ${merchant}. For security, tap the Approve & Pay button to authorize.`,
        `የማረጋገጫ ማጠቃለያ፦ ለ ${merchant} ${total} ብር እየከፈሉ ነው። ለደህንነት ሲባል 'አጽድቅና ክፈል' ቁልፍን በግልጽ ይጫኑ።`,
        `Cuunfaa mirkaneessaa: ${merchant}f Birrii ${total} kaffalaa jirta. Nageenyaaf furtuu 'Mirkaneessi fi Kaffali' jedhu tuqii mirkaneessi.`,
      ),
      suggestedAction: { type: "focus_confirm" },
    };
  }

  // 11. Start payment / Help
  if (
    /\b(start|pay|begin|kaffaltii|eegali)\b/.test(clean) ||
    containsAny(clean, ["ክፈል", "ጀምር"])
  ) {
    return {
      ok: true,
      intent: "START_PAYMENT",
      confidence: 0.88,
      locale,
      spokenReply: localizedText(
        locale,
        `Ready to pay ${amount} Birr to ${merchant}. First select a compatible provider, then review your quote before approving.`,
        `ለ ${merchant} ${amount} ብር ለመክፈል ዝግጁ ነዎት። መጀመሪያ ተስማሚ አቅራቢ ይምረጡ፣ ከዚያ ዋጋውን አይተው ያጽድቁ።`,
        `${merchant}f Birrii ${amount} kaffaluuf qophoofteetta. Jalqaba dhiyeessaa walsimu filadhu, itti aansuun tilmaama ilaalii mirkaneessi.`,
      ),
      suggestedAction: { type: "repeat_summary" },
    };
  }

  if (
    /\b(help|assist|what can|gargaarsa)\b/.test(clean) ||
    containsAny(clean, ["እገዛ", "እርዳታ"])
  ) {
    return {
      ok: true,
      intent: "HELP",
      confidence: 0.92,
      locale,
      spokenReply: localizedText(
        locale,
        "You can say: How much am I paying, Who am I paying, Use Bank A, Use Wallet B, Repeat, Confirm, Cancel, or switch to Amharic or Afaan Oromo.",
        "እንዲህ ማለት ይችላሉ፦ ስንት ነው፣ ለማን ነው፣ ባንክ A ተጠቀም፣ ዋሌት B ተጠቀም፣ ድገም፣ አጽድቅ፣ ሰርዝ ወይም ወደ አፋን ኦሮሞ ቀይር።",
        "Akkana jechuu dandeessa: Meeqa, Eenyuuf, Baankii A fayyadami, Waaleetii B fayyadami, Irra deebi'i, Mirkaneessi, Haqi, yookiin gara Amaariffaa jijjiiri.",
      ),
      suggestedAction: { type: "show_help" },
    };
  }

  // If deterministic classifier did not match cleanly, consult Addis AI NLU (strictly validated)
  if (isAddisAiConfigured()) {
    try {
      const llmResult = await interpretWithAddisAiChat({
        transcript: input.transcript,
        locale,
        context: ctx,
      });
      if (llmResult) {
        return { ...llmResult, engine: "addis_ai" };
      }
    } catch {
      // Gracefully fall back to structured response below on upstream timeout/error
    }
  }

  return {
    ok: true,
    intent: "UNKNOWN",
    confidence: 0.2,
    engine: "structured_rules",
    locale,
    disambiguationRequired: true,
    spokenReply: localizedText(
      locale,
      "I am not sure what you meant. Say Help, How much, Use Bank A, Repeat, or use the large buttons below.",
      "ያሉትን በትክክል አልተረዳሁትም። እገዛ፣ ስንት ነው፣ ባንክ A፣ ድገም ይበሉ ወይም ከታች ያሉትን ቁልፎች ይጠቀሙ።",
      "Waan jette sirriitti hin hubanne. Gargaarsa, Meeqa, Baankii A, Irra deebi'i jedhi yookiin furtuuwwan gadii fayyadami.",
    ),
    suggestedAction: { type: "show_help" },
  };
}
