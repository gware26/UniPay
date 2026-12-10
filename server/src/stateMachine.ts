import type { PaymentState } from "./types.js";

const TRANSITIONS: Record<PaymentState, PaymentState[]> = {
  CREATED: ["RESOLVED", "CANCELLED", "EXPIRED"],
  RESOLVED: ["QUOTED", "CANCELLED", "EXPIRED"],
  QUOTED: ["AWAITING_AUTHORIZATION", "CANCELLED", "EXPIRED"],
  AWAITING_AUTHORIZATION: ["AUTHORIZED", "CANCELLED", "EXPIRED"],
  AUTHORIZED: ["PROCESSING"],
  PROCESSING: ["SUCCEEDED", "FAILED"],
  SUCCEEDED: [],
  FAILED: [],
  CANCELLED: [],
  EXPIRED: [],
};

const TERMINAL: PaymentState[] = ["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"];

export function canTransition(from: PaymentState, to: PaymentState): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: PaymentState, to: PaymentState): void {
  if (!canTransition(from, to)) {
    throw Object.assign(new Error(`Invalid state transition: ${from} → ${to}`), {
      status: 409,
      code: "INVALID_TRANSITION",
    });
  }
}

export function isTerminal(state: PaymentState): boolean {
  return TERMINAL.includes(state);
}

export function isProcessed(state: PaymentState): boolean {
  return state === "SUCCEEDED" || state === "FAILED" || state === "PROCESSING";
}
