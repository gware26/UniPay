/**
 * Localization structure prepared for English (active), Amharic (am), and Afaan Oromo (om).
 * Additional full-page keys can be populated for future multilingual campus pilots.
 */
export type Locale = "en" | "am" | "om";

export interface CopyBundle {
  localeName: string;
  safePayTitle: string;
  safePayRule: string;
  approveLabel: string;
  cancelLabel: string;
}

export const LOCALES: Record<Locale, CopyBundle> = {
  en: {
    localeName: "English",
    safePayTitle: "Safe-Pay Shield — Verify before approval",
    safePayRule:
      "Confirm recipient name, requested amount, and illustrative fee. UniPay never asks for a bank PIN or OTP.",
    approveLabel: "Approve payment",
    cancelLabel: "Cancel payment",
  },
  am: {
    localeName: "Amharic (preview)",
    safePayTitle: "Safe-Pay Shield — ከማጽደቅዎ በፊት ያረጋግጡ",
    safePayRule:
      "የተቀባዩን ስም፣ መጠን እና የአገልግሎት ክፍያ ያረጋግጡ። UniPay የባንክ PIN ወይም OTP አይጠይቅም።",
    approveLabel: "ክፍያውን አጽድቅ (Approve)",
    cancelLabel: "ክፍያውን ሰርዝ (Cancel)",
  },
  om: {
    localeName: "Afaan Oromo (preview)",
    safePayTitle: "Safe-Pay Shield — Osoo hin mirkaneessin dura ilaali",
    safePayRule:
      "Maqaa fudhattuu, maallaqa gaafatame fi kaffaltii tajaajilaa mirkaneessi. UniPay PIN ykn OTP hin gaafatu.",
    approveLabel: "Kaffaltii mirkaneessi (Approve)",
    cancelLabel: "Haquu (Cancel)",
  },
};
