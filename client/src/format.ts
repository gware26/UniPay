import type { PaymentState } from "./types";

export function etb(n: number): string {
  return `${n.toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB`;
}

export function when(iso: string): string {
  return new Date(iso).toLocaleString("en-ET", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function statusLabel(status: PaymentState | TransactionRecordStatus): string {
  const map: Record<string, string> = {
    CREATED: "Created",
    RESOLVED: "Resolved",
    QUOTED: "Quoted",
    AWAITING_AUTHORIZATION: "Awaiting authorization",
    AUTHORIZED: "Authorized",
    PROCESSING: "Processing",
    SUCCEEDED: "Paid",
    FAILED: "Failed",
    CANCELLED: "Cancelled",
    EXPIRED: "Expired",
  };
  return map[status] ?? status;
}

export type TransactionRecordStatus = "SUCCEEDED" | "FAILED" | "CANCELLED";

export function statusTone(status: string): "ok" | "warn" | "bad" | "muted" {
  if (status === "SUCCEEDED") return "ok";
  if (status === "FAILED" || status === "EXPIRED") return "bad";
  if (status === "CANCELLED") return "muted";
  if (status === "PROCESSING" || status === "AWAITING_AUTHORIZATION" || status === "QUOTED") return "warn";
  return "muted";
}

export function extractRequestId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const fromUrl = trimmed.match(/\/pay\/([A-Za-z0-9_]+)/);
  if (fromUrl) return fromUrl[1];
  if (/^pr_[a-z0-9]+$/i.test(trimmed)) return trimmed;
  return trimmed.startsWith("pr_") ? trimmed : null;
}
