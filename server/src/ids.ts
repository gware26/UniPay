import { randomUUID } from "node:crypto";

export function id(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function etbToAmount(etb: number) {
  const cents = Math.round(etb * 100);
  return {
    value: String(cents),
    assetCode: "ETB" as const,
    assetScale: 2 as const,
  };
}

export function amountToEtb(value: string, scale = 2): number {
  return Number(value) / 10 ** scale;
}
