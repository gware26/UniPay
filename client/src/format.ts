import type { Locale } from "./i18n";
import { getCopy } from "./i18n";
import type { PaymentState } from "./types";

export function etb(amount: number, locale: Locale = "en"): string {
  const formatted = amount.toLocaleString("en-ET", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (locale === "am") return `${formatted} ብር`;
  if (locale === "om") return `Birrii ${formatted}`;
  return `${formatted} ETB`;
}

export function when(iso: string, locale: Locale = "en"): string {
  try {
    return new Date(iso).toLocaleString(locale === "am" ? "am-ET" : "en-ET", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function statusLabel(status: PaymentState, locale: Locale = "en"): string {
  const copy = getCopy(locale);
  return copy.status[status] ?? status;
}

export function statusTone(status: PaymentState): "ok" | "warn" | "bad" | "muted" {
  switch (status) {
    case "SUCCEEDED":
      return "ok";
    case "FAILED":
    case "CANCELLED":
    case "EXPIRED":
      return "bad";
    case "CREATED":
    case "RESOLVED":
    case "QUOTED":
    case "AWAITING_AUTHORIZATION":
    case "AUTHORIZED":
    case "PROCESSING":
      return "warn";
    default:
      return "muted";
  }
}

/** Format an Ethiopian phone input nicely (+251 9XX XXX XXX) for UI display */
export function formatEthiopianPhone(raw?: string): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  let normalized = digits;
  if (digits.startsWith("0") && digits.length === 10) {
    normalized = `251${digits.slice(1)}`;
  } else if (digits.length === 9 && (digits.startsWith("9") || digits.startsWith("7"))) {
    normalized = `251${digits}`;
  }
  if (normalized.startsWith("251") && normalized.length === 12) {
    const rest = normalized.slice(3);
    return `+251 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6, 9)}`;
  }
  return raw;
}

/** Validate client-side Ethiopian phone syntax when provided */
export function isValidEthiopianPhone(raw: string): boolean {
  const compact = raw.replace(/[\s\-().]/g, "");
  return /^(?:\+251|251|0)?[79]\d{8}$/.test(compact);
}

/** Accepts either `req-ju-lunch-150` or a full URL like `https://.../pay/req-ju-lunch-150`. */
export function extractRequestId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const url = new URL(trimmed);
      const parts = url.pathname.split("/").filter(Boolean);
      return parts[parts.length - 1] ?? "";
    }
  } catch {
    // Fall through to plain ID handling
  }
  const clean = trimmed.split("?")[0].split("#")[0];
  const segments = clean.split("/").filter(Boolean);
  return segments[segments.length - 1] ?? clean;
}
