import { useDemo } from "../DemoContext";
import { statusLabel, statusTone } from "../format";
import type { PaymentState } from "../types";

export function StatusBadge({ status }: { status: PaymentState }) {
  const { locale } = useDemo();
  return <span className={`badge ${statusTone(status)}`}>{statusLabel(status, locale)}</span>;
}
