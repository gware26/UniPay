/**
 * Multilingual scaffolding for English (active), Amharic (am), and Afaan Oromo (om).
 * Per product guidelines, non-English strings are kept as verified English placeholders
 * until reviewed by native speakers for the campus pilot.
 */
export type Locale = "en" | "am" | "om";

export interface CopyBundle {
  localeName: string;
  safePayTitle: string;
  safePayRule: string;
  approveLabel: string;
  cancelLabel: string;
  translationNote?: string;
}

export const LOCALES: Record<Locale, CopyBundle> = {
  en: {
    localeName: "English (Active)",
    safePayTitle: "Safe-Pay Verification",
    safePayRule:
      "Verify the recipient name, requested amount, and disclosed fee before approving. UniPay never asks for a bank PIN or OTP.",
    approveLabel: "Approve payment",
    cancelLabel: "Cancel payment",
  },
  am: {
    localeName: "Amharic (Planned slot)",
    safePayTitle: "Safe-Pay Verification — Amharic Slot",
    safePayRule:
      "Verify the recipient name, requested amount, and disclosed fee before approving. UniPay never asks for a bank PIN or OTP.",
    approveLabel: "Approve payment",
    cancelLabel: "Cancel payment",
    translationNote: "Amharic translation slot ready — awaiting native-speaker review.",
  },
  om: {
    localeName: "Afaan Oromo (Planned slot)",
    safePayTitle: "Safe-Pay Verification — Afaan Oromo Slot",
    safePayRule:
      "Verify the recipient name, requested amount, and disclosed fee before approving. UniPay never asks for a bank PIN or OTP.",
    approveLabel: "Approve payment",
    cancelLabel: "Cancel payment",
    translationNote: "Afaan Oromo translation slot ready — awaiting native-speaker review.",
  },
};
